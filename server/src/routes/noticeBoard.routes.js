import { Router } from 'express';
import { z } from 'zod';
import authenticate from '../middleware/authenticate.js';
import { authenticateOptional } from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import validateRequest from '../middleware/validateRequest.js';
import NoticeBoardSettings, { DEFAULT_NOTICE_BOARD } from '../models/NoticeBoardSettings.js';

const router = Router();
const requestSchema = body => z.object({
  body,
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

const updateSchema = requestSchema(z.object({
  content: z.string().trim().min(1).max(4000),
  footerText: z.string().trim().max(200),
  phoneNumber: z.string().trim().min(7).max(20).refine(value => {
    const digits = value.replace(/\D/g, '');
    return /^\+?[\d\s()-]+$/.test(value) && digits.length >= 7 && digits.length <= 15;
  }, 'Enter a valid phone number with country code'),
}));

router.get('/', authenticateOptional, async (_req, res, next) => {
  try {
    const settings = await NoticeBoardSettings.findById('primary').lean();
    res.json({
      success: true,
      data: { noticeBoard: settings || { _id: 'primary', ...DEFAULT_NOTICE_BOARD } },
    });
  } catch (error) {
    next(error);
  }
});

router.put('/', authenticate, authorizeRole('admin', 'superadmin'), validateRequest(updateSchema), async (req, res, next) => {
  try {
    const settings = await NoticeBoardSettings.findByIdAndUpdate('primary', {
      ...req.validated.body,
      phoneNumber: req.validated.body.phoneNumber.replace(/\D/g, ''),
    }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
    res.json({ success: true, message: 'Notice Board saved', data: { noticeBoard: settings } });
  } catch (error) {
    next(error);
  }
});

export default router;