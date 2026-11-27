import mongoose from 'mongoose';
import Market from '../../models/Market.js';
import MarketChartData from '../../models/MarketChartData.js';
import { validateResult } from './validateResult.js';
import { mergeCloseJodi, mergeOpenJodi } from './mergeJodi.js';

function normalizeResultDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw Object.assign(new Error('Invalid result date'), { status: 400, code: 'INVALID_DATE' });
  date.setUTCHours(0, 0, 0, 0);
  return date;
}

async function resolveMarket(payload) {
  if (payload.marketId) {
    if (!mongoose.isValidObjectId(payload.marketId)) throw Object.assign(new Error('Invalid market ID'), { status: 400, code: 'INVALID_OBJECT_ID' });
    const market = await Market.findById(payload.marketId);
    if (market) return market;
  }
  if (payload.marketSlug) {
    const market = await Market.findOne({ slug: payload.marketSlug.toLowerCase().trim(), isActive: true });
    if (market) return market;
  }
  throw Object.assign(new Error('Market not found'), { status: 404, code: 'MARKET_NOT_FOUND' });
}

async function upsertSuppliedFields(market, resultDate, fields, source, sourceUpdatedAt) {
  const set = { source: source || 'dpboss', sourceUpdatedAt: sourceUpdatedAt ? new Date(sourceUpdatedAt) : new Date() };
  for (const [key, value] of Object.entries(fields)) {
    if (value !== null && value !== undefined) set[key] = value;
  }
  return MarketChartData.findOneAndUpdate(
    { marketId: market._id, resultDate },
    { $set: set, $setOnInsert: { marketId: market._id, resultDate } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
}

export async function syncOpenResult(payload) {
  const market = await resolveMarket(payload);
  const resultDate = normalizeResultDate(payload.resultDate);
  const validated = validateResult(payload);
  if (validated.openResult === null && validated.openPanel === null) throw Object.assign(new Error('Open Result or Open Panel must be supplied'), { status: 400, code: 'VALIDATION_ERROR' });
  const fields = {};
  if (validated.openResult !== null) fields.openResult = validated.openResult;
  if (validated.openPanel !== null) fields.openPanel = validated.openPanel;
  if (validated.jodi !== null) {
    fields.jodi = validated.jodi;
  } else if (validated.openResult !== null) {
    const existing = await MarketChartData.findOne({ marketId: market._id, resultDate }).select('jodi').lean();
    fields.jodi = mergeOpenJodi(existing?.jodi, validated.openResult);
  }
  return upsertSuppliedFields(market, resultDate, fields, payload.source, payload.sourceUpdatedAt);
}

export async function syncCloseResult(payload) {
  const market = await resolveMarket(payload);
  const resultDate = normalizeResultDate(payload.resultDate);
  const validated = validateResult(payload);
  if (validated.closeResult === null && validated.closePanel === null && validated.jodi === null) throw Object.assign(new Error('Close Result, Close Panel, or Jodi must be supplied'), { status: 400, code: 'VALIDATION_ERROR' });
  const fields = {};
  if (validated.closeResult !== null) fields.closeResult = validated.closeResult;
  if (validated.closePanel !== null) fields.closePanel = validated.closePanel;
  if (validated.jodi !== null) {
    fields.jodi = validated.jodi;
  } else {
    const existing = await MarketChartData.findOne({ marketId: market._id, resultDate }).select('jodi openResult').lean();
    const closeDigit = validated.closeResult ?? validated.closePanel?.slice(-1);
    const mergedJodi = mergeCloseJodi(existing?.jodi, existing?.openResult, closeDigit);
    if (mergedJodi !== null) fields.jodi = mergedJodi;
  }
  return upsertSuppliedFields(market, resultDate, fields, payload.source, payload.sourceUpdatedAt);
}

export async function syncResults(payload) {
  if (payload.phase === 'open') return syncOpenResult(payload);
  if (payload.phase === 'close') return syncCloseResult(payload);
  throw Object.assign(new Error('phase must be open or close'), { status: 400, code: 'VALIDATION_ERROR' });
}

export default syncResults;
