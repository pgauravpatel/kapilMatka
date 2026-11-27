import { Router } from 'express';
import authenticate from '../middleware/authenticate.js';
import authorizeRole from '../middleware/authorizeRole.js';
import Market from '../models/Market.js';
import MarketChartData from '../models/MarketChartData.js';
import { syncResults } from '../integrations/dpboss/syncResults.js';

const router = Router();

async function getAssignedMarket(user) {
  if (!user.marketId) {
    throw Object.assign(new Error('No market is assigned to this account'), { status: 403, code: 'MARKET_NOT_ASSIGNED' });
  }
  const market = await Market.findOne({
    _id: user.marketId,
    ownerUserId: user._id,
    isActive: true,
  });
  if (!market) {
    throw Object.assign(new Error('The assigned market is unavailable'), { status: 403, code: 'MARKET_NOT_ASSIGNED' });
  }
  return market;
}

export async function publishMarketOwnerResult(user, body) {
  const market = await getAssignedMarket(user);
  return syncResults({
    ...body,
    marketId: market._id.toString(),
    marketSlug: undefined,
    source: 'market-owner',
    sourceUpdatedAt: new Date(),
  });
}

router.use(authenticate, authorizeRole('marketOwner'));

router.get('/market', async (req, res, next) => {
  try {
    const market = await getAssignedMarket(req.user);
    const results = await MarketChartData.find({ marketId: market._id })
      .sort({ resultDate: -1 })
      .limit(30)
      .lean();
    res.json({ success: true, data: { market, results } });
  } catch (error) {
    next(error);
  }
});

router.post('/results', async (req, res, next) => {
  try {
    const record = await publishMarketOwnerResult(req.user, req.body || {});
    res.status(200).json({ success: true, message: 'Result published', data: { record } });
  } catch (error) {
    next(error);
  }
});

export default router;
