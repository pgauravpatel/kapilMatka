import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  findOne: vi.fn(),
  compare: vi.fn(),
}));

vi.mock('bcryptjs', () => ({
  default: {
    hash: vi.fn(),
    compare: mocks.compare,
  },
}));
vi.mock('../src/models/User.js', () => ({
  default: { findOne: mocks.findOne },
}));
vi.mock('../src/services/emailOtp.service.js', () => ({
  requestRegistrationOtp: vi.fn(),
  verifyRegistrationOtp: vi.fn(),
}));

import { loginUser } from '../src/services/auth.service.js';

const env = {
  JWT_SECRET: 'test-secret-with-at-least-32-characters',
  JWT_EXPIRES_IN: '7d',
};

function findUser(user) {
  mocks.findOne.mockReturnValue({
    select: vi.fn().mockResolvedValue(user),
  });
}

describe('email verification login checks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects unverified accounts with the same invalid-credentials response', async () => {
    findUser({
      _id: { toString: () => 'user-id' },
      status: 'active',
      emailVerified: false,
      passwordHash: 'stored-hash',
    });

    await expect(loginUser({ username: 'testuser', password: 'password' }, env))
      .rejects.toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' });
    expect(mocks.compare).not.toHaveBeenCalled();
  });

  it('preserves login for verified accounts', async () => {
    findUser({
      _id: { toString: () => 'user-id' },
      username: 'testuser',
      email: 'test@example.com',
      mobile: '1234567890',
      role: 'user',
      status: 'active',
      emailVerified: true,
      expertsForumPostingEnabled: false,
      marketId: null,
      pointsBalance: 0,
      passwordHash: 'stored-hash',
    });
    mocks.compare.mockResolvedValue(true);

    const result = await loginUser({ username: 'testuser', password: 'password' }, env);

    expect(result.user.email).toBe('test@example.com');
    expect(result.token).toEqual(expect.any(String));
  });
});
