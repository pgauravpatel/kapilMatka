import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import createApp from '../src/app.js';
import { parseWeeklyCharts } from '../src/integrations/dpboss/parseWeeklyCharts.js';
import WeeklyChartSnapshot from '../src/models/WeeklyChartSnapshot.js';
import { shouldRefreshWeeklyCharts } from '../src/workers/weeklyChartWatcher.js';

const sample = `<div class="sun-col">
  <div><h4>DpBoss Net Weekly Patti Or Penal Chart From 07-12-2026 To 13-12-2026 For Kalyan</h4><p>1=&gt;560-128-678-579</p><p>0=&gt;136-550-280-145</p></div>
  <div><h4>DpBoss Net Weekly Line Open Or Close From 07-12-2026 To 13-12-2026 For Kalyan</h4><p>Mon. 4-9-2-7</p><p>Sun. 2-7-5-0</p></div>
  <div><h4>DpBoss Net Weekly Jodi Chart From 07-12-2026 To 13-12-2026 For Kalyan</h4><p>33 38 83 88</p><p>21 26 71 76</p></div>
</div>`;
const app = createApp({ NODE_ENV: 'test', CLIENT_URL: 'http://localhost:5173' });

afterEach(() => vi.restoreAllMocks());

describe('weekly DPBoss charts', () => {
  it('parses all three headings and data rows without source branding', () => {
    expect(parseWeeklyCharts(sample)).toEqual([
      { type: 'weekly-patti', title: 'Weekly Patti Or Penal Chart From 07-12-2026 To 13-12-2026 For Kalyan', lines: ['1=>560-128-678-579', '0=>136-550-280-145'] },
      { type: 'weekly-line', title: 'Weekly Line Open Or Close From 07-12-2026 To 13-12-2026 For Kalyan', lines: ['Mon. 4-9-2-7', 'Sun. 2-7-5-0'] },
      { type: 'weekly-jodi', title: 'Weekly Jodi Chart From 07-12-2026 To 13-12-2026 For Kalyan', lines: ['33 38 83 88', '21 26 71 76'] },
    ]);
  });

  it('parses the current DPBoss weekly chart headings and nested blocks', () => {
    const currentSource = `<main>
      <section><div><h4>DPBOSS Weekly Patti &amp;amp; Panel Chart (14-12-2026 To 20-12-2026)</h4><div><p>1=&gt;489-560-579-245</p></div></div></section>
      <section><div><h4>DPBOSS Weekly Open To Close Ank Line (14-12-2026 To 20-12-2026)</h4><div><p>Mon. 1-6-5-0</p></div></div></section>
      <section><div><h4>DPBOSS Weekly Jodi Chart (14-12-2026 To 20-12-2026)</h4><div><p>02 07 52 57</p></div></div></section>
    </main>`;

    expect(parseWeeklyCharts(currentSource)).toEqual([
      { type: 'weekly-patti', title: 'Weekly Patti & Panel Chart (14-12-2026 To 20-12-2026)', lines: ['1=>489-560-579-245'] },
      { type: 'weekly-line', title: 'Weekly Open To Close Ank Line (14-12-2026 To 20-12-2026)', lines: ['Mon. 1-6-5-0'] },
      { type: 'weekly-jodi', title: 'Weekly Jodi Chart (14-12-2026 To 20-12-2026)', lines: ['02 07 52 57'] },
    ]);
  });

  it('requires all weekly chart blocks before replacing the saved snapshot', () => {
    expect(() => parseWeeklyCharts('<div class="sun-col"><div><h4>Weekly Jodi Chart</h4><p>11</p></div></div>')).toThrow(/all three complete weekly charts/);
  });

  it('refreshes after Monday 11:00 IST once per week', () => {
    const lastWeek = '2026-12-07';
    expect(shouldRefreshWeeklyCharts(new Date('2026-12-14T05:29:00.000Z'), lastWeek)).toBe(false);
    expect(shouldRefreshWeeklyCharts(new Date('2026-12-14T05:30:00.000Z'), lastWeek)).toBe(true);
    expect(shouldRefreshWeeklyCharts(new Date('2026-12-14T06:00:00.000Z'), '2026-12-14')).toBe(false);
  });

  it('serves the latest saved weekly charts publicly', async () => {
    const snapshot = { weekStart: '2026-12-07', charts: parseWeeklyCharts(sample), fetchedAt: new Date() };
    vi.spyOn(WeeklyChartSnapshot, 'findById').mockReturnValue({ lean: vi.fn().mockResolvedValue(snapshot) });

    const response = await request(app).get('/api/weekly-charts');

    expect(response.status).toBe(200);
    expect(response.body.data.charts).toHaveLength(3);
    expect(response.body.data.charts[0].title).not.toMatch(/dpboss/i);
  });
});