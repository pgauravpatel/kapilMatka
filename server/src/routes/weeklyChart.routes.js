import { Router } from 'express';
import { authenticateOptional } from '../middleware/authenticate.js';
import WeeklyChartSnapshot from '../models/WeeklyChartSnapshot.js';

const router = Router();

router.get('/', authenticateOptional, async (_req, res, next) => {
  try {
    res.set('Cache-Control', 'no-store');
    const snapshot = await WeeklyChartSnapshot.findById('latest').lean();
    res.json({
      success: true,
      data: {
        charts: snapshot?.charts || [],
        weekStart: snapshot?.weekStart || null,
        fetchedAt: snapshot?.fetchedAt || null,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;