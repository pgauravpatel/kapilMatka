import 'dotenv/config';
import { z } from 'zod';

const schema=z.object({
  PORT:z.coerce.number().int().positive().default(5000),
  NODE_ENV:z.enum(['development','test','production']).default('development'),
  MONGODB_URI:z.string().trim().min(1,{message:'MONGODB_URI is required'}),
  CLIENT_URL:z.string().trim().default('http://localhost:5173'),
  LOG_LEVEL:z.enum(['debug','info','warn','error']).default('debug'),
  LIVE_RESULT_POLL_INTERVAL_MS:z.coerce.number().int().positive().default(60000),
  JWT_SECRET:z.string().trim().min(32,{message:'JWT_SECRET must be at least 32 characters'}).default('Kapil-Matka-development-secret-change-me-32'),
  JWT_EXPIRES_IN:z.string().trim().default('7d'),
  EMAIL_CREDENTIAL_ENCRYPTION_KEY:z.string().trim().default(''),
  EMAIL_PROVIDER:z.enum(['nodemailer','resend']).default('nodemailer'),
  RESEND_API_KEY:z.string().trim().default(''),
  RESEND_FROM_EMAIL:z.string().trim().email().or(z.literal('')).default(''),
  EMAIL_PROVIDER_TIMEOUT_MS:z.coerce.number().int().positive().max(120000).default(10000)
});

export function loadEnv(){const parsed=schema.safeParse(process.env);if(!parsed.success){throw new Error(`Environment validation failed: ${parsed.error.issues.map(i=>i.message).join(', ')}`)}return parsed.data}
