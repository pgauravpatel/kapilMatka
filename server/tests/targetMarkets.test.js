import { describe, expect, it } from 'vitest';
import { TARGET_MARKETS } from '../src/data/targetMarkets.js';
import Market from '../src/models/Market.js';

describe('configured chart seed markets', () => {
  it('contains exactly the 14 day and night markets from the reference list in order', () => {
    expect(TARGET_MARKETS.map(market => market.name)).toEqual([
      'MADHUR DAY', 'MADHUR NIGHT', 'TIME BAZAR', 'SRIDEVI', 'MILAN DAY', 'RAJDHANI DAY', 'SUPREME DAY',
      'KALYAN', 'SRIDEVI NIGHT', 'SUPREME NIGHT', 'MILAN NIGHT', 'RAJDHANI NIGHT', 'KALYAN NIGHT', 'MAIN BAZAR',
    ]);
    expect(new Set(TARGET_MARKETS.map(market => market.slug)).size).toBe(14);
    expect(TARGET_MARKETS.find(market => market.name === 'MADHUR NIGHT').slug).toBe('madhur-night');
    expect(TARGET_MARKETS.some(market => market.name.startsWith('MADHURI'))).toBe(false);
    expect(TARGET_MARKETS.map(market => market.resultDays)).toEqual([7, 6, 6, 7, 6, 6, 7, 6, 7, 7, 6, 5, 5, 5]);
  });

  it('limits market result-day schedules to five, six, or seven days', () => {
    const resultDays = Market.schema.path('resultDays');
    expect(resultDays.defaultValue).toBe(7);
    expect(new Market({ name: 'Test Market', slug: 'test-market', resultDays: 4 }).validateSync().errors.resultDays).toBeDefined();
    expect(new Market({ name: 'Test Market', slug: 'test-market', resultDays: 6 }).validateSync()).toBeUndefined();
  });
});