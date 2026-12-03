import { Router } from 'express';
import { z } from 'zod';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import validateRequest from '../middleware/validateRequest.js';
import {
  confirmSender,
  getEmailConfiguration,
  sendSenderVerification,
  sendTestEmail,
  updateEmailConfiguration,
  verifySmtp,
} from '../controllers/emailConfiguration.controller.js';

const router = Router();
const requestSchema = body => z.object({
  body,
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});
const configSchema = requestSchema(z.object({
  provider: z.literal('gmail'),
  senderName: z.string().trim().min(1).max(100),
  senderEmail: z.string().trim().email().max(150),
  smtpUsername: z.string().trim().email().max(150).optional().default(''),
  smtpPassword: z.string().max(256).optional().default(''),
  smtpHost: z.string().trim().min(1).max(253).optional().default('smtp.gmail.com'),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional().default(465),
  enabled: z.boolean(),
}));
const senderCodeSchema = requestSchema(z.object({
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
}));

router.use(authenticate, authorizeRole('superadmin'));
router.get('/', getEmailConfiguration);
router.put('/', validateRequest(configSchema), updateEmailConfiguration);
router.post('/test', sendTestEmail);
router.post('/verify-smtp', verifySmtp);
router.post('/verify-sender', sendSenderVerification);
router.post('/verify-sender/confirm', validateRequest(senderCodeSchema), confirmSender);

export default router;
