require('dotenv').config();

const { ensureDatabaseUrl, loadEnv } = require('./config/env');
ensureDatabaseUrl();

const { prisma } = require('./lib/prisma');
const { createApp } = require('./app');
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

  try {
    const auth = require('./services/auth.service');
    const m = await auth.resolveMasterAdminUser();
    if (m) {
      const wa = m.whatsappPhoneE164
        ? `+${String(m.whatsappPhoneE164).replace(/\D/g, '')}`
        : 'qoşulmayıb (Dashboard QR)';
      console.log(`[master] ${m.email} — WhatsApp DB: ${wa}`);
    } else {
      console.warn(
        '[master] MASTER_ADMIN_EMAIL=',
        auth.getMasterAdminEmail(),
        '→ DB-də istifadəçi yoxdur — npm run seed:admin və DATABASE_URL eyni DB olmalıdır'
      );
    }
  } catch (e) {
    console.warn('[master] yoxlama:', e.message);
  }

  /** WhatsApp initWhatsAppClient() burada ÇAĞIRILMIR — yalnız JWT ilə /api/qr (waSessionKeyForUser). */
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
