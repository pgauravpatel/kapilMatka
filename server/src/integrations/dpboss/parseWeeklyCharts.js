import { load } from 'cheerio';

const chartTypes = [
  { type: 'weekly-patti', pattern: /weekly\s+patti\s*(?:or|&(?:amp;)?|and)\s*(?:penal|panel)\s+chart/i },
  { type: 'weekly-line', pattern: /weekly\s+(?:line\s+open\s+or\s+close|open\s+to\s+close\s+ank\s+line)/i },
  { type: 'weekly-jodi', pattern: /weekly\s+jodi\s+chart/i },
];

export function parseWeeklyCharts(html) {
  const $ = load(html);
  const charts = new Map();

  $('h1, h2, h3, h4, h5, h6').each((_, heading) => {
    const sourceTitle = $(heading).text().replace(/\s+/g, ' ').trim();
    const chartType = chartTypes.find(({ pattern }) => pattern.test(sourceTitle));
    if (!chartType) return;

    let container = $(heading).parent();
    while (container.length) {
      const weeklyHeadingCount = container.find('h1, h2, h3, h4, h5, h6').filter((__, candidate) =>
        chartTypes.some(({ pattern }) => pattern.test($(candidate).text())),
      ).length;
      if (container.find('p').length && weeklyHeadingCount <= 1) break;
      container = container.parent();
    }

    const title = sourceTitle.replace(/^dpboss(?:\s*net)?\s*/i, '').replace(/&amp;/gi, '&').trim();
    const lines = container.find('p').map((__, paragraph) =>
      $(paragraph).text().replace(/\s+/g, ' ').trim(),
    ).get().filter(Boolean);

    if (!charts.has(chartType.type) || lines.length > charts.get(chartType.type).lines.length) {
      charts.set(chartType.type, { type: chartType.type, title, lines });
    }
  });

  const orderedCharts = chartTypes.map(({ type }) => charts.get(type));
  if (orderedCharts.some(chart => !chart?.title || chart.lines.length === 0)) {
    throw new Error('The DPBoss page did not contain all three complete weekly charts');
  }

  return orderedCharts;
}