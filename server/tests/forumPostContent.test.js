import { describe, expect, it } from 'vitest';
import { getForumPostContentError, sanitizeForumPostContent } from '../src/utils/forumPostContent.js';
import { forumPostContentSchema } from '../src/validators/forum.validators.js';

describe('Guessing Forum post content', () => {
  it('keeps only safe text formatting and removes attributes and embedded content', () => {
    const result = sanitizeForumPostContent(
      '<p onclick="alert(1)">Bold <strong>text</strong><a href="https://bad.example"> link</a></p><script>alert(1)</script><img src=x>'
    );

    expect(result.html).toBe('<p>Bold <strong>text</strong> link</p>');
    expect(result.text).toBe('Bold text link');
  });

  it('rejects empty or over-limit visible content', () => {
    expect(getForumPostContentError(' \n\u200B')).toBe('Post content cannot be empty.');
    expect(getForumPostContentError('a'.repeat(2001))).toBe('Post content cannot exceed 2,000 characters.');
    expect(getForumPostContentError('a'.repeat(2000))).toBeNull();
    expect(forumPostContentSchema.safeParse('<p><br></p><p>&nbsp;</p>').success).toBe(false);
  });

  it.each([
    '+91 98765 43210',
    '98765-43210',
    'https://example.com/path',
    'bit.ly/post',
    'example.in',
    '127.0.0.1:8080',
    'hello@example.com'
  ])('rejects restricted contact details or links: %s', (text) => {
    expect(getForumPostContentError(text)).not.toBeNull();
  });

  it('sanitizes and validates content through the request schema', () => {
    const valid = forumPostContentSchema.safeParse('<p><strong>Hello</strong><br>forum</p>');
    const invalid = forumPostContentSchema.safeParse('<p>hello@example.com</p>');

    expect(valid.success).toBe(true);
    expect(valid.data).toBe('<p><strong>Hello</strong><br>forum</p>');
    expect(invalid.success).toBe(false);
  });
});
