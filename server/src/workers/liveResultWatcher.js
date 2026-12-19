import axios from 'axios';
import Market from '../models/Market.js';
import MarketChartData from '../models/MarketChartData.js';
import LiveResultSnapshot from '../models/LiveResultSnapshot.js';
import { parseLiveResults } from '../integrations/dpboss/parseLiveResults.js';
import { filterConfiguredMarketEntries } from '../integrations/dpboss/filterConfiguredMarketEntries.js';
import { DPBOSS_SOURCE_URL } from '../integrations/dpboss/source.js';
import { mergeCloseJodi, mergeOpenJodi } from '../integrations/dpboss/mergeJodi.js';
import { logger } from '../utils/logger.js';

let currentRefresh = null;

function normalizeMarketKey(value) {
  return String(value || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function parseDeclaredResult(value) {
  const result = String(value || '').trim();
  if (!result || /loading|pending|closed|\*/i.test(result)) return null;

  const openOnly = result.match(/^(\d{3})\s*[-–]\s*(\d)$/);
  if (openOnly) {
    return {
      openPanel: openOnly[1],
      openResult: openOnly[2],
      jodi: openOnly[2],
      closePanel: null,
      closeResult: null,
    };
  }

  const complete = result.match(/^(\d{3})\s*[-–]\s*(\d{2})\s*[-–]\s*(\d{3})$/);
  if (!complete) return null;
  return {
    openPanel: complete[1],
    openResult: complete[1].slice(-1),
    jodi: complete[2],
    closePanel: complete[3],
    closeResult: complete[2].slice(-1),
  };
}

function indiaTodayUtcMidnight(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return new Date(Date.UTC(Number(dateParts.year), Number(dateParts.month) - 1, Number(dateParts.day)));
}

function isSameCompleteResult(a, b) {
  if (!a || !b) return false;
  return Boolean(
    a.openPanel && b.openPanel && a.openPanel === b.openPanel
    && a.jodi && b.jodi && a.jodi === b.jodi
    && a.closePanel && b.closePanel && a.closePanel === b.closePanel,
  );
}

async function findPreviousResult(marketId, resultDate) {
  return MarketChartData.findOne(
    { marketId, resultDate: { $lt: resultDate } },
    null,
    { sort: { resultDate: -1 } },
  )
    .select('openPanel jodi closePanel')
    .lean();
}

export async function saveDeclaredResults(entries, fetchedAt) {
  const markets = await Market.find({ isActive: true }).select('_id name slug').lean();
  const marketsByKey = new Map();
  for (const market of markets) {
    marketsByKey.set(normalizeMarketKey(market.name), market);
    marketsByKey.set(normalizeMarketKey(market.slug), market);
  }

  const resultDate = indiaTodayUtcMidnight(fetchedAt);
  let savedCount = 0;
  for (const entry of entries) {
    const fields = parseDeclaredResult(entry.result);
    const market = marketsByKey.get(normalizeMarketKey(entry.name)) || marketsByKey.get(entry.key);
    if (!market || !fields) continue;

    const existing = await MarketChartData.findOne({ marketId: market._id, resultDate })
      .select('jodi openPanel openResult closeResult closePanel source')
      .lean();

    if (existing?.source === 'market-owner') {
      if (fields.jodi !== null) {
        const closeDigit = existing.closeResult || existing.closePanel?.slice(-1);
        const manualJodi = closeDigit
          ? mergeCloseJodi(existing.jodi, existing.openResult, closeDigit)
          : mergeOpenJodi(existing.jodi, existing.openResult);
        if (manualJodi !== null && manualJodi !== existing.jodi) {
          await MarketChartData.findOneAndUpdate(
            { marketId: market._id, resultDate, source: 'market-owner', jodi: existing.jodi },
            { $set: { jodi: manualJodi } },
            { new: true, runValidators: true },
          );
        }
      }
      continue;
    }

    // Do not copy the previous day's complete result into today before today's result is declared.
    if (!existing && fields.closePanel !== null) {
      const previous = await findPreviousResult(market._id, resultDate);
      if (isSameCompleteResult(fields, previous)) continue;
    }

    const set = { source: 'dpboss-live', sourceUpdatedAt: fetchedAt };
    for (const [field, value] of Object.entries(fields)) {
      if (field === 'jodi') continue;
      if (value !== null) set[field] = value;
    }

    if (fields.closePanel === null) {
      let shouldClearStaleClose = !existing || existing.source !== 'dpboss-live';
      if (!shouldClearStaleClose && (existing.closePanel || existing.closeResult)) {
        const previous = await findPreviousResult(market._id, resultDate);
        shouldClearStaleClose = isSameCompleteResult(existing, previous);
      }
      if (shouldClearStaleClose) {
        set.closeResult = null;
        set.closePanel = null;
        set.jodi = fields.openResult;
      } else {
        const mergedJodi = mergeOpenJodi(existing.jodi, fields.openResult);
        if (mergedJodi !== null) set.jodi = mergedJodi;
      }
    } else if (fields.jodi !== null) {
      const mergedJodi = mergeCloseJodi(
        existing?.jodi,
        fields.openResult || existing?.openResult,
        fields.closeResult,
        fields.jodi,
      );
      if (mergedJodi !== null) set.jodi = mergedJodi;
    }

    await MarketChartData.findOneAndUpdate(
      { marketId: market._id, resultDate },
      { $set: set, $setOnInsert: { marketId: market._id, resultDate } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
    );
    savedCount += 1;
  }

  return savedCount;
}

async function fetchAndSaveLiveResults(sourceUrl) {
  const response = await axios.get(sourceUrl, {
    timeout: 20000,
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Kapil-MatkaLiveResults/1.0)' },
  });
  const parsedEntries = parseLiveResults(response.data);
  const configuredMarkets = await Market.find({ isActive: true }).select('_id name slug').lean();
  const entries = filterConfiguredMarketEntries(parsedEntries, configuredMarkets);
  const fetchedAt = new Date();
  const chartRecordsUpdated = await saveDeclaredResults(entries, fetchedAt);

  await LiveResultSnapshot.findOneAndUpdate(
    { key: 'dpboss-live' },
    { $set: { entries, sourceUrl, fetchedAt }, $setOnInsert: { key: 'dpboss-live' } },
    { upsert: true, new: true, runValidators: true },
  );

  logger.info('Live results refreshed', { count: entries.length, chartRecordsUpdated, sourceUrl });
  return { entries, fetchedAt, chartRecordsUpdated };
}

export async function refreshLiveResults(sourceUrl = DPBOSS_SOURCE_URL) {
  if (currentRefresh) return currentRefresh;
  currentRefresh = fetchAndSaveLiveResults(sourceUrl);
  try {
    return await currentRefresh;
  } finally {
    currentRefresh = null;
  }
}

export function startLiveResultWatcher({ intervalMs = 60000, sourceUrl = DPBOSS_SOURCE_URL } = {}) {
  let running = false;
  let stopped = false;

  const run = async () => {
    if (running || stopped) return;
    running = true;
    try {
      await refreshLiveResults(sourceUrl);
    } catch (error) {
      logger.error('Live result refresh failed', error);
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(run, intervalMs);
  timer.unref?.();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}