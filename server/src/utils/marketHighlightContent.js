import { load } from 'cheerio';

const allowedTags = new Set(['p', 'br', 'strong', 'em', 'u', 'ul', 'ol', 'li']);
const removedTags = 'script,style,iframe,object,embed,svg,math,video,audio,source,template';

function nodeText(node) {
  if (node.type === 'text') return node.data;
  if (node.type !== 'tag') return (node.children || []).map(nodeText).join('');

  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return '\n';
  const text = (node.children || []).map(nodeText).join('');
  return ['p', 'li'].includes(tag) ? `${text}\n` : text;
}

export function sanitizeMarketHighlightContent(content) {
  const $ = load(typeof content === 'string' ? content : '', {}, false);
  const root = $.root();

  root.find(removedTags).remove();
  root.find('*').each((_, element) => {
    const tag = element.tagName.toLowerCase();
    if (!allowedTags.has(tag)) {
      $(element).replaceWith($(element).contents());
      return;
    }

    for (const attribute of Object.keys(element.attribs || {})) {
      $(element).removeAttr(attribute);
    }
  });

  const html = root.html() || '';
  const text = root.contents().toArray().map(nodeText).join('').replace(/\n+$/, '');
  return { html, text, characterCount: Array.from(text).length };
}