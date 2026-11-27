import bcrypt from 'bcryptjs';
import { createHmac, randomInt, randomBytes } from 'node:crypto';
import EmailOtp from '../models/EmailOtp.js';
import EmailOtpThrottle from '../models/EmailOtpThrottle.js';
import User from '../models/User.js';
import { sendOtpEmail } from './email.service.js';
import { logger } from '../utils/logger.js';

const OTP_LIFETIME_MS = 5 * 60_000;
const RESEND_COOLDOWN_MS = 60_000;
const RATE_WINDOW_MS = 15 * 60_000;
const RATE_LIMIT = 20;

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function hashValue(value, secret) {
  return createHmac('sha256', secret).update(value).digest('hex');
}

function otpHash(code, purpose, env) {
  return hashValue(`${purpose}:${code}`, env.JWT_SECRET);
}

function throttleKey(scope, value, env) {
  return hashValue(`${scope}:${value}`, env.JWT_SECRET);
}

export function maskEmail(email) {
  const [name, domain] = email.split('@');
  if (!name || !domain) return '***';
  const maskedName = name.length === 1 ? '*' : `${name.slice(0, 2)}***`;
  return `${maskedName}@${domain}`;
}

export async function consumeOtpRateLimit({ email, ip, env }) {
  const now = new Date();
  const cutoff = new Date(now.getTime() - RATE_WINDOW_MS);
  for (const [scope, value] of [['email', email], ['ip', ip || 'unknown']]) {
    const key = throttleKey(scope, value, env);
    let record = await EmailOtpThrottle.findOneAndUpdate(
      { key, windowStartedAt: { $gt: cutoff } },
      { $inc: { count: 1 } },
      { new: true },
    );
    if (!record) {
      record = await EmailOtpThrottle.findOneAndUpdate(
        { key, windowStartedAt: { $lte: cutoff } },
        { $set: { count: 1, windowStartedAt: now, expiresAt: new Date(now.getTime() + RATE_WINDOW_MS) } },
        { new: true },
      );
    }
    if (!record) {
      try {
        record = await EmailOtpThrottle.create({
          key,
          count: 1,
          windowStartedAt: now,
          expiresAt: new Date(now.getTime() + RATE_WINDOW_MS),
        });
      } catch (error) {
        if (error?.code !== 11000) throw error;
        record = await EmailOtpThrottle.findOneAndUpdate(
          { key, windowStartedAt: { $gt: cutoff } },
          { $inc: { count: 1 } },
          { new: true },
        );
      }
    }
    if (!record || record.count > RATE_LIMIT) {
      throw Object.assign(new Error('Too many requests. Try again later.'), {
        status: 429,
        code: 'OTP_RATE_LIMITED',
      });
    }
  }
}

function cooldownError() {
  return Object.assign(new Error('Wait 60 seconds before requesting another code'), {
    status: 429,
    code: 'OTP_RESEND_COOLDOWN',
  });
}

async function storeOtp({ email, purpose, env, registration, resend }) {
  const now = new Date();
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  const codeHash = otpHash(code, purpose, env);
  const set = {
    otpHash: codeHash,
    expiresAt: new Date(now.getTime() + OTP_LIFETIME_MS),
    lastSentAt: now,
    attempts: 0,
    verifiedAt: null,
    deliveredAt: null,
  };
  if (registration) Object.assign(set, registration);

  let otp;
  const existing = await EmailOtp.findOne({ email, purpose });
  if (existing) {
    otp = await EmailOtp.findOneAndUpdate({
      _id: existing._id,
      $or: [
        { lastSentAt: { $lte: new Date(now.getTime() - RESEND_COOLDOWN_MS) } },
        { expiresAt: { $lte: now } },
      ],
    }, {
      $set: set,
      $unset: { resetTokenHash: 1 },
    }, { new: true });
    if (!otp) throw cooldownError();
  } else {
    if (resend) throw Object.assign(new Error('Verification code is invalid or expired'), {
      status: 400,
      code: 'OTP_INVALID',
    });
    try {
      otp = await EmailOtp.create({ email, purpose, ...set });
    } catch (error) {
      if (error?.code === 11000) throw cooldownError();
      throw error;
    }
  }

  try {
    await sendOtpEmail(env, { to: email, code, purpose });
  } catch (error) {
    await EmailOtp.deleteOne({ _id: otp._id, otpHash: codeHash });
    throw error;
  }
  try {
    const deliveryState = await EmailOtp.updateOne(
      { _id: otp._id, otpHash: codeHash },
      { $set: { deliveredAt: new Date() } },
    );
    if (deliveryState.matchedCount !== 1) {
      throw new Error('Pending OTP record changed before delivery state was saved');
    }
  } catch (error) {
    logger.error('Could not persist OTP delivery state', { code: error.code });
    throw Object.assign(new Error('Could not safely finalize email verification'), {
      status: 503,
      code: 'EMAIL_OTP_STATUS_UPDATE_FAILED',
    });
  }
}

function duplicateAccountError() {
  return Object.assign(new Error('Username, mobile, or email is already registered'), {
    status: 409,
    code: 'DUPLICATE_ACCOUNT',
  });
}

export async function requestRegistrationOtp(body, ip, env) {
  const username = body.username.trim();
  const email = normalizeEmail(body.email);
  const mobile = body.mobile.trim();
  await consumeOtpRateLimit({ email, ip, env });
  if (await User.findOne({ $or: [{ username }, { email }, { mobile }] })) {
    throw duplicateAccountError();
  }
  const passwordHash = await bcrypt.hash(body.password, 12);
  await storeOtp({
    email,
    purpose: 'REGISTER',
    env,
    registration: { username, mobile, passwordHash },
  });
  return { maskedEmail: maskEmail(email), resendAfterSeconds: 60 };
}

