import 'dotenv/config';
import mongoose from 'mongoose';
import WeeklyChartSnapshot from '../src/models/WeeklyChartSnapshot.js';
import { refreshWeeklyCharts } from '../src/workers/weeklyChartWatcher.js';

try {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is missing from .env');
  await mongoose.connect(process.env.MONGODB_URI);
  await WeeklyChartSnapshot.init();
  const snapshot = await refreshWeeklyCharts();
  console.log(`Saved ${snapshot.charts.length} weekly charts for the week starting ${snapshot.weekStart}.`);
  for (const chart of snapshot.charts) console.log(`${chart.title}: ${chart.lines.length} rows`);
} catch (error) {
  if (error.code === 'WEEKLY_CHARTS_INCOMPLETE') {
    console.warn('Weekly chart seed skipped:', error.message);
    console.warn('The existing weekly snapshot was left untouched; the server watcher will retry when DPBoss publishes complete charts.');
  } else {
    console.error('Weekly chart seed failed:', error.message);
    process.exitCode = 1;
  }
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}
