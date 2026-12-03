import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findById: vi.fn(),
  findOneAndUpdate: vi.fn(),
  deleteOtp: vi.fn(),
  createTransport: vi.fn(),
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

vi.mock('nodemailer', () => ({ default: { createTransport: mocks.createTransport } }));
vi.mock('../src/models/EmailConfiguration.js', () => ({
  default: {
    findById: mocks.findById,
    findOneAndUpdate: mocks.findOneAndUpdate,
  },
}));
vi.mock('../src/models/EmailOtp.js', () => ({ default: { deleteOne: mocks.deleteOtp } }));
vi.mock('../src/utils/logger.js', () => ({ logger: mocks.logger }));

import {
  encryptSmtpPassword,
  getPublicEmailConfiguration,
  renderEmailTemplate,
  saveEmailConfiguration,
  sendOtpEmail,
  testEmailConfiguration,
} from '../src/services/email.service.js';

const encryptionKey = 'a'.repeat(64);
const env = { EMAIL_CREDENTIAL_ENCRYPTION_KEY: encryptionKey };
let transport;

function configureEmailService({ enabled = true, senderVerified = true, smtpVerified = true } = {}) {
  const config = {
    _id: 'primary',
    provider: 'gmail',
    senderName: 'Kapil-Matka',
    senderEmail: 'mailer@example.com',
    smtpUsername: 'mailer@example.com',
    smtpPasswordEncrypted: encryptSmtpPassword('app-password-secret', encryptionKey),
    smtpHost: 'smtp.gmail.com',
    smtpPort: 465,
    enabled,
    senderVerifiedAt: senderVerified ? new Date() : null,
    smtpVerifiedAt: smtpVerified ? new Date() : null,
    updatedAt: new Date(),
  };
  mocks.findById.mockReturnValue({ select: vi.fn().mockResolvedValue(config) });
  return config;
}

