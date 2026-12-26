import * as cheerio from 'cheerio';

export function parseLiveResults(html) {
  const $ = cheerio.load(html);
  const container = $('.lv-mc').first();
  const entries = [];

  if (container.length) {
    const values = container.find('.lu-num');

    container.find('.lu-name').each((index, element) => {
      const name = $(element).text().replace(/\s+/g, ' ').trim();
      if (!name) return;

      const result = values.eq(index).text().replace(/\s+/g, ' ').trim();
      const key = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      entries.push({ name, key, result: result || 'Loading...' });
    });
  }

  $('h4').each((index, element) => {
    const name = $(element).text().replace(/\s+/g, ' ').trim();
    const key = name.toLowerCase().replace(/\s+/g, '-');
    if (key !== 'golden-ank' && key !== 'final-ank') return;

    const result = $(element)
      .closest('.j52g4')
      .find('p')
      .first()
      .clone()
      .find('br')
      .replaceWith('\n')
      .end()
      .text()
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .join('\n');

    if (result) entries.push({ name, key, result });
  });

  if (!entries.length) {
    throw new Error('No live result entries or ank values were found in the source page');
  }

  return entries;
}

export default parseLiveResults;