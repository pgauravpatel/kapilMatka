
import mongoose from 'mongoose';
import axios from 'axios';
import * as cheerio from 'cheerio';
import dotenv from 'dotenv';

import Market from '../src/models/Market.js';
import MarketChartData from '../src/models/MarketChartData.js';
import User from '../src/models/User.js';
import { TARGET_MARKETS } from '../src/data/targetMarkets.js';
import { DPBOSS_SOURCE_URL } from '../src/integrations/dpboss/source.js';
import { parseMarketChart } from '../src/integrations/dpboss/parseMarketChart.js';

dotenv.config();

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const BASE_URL = DPBOSS_SOURCE_URL.replace(/\/$/, '');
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
  chartSaveFailures: 0,
  marketsWithoutRecords: [],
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

// --------------------------------------------------
// FETCH THE CONFIGURED MARKET SET
// --------------------------------------------------

async function fetchMarkets() {
  console.log('\n========== FETCHING HOMEPAGE ==========');

  const response = await http.get(BASE_URL);
  const $ = cheerio.load(response.data);

  const marketsBySlug = new Map(TARGET_MARKETS.map(market => [market.slug, market]));
  const foundSlugs = new Set();

  $('a[href]').each((index, element) => {
    const href = $(element).attr('href');
    const slug = getPanelSlug(href);

    if (!slug) return;

    summary.panelLinksFound++;
    if (marketsBySlug.has(slug)) foundSlugs.add(slug);
  });

  const missingMarkets = TARGET_MARKETS.filter(market => !foundSlugs.has(market.slug));
  if (missingMarkets.length) {
    throw new Error(`DPBoss is missing configured market chart links: ${missingMarkets.map(market => market.name).join(', ')}`);
  }

  const marketList = TARGET_MARKETS.map(market => ({
    ...market,
    url: `${BASE_URL}/panel-chart-record/${market.slug}.php`,
  }));

  summary.marketsFound = marketList.length;

  console.log('\n========== DISCOVERED MARKETS ==========');

  marketList.forEach((market, index) => {
    console.log(
      `${index + 1}. ${market.name} | ${market.slug} | ${market.openTime || 'N/A'} - ${market.closeTime || 'N/A'}`
    );
  });

  console.log('\n========== MARKET DISCOVERY SUMMARY ==========');

  console.log({ panelLinksFound: summary.panelLinksFound, configuredMarkets: marketList.length });

  return marketList;
}

// --------------------------------------------------
// SYNC MARKETS TO MONGODB
// --------------------------------------------------

async function syncMarkets(markets) {
  console.log('\n========== SYNCING CONFIGURED MARKETS ==========');
  if (markets.length !== TARGET_MARKETS.length) throw new Error('Refusing to sync without all configured markets');

  await Market.bulkWrite(markets.map((market, index) => ({
    updateOne: {
      filter: { slug: market.slug },
      update: {
        $set: {
          ...market,
          displayOrder: index + 1,
          isActive: true,
        },
        $setOnInsert: {
          isHighlighted: false,
          highlightDetails: '',
          ownerUserId: null,
          timezone: 'Asia/Kolkata',
        },
      },
      upsert: true,
    },
  })), { ordered: true });

  const obsoleteMarkets = await Market.find({
    slug: { $in: ['madhuri-day', 'madhuri-night'] },
    isActive: true,
  }).select('_id ownerUserId').lean();
  if (obsoleteMarkets.length) {
    await Market.updateMany(
      { _id: { $in: obsoleteMarkets.map(market => market._id) } },
      { $set: { isActive: false } },
    );
    const ownerIds = obsoleteMarkets.map(market => market.ownerUserId).filter(Boolean);
    if (ownerIds.length) {
      await User.updateMany(
        { _id: { $in: ownerIds }, role: 'marketOwner' },
        { $set: { status: 'disabled' } },
      );
    }
  }

  const syncedBySlug = new Map(
    (await Market.find({ slug: { $in: markets.map(market => market.slug) } }).lean())
      .map(market => [market.slug, market]),
  );
  const syncedMarkets = markets.map(market => syncedBySlug.get(market.slug));
  if (syncedMarkets.some(market => !market)) throw new Error('Could not reload all synced markets');

  summary.marketsSynced = syncedMarkets.length;
  console.log(`Synced ${syncedMarkets.length} configured markets without deleting existing chart records.`);
  return syncedMarkets;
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

    const records = parseMarketChart($, market);
    if (!records.length) {
      throw new Error('No chart records could be parsed from the market page');
    }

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
      summary.marketsWithoutRecords.push(market.slug);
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
    if (summary.chartsSkipped || summary.chartSaveFailures) {
      throw new Error('One or more market charts failed to sync; see the summary above.');
    }

  } catch (error) {
    console.error('\nSYNC ERROR:', error);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();

    console.log('\nMongoDB disconnected');
  }
}

main();
