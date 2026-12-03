import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import EmailConfiguration from '../models/EmailConfiguration.js';
import EmailOtp from '../models/EmailOtp.js';
import { logger } from '../utils/logger.js';

const CONFIG_ID = 'primary';
let cachedTransporter;
let cachedTransporterVersion;

function getProvider(env) {
  return env.EMAIL_PROVIDER || 'nodemailer';
}

function getResendSettings(env, config) {
  const apiKey = env.RESEND_API_KEY?.trim();
  const configuredFromEmail = env.RESEND_FROM_EMAIL?.trim().toLowerCase();
  const fromEmail = configuredFromEmail || config?.senderEmail?.trim().toLowerCase();
  if (!apiKey || !fromEmail) {
    throw Object.assign(new Error('RESEND_API_KEY and a sender email are required when EMAIL_PROVIDER=resend'), {
      status: 400,
      code: 'RESEND_CONFIGURATION_MISSING',
    });
  }
  if (configuredFromEmail && config?.senderEmail &&
    config.senderEmail.toLowerCase() !== configuredFromEmail) {
    throw Object.assign(new Error('Configured sender email must match RESEND_FROM_EMAIL'), {
      status: 400,
      code: 'RESEND_SENDER_MISMATCH',
    });
  }
  return { apiKey, fromEmail };
}

function providerVerificationError(provider) {
  const isResend = provider === 'resend';
  return Object.assign(
    new Error(isResend
      ? 'Resend connection must be verified before sending email'
      : 'SMTP connection must be verified before sending email'),
    { status: 503, code: isResend ? 'RESEND_NOT_VERIFIED' : 'SMTP_NOT_VERIFIED' },
  );
}

function getEncryptionKey(value) {
  if (!/^[\da-f]{64}$/i.test(value || '')) {
    throw Object.assign(
      new Error('EMAIL_CREDENTIAL_ENCRYPTION_KEY must be 64 hexadecimal characters'),
      { status: 503, code: 'EMAIL_ENCRYPTION_KEY_MISSING' },
    );
  }
  return Buffer.from(value, 'hex');
}

export function encryptSmtpPassword(password, encryptionKey) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getEncryptionKey(encryptionKey), iv);
  const ciphertext = Buffer.concat([
    cipher.update(password, 'utf8'),
    cipher.final(),
  ]);
  return [iv, cipher.getAuthTag(), ciphertext].map(part => part.toString('hex')).join(':');
}

function decryptSmtpPassword(encrypted, encryptionKey) {
  const [ivHex, tagHex, ciphertextHex] = encrypted.split(':');
  if (!ivHex || !tagHex || !ciphertextHex) {
    throw Object.assign(new Error('Stored SMTP credentials are invalid'), {
      status: 503,
      code: 'EMAIL_CREDENTIALS_INVALID',
    });
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(encryptionKey),
    Buffer.from(ivHex, 'hex'),
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
}

function validateGmailIdentity(config) {
  if (config.provider === 'gmail' &&
    config.senderEmail.toLowerCase() !== config.smtpUsername.toLowerCase()) {
    throw Object.assign(
      new Error('Gmail sender email must match the authenticated SMTP username'),
      { status: 400, code: 'GMAIL_SENDER_MISMATCH' },
    );
  }
}

async function loadConfiguration(env, {
  requireEnabled = false,
  requireVerified = false,
  requireProviderVerified = false,
} = {}) {
  const provider = getProvider(env);
  const config = await EmailConfiguration.findById(CONFIG_ID)
    .select('+smtpPasswordEncrypted');
  if (!config) {
    throw Object.assign(new Error('Email service is not configured'), {
      status: 503,
      code: 'EMAIL_NOT_CONFIGURED',
    });
  }
  if (requireEnabled && !config.enabled) {
    throw Object.assign(new Error('Email service is disabled'), {
      status: 503,
      code: 'EMAIL_SERVICE_DISABLED',
    });
  }
  if (requireVerified && !config.senderVerifiedAt) {
    throw Object.assign(new Error('Sender email must be verified before sending email'), {
      status: 503,
      code: 'SENDER_NOT_VERIFIED',
    });
  }
  if (provider === 'resend') {
    getResendSettings(env, config);
  }
  if (requireProviderVerified && (!config.smtpVerifiedAt || (
    provider === 'resend'
      ? config.connectionVerifiedProvider !== 'resend'
      : config.connectionVerifiedProvider && config.connectionVerifiedProvider !== 'nodemailer'
  ))) {
    throw providerVerificationError(provider);
  }
  if (provider === 'resend') {
    return { config };
  }
  validateGmailIdentity(config);
  return {
    config,
    password: decryptSmtpPassword(config.smtpPasswordEncrypted, env.EMAIL_CREDENTIAL_ENCRYPTION_KEY),
  };
}

function getTransporter(config, password) {
  const version = [
    config.updatedAt?.getTime(),
    config.smtpHost,
    config.smtpPort,
    config.smtpUsername,
    config.smtpPasswordEncrypted,
  ].join(':');
  if (cachedTransporter && cachedTransporterVersion === version) {
    return cachedTransporter;
  }

  cachedTransporter?.close();
  cachedTransporter = nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: { user: config.smtpUsername, pass: password },
  });
  cachedTransporterVersion = version;
  return cachedTransporter;
}

