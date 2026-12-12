import { describe, expect, it } from 'vitest';
import { TARGET_MARKETS } from '../src/data/targetMarkets.js';

describe('configured chart seed markets', () => {
  it('contains exactly the 14 day and night markets from the reference list in order', () => {
    expect(TARGET_MARKETS.map(market => market.name)).toEqual([
      'SRIDEVI', 'TIME BAZAR', 'MADHUR DAY', 'RAJDHANI DAY', 'MILAN DAY', 'SUPREME DAY', 'KALYAN',
      'SRIDEVI NIGHT', 'MADHUR NIGHT', 'SUPREME NIGHT', 'MILAN NIGHT', 'KALYAN NIGHT', 'RAJDHANI NIGHT', 'MAIN BAZAR',
    ]);
    expect(new Set(TARGET_MARKETS.map(market => market.slug)).size).toBe(14);
    expect(TARGET_MARKETS.find(market => market.name === 'MADHUR NIGHT').slug).toBe('madhuri-night');
  });
});