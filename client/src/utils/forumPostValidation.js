const emailPattern = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i;
const mobilePattern = /(?:^|[^\d])(?:(?:\+?91|0091)[\s-]*)?[6-9](?:[\s-]?\d){9}(?!\d)/;
const urlPattern = /(?:https?:\/\/|ftp:\/\/|www\.)\S+|(?:^|[^\w@])(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?|(?:^|[\s([{])(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:[/?#][^\s]*)?/i;

export function getForumPostValidationError(text) {
  const characterCount = Array.from(text).length;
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
  return '';
}

export function getForumPostText(content) {
  const template = document.createElement('template');
  template.innerHTML = content;

  function readNode(node) {
    if (node.nodeType === Node.TEXT_NODE) return node.nodeValue || '';
    if (node.nodeType !== Node.ELEMENT_NODE) return Array.from(node.childNodes).map(readNode).join('');
    if (node.tagName === 'BR') return '\n';

    const text = Array.from(node.childNodes).map(readNode).join('');
    return node.tagName === 'P' ? `${text}\n` : text;
  }

  return Array.from(template.content.childNodes).map(readNode).join('').replace(/\n+$/, '');
}

export function getForumPostEditorContent(content) {
  if (/<\/?(?:p|br|strong|em|u)\b/i.test(content)) return content;
  return `<p>${content.replace(/\r\n?|\n/g, '<br>')}</p>`;
}
