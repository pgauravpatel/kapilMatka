function normalizeMarketKey(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

const specialEntryKeys = new Set(['golden-ank', 'final-ank']);

export function filterConfiguredMarketEntries(entries, markets) {
  const configuredMarkets = new Set();
  for (const market of markets) {
    configuredMarkets.add(normalizeMarketKey(market.name));
    configuredMarkets.add(normalizeMarketKey(market.slug));
  }

  return entries.filter(entry =>
    specialEntryKeys.has(entry.key)
    || configuredMarkets.has(normalizeMarketKey(entry.name))
    || configuredMarkets.has(normalizeMarketKey(entry.key)),
  );
}