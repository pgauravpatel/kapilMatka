import { load } from 'cheerio';
import Market from '../models/Market.js';
import ForumComposerSettings from '../models/ForumComposerSettings.js';
import { sanitizeForumPostContent, getForumPostContentError } from './forumPostContent.js';

const configLimits = { ank: 'ankLimit', jodi: 'jodiLimit', panel: 'panelLimit' };
const digitsByField = { ank: 1, jodi: 2, panel: 3 };

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
}

export function buildForumPostContent(composition, marketName) {
  const center = value => `<p style="text-align:center">${value}</p>`;
  const lines = [center(`<strong>${escapeHtml(marketName)}</strong>`), center(composition.position === 'open' ? 'Open' : 'Close')];
  for (const field of ['ank', 'jodi', 'panel']) {
    const values = composition[field].filter(Boolean);
    if (values.length) lines.push(center(values.join('---')));
  }
  const details = sanitizeForumPostContent(composition.details).html;
  if (details) {
    const $ = load(details, {}, false);
    if (!$.root().find('p').length) $.root().html(center($.root().html() || ''));
    else $.root().find('p').attr('style', 'text-align: center');
    lines.push($.root().html());
  }
  return lines.join('');
}

export function validateForumPostComposition(composition, settings) {
  for (const [field, settingKey] of Object.entries(configLimits)) {
    const maximum = settings?.[settingKey] ?? 10;
    const values = composition[field];
    if (field === 'jodi' && composition.position === 'close') {
      if (values.length) return 'Jodi fields are available only for the Open position.';
      continue;
    }
    if (maximum > 0 && values.length === 0) return `${field[0].toUpperCase()}${field.slice(1)} needs at least one field.`;
    if (values.length > maximum) return `${field[0].toUpperCase()}${field.slice(1)} accepts at most ${maximum} fields in this forum.`;
    if (values.some(value => !new RegExp(`^\\d{${digitsByField[field]}}$`).test(value))) {
      return `${field[0].toUpperCase()}${field.slice(1)} values must contain exactly ${digitsByField[field]} digit${digitsByField[field] === 1 ? '' : 's'}.`;
    }
  }
  return null;
}

export function validateComposedPost(content) {
  const sanitized = sanitizeForumPostContent(content);
  return { sanitized, error: getForumPostContentError(sanitized.text, sanitized.characterCount) };
}

export async function resolveForumPostContent(composition, forumType) {
  const [market, settings] = await Promise.all([
    Market.findOne({ _id: composition.marketId, isActive: true }).select('name').lean(),
    ForumComposerSettings.findOne({ forumType }).lean(),
  ]);
  if (!market) return { error: 'Choose an active market.' };
  const settingsError = validateForumPostComposition(composition, settings);
  if (settingsError) return { error: settingsError };
  const content = buildForumPostContent(composition, market.name);
  const { sanitized, error } = validateComposedPost(content);
  return { content: sanitized.html, error };
}

export function getIndiaLocalDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function isDailyMarketPositionDuplicate(error) {
  return error?.code === 11000
    && error?.keyPattern?.composerMarketId
    && error?.keyPattern?.composerDate
    && error?.keyPattern?.composerPosition;
}
