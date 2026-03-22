const { z } = require('zod');

/**
 * Default PostgreSQL (lokal):
 * - istifadəçi: postgres
 * - parol: 1234
 * - host: localhost, port: 5432
 * - verilənlər bazası: whatsapp
 *
 * Əvvəlcə PostgreSQL-də yaradın: CREATE DATABASE whatsapp;
 */
const DEFAULT_DATABASE_URL =
  'postgresql://postgres:1234@localhost:5432/whatsapp?schema=public';

/**
 * Parolu birbaşa URL-də yazmaq əvəzinə DATABASE_USER, DATABASE_PASSWORD və s.
 * istifadə edin — parol URL-də xüsusi simvollar (@, #, :, %) olduqda düzgün kodlanır.
 */
function buildDatabaseUrlFromParts() {
  const password = process.env.DATABASE_PASSWORD;
  if (password === undefined || String(password).trim() === '') {
    return null;
  }
  const user = process.env.DATABASE_USER || 'postgres';
  const host = process.env.DATABASE_HOST || 'localhost';
  const port = process.env.DATABASE_PORT || '5432';
  const name = process.env.DATABASE_NAME || 'whatsapp';
  const schema = process.env.DATABASE_SCHEMA || 'public';
  const u = encodeURIComponent(user);
  const p = encodeURIComponent(password);
  return `postgresql://${u}:${p}@${host}:${port}/${name}?schema=${encodeURIComponent(schema)}`;
}

function ensureDatabaseUrl() {
  const raw = process.env.DATABASE_URL && String(process.env.DATABASE_URL).trim();
  if (raw) {
    return;
  }
  const built = buildDatabaseUrlFromParts();
  if (built) {
    process.env.DATABASE_URL = built;
    return;
  }
  process.env.DATABASE_URL = DEFAULT_DATABASE_URL;
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1),
  CAMPAIGN_DELAY_MS: z.coerce.number().default(2000),
  CRON_TZ: z.string().optional(),
  SHOW_BROWSER: z.enum(['0', '1']).optional()
});

function loadEnv() {
  ensureDatabaseUrl();
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error('Invalid environment variables:', parsed.error.flatten().fieldErrors);
    throw new Error('Invalid environment configuration');
  }
  return parsed.data;
}

module.exports = {
  loadEnv,
  envSchema,
  ensureDatabaseUrl,
  buildDatabaseUrlFromParts,
  DEFAULT_DATABASE_URL
};