export async function resendRegistrationOtp(emailInput, ip, env) {
  const email = normalizeEmail(emailInput);
  await consumeOtpRateLimit({ email, ip, env });
  const existing = await EmailOtp.findOne({ email, purpose: 'REGISTER' }).select('+passwordHash');
  if (!existing) {
    throw Object.assign(new Error('Verification code is invalid or expired'), {
      status: 400,
      code: 'OTP_INVALID',
    });
  }
  await storeOtp({ email, purpose: 'REGISTER', env, resend: true });
  return { maskedEmail: maskEmail(email), resendAfterSeconds: 60 };
}

async function recordIncorrectOtp(email, purpose) {
  const now = new Date();
  await EmailOtp.findOneAndUpdate({
    email,
    purpose,
    expiresAt: { $gt: now },
    deliveredAt: { $ne: null },
    attempts: { $lt: 5 },
  }, { $inc: { attempts: 1 } });
  throw Object.assign(new Error('Verification code is invalid or expired'), {
    status: 400,
    code: 'OTP_INVALID',
  });
}

export async function verifyRegistrationOtp(emailInput, code, ip, env) {
  const email = normalizeEmail(emailInput);
  await consumeOtpRateLimit({ email, ip, env });
  const hash = otpHash(code, 'REGISTER', env);
  const otp = await EmailOtp.findOneAndDelete({
    email,
    purpose: 'REGISTER',
    otpHash: hash,
    expiresAt: { $gt: new Date() },
    deliveredAt: { $ne: null },
    attempts: { $lt: 5 },
  }).select('+passwordHash');
  if (!otp) return recordIncorrectOtp(email, 'REGISTER');

  try {
    const user = await User.create({
      username: otp.username,
      email: otp.email,
      mobile: otp.mobile,
      passwordHash: otp.passwordHash,
      emailVerified: true,
      role: 'user',
      expertsForumPostingEnabled: false,
      status: 'active',
    });
    return user;
  } catch (error) {
    if (error?.code === 11000) throw duplicateAccountError();
    throw error;
  }
}

export async function requestPasswordResetOtp(emailInput, ip, env) {
  const email = normalizeEmail(emailInput);
  await consumeOtpRateLimit({ email, ip, env });
  const user = await User.findOne({ email, status: 'active' });
  if (user) {
    try {
      await storeOtp({ email, purpose: 'FORGOT_PASSWORD', env });
    } catch (error) {
      if (error.code === 'OTP_RESEND_COOLDOWN') return;
      if (!String(error.code || '').startsWith('EMAIL_') &&
        error.code !== 'SENDER_NOT_VERIFIED' &&
        error.code !== 'SMTP_NOT_VERIFIED') throw error;
      logger.warn('Password reset email could not be sent', { code: error.code });
    }
  }
}

export async function resendPasswordResetOtp(emailInput, ip, env) {
  const email = normalizeEmail(emailInput);
  await consumeOtpRateLimit({ email, ip, env });
  const [user, existing] = await Promise.all([
    User.findOne({ email, status: 'active' }),
    EmailOtp.findOne({ email, purpose: 'FORGOT_PASSWORD' }),
  ]);
  if (user) {
    try {
      await storeOtp({
        email,
        purpose: 'FORGOT_PASSWORD',
        env,
        resend: Boolean(existing),
      });
    } catch (error) {
      if (error.code === 'OTP_RESEND_COOLDOWN') return;
      if (!String(error.code || '').startsWith('EMAIL_') &&
        error.code !== 'SENDER_NOT_VERIFIED' &&
        error.code !== 'SMTP_NOT_VERIFIED') throw error;
      logger.warn('Password reset email could not be sent', { code: error.code });
    }
  }
}

export async function verifyPasswordResetOtp(emailInput, code, ip, env) {
  const email = normalizeEmail(emailInput);
  await consumeOtpRateLimit({ email, ip, env });
  const hash = otpHash(code, 'FORGOT_PASSWORD', env);
  const resetToken = randomBytes(32).toString('hex');
  const otp = await EmailOtp.findOneAndUpdate({
    email,
    purpose: 'FORGOT_PASSWORD',
    otpHash: hash,
    expiresAt: { $gt: new Date() },
    deliveredAt: { $ne: null },
    attempts: { $lt: 5 },
  }, {
    $set: {
      verifiedAt: new Date(),
      resetTokenHash: hashValue(`RESET:${resetToken}`, env.JWT_SECRET),
    },
    $unset: { otpHash: 1 },
  }, { new: true });
  if (!otp) return recordIncorrectOtp(email, 'FORGOT_PASSWORD');
  return resetToken;
}

export async function resetPassword({ email: emailInput, resetToken, password }, ip, env) {
  const email = normalizeEmail(emailInput);
  await consumeOtpRateLimit({ email, ip, env });
  const resetTokenHash = hashValue(`RESET:${resetToken}`, env.JWT_SECRET);
  const otp = await EmailOtp.findOneAndDelete({
    email,
    purpose: 'FORGOT_PASSWORD',
    resetTokenHash,
    verifiedAt: { $ne: null },
    expiresAt: { $gt: new Date() },
  });
  if (!otp) {
    throw Object.assign(new Error('Password reset request is invalid or expired'), {
      status: 400,
      code: 'PASSWORD_RESET_INVALID',
    });
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const updated = await User.updateOne({ email }, { $set: { passwordHash } });
  if (!updated.matchedCount) {
    throw Object.assign(new Error('Password reset request is invalid or expired'), {
      status: 400,
      code: 'PASSWORD_RESET_INVALID',
    });
  }
}
