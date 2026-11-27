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
} from '../src/services/email.service.js';

const encryptionKey = 'a'.repeat(64);
const env = { EMAIL_CREDENTIAL_ENCRYPTION_KEY: encryptionKey };
let transport;

function configureEmailService({ enabled = true, senderVerified = true, smtpVerified = true } = {}) {
  const config = {
    _id: 'primary',
    provider: 'gmail',
    senderName: 'SATTA143',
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

  it('encrypts credentials before storing and rejects Gmail sender mismatches', async () => {
    const input = {
      provider: 'gmail',
      senderName: 'SATTA143',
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
      operation: 'Verify your SATTA143 account',
      code: 'EAUTH',
      responseCode: 535,
    });
  });
});
