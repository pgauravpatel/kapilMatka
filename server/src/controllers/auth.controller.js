import {
  registerUser,
  verifyRegistration,
  loginUser,
  getCurrentUser,
} from '../services/auth.service.js';
import {
  requestPasswordResetOtp,
  resendPasswordResetOtp,
  resendRegistrationOtp,
  resetPassword,
  verifyPasswordResetOtp,
} from '../services/emailOtp.service.js';


function setAuthCookie(res, token, env) {
  const isProduction = env.NODE_ENV === 'production';

  res.cookie('authToken', token, {
    httpOnly: true,
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export async function register(req, res) {
  const result = await registerUser(req.validated.body, req.app.locals.env, req.ip);
  res.status(202).json({
    success: true,
    message: 'A verification code has been sent to your email',
    data: result,
  });
}

export async function verifyRegistrationCode(req, res) {
  const result = await verifyRegistration(req.validated.body, req.app.locals.env, req.ip);
  setAuthCookie(res, result.token, req.app.locals.env);
  res.status(201).json({
    success: true,
    message: 'Registration successful',
    data: { user: result.user, token: result.token },
  });
}

export async function resendRegistrationCode(req, res) {
  const result = await resendRegistrationOtp(
    req.validated.body.email,
    req.ip,
    req.app.locals.env,
  );
  res.status(200).json({
    success: true,
    message: 'A new verification code has been sent',
    data: result,
  });
}

export async function login(req, res) {
  const result = await loginUser(req.validated.body, req.app.locals.env);
  setAuthCookie(res, result.token, req.app.locals.env);
  res.status(200).json({
    success: true,
    message: 'Login successful',
    data: { user: result.user, token: result.token },
  });
}

export async function forgotPassword(req, res) {
  try {
    await requestPasswordResetOtp(req.validated.body.email, req.ip, req.app.locals.env);
  } catch (error) {
    if (error.code !== 'OTP_RATE_LIMITED') throw error;
  }
  res.status(202).json({
    success: true,
    message: 'If an active account exists for that email, a verification code has been sent',
    data: {},
  });
}

export async function resendPasswordResetCode(req, res) {
  try {
    await resendPasswordResetOtp(req.validated.body.email, req.ip, req.app.locals.env);
  } catch (error) {
    if (error.code !== 'OTP_RATE_LIMITED') throw error;
  }
  res.status(202).json({
    success: true,
    message: 'If an active account exists for that email, a verification code has been sent',
    data: {},
  });
}

export async function verifyPasswordResetCode(req, res) {
  let resetToken;
  try {
    resetToken = await verifyPasswordResetOtp(
      req.validated.body.email,
      req.validated.body.otp,
      req.ip,
      req.app.locals.env,
    );
  } catch (error) {
    if (error.code === 'OTP_RATE_LIMITED') {
      throw Object.assign(new Error('Verification code is invalid or expired'), {
        status: 400,
        code: 'OTP_INVALID',
      });
    }
    throw error;
  }
  res.status(200).json({ success: true, message: 'Code verified', data: { resetToken } });
}

export async function setNewPassword(req, res) {
  try {
    await resetPassword(req.validated.body, req.ip, req.app.locals.env);
  } catch (error) {
    if (error.code === 'OTP_RATE_LIMITED') {
      throw Object.assign(new Error('Password reset request is invalid or expired'), {
        status: 400,
        code: 'PASSWORD_RESET_INVALID',
      });
    }
    throw error;
  }
  res.status(200).json({ success: true, message: 'Password reset successful', data: {} });
}

export async function me(req, res) {
  const user = await getCurrentUser(req.user);
  res.status(200).json({ success: true, data: { user } });
}

export async function updateAvatar(req, res) {
  req.user.avatar = req.validated.body.avatar || '';
  await req.user.save();
  const user = await getCurrentUser(req.user);
  res.status(200).json({ success: true, message: 'Profile photo updated', data: { user } });
}

export async function logout(req, res) {
  const isProduction =
    req.app.locals.env.NODE_ENV === 'production';

  res.clearCookie('authToken', {
    httpOnly: true,
    sameSite: isProduction ? 'none' : 'lax',
    secure: isProduction,
    path: '/',
  });

  res.set('Cache-Control', 'no-store');

  return res.status(200).json({
    success: true,
    message: 'Logged out successfully',
    data: {},
  });
}
