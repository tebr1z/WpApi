require('dotenv').config();

const { ensureDatabaseUrl, loadEnv } = require('./config/env');
ensureDatabaseUrl();

const { prisma } = require('./lib/prisma');
const { createApp } = require('./app');
const { initWhatsAppClient } = require('./services/whatsapp.service');
const { startAllCrons } = require('./cron');
const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

function ensureSqliteSchema() {
  const url = process.env.DATABASE_URL || '';
  if (!url.startsWith('file:')) return;
  const dbPath = url.replace(/^file:/, '').replace(/^\.\//, '');
  const absolute = path.isAbsolute(dbPath) ? dbPath : path.join(process.cwd(), dbPath);
  if (fs.existsSync(absolute)) return;
  console.log('[db] SQLite verilənlər bazası yoxdur — sxema yaradılır (prisma db push)...');
  try {
    execSync('node scripts/run-prisma.js db push', {
      stdio: 'inherit',
      cwd: process.cwd(),
      env: process.env
    });
  } catch (e) {
    console.warn('[db] Avtomatik db push alınmadı. Əl ilə işlədin: npx prisma db push');
  }
}

async function bootstrap() {
  loadEnv();
  const PORT = process.env.PORT || 3000;

  ensureSqliteSchema();

  await prisma.$connect();
  console.log('[db] Prisma qoşuldu:', process.env.DATABASE_URL?.replace(/:[^:@]+@/, ':****@'));

  initWhatsAppClient();
  startAllCrons();

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`[server] http://localhost:${PORT}`);
    console.log('[server] API: /subscriptions (GET, POST, PATCH/:id, POST/:id/send-reminder), /expiring');
    console.log('[server] POST /send-message, POST /schedule-message, DELETE /scheduled-messages/:id, GET /messages');
    console.log('[server] Panel: GET / (veb UI), /api/* köhnə endpointlər');
  });
}

bootstrap().catch((e) => {
  console.error('Server başlamadı:', e);
  process.exit(1);
});