async function withTransporter(env, options, operation, callback) {
  const { config, password } = await loadConfiguration(env, options);
  const transporter = getTransporter(config, password);
  try {
    return await callback(transporter, config);
  } catch (error) {
    logger.error('Email operation failed', {
      operation,
      code: error.code,
      responseCode: error.responseCode,
    });
    throw Object.assign(new Error('Email delivery failed. Check the SMTP configuration and try again.'), {
      status: 503,
      code: 'EMAIL_DELIVERY_FAILED',
    });
  }
}

async function resendRequest(env, settings, path, { method = 'GET', body } = {}) {
  const timeoutMs = env.EMAIL_PROVIDER_TIMEOUT_MS || 10000;
  let response;
  try {
    response = await fetch(`https://api.resend.com${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${settings.apiKey}`,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (error) {
    logger.error('Email operation failed', {
      operation: path === '/domains' ? 'Resend connection verification' : 'Resend email delivery',
      code: error.name === 'TimeoutError' ? 'ETIMEDOUT' : error.code,
    });
    throw Object.assign(new Error(error.name === 'TimeoutError'
      ? 'Resend request timed out. Try again.'
      : 'Could not connect to Resend. Check the provider configuration and try again.'), {
      status: 503,
      code: error.name === 'TimeoutError' ? 'EMAIL_PROVIDER_TIMEOUT' : 'RESEND_CONNECTION_FAILED',
    });
  }
  let result;
  try {
    result = await response.json();
  } catch {
    result = {};
  }
  if (!response.ok) {
    const status = response.status === 429
      ? 429
      : response.status >= 500
        ? 502
        : 400;
    const code = response.status === 401 || response.status === 403
      ? 'RESEND_AUTHENTICATION_FAILED'
      : response.status === 429
        ? 'RESEND_RATE_LIMITED'
        : response.status >= 500
          ? 'RESEND_PROVIDER_ERROR'
          : 'RESEND_REQUEST_FAILED';
    logger.error('Email operation failed', {
      operation: path === '/domains' ? 'Resend connection verification' : 'Resend email delivery',
      code: response.status,
    });
    throw Object.assign(new Error(response.status === 401 || response.status === 403
      ? 'Resend rejected the API key or its permissions. Check the Resend configuration.'
      : 'Resend rejected the request. Check the sender domain and email configuration.'), {
      status,
      code,
    });
  }
  return result;
}

async function verifyResendConnection(env, config) {
  const settings = getResendSettings(env, config);
  const result = await resendRequest(env, settings, '/domains');
  const domain = settings.fromEmail.split('@')[1];
  const verified = result.data?.some(item =>
    item.name?.toLowerCase() === domain && item.status?.toLowerCase() === 'verified');
  if (!verified) {
    throw Object.assign(new Error('The sender domain must be verified in Resend before sending email'), {
      status: 400,
      code: 'RESEND_DOMAIN_NOT_VERIFIED',
    });
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character]);
}

export function renderEmailTemplate({ title, message, code, buttonLabel }) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeCode = code ? escapeHtml(code) : '';
  return `<!doctype html><html><body style="margin:0;background:#f4f6f8;font-family:Arial,sans-serif;color:#20242a"><div style="max-width:560px;margin:32px auto;padding:28px;background:#fff;border-radius:12px"><h1 style="font-size:22px">${safeTitle}</h1><p>${safeMessage}</p>${safeCode ? `<p style="font-size:30px;font-weight:700;letter-spacing:8px">${safeCode}</p>` : ''}${buttonLabel ? `<p>${escapeHtml(buttonLabel)}</p>` : ''}<p style="color:#68707a;font-size:13px">This message was sent by Kapil-Matka. If you did not request it, you can ignore this email.</p></div></body></html>`;
}

