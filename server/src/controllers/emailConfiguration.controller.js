import { createHmac, randomInt } from 'node:crypto';
import {
  confirmSenderVerification,
  getPublicEmailConfiguration,
  getStoredEmailConfiguration,
  markSmtpConnectionVerified,
  saveEmailConfiguration,
  sendSenderVerificationCode,
  testEmailConfiguration,
} from '../services/email.service.js';

function hashSenderCode(code, env) {
  return createHmac('sha256', env.JWT_SECRET)
    .update(`SENDER_VERIFY:${code}`)
    .digest('hex');
}

export async function getEmailConfiguration(req, res) {
  const config = await getStoredEmailConfiguration();
  res.status(200).json({
    success: true,
    data: { configuration: getPublicEmailConfiguration(config, req.app.locals.env) },
  });
}

export async function updateEmailConfiguration(req, res) {
  const config = await saveEmailConfiguration(
    req.validated.body,
    req.app.locals.env,
  );
  res.status(200).json({
    success: true,
    message: 'Email configuration saved',
    data: { configuration: getPublicEmailConfiguration(config, req.app.locals.env) },
  });
}

export async function verifySmtp(req, res) {
  const config = await markSmtpConnectionVerified(req.app.locals.env);
  const provider = req.app.locals.env.EMAIL_PROVIDER || 'nodemailer';
  res.status(200).json({
    success: true,
    message: provider === 'resend' ? 'Resend connection verified' : 'SMTP connection verified',
    data: { configuration: getPublicEmailConfiguration(config, req.app.locals.env) },
  });
}

export async function sendSenderVerification(req, res) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const email = await sendSenderVerificationCode(req.app.locals.env, {
    value: code,
    hash: hashSenderCode(code, req.app.locals.env),
  });
  res.status(202).json({
    success: true,
    message: 'A sender verification code has been sent',
    data: { email },
  });
}

export async function confirmSender(req, res) {
  const config = await confirmSenderVerification(
    hashSenderCode(req.validated.body.code, req.app.locals.env),
  );
  res.status(200).json({
    success: true,
    message: 'Sender email verified',
    data: { configuration: getPublicEmailConfiguration(config, req.app.locals.env) },
  });
}

export async function sendTestEmail(req, res) {
  await testEmailConfiguration(req.app.locals.env, req.user.email);
  res.status(200).json({
    success: true,
    message: `Test email sent to ${req.user.email}`,
    data: {},
  });
}
