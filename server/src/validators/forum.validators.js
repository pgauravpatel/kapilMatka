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
    marketResultId: z.string().optional(),
    composition: z.object({
      marketId: z.string().regex(/^[a-f\d]{24}$/i, 'Select a valid market'),
      position: z.enum(['open', 'close']),
      ank: z.array(z.string().regex(/^\d$/)).max(10),
      jodi: z.array(z.string().regex(/^\d{2}$/)).max(10),
      panel: z.array(z.string().regex(/^\d{3}$/)).max(10),
      details: z.string().max(12000),
    }).optional(),
  }),
  params: z.object({}).passthrough(),
  query: z.object({}).passthrough()
});