async function sendMail(env, {
  to,
  subject,
  title,
  message,
  code,
  requireEnabled,
  requireVerified,
  requireProviderVerified,
}) {
  const options = { requireEnabled, requireVerified, requireProviderVerified };
  if (getProvider(env) === 'resend') {
    const { config } = await loadConfiguration(env, options);
    const settings = getResendSettings(env, config);
    const from = `${config.senderName} <${settings.fromEmail}>`;
    return resendRequest(env, settings, '/emails', {
      method: 'POST',
      body: {
        from,
        to: [to],
        subject,
        text: `${title}\n\n${message}${code ? `\n\n${code}` : ''}`,
        html: renderEmailTemplate({ title, message, code }),
      },
    });
  }
  return withTransporter(env, options, subject, async (transporter, config) => transporter.sendMail({
      from: { name: config.senderName, address: config.senderEmail },
      to,
      subject,
      text: `${title}\n\n${message}${code ? `\n\n${code}` : ''}`,
      html: renderEmailTemplate({ title, message, code }),
    }));
}

export function sendOtpEmail(env, { to, code, purpose }) {
  const title = purpose === 'REGISTER' ? 'Verify your Kapil-Matka account' : 'Reset your Kapil-Matka password';
  return sendMail(env, {
    to,
    subject: title,
    title,
    message: 'Your verification code is below. It expires in 5 minutes.',
    code,
    requireEnabled: true,
    requireVerified: true,
    requireProviderVerified: true,
  });
}

export function sendSenderVerificationEmail(env, { to, code }) {
  return sendMail(env, {
    to,
    subject: 'Verify Kapil-Matka sender email',
    title: 'Verify your sender email',
    message: 'Enter this code in the Superadmin email configuration page. It expires in 5 minutes.',
    code,
    requireEnabled: false,
    requireVerified: false,
  });
}

export function sendTestEmail(env, to) {
  const providerName = getProvider(env) === 'resend' ? 'Resend' : 'Gmail SMTP';
  return sendMail(env, {
    to,
    subject: 'Kapil-Matka email configuration test',
    title: 'Email delivery test',
    message: `Your Kapil-Matka ${providerName} configuration can send email.`,
    requireEnabled: false,
    requireVerified: false,
  });
}

export function verifySmtpConnection(env) {
  if (getProvider(env) === 'resend') {
    return EmailConfiguration.findById(CONFIG_ID)
      .then(config => {
        if (!config) {
          throw Object.assign(new Error('Email service is not configured'), {
            status: 503,
            code: 'EMAIL_NOT_CONFIGURED',
          });
        }
        return verifyResendConnection(env, config);
      });
  }
  return withTransporter(
    env,
    { requireEnabled: false, requireVerified: false },
    'SMTP connection verification',
    transporter => transporter.verify(),
  );
}

export async function getStoredEmailConfiguration() {
  return EmailConfiguration.findById(CONFIG_ID).select('+smtpPasswordEncrypted');
}

