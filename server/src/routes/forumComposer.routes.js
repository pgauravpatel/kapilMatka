import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import ForumComposerSettings from '../models/ForumComposerSettings.js';

const router = Router();
const adminOnly = authorizeRole('admin', 'superadmin');
const forumTypes = new Set(['guessing', 'experts']);
const defaults = { ankLimit: 10, jodiLimit: 10, panelLimit: 10 };

function normalizeSettings(input = {}) {
  const settings = {};
  for (const key of Object.keys(defaults)) {
    const value = input[key];
    if (!Number.isInteger(value) || value < 0 || value > 10) {
      throw Object.assign(new Error(`${key.replace('Limit', '')} limit must be a whole number from 0 to 10`), { status: 400, code: 'VALIDATION_ERROR' });
    }
    settings[key] = value;
  }
  return settings;
}

router.get('/:forumType', async (req, res, next) => {
  try {
    if (!forumTypes.has(req.params.forumType)) return next(Object.assign(new Error('Invalid forum type'), { status: 404, code: 'NOT_FOUND' }));
    const settings = await ForumComposerSettings.findOne({ forumType: req.params.forumType }).lean();
    res.json({ success: true, data: { settings: { forumType: req.params.forumType, ...defaults, ...settings } } });
  } catch (error) { next(error); }
});

router.put('/:forumType', authenticate, adminOnly, async (req, res, next) => {
  try {
    if (!forumTypes.has(req.params.forumType)) return next(Object.assign(new Error('Invalid forum type'), { status: 404, code: 'NOT_FOUND' }));
    const settings = normalizeSettings(req.body);
    const saved = await ForumComposerSettings.findOneAndUpdate(
      { forumType: req.params.forumType },
      { $set: { ...settings, forumType: req.params.forumType } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
    res.json({ success: true, data: { settings: saved } });
  } catch (error) { next(error); }
});

export default router;
