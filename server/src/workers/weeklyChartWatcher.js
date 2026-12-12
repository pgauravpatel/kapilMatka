import axios from 'axios';
import WeeklyChartSnapshot from '../models/WeeklyChartSnapshot.js';
import { parseWeeklyCharts } from '../integrations/dpboss/parseWeeklyCharts.js';
import { DPBOSS_SOURCE_URL } from '../integrations/dpboss/source.js';
import { logger } from '../utils/logger.js';

const POLL_INTERVAL_MS = 5 * 60 * 1000;
const INDIA_TIME_ZONE = 'Asia/Kolkata';
let currentRefresh = null;

function indiaDateParts(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
}

function currentWeekStart(date) {
  const { year, month, day } = indiaDateParts(date);
  const monday = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
  return monday.toISOString().slice(0, 10);
}

export function shouldRefreshWeeklyCharts(now, snapshotWeekStart) {
  const weekStart = currentWeekStart(now);
  if (snapshotWeekStart === weekStart) return false;
  const refreshAfter = new Date(`${weekStart}T05:30:00.000Z`);
  return now >= refreshAfter;
}

async function fetchAndSaveWeeklyCharts(sourceUrl, now) {
  const response = await axios.get(sourceUrl, {
    timeout: 20000,
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Kapil-MatkaWeeklyCharts/1.0)' },
  });
  const charts = parseWeeklyCharts(response.data);
  const fetchedAt = new Date();
  const weekStart = currentWeekStart(now);
  const snapshot = await WeeklyChartSnapshot.findOneAndUpdate(
    { _id: 'latest' },
    { $set: { weekStart, charts, sourceUrl, fetchedAt } },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  );

  logger.info('Weekly charts refreshed', { weekStart, charts: charts.length, sourceUrl });
  return snapshot;
}

export async function refreshWeeklyCharts(sourceUrl = DPBOSS_SOURCE_URL, now = new Date()) {
  if (currentRefresh) return currentRefresh;
  currentRefresh = fetchAndSaveWeeklyCharts(sourceUrl, now);
  try {
    return await currentRefresh;
  } finally {
    currentRefresh = null;
  }
}

export function startWeeklyChartWatcher({ sourceUrl = DPBOSS_SOURCE_URL, intervalMs = POLL_INTERVAL_MS } = {}) {
  let running = false;
  let stopped = false;

  const checkAndRefresh = async () => {
    if (running || stopped) return;
    running = true;
    try {
      const snapshot = await WeeklyChartSnapshot.findById('latest').select('weekStart').lean();
      const now = new Date();
      if (shouldRefreshWeeklyCharts(now, snapshot?.weekStart)) {
        await refreshWeeklyCharts(sourceUrl, now);
      }
    } catch (error) {
      logger.error('Weekly chart refresh failed', error);
    } finally {
      running = false;
    }
  };

  void checkAndRefresh();
  const timer = setInterval(checkAndRefresh, intervalMs);
  timer.unref?.();

  return () => {
    stopped = true;
    clearInterval(timer);
  };
}