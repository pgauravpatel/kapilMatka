import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { logger } from '../utils/logger.js';

const INDIA_TIME_ZONE = 'Asia/Kolkata';
const SERVER_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const MARKET_CHART_SCRIPT = fileURLToPath(new URL('../../scripts/fetchMarketChart.js', import.meta.url));

export function getNextMarketChartRun(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: INDIA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const dateParts = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const nextRun = new Date(Date.UTC(
    Number(dateParts.year),
    Number(dateParts.month) - 1,
    Number(dateParts.day),
    2,
    30,
  ));

  if (nextRun <= now) nextRun.setUTCDate(nextRun.getUTCDate() + 1);
  return nextRun;
}

export function startMarketChartWatcher({ now = () => new Date() } = {}) {
  let timer;
  let child;
  let stopped = false;

  const scheduleNextRun = () => {
    if (stopped) return;
    const scheduledFor = getNextMarketChartRun(now());
    timer = setTimeout(() => {
      logger.info('Scheduled market chart sync started', {
        timeZone: INDIA_TIME_ZONE,
        scheduledFor: scheduledFor.toISOString(),
      });
      child = spawn(process.execPath, [MARKET_CHART_SCRIPT], {
        cwd: SERVER_ROOT,
        env: process.env,
        stdio: 'inherit',
      });
      child.once('error', error => logger.error('Scheduled market chart sync failed to start', error));
      child.once('close', (code, signal) => {
        child = null;
        if (code === 0) {
          logger.info('Scheduled market chart sync completed');
        } else {
          logger.error('Scheduled market chart sync failed', { code, signal });
        }
        scheduleNextRun();
      });
    }, Math.max(0, scheduledFor.getTime() - now().getTime()));
    timer.unref?.();
  };

  scheduleNextRun();

  return () => {
    stopped = true;
    clearTimeout(timer);
    child?.kill('SIGTERM');
  };
}