import { load } from 'cheerio';

const chartTypes = [
  { type: 'weekly-patti', pattern: /weekly\s+patti\s*(?:or|&(?:amp;)*|and)\s*(?:penal|panel)\s+chart/i },
  { type: 'weekly-line', pattern: /weekly\s+(?:line\s+open\s+or\s+close|open\s+to\s+close\s+ank\s+line)/i },
  { type: 'weekly-jodi', pattern: /weekly\s+jodi\s+chart/i },
];

const normalize = value => value.replace(/(?:&amp;)+/gi, '&').replace(/\s+/g, ' ').trim();
const blockSelector = 'p, li, tr, div, section, article';

function matchingType(value) {
  return chartTypes.find(({ pattern }) => pattern.test(normalize(value)));
}

function findChartTitles($, scope) {
  return scope.find('*').filter((_, element) => {
    const text = normalize($(element).text());
    const directText = normalize($(element).contents().filter((__, child) => child.type === 'text').text());
    if (!text || text.length > 400 || !matchingType(directText)) return false;
    return !$(element).children().toArray().some(child => matchingType($(child).text()));
  }).toArray();
}

function extractLines($, container, titleElement) {
  const lines = container.find(blockSelector).filter((_, element) => {
    if (element === titleElement) return false;
    const text = normalize($(element).text());
    if (!text || matchingType(text)) return false;
    return !$(element).find(blockSelector).length;
  }).map((_, element) => normalize($(element).text())).get().filter(Boolean);

  if (lines.length) return lines;

  const markup = (container.html() || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|li|tr|div|section|article|span)>/gi, '\n');
  return load(markup).text().split(/[\r\n]+/).map(normalize).filter(line => line && !matchingType(line));
}

function parseWeeklyBlocksByPosition($, root) {
  const candidates = [root, ...$(root).find('div, section, article').toArray()];
  const blocks = candidates.map(candidate => $(candidate).children().toArray().filter(element => normalize($(element).text())))
    .find(children => children.length >= chartTypes.length) || [];
  if (blocks.length < chartTypes.length) return [];

  return chartTypes.map(({ type }, index) => {
    const block = $(blocks[index]);
    const heading = block.find('h1, h2, h3, h4, h5, h6').first();
    const title = normalize(heading.text()) || `Weekly ${type.replace('weekly-', '')} chart`;
    const lines = extractLines($, block, heading.length ? heading[0] : null);
    return { type, title: title.replace(/^dpboss(?:\s*net)?\s*/i, ''), lines };
  });
}

function parseScope($, scope) {
  const charts = [];
  for (const titleElement of findChartTitles($, scope)) {
    const sourceTitle = normalize($(titleElement).text());
    const chartType = matchingType(sourceTitle);
    if (!chartType) continue;

    let container = $(titleElement).parent();
    let lines = [];
    while (container.length && scope.has(container[0]).length) {
      const titles = findChartTitles($, container);
      if (titles.length > 1 && !titles.includes(titleElement)) break;
      const candidateLines = extractLines($, container, titleElement);
      if (candidateLines.length > lines.length) lines = candidateLines;
      if (candidateLines.length) break;
      if (container[0] === scope[0]) break;
      container = container.parent();
    }

    const title = normalize(sourceTitle.replace(/^dpboss(?:\s*net)?\s*/i, ''));
    let structuredLines = [];
    if (chartType.type === 'weekly-patti') {
      structuredLines = scope.find('.patti-body .ank-row').map((_, row) => {
        const item = $(row);
        const ank = normalize(item.find('.ank-circle').first().text());
        const panels = normalize(item.clone().find('.ank-circle').remove().end().text());
        return ank && panels ? `${ank}=>${panels}` : '';
      }).get().filter(Boolean);
    } else if (chartType.type === 'weekly-line') {
      structuredLines = scope.find('.weekly-body .line-row').map((_, row) => {
        const item = $(row);
        const day = normalize(item.find('.ank-circle').first().text());
        const digits = normalize(item.find('.line-digit').first().text());
        return day && digits ? `${day} ${digits}` : '';
      }).get().filter(Boolean);
    } else if (chartType.type === 'weekly-jodi') {
      const jodiBlock = $(titleElement).parent().find('p');
      structuredLines = jodiBlock.map((_, row) => normalize($(row).text())).get().filter(Boolean);
    }
    charts.push({ type: chartType.type, title, lines: structuredLines.length ? structuredLines : lines });
  }
  return charts;
}

export function parseWeeklyCharts(html) {
  const $ = load(html);
  const roots = $('.red-list').toArray();
  const scopes = roots.length ? roots.map(root => $(root)) : [$.root()];
  const chartsByType = new Map();

  for (const scope of scopes) {
    const parsed = parseScope($, scope);
    const positionalFallback = roots.length ? parseWeeklyBlocksByPosition($, scope[0]) : [];
    const byType = new Map(parsed.map(chart => [chart.type, chart]));
    for (const fallbackChart of positionalFallback) {
      const existing = byType.get(fallbackChart.type);
      if (!existing?.lines.length && fallbackChart.lines.length) byType.set(fallbackChart.type, fallbackChart);
    }
    for (const chart of byType.values()) {
      const existing = chartsByType.get(chart.type);
      if (!existing || chart.lines.length > existing.lines.length) chartsByType.set(chart.type, chart);
    }
  }

  const orderedCharts = chartTypes.map(({ type }) => chartsByType.get(type));
  if (orderedCharts.some(chart => !chart?.title || chart.lines.length === 0)) {
    throw Object.assign(new Error('The DPBoss weekly chart container (.sun-col) did not contain all three complete charts'), { code: 'WEEKLY_CHARTS_INCOMPLETE' });
  }

  return orderedCharts;
}
