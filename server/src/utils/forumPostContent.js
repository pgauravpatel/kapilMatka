import { load } from 'cheerio';

const allowedTags = new Set(['p', 'br', 'strong', 'em', 'u']);
const removedTags = 'script,style,iframe,object,embed,svg,math,video,audio,source,template';

const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const mobilePattern = /(?:^|[^\d])(?:(?:\+?91|0091)[\s-]*)?[6-9](?:[\s-]?\d){9}(?!\d)/;
const urlPattern = /(?:https?:\/\/|ftp:\/\/|www\.)\S+|(?:^|[^\w@])(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?|(?:^|[\s([{])(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:[/?#][^\s]*)?/i;

function nodeText(node) {
  if (node.type === 'text') return node.data;
  if (node.type !== 'tag') return (node.children || []).map(nodeText).join('');

  const tag = node.tagName.toLowerCase();
  if (tag === 'br') return '\n';

  const text = (node.children || []).map(nodeText).join('');
  return tag === 'p' ? `${text}\n` : text;
}

export function sanitizeForumPostContent(content) {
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
      if (attribute === 'style' && tag === 'p' && /^\s*text-align\s*:\s*center\s*;?\s*$/i.test(element.attribs.style)) {
        $(element).attr('style', 'text-align: center');
      } else {
        $(element).removeAttr(attribute);
      }
    }
  });

  const html = root.html() || '';
  const text = root.contents().toArray().map(nodeText).join('').replace(/\n+$/, '');
  return { html, text, characterCount: Array.from(text).length };
}

export function getForumPostContentError(text, characterCount = Array.from(text).length) {
  if (!text.replace(/[\s\u200B-\u200D\uFEFF]/gu, '')) {
    return 'Post content cannot be empty.';
  }
  if (characterCount > 2000) {
    return 'Post content cannot exceed 2,000 characters.';
  }
  if (mobilePattern.test(text)) {
    return 'Mobile numbers are not allowed in forum posts.';
  }
  if (emailPattern.test(text)) {
    return 'Email addresses are not allowed in forum posts.';
  }
  if (urlPattern.test(text)) {
    return 'Website links and domain names are not allowed in forum posts.';
  }
  return null;
}
