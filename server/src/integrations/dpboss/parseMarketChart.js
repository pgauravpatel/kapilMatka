function parseDate(value) {
  if (!value) return null;

  const isoMatch = value.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dateMatch = value.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (!isoMatch && !dateMatch) return null;

  const yearFirst = !!isoMatch;
  const match = isoMatch || dateMatch;
  const [yearValue, monthValue, dayValue] = yearFirst
    ? [match[1], match[2], match[3]]
    : [match[3], match[2], match[1]];
  let year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);

  if (!yearFirst && match[3].length === 2) {
    year += year <= 69 ? 2000 : 1900;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCDate() !== day
    || date.getUTCMonth() !== month - 1
    || date.getUTCFullYear() !== year
  ) {
    return null;
  }

  return date;
}

function getStartDate(dateRange) {
  const match = dateRange.match(
    /\d{4}-\d{1,2}-\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/,
  );

  return match ? parseDate(match[0]) : null;
}

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function normalizeCell(value) {
  return value.replace(/\s+/g, '');
}

export function parseMarketChart($, market) {
  const records = [];

  $('table tr').each((_, row) => {
    const cells = $(row)
      .find('td')
      .map((__, cell) => $(cell).text().replace(/\s+/g, ' ').trim())
      .get();

    if (cells.length < 4) return;

    const startDate = getStartDate(cells[0]);
    if (!startDate) return;

    const dayCount = Math.min(7, Math.floor((cells.length - 1) / 3));

    for (let dayIndex = 0; dayIndex < dayCount; dayIndex++) {
      const cellIndex = 1 + dayIndex * 3;
      const openPanel = normalizeCell(cells[cellIndex] || '');
      const jodi = normalizeCell(cells[cellIndex + 1] || '');
      const closePanel = normalizeCell(cells[cellIndex + 2] || '');

      if (!/^\d+$/.test(openPanel)) continue;

      const validJodi = /^\d{2}$/.test(jodi);
      records.push({
        marketId: market._id,
        resultDate: addDays(startDate, dayIndex),
        openResult: validJodi ? jodi[0] : null,
        closeResult: validJodi ? jodi[1] : null,
        jodi: validJodi ? jodi : null,
        openPanel,
        closePanel: closePanel || null,
        source: market.slug,
        sourceUpdatedAt: new Date(),
      });
    }
  });

  const uniqueRecords = new Map();
  for (const record of records) {
    uniqueRecords.set(record.resultDate.toISOString(), record);
  }

  return Array.from(uniqueRecords.values());
}

export default parseMarketChart;
