import Market from '../models/Market.js';
import MarketChartData from '../models/MarketChartData.js';

export const chartService={status:'Phase 2 foundation only'};

export async function getMarketChart(marketSlug, query = {}) {
  const market = await Market.findOne({ slug: marketSlug.toLowerCase().trim(), isActive: true }).lean();
  if (!market) throw Object.assign(new Error('Market not found'), { status: 404, code: 'MARKET_NOT_FOUND' });

  const displayMode = query.displayMode || 'both';
  if (!['jodi', 'both'].includes(displayMode)) throw Object.assign(new Error('displayMode must be jodi or both'), { status: 400, code: 'VALIDATION_ERROR' });

  // Chart imports may store marketId/resultDate as JSON strings instead of
  // MongoDB ObjectId/Date values. Use the native collection to match both
  // representations without Mongoose casting the filter back to ObjectId.
  const marketId = market._id.toString();
  const filter = { marketId: { $in: [market._id, marketId] } };
  if (query.range !== 'all' || query.startDate || query.endDate) {
    let end = query.endDate ? new Date(query.endDate) : new Date();
    let start = query.startDate ? new Date(query.startDate) : null;
    if (!start) {
      const range = query.range === '7' ? 7 : query.range === '90' ? 90 : 30;
      start = new Date(end);
      start.setUTCDate(start.getUTCDate() - range + 1);
    }
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
      throw Object.assign(new Error('Invalid chart date range'), { status: 400, code: 'INVALID_DATE_RANGE' });
    }
    start.setUTCHours(0, 0, 0, 0);
    end.setUTCHours(23, 59, 59, 999);
    filter.$or = [
      { resultDate: { $gte: start, $lte: end } },
      { resultDate: { $gte: start.toISOString(), $lte: end.toISOString() } },
    ];
  }

  const projection = {
    _id: 0,
    resultDate: 1,
    openResult: 1,
    closeResult: 1,
    jodi: 1,
    openPanel: 1,
    closePanel: 1,
  };
  let records;
  if (query.limit) {
    const [dateRecords, stringDateRecords] = await Promise.all([
      MarketChartData.collection.find({ ...filter, resultDate: { $type: 'date' } }, { projection })
      .sort({ resultDate: -1 })
      .limit(query.limit)
      .toArray(),
      MarketChartData.collection.find({ ...filter, resultDate: { $type: 'string' } }, { projection })
      .sort({ resultDate: -1 })
      .limit(query.limit)
      .toArray(),
    ]);
    records = [...dateRecords, ...stringDateRecords]
      .sort((a, b) => new Date(b.resultDate) - new Date(a.resultDate))
      .slice(0, query.limit);
  } else {
    records = await MarketChartData.collection.find(filter, { projection }).toArray();
    records.sort((a, b) => new Date(b.resultDate) - new Date(a.resultDate));
  }

  const rows = records.map(record => displayMode === 'jodi'
    ? { date: new Date(record.resultDate), jodi: record.jodi }
    : { date: new Date(record.resultDate), openResult: record.openResult, closeResult: record.closeResult, jodi: record.jodi, openPanel: record.openPanel, closePanel: record.closePanel });

  return { market, displayMode, rows };
}

export default { getMarketChart };
