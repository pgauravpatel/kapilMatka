import { afterEach, describe, expect, it, vi } from 'vitest';
import Market from '../src/models/Market.js';
import MarketChartData from '../src/models/MarketChartData.js';
import { getMarketChart } from '../src/services/chart.service.js';

afterEach(() => vi.restoreAllMocks());

describe('market chart service', () => {
  it('limits the latest records while keeping mixed date types in chronological order', async () => {
    const market = { _id: 'market-id', slug: 'sample-market', name: 'Sample Market' };
    vi.spyOn(Market, 'findOne').mockReturnValue({ lean: vi.fn().mockResolvedValue(market) });

    const dateRecords = [
      { resultDate: new Date('2026-01-03T00:00:00.000Z'), jodi: '03' },
      { resultDate: new Date('2026-01-01T00:00:00.000Z'), jodi: '01' },
    ];
    const stringDateRecords = [
      { resultDate: '2026-01-04T00:00:00.000Z', jodi: '04' },
      { resultDate: '2026-01-02T00:00:00.000Z', jodi: '02' },
    ];
    const makeCursor = records => {
      const cursor = {
        sort: vi.fn(() => cursor),
        limit: vi.fn(() => cursor),
        toArray: vi.fn().mockResolvedValue(records),
      };
      return cursor;
    };
    const dateCursor = makeCursor(dateRecords);
    const stringDateCursor = makeCursor(stringDateRecords);
    const find = vi.spyOn(MarketChartData.collection, 'find').mockImplementation(filter =>
      filter.resultDate.$type === 'date' ? dateCursor : stringDateCursor,
    );

    const chart = await getMarketChart('sample-market', { displayMode: 'jodi', range: 'all', limit: 2 });

    expect(find).toHaveBeenCalledTimes(2);
    expect(dateCursor.limit).toHaveBeenCalledWith(2);
    expect(stringDateCursor.limit).toHaveBeenCalledWith(2);
    expect(chart.rows.map(row => row.jodi)).toEqual(['04', '03']);
    expect(chart.rows).toHaveLength(2);
  });
});
