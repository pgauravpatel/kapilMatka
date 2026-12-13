function normalizeMarketKey(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const specialEntryKeys = new Set(['golden-ank', 'final-ank']);

function isConfiguredFinalAnkLine(line, configuredMarkets) {
  const match = line.match(/^(.+?)(?:\s+[-–—]\s+|:\s*).+$/);
  if (!match) return false;

  const marketName = normalizeMarketKey(match[1]);
  return configuredMarkets.has(marketName);
}

export function filterConfiguredMarketEntries(entries, markets) {
  const configuredMarkets = new Set();
  for (const market of markets) {
    configuredMarkets.add(normalizeMarketKey(market.name));
    configuredMarkets.add(normalizeMarketKey(market.slug));
  }

  return entries.flatMap(entry => {
    if (entry.key === 'final-ank') {
      const result = String(entry.result || '')
        .split(/\r?\n/)
        .filter(line => isConfiguredFinalAnkLine(line.trim(), configuredMarkets))
        .join('\n');
      return result ? [{ ...entry, result }] : [];
    }

    if (
      specialEntryKeys.has(entry.key)
      || configuredMarkets.has(normalizeMarketKey(entry.name))
      || configuredMarkets.has(normalizeMarketKey(entry.key))
    ) {
      return [entry];
    }
    return [];
  });
}