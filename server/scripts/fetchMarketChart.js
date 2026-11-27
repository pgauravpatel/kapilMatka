
import mongoose from 'mongoose';
import axios from 'axios';
import * as cheerio from 'cheerio';
import dotenv from 'dotenv';

import Market from '../src/models/Market.js';
import MarketChartData from '../src/models/MarketChartData.js';

dotenv.config();

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const BASE_URL = 'https://dpbossresults.net';
const DELAY_MS = 500;
const BATCH_SIZE = 500;

const summary = {
  panelLinksFound: 0,
  marketsFound: 0,
  marketsSynced: 0,
  fullChartsFound: 0,
  normalChartsUsed: 0,
  chartRecordsFetched: 0,
  chartRecordsSaved: 0,
  chartsSkipped: 0,
  chartSaveFailures: 0
};

// --------------------------------------------------
// HTTP CLIENT
// --------------------------------------------------

const http = axios.create({
  timeout: 30000,
  maxRedirects: 5,
  headers: {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
    Accept:
      'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
  }
});

function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// --------------------------------------------------
// MARKET DISCOVERY HELPERS
// --------------------------------------------------

function getPanelSlug(href) {
  if (!href) return null;

  try {
    const url = new URL(href, BASE_URL);

    const match = url.pathname.match(
      /\/panel-chart-record\/([^/]+)\.php$/i
    );

    return match?.[1]?.toLowerCase() || null;
  } catch {
    return null;
  }
}

function getMarketName(slug) {
  return slug
    .split('-')
    .filter(Boolean)
    .map(word => word.toUpperCase())
    .join(' ');
}

function isPromotionalMarket(name, slug) {
  const normalizedSlug = (slug || '').toLowerCase();
  const normalizedName = (name || '').toLowerCase();

  return (
    normalizedSlug === 'add-your-game-email-us' ||
    normalizedName === 'add your game email us'
  );
}

// --------------------------------------------------
// NEW: EXTRACT MARKET OPEN AND CLOSE TIMES
// --------------------------------------------------

