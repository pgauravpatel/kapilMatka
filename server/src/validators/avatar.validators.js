import { z } from 'zod';

function isValidAvatar(value) {
  if (value === null) return true;
  const match = value.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return false;

  const [, type, encoded] = match;
  const bytes = Buffer.from(encoded, 'base64');
  if (!bytes.length || bytes.length > 256 * 1024) return false;
  if (type === 'jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (type === 'png') return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP';
}

export const avatarSchema = z.object({
  body: z.object({
    avatar: z.string().max(350000).nullable().refine(isValidAvatar, 'Upload a JPEG, PNG, or WebP image up to 256 KB'),
  }),
  query: z.object({}).passthrough(),
  params: z.object({}).passthrough(),
});