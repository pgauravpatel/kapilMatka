import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import {
  requestRegistrationOtp,
  verifyRegistrationOtp,
} from './emailOtp.service.js';

function publicUser(user) {
  return {
    id: user._id.toString(),
    username: user.username,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    expertsForumPostingEnabled: user.expertsForumPostingEnabled,
    marketId: user.marketId?.toString() || null,
    status: user.status,
    pointsBalance: user.pointsBalance,
    avatar: user.avatar || '',
  };
}

function issueToken(user, env) {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN || '7d' },
  );
}

export async function registerUser(body, env, ip) {
  return requestRegistrationOtp(body, ip, env);
}

export async function verifyRegistration(body, env, ip) {
  const user = await verifyRegistrationOtp(body.email, body.otp, ip, env);
  return { user: publicUser(user), token: issueToken(user, env) };
}

export async function loginUser(body, env) {
  const username = body.username.trim();
  const user = await User.findOne({ username }).select('+passwordHash');
  if (!user || user.status !== 'active' || user.emailVerified === false ||
    !(await bcrypt.compare(body.password, user.passwordHash))) {
    throw Object.assign(new Error('Invalid username or password'), {
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }
  return { user: publicUser(user), token: issueToken(user, env) };
}

export async function getCurrentUser(user) {
  return publicUser(user);
}

export const authService = {
  registerUser,
  verifyRegistration,
  loginUser,
  getCurrentUser,
};
