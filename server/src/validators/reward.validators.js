import { z } from 'zod';
export const rewardSchema=z.object({body:z.object({points:z.number().int().positive()}).passthrough(),params:z.object({}).passthrough(),query:z.object({}).passthrough()});
