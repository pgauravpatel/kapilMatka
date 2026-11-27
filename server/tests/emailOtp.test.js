import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  User: {
    findOne: vi.fn(),
    create: vi.fn(),
    updateOne: vi.fn(),
  },
  EmailOtp: {
    findOne: vi.fn(),
    create: vi.fn(),
    findOneAndUpdate: vi.fn(),
    findOneAndDelete: vi.fn(),
    deleteOne: vi.fn(),
    updateOne: vi.fn(),
  },
  EmailOtpThrottle: {
    findOneAndUpdate: vi.fn(),
    create: vi.fn(),
  },
  hashPassword: vi.fn(),
  sendOtpEmail: vi.fn(),
}));

vi.mock('bcryptjs', () => ({ default: { hash: mocks.hashPassword } }));
vi.mock('../src/models/User.js', () => ({ default: mocks.User }));
vi.mock('../src/models/EmailOtp.js', () => ({ default: mocks.EmailOtp }));
vi.mock('../src/models/EmailOtpThrottle.js', () => ({ default: mocks.EmailOtpThrottle }));
vi.mock('../src/services/email.service.js', () => ({ sendOtpEmail: mocks.sendOtpEmail }));
vi.mock('../src/utils/logger.js', () => ({
  logger: { warn: vi.fn(), error: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

import {
  consumeOtpRateLimit,
  requestPasswordResetOtp,
  requestRegistrationOtp,
  resetPassword,
  verifyPasswordResetOtp,
  verifyRegistrationOtp,
} from '../src/services/emailOtp.service.js';

const env = { JWT_SECRET: 'test-secret-with-at-least-32-characters' };
const registration = {
  username: 'testuser',
  email: 'test@example.com',
  mobile: '1234567890',
  password: 'strong-password',
  retype: 'strong-password',
};

function otpQuery(result) {
  return {
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
    select() {
      return Promise.resolve(result);
    },
  };
}

function allowThrottleRequests() {
  mocks.EmailOtpThrottle.findOneAndUpdate.mockResolvedValue(null);
  mocks.EmailOtpThrottle.create.mockImplementation(async record => record);
}

describe('email OTP flows', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    allowThrottleRequests();
    mocks.User.findOne.mockResolvedValue(null);
    mocks.User.create.mockResolvedValue({
      _id: { toString: () => 'user-id' },
      email: registration.email,
    });
    mocks.User.updateOne.mockResolvedValue({ matchedCount: 1 });
    mocks.EmailOtp.findOne.mockResolvedValue(null);
    mocks.EmailOtp.create.mockImplementation(async record => ({ _id: 'otp-id', ...record }));
    mocks.EmailOtp.deleteOne.mockResolvedValue({ deletedCount: 1 });
    mocks.EmailOtp.updateOne.mockResolvedValue({ matchedCount: 1 });
    mocks.EmailOtp.findOneAndUpdate.mockResolvedValue(null);
    mocks.EmailOtp.findOneAndDelete.mockImplementation(() => otpQuery(null));
    mocks.hashPassword.mockResolvedValue('bcrypt-hash');
    mocks.sendOtpEmail.mockResolvedValue({});
  });

  it('stores only a hashed OTP and a hashed password before registration verification', async () => {
    const result = await requestRegistrationOtp(registration, '127.0.0.1', env);
    const delivery = mocks.sendOtpEmail.mock.calls[0][1];
    const stored = mocks.EmailOtp.create.mock.calls[0][0];

    expect(result.maskedEmail).toBe('te***@example.com');
    expect(delivery.code).toMatch(/^\d{6}$/);
    expect(stored.otpHash).not.toBe(delivery.code);
    expect(stored.passwordHash).toBe('bcrypt-hash');
    expect(mocks.EmailOtp.updateOne).toHaveBeenCalledWith(
      { _id: 'otp-id', otpHash: stored.otpHash },
      { $set: { deliveredAt: expect.any(Date) } },
    );
    expect(mocks.User.create).not.toHaveBeenCalled();
  });

  it('removes a pending registration OTP when email delivery fails', async () => {
    mocks.sendOtpEmail.mockRejectedValue(Object.assign(new Error('Delivery failed'), {
      code: 'EMAIL_DELIVERY_FAILED',
    }));

    await expect(requestRegistrationOtp(registration, '127.0.0.1', env))
      .rejects.toMatchObject({ code: 'EMAIL_DELIVERY_FAILED' });

    expect(mocks.EmailOtp.deleteOne).toHaveBeenCalledWith(expect.objectContaining({
      _id: 'otp-id',
      otpHash: expect.any(String),
    }));
    expect(mocks.EmailOtp.updateOne).not.toHaveBeenCalled();
    expect(mocks.User.create).not.toHaveBeenCalled();
  });

  it('refuses verification if successful SMTP delivery cannot be recorded', async () => {
    mocks.EmailOtp.updateOne.mockResolvedValue({ matchedCount: 0 });

    await expect(requestRegistrationOtp(registration, '127.0.0.1', env))
      .rejects.toMatchObject({ code: 'EMAIL_OTP_STATUS_UPDATE_FAILED', status: 503 });

    expect(mocks.User.create).not.toHaveBeenCalled();
  });

  it('creates a verified account only after consuming the registration OTP', async () => {
    mocks.EmailOtp.findOneAndDelete.mockImplementation(() => otpQuery({
      _id: 'otp-id',
      username: registration.username,
      email: registration.email,
      mobile: registration.mobile,
      passwordHash: 'bcrypt-hash',
    }));

    await verifyRegistrationOtp(registration.email, '001234', '127.0.0.1', env);

    expect(mocks.EmailOtp.findOneAndDelete).toHaveBeenCalledWith(expect.objectContaining({
      email: registration.email,
      purpose: 'REGISTER',
      otpHash: expect.any(String),
      expiresAt: expect.objectContaining({ $gt: expect.any(Date) }),
      attempts: { $lt: 5 },
    }));
    expect(mocks.User.create).toHaveBeenCalledWith(expect.objectContaining({
      emailVerified: true,
      passwordHash: 'bcrypt-hash',
    }));
  });

  it('does not create an account when a consumed OTP is replayed', async () => {
    const savedOtp = {
      _id: 'otp-id',
      username: registration.username,
      email: registration.email,
      mobile: registration.mobile,
      passwordHash: 'bcrypt-hash',
    };
    mocks.EmailOtp.findOneAndDelete
      .mockImplementationOnce(() => otpQuery(savedOtp))
      .mockImplementationOnce(() => otpQuery(null));

    await verifyRegistrationOtp(registration.email, '001234', '127.0.0.1', env);
    await expect(verifyRegistrationOtp(registration.email, '001234', '127.0.0.1', env))
      .rejects.toMatchObject({ code: 'OTP_INVALID' });

    expect(mocks.User.create).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid codes and atomically increments the incorrect-attempt count', async () => {
    await expect(verifyRegistrationOtp(registration.email, '999999', '127.0.0.1', env))
      .rejects.toMatchObject({ code: 'OTP_INVALID', status: 400 });

    expect(mocks.EmailOtp.findOneAndUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        email: registration.email,
        purpose: 'REGISTER',
        attempts: { $lt: 5 },
      }),
      { $inc: { attempts: 1 } },
    );
    expect(mocks.User.create).not.toHaveBeenCalled();
  });

  it('does not disclose whether an email exists in forgot-password requests', async () => {
    await expect(requestPasswordResetOtp('unknown@example.com', '127.0.0.1', env))
      .resolves.toBeUndefined();
    expect(mocks.sendOtpEmail).not.toHaveBeenCalled();
  });

  it('does not retain a reset OTP when delivery fails', async () => {
    mocks.User.findOne.mockResolvedValue({ email: registration.email });
    mocks.sendOtpEmail.mockRejectedValue(Object.assign(new Error('SMTP unavailable'), {
      code: 'EMAIL_SERVICE_DISABLED',
    }));

    await expect(requestPasswordResetOtp(registration.email, '127.0.0.1', env))
      .resolves.toBeUndefined();
    expect(mocks.EmailOtp.deleteOne).toHaveBeenCalled();
  });

  it('returns a one-use reset token only after valid OTP verification', async () => {
    mocks.EmailOtp.findOneAndUpdate.mockResolvedValue({ email: registration.email });

    const resetToken = await verifyPasswordResetOtp(registration.email, '001234', '127.0.0.1', env);
    const update = mocks.EmailOtp.findOneAndUpdate.mock.calls.at(-1);

    expect(resetToken).toMatch(/^[a-f\d]{64}$/);
    expect(update[0]).toEqual(expect.objectContaining({
      email: registration.email,
      purpose: 'FORGOT_PASSWORD',
      otpHash: expect.any(String),
      attempts: { $lt: 5 },
    }));
    expect(update[1].$set.resetTokenHash).not.toBe(resetToken);
  });

  it('consumes a reset token once and stores only the bcrypt password hash', async () => {
    mocks.EmailOtp.findOneAndDelete.mockImplementation(() => otpQuery({ email: registration.email }));

    await resetPassword({
      email: registration.email,
      resetToken: 'a'.repeat(64),
      password: 'new-strong-password',
    }, '127.0.0.1', env);

    expect(mocks.User.updateOne).toHaveBeenCalledWith(
      { email: registration.email },
      { $set: { passwordHash: 'bcrypt-hash' } },
    );
  });

  it('blocks requests when the hashed email or IP rate limit is exceeded', async () => {
    mocks.EmailOtpThrottle.findOneAndUpdate.mockResolvedValueOnce({ count: 6 });

    await expect(consumeOtpRateLimit({
      email: registration.email,
      ip: '127.0.0.1',
      env,
    })).rejects.toMatchObject({ code: 'OTP_RATE_LIMITED', status: 429 });
  });
});
