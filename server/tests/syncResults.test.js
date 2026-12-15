import { afterEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import Market from '../src/models/Market.js';
import MarketChartData from '../src/models/MarketChartData.js';
import { syncResults } from '../src/integrations/dpboss/syncResults.js';
import { mergeCloseJodi, mergeOpenJodi } from '../src/integrations/dpboss/mergeJodi.js';
import { saveDeclaredResults } from '../src/workers/liveResultWatcher.js';
import { filterConfiguredMarketEntries } from '../src/integrations/dpboss/filterConfiguredMarketEntries.js';

afterEach(() => vi.restoreAllMocks());

describe('market result Jodi updates', () => {
  it('filters live market entries and Final Ank lines to configured markets', () => {
    const entries = [
      { key: 'kalyan', name: 'Kalyan', result: '123-4' },
      { key: 'puna-bazar', name: 'Puna Bazar', result: '456-7' },
      { key: 'golden-ank', name: 'Golden Ank', result: '2-7-0-5' },
      { key: 'final-ank', name: 'Final Ank', result: 'Kalyan Morning - 7\nKalyan - 8\nPuna Bazar - 6' },
    ];

    expect(filterConfiguredMarketEntries(entries, [
      { name: 'KALYAN', slug: 'kalyan' },
      { name: 'Puna Bazar', slug: 'puna-bazar' },
    ]))
      .toEqual([
        entries[0],
        entries[1],
        entries[2],
        { ...entries[3], result: 'Kalyan - 8\nPuna Bazar - 6' },
      ]);
  });

  it('omits Final Ank when no line matches a configured market', () => {
    const entries = [
      { key: 'final-ank', name: 'Final Ank', result: 'Kalyan Morning - 7\nSridevi Morning - 6' },
    ];

    expect(filterConfiguredMarketEntries(entries, [{ name: 'Kalyan', slug: 'kalyan' }])).toEqual([]);
  });

  it('keeps Madhur markets distinct from similarly named Madhuri markets', () => {
    const entries = [
      { key: 'madhur-day', name: 'Madhur Day', result: '123-4' },
      { key: 'madhuri-day', name: 'Madhuri Day', result: '456-7' },
    ];

    expect(filterConfiguredMarketEntries(entries, [{ name: 'Madhur Day', slug: 'madhur-day' }])).toEqual([entries[0]]);
  });

  it('initializes Jodi from the open result and appends the close result to the same record', async () => {
    const market = { _id: new mongoose.Types.ObjectId() };
    const resultDate = new Date('2026-11-24T00:00:00.000Z');
    let existing = null;
    vi.spyOn(Market, 'findById').mockResolvedValue(market);
    vi.spyOn(MarketChartData, 'findOne').mockImplementation(() => ({
      select: () => ({
        lean: async () => existing,
      }),
    }));
    vi.spyOn(MarketChartData, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      existing = { ...existing, ...update.$set, marketId: filter.marketId, resultDate: filter.resultDate };
      return existing;
    });

    await syncResults({
      phase: 'open',
      marketId: market._id.toString(),
      resultDate: '2026-11-24',
      openResult: '5',
      openPanel: '122',
    });

    expect(existing).toMatchObject({ openResult: '5', openPanel: '122', jodi: '5' });

    await syncResults({
      phase: 'close',
      marketId: market._id.toString(),
      resultDate: '2026-11-24',
      closeResult: '7',
      closePanel: '345',
    });

    expect(existing).toMatchObject({
      marketId: market._id,
      resultDate,
      openResult: '5',
      openPanel: '122',
      closeResult: '7',
      closePanel: '345',
      jodi: '57',
    });
  });

  it('keeps the existing close digit when the open result is corrected', () => {
    expect(mergeOpenJodi('57', '4')).toBe('47');
  });

  it('uses the close panel digit when only a close panel is supplied', async () => {
    const market = { _id: new mongoose.Types.ObjectId() };
    vi.spyOn(Market, 'findById').mockResolvedValue(market);
    vi.spyOn(MarketChartData, 'findOne').mockImplementation(() => ({
      select: () => ({
        lean: async () => ({ jodi: '5', openResult: '5' }),
      }),
    }));
    const update = vi.spyOn(MarketChartData, 'findOneAndUpdate').mockResolvedValue({});

    await syncResults({
      phase: 'close',
      marketId: market._id.toString(),
      resultDate: '2026-11-24',
      closePanel: '347',
    });

    expect(update.mock.calls[0][1].$set).toMatchObject({ closePanel: '347', jodi: '57' });
    expect(update.mock.calls[0][1].$set).not.toHaveProperty('closeResult');
  });

  it('preserves a full Jodi received in live results', () => {
    expect(mergeCloseJodi('5', '5', '7', '57')).toBe('57');
    expect(mergeOpenJodi('57', '4')).toBe('47');
  });

  it('updates live-result Jodi while preserving its existing close digit on open corrections', async () => {
    const market = { _id: new mongoose.Types.ObjectId(), name: 'Test Market', slug: 'test-market' };
    const fetchedAt = new Date('2026-11-24T12:00:00.000Z');
    let existing = null;
    vi.spyOn(Market, 'find').mockImplementation(() => ({
      select: () => ({ lean: async () => [market] }),
    }));
    vi.spyOn(MarketChartData, 'findOne').mockImplementation(() => ({
      select: () => ({ lean: async () => existing }),
    }));
    vi.spyOn(MarketChartData, 'findOneAndUpdate').mockImplementation(async (filter, update) => {
      existing = { ...existing, ...update.$set, marketId: filter.marketId, resultDate: filter.resultDate };
      return existing;
    });

    await saveDeclaredResults([{ name: 'Test Market', result: '123-57-456' }], fetchedAt);
    expect(existing).toMatchObject({ openResult: '3', closeResult: '7', jodi: '57' });

    await saveDeclaredResults([{ name: 'Test Market', result: '456-8' }], fetchedAt);
    expect(existing).toMatchObject({ openResult: '8', jodi: '87', closeResult: '7' });
  });

  it('repairs a missing Market Owner Jodi without overwriting published results', async () => {
    const market = { _id: new mongoose.Types.ObjectId(), name: 'Test Market', slug: 'test-market' };
    vi.spyOn(Market, 'find').mockImplementation(() => ({
      select: () => ({ lean: async () => [market] }),
    }));
    vi.spyOn(MarketChartData, 'findOne').mockImplementation(() => ({
      select: () => ({ lean: async () => ({
        source: 'market-owner',
        jodi: null,
        openResult: '7',
        openPanel: '160',
        closeResult: null,
        closePanel: null,
      }) }),
    }));
    const update = vi.spyOn(MarketChartData, 'findOneAndUpdate').mockResolvedValue({});

    await saveDeclaredResults(
      [{ name: 'Test Market', result: '160-74-122' }],
      new Date('2026-11-24T12:00:00.000Z'),
    );

    expect(update).toHaveBeenCalledOnce();
    expect(update.mock.calls[0][1].$set).toEqual({ jodi: '7' });
  });
});
