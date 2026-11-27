import { z } from 'zod';
import { getForumPostContentError, sanitizeForumPostContent } from '../utils/forumPostContent.js';

export const forumPostContentSchema = z.string().transform((content, context) => {
  const sanitized = sanitizeForumPostContent(content);
  const error = getForumPostContentError(sanitized.text, sanitized.characterCount);
  if (error) {
    context.addIssue({ code: 'custom', message: error });
  }
  return sanitized.html;
});

export const createForumPostSchema = z.object({
  body: z.object({
    content: forumPostContentSchema,
    marketResultId: z.string().optional()
  }),
  params: z.object({}).passthrough(),
  query: z.object({}).passthrough()
});
