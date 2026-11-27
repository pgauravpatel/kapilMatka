import { describe, expect, it } from 'vitest';
import request from 'supertest';
import createApp from '../src/app.js';
import EmailOtp from '../src/models/EmailOtp.js';
import EmailOtpThrottle from '../src/models/EmailOtpThrottle.js';

const app = createApp({
  NODE_ENV: 'test',
  CLIENT_URL: 'http://localhost:5173',
  JWT_SECRET: 'test-secret-with-at-least-32-characters',
});

describe('email OTP API validation and access control', () => {
  it('validates registration details before issuing a code', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ username: 'no', email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('requires a valid email address for password recovery', async () => {
    const response = await request(app)
      .post('/api/auth/password/forgot')
      .send({ email: 'not-an-email' });

    expect(response.status).toBe(400);
  });

  it('requires a six-digit code for registration verification', async () => {
    const response = await request(app)
      .post('/api/auth/register/verify')
      .send({ email: 'user@example.com', otp: '123' });

    expect(response.status).toBe(400);
  });

  it('requires authentication before exposing email configuration', async () => {
    const response = await request(app).get('/api/admin/email-configuration');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHORIZED');
  });

  it('defines unique email-purpose and TTL indexes for OTP and rate-limit records', () => {
    const otpIndexes = EmailOtp.schema.indexes();
    const throttleIndexes = EmailOtpThrottle.schema.indexes();

    expect(otpIndexes.some(([keys, options]) =>
      keys.email === 1 && keys.purpose === 1 && options.unique === true)).toBe(true);
    expect(otpIndexes.some(([keys, options]) =>
      keys.expiresAt === 1 && options.expireAfterSeconds === 0)).toBe(true);
    expect(throttleIndexes.some(([keys, options]) =>
      keys.expiresAt === 1 && options.expireAfterSeconds === 0)).toBe(true);
  });
});
