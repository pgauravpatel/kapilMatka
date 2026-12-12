import { describe, expect, it } from 'vitest';
import { load } from 'cheerio';
import { parseMarketChart } from '../src/integrations/dpboss/parseMarketChart.js';

const market = { _id: 'market-id', slug: 'test-market' };

function row(dateRange, days) {
  const cells = [dateRange, ...days.flat()];
  return `<tr>${cells.map(value => `<td>${value}</td>`).join('')}</tr>`;
}

describe('market chart parser', () => {
  it('parses spaced digits and short date ranges with day-month-year dates', () => {
    const html = `<table>${row('07/12/2026 to 13/12/2026', [
      ['1 2 3', '0 7', '4 5 6'],
      ['0 0 1', '1 2', '2 3 4'],
    ])}</table>`;

    const records = parseMarketChart(load(html), market);

    expect(records).toHaveLength(2);
    expect(records[0]).toMatchObject({
      marketId: market._id,
      resultDate: new Date('2026-12-07T00:00:00.000Z'),
      openPanel: '123',
      jodi: '07',
      openResult: '0',
      closeResult: '7',
      closePanel: '456',
      source: market.slug,
    });
  });

  it('parses ISO date ranges and skips days without a valid open panel', () => {
    const html = `<table>${row('2026-12-07To2026-12-13', [
      ['*', '**', '***'],
      ['7 8 9', '4 2', '1 2 3'],
    ])}</table>`;

    const records = parseMarketChart(load(html), market);

    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      resultDate: new Date('2026-12-08T00:00:00.000Z'),
      openPanel: '789',
      jodi: '42',
      closePanel: '123',
    });
  });
});