function normalizeMarketHeading(value) {
  return (value || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function extractTimesFromText(text) {
  const matches = text.match(
    /\b(?:1[0-2]|0?[1-9]):[0-5]\d\s*(?:AM|PM)\b/gi
  );

  if (!matches || matches.length < 2) {
    return null;
  }

  function normalizeTime(value) {
    return value
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
  }

  return {
    openTime: normalizeTime(matches[0]),
    closeTime: normalizeTime(matches[1])
  };
}

function getMarketTimings($, element, marketName) {
  const expectedHeading = normalizeMarketHeading(marketName);

  let timings = null;

  // Search from the nearest parent of the Panel link.
  // Stop at the first matching market card containing two times.
  $(element).parents().each((index, parent) => {
    if (timings) return false;

    const $parent = $(parent);

    const headings = $parent
      .find('h1, h2, h3, h4, h5, h6')
      .map((i, heading) =>
        normalizeMarketHeading($(heading).text())
      )
      .get();

    const matchingHeading = headings.some(
      heading => heading === expectedHeading
    );

    if (!matchingHeading) {
      return;
    }

    const parentText = $parent.text();

    const extractedTimes = extractTimesFromText(parentText);

    if (extractedTimes) {
      timings = extractedTimes;
      return false;
    }
  });

  return timings;
}

// --------------------------------------------------
// FETCH ALL MARKETS
// --------------------------------------------------

async function fetchMarkets() {
  console.log('\n========== FETCHING HOMEPAGE ==========');

  const response = await http.get(BASE_URL);
  const $ = cheerio.load(response.data);

  const markets = new Map();

  let promotionalCardsSkipped = 0;

  $('a[href]').each((index, element) => {
    const href = $(element).attr('href');
    const slug = getPanelSlug(href);

    if (!slug) return;

    summary.panelLinksFound++;

    const name = getMarketName(slug);

    if (isPromotionalMarket(name, slug)) {
      promotionalCardsSkipped++;
      return;
    }

    if (!markets.has(slug)) {
      // NEW: Extract opening and closing times.
      const timings = getMarketTimings(
        $,
        element,
        name
      );

      markets.set(slug, {
        name,
        slug,
        url: `${BASE_URL}/panel-chart-record/${slug}.php`,

        // NEW FIELDS
        openTime: timings?.openTime || null,
        closeTime: timings?.closeTime || null
      });

      if (timings) {
        console.log(
          `Time found: ${name} | ${timings.openTime} - ${timings.closeTime}`
        );
      } else {
        console.log(
          `Time not found: ${name}`
        );
      }
    }
  });

  const marketList = Array.from(markets.values());

  summary.marketsFound = marketList.length;

  console.log('\n========== DISCOVERED MARKETS ==========');

  marketList.forEach((market, index) => {
    console.log(
      `${index + 1}. ${market.name} | ${market.slug} | ${market.openTime || 'N/A'} - ${market.closeTime || 'N/A'}`
    );
  });

  console.log('\n========== MARKET DISCOVERY SUMMARY ==========');

  console.log({
    panelLinksFound: summary.panelLinksFound,
    marketsFound: summary.marketsFound,
    promotionalCardsSkipped
  });

  return marketList;
}

// --------------------------------------------------
// SYNC MARKETS TO MONGODB
// --------------------------------------------------

async function syncMarkets(markets) {
  console.log('\n========== SYNCING MARKETS ==========');

  if (!markets.length) {
    console.log('No markets found. Nothing to sync.');
    return [];
  }

  const operations = markets.map((market, index) => {
    const updateFields = {
      name: market.name,
      slug: market.slug,
      isActive: true,
      displayOrder: index + 1
    };

    // NEW: Update times only when successfully extracted.
    // If unavailable, do not overwrite existing values.
    if (market.openTime) {
      updateFields.openTime = market.openTime;
    }

    if (market.closeTime) {
      updateFields.closeTime = market.closeTime;
    }

    return {
      updateOne: {
        filter: {
          slug: market.slug
        },
        update: {
          $set: updateFields
        },
        upsert: true
      }
    };
  });

  const result = await Market.bulkWrite(
    operations,
    { ordered: false }
  );

  summary.marketsSynced =
    result.upsertedCount + result.modifiedCount;

  console.log(
    `Markets synced: ${summary.marketsSynced}`
  );

  return Market.find({
    slug: {
      $in: markets.map(market => market.slug)
    }
  }).lean();
}

// --------------------------------------------------
// FULL CHART URL DETECTION
// --------------------------------------------------

function getFullChartUrl($, normalUrl) {
  let fullChartUrl = null;

  $('a[href]').each((index, element) => {
    const text = $(element).text().trim();
    const href = $(element).attr('href');

    const isFullChartLink =
      /view\s+full\s+chart/i.test(text) ||
      /full_chart/i.test(href || '');

    if (isFullChartLink && href) {
      fullChartUrl = new URL(href, normalUrl).href;
    }
  });

  if (fullChartUrl) {
    return fullChartUrl;
  }

  $('button, input[type="button"], input[type="submit"]').each(
    (index, element) => {
      const text =
        $(element).text().trim() ||
        $(element).attr('value') ||
        '';

      if (/view\s+full\s+chart/i.test(text)) {
        const url = new URL(normalUrl);
        url.search = '?full_chart';

        fullChartUrl = url.href;
      }
    }
  );

  if (fullChartUrl) {
    return fullChartUrl;
  }

  const html = $.html();

  if (
    /view\s+full\s+chart/i.test(html) ||
    /full_chart/i.test(html)
  ) {
    const url = new URL(normalUrl);
    url.search = '?full_chart';

    return url.href;
  }

  return null;
}

// --------------------------------------------------
// DATE HELPERS
// --------------------------------------------------

function parseDate(value) {
  if (!value) return null;

  const match = value.match(
    /^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/
  );

  if (!match) return null;

  const day = Number(match[1]);
  const month = Number(match[2]);

  let year = Number(match[3]);

  if (match[3].length === 2) {
    year += year <= 69 ? 2000 : 1900;
  }

  const date = new Date(
    Date.UTC(year, month - 1, day)
  );

  if (
    date.getUTCDate() !== day ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCFullYear() !== year
  ) {
    return null;
  }

  return date;
}

function getStartDate(dateRange) {
  const match = dateRange.match(
    /\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/
  );

  return match ? parseDate(match[0]) : null;
}

function addDays(date, days) {
  const result = new Date(date);

  result.setUTCDate(
    result.getUTCDate() + days
  );

  return result;
}

// --------------------------------------------------
// RESULT VALIDATION
// --------------------------------------------------

function isValidOpenPanel(value) {
  return (
    typeof value === 'string' &&
    /^\d+$/.test(value)
  );
}

// --------------------------------------------------
// PARSE CHART HTML
// --------------------------------------------------

function parseChartHtml($, market) {
  const records = [];

  $('table tr').each((rowIndex, row) => {
    const cells = $(row)
      .find('td')
      .map((index, cell) =>
        $(cell).text().replace(/\s+/g, ' ').trim()
      )
      .get();

    if (cells.length < 16) return;

    const dateRange = cells[0];
    const startDate = getStartDate(dateRange);

    if (!startDate) return;

    const availableDays = Math.floor(
      (cells.length - 1) / 3
    );

    const dayCount = Math.min(
      7,
      availableDays
    );

    for (
      let dayIndex = 0;
      dayIndex < dayCount;
      dayIndex++
    ) {
      const cellIndex = 1 + dayIndex * 3;

      const openPanel = cells[cellIndex] || null;
      const jodi = cells[cellIndex + 1] || null;
      const closePanel = cells[cellIndex + 2] || null;

      if (!isValidOpenPanel(openPanel)) {
        continue;
      }

      const resultDate = addDays(
        startDate,
        dayIndex
      );

      const validJodi = /^\d{2}$/.test(jodi || '');

      const openResult = validJodi
        ? jodi[0]
        : null;

      const closeResult = validJodi
        ? jodi[1]
        : null;

      records.push({
        marketId: market._id,
        resultDate,

        openResult,
        closeResult,

        jodi: validJodi ? jodi : null,

        openPanel,
        closePanel,

        source: market.slug,
        sourceUpdatedAt: new Date()
      });
    }
  });

  const uniqueRecords = new Map();

  for (const record of records) {
    const key = record.resultDate.toISOString();

    uniqueRecords.set(key, record);
  }

  return Array.from(uniqueRecords.values());
}

// --------------------------------------------------
// FETCH MARKET CHART
// --------------------------------------------------

async function fetchMarketChart(market) {
  console.log(`\nFetching: ${market.name}`);

  try {
    const normalUrl =
      `${BASE_URL}/panel-chart-record/${market.slug}.php`;

    const initialResponse = await http.get(normalUrl);

    let $ = cheerio.load(initialResponse.data);

    let finalUrl = normalUrl;

    const fullChartUrl = getFullChartUrl(
      $,
      normalUrl
    );

    if (fullChartUrl) {
      console.log(
        `${market.name}: View Full Chart found`
      );

      console.log(
        `Opening: ${fullChartUrl}`
      );

      const fullResponse = await http.get(
        fullChartUrl
      );

      $ = cheerio.load(fullResponse.data);

      finalUrl = fullChartUrl;

      summary.fullChartsFound++;

      console.log(
        `${market.name}: Full chart loaded`
      );

    } else {
      summary.normalChartsUsed++;

      console.log(
        `${market.name}: No full chart button found. Using normal chart`
      );
    }

    const records = parseChartHtml($, market);

    console.log(
      `${market.name}: ${records.length} records found`
    );

    console.log(
      `Source URL: ${finalUrl}`
    );

    summary.chartRecordsFetched += records.length;

    return records;

  } catch (error) {
    console.error(
      `Failed ${market.name}:`,
      error.response?.status || error.message
    );

    summary.chartsSkipped++;

    return [];
  }
}

// --------------------------------------------------
// SAVE CHART RECORDS
// --------------------------------------------------

async function saveChartRecords(records) {
  if (!records.length) return;

  try {
    for (
      let i = 0;
      i < records.length;
      i += BATCH_SIZE
    ) {
      const batch = records.slice(
        i,
        i + BATCH_SIZE
      );

      const operations = batch.map(record => ({
        updateOne: {
          filter: {
            marketId: record.marketId,
            resultDate: record.resultDate
          },
          update: {
            $set: record
          },
          upsert: true
        }
      }));

      const result = await MarketChartData.bulkWrite(
        operations,
        { ordered: false }
      );

      summary.chartRecordsSaved +=
        result.upsertedCount +
        result.modifiedCount;
    }

  } catch (error) {
    summary.chartSaveFailures++;

    console.error(
      'Chart save error:',
      error.message
    );
  }
}

// --------------------------------------------------
// SYNC ALL MARKET CHARTS
// --------------------------------------------------

async function syncAllMarketCharts(markets) {
  console.log(
    '\n========== SYNCING MARKET CHARTS =========='
  );

  for (const market of markets) {
    const records = await fetchMarketChart(market);

    if (records.length) {
      await saveChartRecords(records);
    } else {
      console.log(
        `No chart records saved for ${market.name}`
      );
    }

    await delay(DELAY_MS);
  }
}

// --------------------------------------------------
// MAIN
// --------------------------------------------------

async function main() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error(
        'MONGODB_URI is missing from .env'
      );
    }

    console.log('Connecting to MongoDB...');

    await mongoose.connect(
      process.env.MONGODB_URI
    );

    console.log('MongoDB connected');

    await Market.init();
    await MarketChartData.init();

    // 1. Discover all markets and their timings.
    const discoveredMarkets = await fetchMarkets();

    // 2. Sync markets, including openTime and closeTime.
    const syncedMarkets = await syncMarkets(
      discoveredMarkets
    );

    // 3. Fetch and save all chart history.
    await syncAllMarketCharts(
      syncedMarkets
    );

    console.log(
      '\n========== SYNC COMPLETED =========='
    );

    console.log(summary);

  } catch (error) {
    console.error('\nSYNC ERROR:', error);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();

    console.log('\nMongoDB disconnected');
  }
}

main();
