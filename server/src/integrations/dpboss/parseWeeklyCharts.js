import { load } from 'cheerio';

const chartTypes = [
  { type: 'weekly-patti', pattern: /weekly\s+patti\s+or\s+(?:penal|panel)\s+chart/i },
  { type: 'weekly-line', pattern: /weekly\s+line\s+open\s+or\s+close/i },
  { type: 'weekly-jodi', pattern: /weekly\s+jodi\s+chart/i },
];

export function parseWeeklyCharts(html) {
  const $ = load(html);
  const container = $('.sun-col').first();
  const charts = [];

  container.children('div').each((_, element) => {
    const heading = $(element).find('h4').first();
    if (!heading.length) return;

    const sourceTitle = heading.text().replace(/\s+/g, ' ').trim();
    const chartType = chartTypes.find(({ pattern }) => pattern.test(sourceTitle));
    if (!chartType) return;

    const title = sourceTitle.replace(/^dpboss\s*net\s*/i, '').trim();
    const lines = $(element).find('p').map((__, paragraph) =>
      $(paragraph).text().replace(/\s+/g, ' ').trim(),
    ).get().filter(Boolean);

    charts.push({ type: chartType.type, title, lines });
  });

  const chartByType = new Map(charts.map(chart => [chart.type, chart]));
  const orderedCharts = chartTypes.map(({ type }) => chartByType.get(type));
  if (orderedCharts.some(chart => !chart?.title || chart.lines.length === 0)) {
    throw new Error('The DPBoss page did not contain all three complete weekly charts');
  }

  return orderedCharts;
}