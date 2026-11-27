import { z } from 'zod';
export const authPlaceholderSchema=z.object({body:z.object({}).passthrough().optional()}).passthrough();
