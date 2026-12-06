import { Router } from 'express';
import { z } from 'zod';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import validateRequest from '../middleware/validateRequest.js';
import { getSocialContacts, updateSocialContacts } from '../controllers/socialContact.controller.js';

const router = Router();
const requestSchema = body => z.object({
  body,
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

function isTelegramChannelUrl(value) {
  if (!value) return true;
  try {
    const url = new URL(value);
    return url.protocol === 'https:'
      && ['t.me', 'telegram.me'].includes(url.hostname.toLowerCase())
      && url.pathname.length > 1
      && !url.username
      && !url.password;
  } catch {
    return false;
  }
}

const socialContactsSchema = requestSchema(z.object({
  whatsappNumber: z.string().trim().max(20).refine(value => {
    if (!value) return true;
    const digits = value.replace(/\D/g, '');
    return /^\+?[\d\s()-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
  }, 'Enter a WhatsApp number with country code'),
  telegramChannelUrl: z.string().trim().max(500).refine(isTelegramChannelUrl, 'Enter a valid HTTPS Telegram channel link'),
}));

router.get('/', getSocialContacts);
router.put('/', authenticate, authorizeRole('superadmin'), validateRequest(socialContactsSchema), updateSocialContacts);

export default router;