export async function saveEmailConfiguration(input, env) {
  const provider = getProvider(env);
  const existing = await getStoredEmailConfiguration();
  const rawPassword = input.smtpPassword || '';
  const smtpPassword = rawPassword.replace(/\s/g, '');
  const smtpUsername = (input.smtpUsername || existing?.smtpUsername || '').trim().toLowerCase();
  if (provider === 'nodemailer' && rawPassword && !smtpPassword) {
    throw Object.assign(new Error('SMTP app password cannot contain only whitespace'), {
      status: 400,
      code: 'SMTP_PASSWORD_INVALID',
    });
  }
  if (provider === 'nodemailer' && !smtpPassword && (!existing || existing.smtpUsername !== smtpUsername)) {
    throw Object.assign(new Error('SMTP app password is required'), {
      status: 400,
      code: 'SMTP_PASSWORD_REQUIRED',
    });
  }

  const configValues = {
    provider: input.provider,
    senderName: input.senderName.trim(),
    senderEmail: input.senderEmail.trim().toLowerCase(),
    smtpUsername,
    smtpHost: (input.smtpHost || existing?.smtpHost || 'smtp.gmail.com').trim().toLowerCase(),
    smtpPort: input.smtpPort || existing?.smtpPort || 465,
    enabled: input.enabled,
  };
  if (provider === 'nodemailer') {
    validateGmailIdentity(configValues);
  } else {
    getResendSettings(env, configValues);
  }
  if (provider === 'nodemailer' && (configValues.smtpHost !== 'smtp.gmail.com' ||
    ![465, 587].includes(configValues.smtpPort))) {
    throw Object.assign(new Error('Gmail SMTP host must be smtp.gmail.com and port must be 465 or 587'), {
      status: 400,
      code: 'INVALID_GMAIL_SMTP_SETTINGS',
    });
  }

  const passwordEncrypted = provider === 'nodemailer' && smtpPassword
    ? encryptSmtpPassword(smtpPassword, env.EMAIL_CREDENTIAL_ENCRYPTION_KEY)
    : existing?.smtpPasswordEncrypted;
  const smtpChanged = provider === 'nodemailer' && (!existing ||
    Boolean(smtpPassword) ||
    existing.smtpHost !== configValues.smtpHost ||
    existing.smtpPort !== configValues.smtpPort ||
    existing.smtpUsername !== configValues.smtpUsername);
  const senderChanged = !existing ||
    existing.senderEmail !== configValues.senderEmail;
  const update = {
    $set: {
      ...configValues,
      ...(passwordEncrypted ? { smtpPasswordEncrypted: passwordEncrypted } : {}),
      ...(smtpChanged || senderChanged ? { smtpVerifiedAt: null, connectionVerifiedProvider: null } : {}),
      ...(senderChanged ? { senderVerifiedAt: null } : {}),
    },
  };
  if (senderChanged && existing) {
    await EmailOtp.deleteOne({ email: existing.senderEmail, purpose: 'SENDER_VERIFY' });
  }
  const config = await EmailConfiguration.findOneAndUpdate(
    { _id: CONFIG_ID },
    update,
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  ).select('+smtpPasswordEncrypted');
  cachedTransporter?.close();
  cachedTransporter = undefined;
  cachedTransporterVersion = undefined;
  return config;
}

export async function markSmtpConnectionVerified(env) {
  const { config, password } = await loadConfiguration(env);
  const provider = getProvider(env);
  if (provider === 'resend') {
    try {
      await verifyResendConnection(env, config);
    } catch (error) {
      logger.error('Email operation failed', {
        operation: 'Resend connection verification',
        code: error.code,
      });
      throw error;
    }
    const verified = await EmailConfiguration.findOneAndUpdate({
      _id: CONFIG_ID,
      updatedAt: config.updatedAt,
      senderEmail: config.senderEmail,
    }, {
      $set: { smtpVerifiedAt: new Date(), connectionVerifiedProvider: 'resend' },
    }, { new: true }).select('+smtpPasswordEncrypted');
    if (!verified) {
      throw Object.assign(new Error('Email configuration changed during verification. Verify the connection again.'), {
        status: 409,
        code: 'EMAIL_CONFIGURATION_CHANGED',
      });
    }
    return verified;
  }
  const transporter = getTransporter(config, password);
  try {
    await transporter.verify();
  } catch (error) {
    logger.error('Email operation failed', {
      operation: 'SMTP connection verification',
      code: error.code,
      responseCode: error.responseCode,
    });
    throw Object.assign(new Error('SMTP connection verification failed. Check the SMTP configuration and try again.'), {
      status: 503,
      code: 'SMTP_VERIFICATION_FAILED',
    });
  }
  const verified = await EmailConfiguration.findOneAndUpdate({
    _id: CONFIG_ID,
    updatedAt: config.updatedAt,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    smtpUsername: config.smtpUsername,
    smtpPasswordEncrypted: config.smtpPasswordEncrypted,
  }, {
    $set: { smtpVerifiedAt: new Date(), connectionVerifiedProvider: 'nodemailer' },
  }, { new: true }).select('+smtpPasswordEncrypted');
  if (!verified) {
    throw Object.assign(new Error('Email configuration changed during verification. Verify the connection again.'), {
      status: 409,
      code: 'EMAIL_CONFIGURATION_CHANGED',
    });
  }
  return verified;
}

