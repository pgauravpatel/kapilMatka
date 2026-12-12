import { Router } from 'express';
import { z } from 'zod';
import validateRequest from '../middleware/validateRequest.js';
import authenticate from '../middleware/authenticate.js';
import {
  forgotPassword,
  login,
  logout,
  me,
  register,
  resendPasswordResetCode,
  resendRegistrationCode,
  setNewPassword,
  updateAvatar,
  verifyPasswordResetCode,
  verifyRegistrationCode,
} from '../controllers/auth.controller.js';
import { avatarSchema } from '../validators/avatar.validators.js';

const router = Router();
const requestSchema = body => z.object({
  body,
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});
const emailSchema = z.string().trim().email().max(150);
const otpSchema = z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code');
const registerSchema = requestSchema(z.object({
  username: z.string().trim().min(3).max(30),
  mobile: z.string().trim().regex(/^\+?[0-9]{10,15}$/, 'Enter a valid mobile number'),
  email: emailSchema,
  password: z.string().min(8).max(72),
  retype: z.string().min(8).max(72),
}).refine(value => value.password === value.retype, {
  message: 'Passwords do not match',
  path: ['retype'],
}));
const emailBodySchema = requestSchema(z.object({ email: emailSchema }));
const otpBodySchema = requestSchema(z.object({ email: emailSchema, otp: otpSchema }));
const loginSchema = requestSchema(z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
}));
const resetPasswordSchema = requestSchema(z.object({
  email: emailSchema,
  resetToken: z.string().length(64),
  password: z.string().min(8).max(72),
  retype: z.string().min(8).max(72),
}).refine(value => value.password === value.retype, {
  message: 'Passwords do not match',
  path: ['retype'],
}));

router.post('/register', validateRequest(registerSchema), register);
router.post('/register/verify', validateRequest(otpBodySchema), verifyRegistrationCode);
router.post('/register/resend', validateRequest(emailBodySchema), resendRegistrationCode);
router.post('/login', validateRequest(loginSchema), login);
router.post('/password/forgot', validateRequest(emailBodySchema), forgotPassword);
router.post('/password/forgot/verify', validateRequest(otpBodySchema), verifyPasswordResetCode);
router.post('/password/forgot/resend', validateRequest(emailBodySchema), resendPasswordResetCode);
router.post('/password/reset', validateRequest(resetPasswordSchema), setNewPassword);
router.get('/me', authenticate, me);
router.patch('/me/avatar', authenticate, validateRequest(avatarSchema), updateAvatar);
router.post('/logout', logout);

export default router;
