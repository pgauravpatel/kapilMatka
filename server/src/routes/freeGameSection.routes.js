import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import authenticate, { authenticateOptional } from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import validateRequest from '../middleware/validateRequest.js';
import FreeGameSection from '../models/FreeGameSection.js';

const router = Router();
const adminOnly = authorizeRole('admin', 'superadmin');
const requestSchema = body => z.object({
  body,
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});

function isValidDate(value) {
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

const sectionBody = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDate, 'Enter a valid date'),
  title: z.string().trim().min(1).max(80),
  notice: z.string().trim().max(160).default(''),
  label: z.string().trim().min(1).max(80).default('OPEN TO CLOSE'),
  rows: z.array(
    z.array(z.string().trim().min(1).max(6).regex(/^[a-zA-Z0-9]+$/)).min(1).max(20),
  ).max(6),
});

router.get('/', authenticateOptional, async (_req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const sections = await FreeGameSection.find().sort({ displayOrder: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: { sections } });
  } catch (error) {
    next(error);
  }
});

router.get('/manage', authenticate, adminOnly, async (_req, res, next) => {
  try {
    const sections = await FreeGameSection.find().sort({ displayOrder: 1, createdAt: 1 }).lean();
    res.json({ success: true, data: { sections } });
  } catch (error) {
    next(error);
  }
});

router.post('/', authenticate, adminOnly, validateRequest(requestSchema(sectionBody)), async (req, res, next) => {
  try {
    const lastSection = await FreeGameSection.findOne().sort({ displayOrder: -1 }).select('displayOrder').lean();
    const section = await FreeGameSection.create({
      ...req.validated.body,
      displayOrder: (lastSection?.displayOrder ?? -1) + 1,
    });
    res.status(201).json({ success: true, data: { section } });
  } catch (error) {
    next(error);
  }
});

router.patch('/:id', authenticate, adminOnly, validateRequest(requestSchema(sectionBody)), async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Game section not found' });
    }
    const section = await FreeGameSection.findByIdAndUpdate(
      req.params.id,
      { $set: req.validated.body },
      { new: true, runValidators: true },
    ).lean();
    if (!section) return res.status(404).json({ success: false, message: 'Game section not found' });
    return res.json({ success: true, data: { section } });
  } catch (error) {
    return next(error);
  }
});

router.delete('/:id', authenticate, adminOnly, async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(404).json({ success: false, message: 'Game section not found' });
    }
    const section = await FreeGameSection.findByIdAndDelete(req.params.id);
    if (!section) return res.status(404).json({ success: false, message: 'Game section not found' });
    return res.json({ success: true, data: { section } });
  } catch (error) {
    return next(error);
  }
});

export default router;