describe('email service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    transport = {
      sendMail: vi.fn().mockResolvedValue({ messageId: 'message-id' }),
      verify: vi.fn().mockResolvedValue(true),
      close: vi.fn(),
    };
    mocks.createTransport.mockReturnValue(transport);
  });

  it('decrypts SMTP credentials only for the mail transport and sends branded OTP email', async () => {
    const config = configureEmailService();

    await sendOtpEmail(env, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    });

    expect(mocks.createTransport).toHaveBeenCalledWith(expect.objectContaining({
      auth: { user: config.smtpUsername, pass: 'app-password-secret' },
    }));
    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: { name: config.senderName, address: config.senderEmail },
      to: 'user@example.com',
      html: expect.stringContaining('001234'),
    }));
  });

  it('refuses OTP delivery when email service is disabled or verification is missing', async () => {
    configureEmailService({ enabled: false });
    await expect(sendOtpEmail(env, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    })).rejects.toMatchObject({ code: 'EMAIL_SERVICE_DISABLED' });

    configureEmailService({ senderVerified: false });
    await expect(sendOtpEmail(env, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    })).rejects.toMatchObject({ code: 'SENDER_NOT_VERIFIED' });

    configureEmailService({ smtpVerified: false });
    await expect(sendOtpEmail(env, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    })).rejects.toMatchObject({ code: 'SMTP_NOT_VERIFIED' });
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('does not return SMTP secrets in public configuration and escapes HTML content', () => {
    const config = configureEmailService();
    const publicConfiguration = getPublicEmailConfiguration(config);
    const html = renderEmailTemplate({
      title: '<title>',
      message: '<script>alert(1)</script>',
    });

    expect(publicConfiguration).not.toHaveProperty('smtpPasswordEncrypted');
    expect(publicConfiguration.smtpPasswordConfigured).toBe(true);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('does not treat another provider verification as valid for the active provider', () => {
    const config = {
      ...configureEmailService(),
      connectionVerifiedProvider: 'nodemailer',
    };

    expect(getPublicEmailConfiguration(config, { EMAIL_PROVIDER: 'resend' }).smtpVerifiedAt).toBeNull();
    expect(getPublicEmailConfiguration({
      ...config,
      connectionVerifiedProvider: 'resend',
    }, { EMAIL_PROVIDER: 'resend' }).smtpVerifiedAt).toBe(config.smtpVerifiedAt);
  });

  it('encrypts credentials before storing and rejects Gmail sender mismatches', async () => {
    const input = {
      provider: 'gmail',
      senderName: 'Kapil-Matka',
      senderEmail: 'mailer@example.com',
      smtpUsername: 'mailer@example.com',
      smtpPassword: 'app pass word',
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      enabled: false,
    };
    const stored = {
      ...input,
      smtpPasswordEncrypted: 'encrypted-value',
      smtpPasswordConfigured: true,
    };
    mocks.findById.mockReturnValueOnce({
      select: vi.fn().mockResolvedValue(null),
    });
    mocks.findOneAndUpdate.mockReturnValue({
      select: vi.fn().mockResolvedValue(stored),
    });

    await saveEmailConfiguration(input, env);

    const update = mocks.findOneAndUpdate.mock.calls[0][1].$set;
    expect(update.smtpPasswordEncrypted).not.toBe(input.smtpPassword);
    expect(update.smtpPasswordEncrypted.split(':')).toHaveLength(3);
    expect(update.smtpPasswordEncrypted).not.toContain('app password');
    expect(update.smtpPasswordEncrypted).not.toContain('appassword');

    mocks.findById.mockReturnValueOnce({
      select: vi.fn().mockResolvedValue(null),
    });
    await expect(saveEmailConfiguration({
      ...input,
      senderEmail: 'other@example.com',
    }, env)).rejects.toMatchObject({ code: 'GMAIL_SENDER_MISMATCH' });
  });

  it('returns a safe delivery error without exposing SMTP response text', async () => {
    configureEmailService();
    transport.sendMail.mockRejectedValue(Object.assign(
      new Error('Rejected password app-password-secret'),
      { code: 'EAUTH', responseCode: 535 },
    ));

    await expect(sendOtpEmail(env, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    })).rejects.toMatchObject({
      status: 503,
      code: 'EMAIL_DELIVERY_FAILED',
      message: expect.not.stringContaining('app-password-secret'),
    });

    expect(mocks.logger.error).toHaveBeenCalledWith('Email operation failed', {
      operation: 'Verify your Kapil-Matka account',
      code: 'EAUTH',
      responseCode: 535,
    });
  });

  it('sends branded OTP messages through Resend without creating an SMTP transport', async () => {
    const config = configureEmailService();
    config.connectionVerifiedProvider = 'resend';
    const resendEnv = {
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
      RESEND_FROM_EMAIL: config.senderEmail,
      EMAIL_PROVIDER_TIMEOUT_MS: 2500,
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: 'resend-message-id' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await sendOtpEmail(resendEnv, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    });

    expect(fetchMock).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer re_test_secret' }),
      signal: expect.any(AbortSignal),
    }));
    const request = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(request).toMatchObject({
      from: 'Kapil-Matka <mailer@example.com>',
      to: ['user@example.com'],
      subject: 'Verify your Kapil-Matka account',
    });
    expect(request.html).toContain('001234');
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('requires a Resend-specific connection verification before OTP delivery', async () => {
    configureEmailService();
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(sendOtpEmail({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
      RESEND_FROM_EMAIL: 'mailer@example.com',
    }, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    })).rejects.toMatchObject({ code: 'RESEND_NOT_VERIFIED' });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('verifies the configured sender domain through the Resend API', async () => {
    const config = configureEmailService();
    const verifiedConfig = { ...config, connectionVerifiedProvider: 'resend' };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({
        data: [{ name: 'example.com', status: 'verified' }],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);
    mocks.findOneAndUpdate.mockReturnValue({
      select: vi.fn().mockResolvedValue(verifiedConfig),
    });

    const result = await (await import('../src/services/email.service.js')).markSmtpConnectionVerified({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
      RESEND_FROM_EMAIL: 'mailer@example.com',
    });

    expect(fetchMock).toHaveBeenCalledWith('https://api.resend.com/domains', expect.any(Object));
    expect(mocks.findOneAndUpdate.mock.calls[0][1].$set.connectionVerifiedProvider).toBe('resend');
    expect(result).toBe(verifiedConfig);
  });

  it('uses the saved sender address when RESEND_FROM_EMAIL is not set', async () => {
    const config = configureEmailService();
    config.connectionVerifiedProvider = 'resend';
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: 'resend-message-id' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await sendOtpEmail({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
    }, {
      to: 'user@example.com',
      code: '001234',
      purpose: 'REGISTER',
    });

    expect(JSON.parse(fetchMock.mock.calls[0][1].body).from).toBe('Kapil-Matka <mailer@example.com>');
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('sends configuration test emails through the Resend API', async () => {
    configureEmailService();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ id: 'resend-message-id' }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await testEmailConfiguration({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
    }, 'admin@example.com');

    expect(fetchMock).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST',
    }));
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      from: 'Kapil-Matka <mailer@example.com>',
      to: ['admin@example.com'],
      subject: 'Kapil-Matka email configuration test',
    });
    expect(mocks.createTransport).not.toHaveBeenCalled();
  });

  it('returns a configuration error for an unverified Resend domain', async () => {
    configureEmailService();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: vi.fn().mockResolvedValue({ data: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect((await import('../src/services/email.service.js')).markSmtpConnectionVerified({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
    })).rejects.toMatchObject({
      status: 400,
      code: 'RESEND_DOMAIN_NOT_VERIFIED',
    });
    expect(mocks.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('does not report invalid Resend credentials as a service outage', async () => {
    configureEmailService();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: vi.fn().mockResolvedValue({}),
    }));

    await expect((await import('../src/services/email.service.js')).markSmtpConnectionVerified({
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 'invalid',
    })).rejects.toMatchObject({
      status: 400,
      code: 'RESEND_AUTHENTICATION_FAILED',
    });
  });

  it('saves Resend sender settings without requiring SMTP credentials or encryption', async () => {
    const resendEnv = {
      EMAIL_PROVIDER: 'resend',
      RESEND_API_KEY: 're_test_secret',
    };
    mocks.findById.mockReturnValueOnce({ select: vi.fn().mockResolvedValue(null) });
    mocks.findOneAndUpdate.mockReturnValue({
      select: vi.fn().mockResolvedValue({
        senderName: 'Kapil-Matka',
        senderEmail: 'mailer@example.com',
      }),
    });

    await saveEmailConfiguration({
      provider: 'gmail',
      senderName: 'Kapil-Matka',
      senderEmail: 'mailer@example.com',
      enabled: true,
    }, resendEnv);

    const update = mocks.findOneAndUpdate.mock.calls[0][1].$set;
    expect(update).not.toHaveProperty('smtpPasswordEncrypted');
    expect(update.connectionVerifiedProvider).toBeNull();
  });
});