export async function sendSenderVerificationCode(env, code) {
  const { config } = await loadConfiguration(env);
  const now = new Date();
  const otp = await EmailOtp.findOne({ email: config.senderEmail, purpose: 'SENDER_VERIFY' });
  let pending;
  const fields = {
    otpHash: code.hash,
    expiresAt: new Date(now.getTime() + 5 * 60_000),
    lastSentAt: now,
    attempts: 0,
    verifiedAt: null,
    deliveredAt: null,
  };
  if (otp) {
    pending = await EmailOtp.findOneAndUpdate({
      _id: otp._id,
      $or: [
        { lastSentAt: { $lte: new Date(now.getTime() - 60_000) } },
        { expiresAt: { $lte: now } },
      ],
    }, { $set: fields }, { new: true });
  } else {
    try {
      pending = await EmailOtp.create({
        email: config.senderEmail,
        purpose: 'SENDER_VERIFY',
        ...fields,
      });
    } catch (error) {
      if (error?.code === 11000) {
        throw Object.assign(new Error('Wait 60 seconds before requesting another verification code'), {
          status: 429,
          code: 'SENDER_VERIFICATION_COOLDOWN',
        });
      }
      throw error;
    }
  }
  if (!pending) {
    throw Object.assign(new Error('Wait 60 seconds before requesting another verification code'), {
      status: 429,
      code: 'SENDER_VERIFICATION_COOLDOWN',
    });
  }

  try {
    await sendSenderVerificationEmail(env, { to: config.senderEmail, code: code.value });
  } catch (error) {
    await EmailOtp.deleteOne({ _id: pending._id, otpHash: code.hash });
    throw error;
  }
  const deliveryState = await EmailOtp.updateOne(
    { _id: pending._id, otpHash: code.hash },
    { $set: { deliveredAt: new Date() } },
  );
  if (deliveryState.matchedCount !== 1) {
    throw Object.assign(new Error('Could not safely finalize sender verification'), {
      status: 503,
      code: 'EMAIL_OTP_STATUS_UPDATE_FAILED',
    });
  }
  return config.senderEmail;
}

export async function confirmSenderVerification(hash) {
  const now = new Date();
  const config = await EmailConfiguration.findById(CONFIG_ID);
  if (!config) {
    throw Object.assign(new Error('Email service is not configured'), {
      status: 503,
      code: 'EMAIL_NOT_CONFIGURED',
    });
  }
  const consumed = await EmailOtp.findOneAndDelete({
    email: config.senderEmail,
    purpose: 'SENDER_VERIFY',
    otpHash: hash,
    expiresAt: { $gt: now },
    deliveredAt: { $ne: null },
    attempts: { $lt: 5 },
  });
  if (!consumed) {
    await EmailOtp.findOneAndUpdate({
      email: config.senderEmail,
      purpose: 'SENDER_VERIFY',
      expiresAt: { $gt: now },
      deliveredAt: { $ne: null },
      attempts: { $lt: 5 },
    }, { $inc: { attempts: 1 } });
    throw Object.assign(new Error('Verification code is invalid or expired'), {
      status: 400,
      code: 'INVALID_SENDER_VERIFICATION_CODE',
    });
  }
  const verified = await EmailConfiguration.findOneAndUpdate({
    _id: CONFIG_ID,
    senderEmail: config.senderEmail,
  }, { $set: { senderVerifiedAt: now } }, { new: true })
    .select('+smtpPasswordEncrypted');
  if (!verified) {
    throw Object.assign(new Error('Sender address changed during verification'), {
      status: 409,
      code: 'SENDER_ADDRESS_CHANGED',
    });
  }
  return verified;
}

export async function testEmailConfiguration(env, recipient) {
  return sendTestEmail(env, recipient);
}

export function getPublicEmailConfiguration(config, env = {}) {
  const emailProvider = getProvider(env);
  if (!config) {
    return {
      emailProvider,
      provider: 'gmail',
      senderName: '',
      senderEmail: '',
      smtpUsername: '',
      smtpHost: 'smtp.gmail.com',
      smtpPort: 465,
      enabled: false,
      smtpPasswordConfigured: false,
      smtpVerifiedAt: null,
      connectionVerifiedAt: null,
      resendApiKeyConfigured: Boolean(env.RESEND_API_KEY?.trim()),
      senderVerifiedAt: null,
    };
  }
  const providerVerified = Boolean(config.smtpVerifiedAt) && (
    emailProvider === 'resend'
      ? config.connectionVerifiedProvider === 'resend'
      : !config.connectionVerifiedProvider || config.connectionVerifiedProvider === 'nodemailer'
  );
  return {
    emailProvider,
    provider: config.provider,
    senderName: config.senderName,
    senderEmail: config.senderEmail,
    smtpUsername: config.smtpUsername,
    smtpHost: config.smtpHost,
    smtpPort: config.smtpPort,
    enabled: config.enabled,
    smtpPasswordConfigured: Boolean(config.smtpPasswordEncrypted),
    smtpVerifiedAt: providerVerified ? config.smtpVerifiedAt : null,
    connectionVerifiedAt: providerVerified ? config.smtpVerifiedAt : null,
    resendApiKeyConfigured: Boolean(env.RESEND_API_KEY?.trim()),
    senderVerifiedAt: config.senderVerifiedAt,
  };
}
