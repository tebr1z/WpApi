/**
 * Master admin istifadəçisi: .env-də MASTER_ADMIN_PASSWORD mütləqdir.
 * Email: MASTER_ADMIN_EMAIL (default: tabrizyh@code.edu.az)
 *
 * İşlətmə: npm run seed:admin
 *
 * DATABASE_URL və ya DATABASE_USER/PASSWORD/HOST/NAME — server ilə eyni .env
 */
const path = require('path');
const root = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(root, '.env') });

const { ensureDatabaseUrl } = require('../src/config/env');
ensureDatabaseUrl();

const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const email = String(process.env.MASTER_ADMIN_EMAIL || 'tabrizyh@code.edu.az')
  .trim()
  .replace(/^["']+|["']+$/g, '')
  .toLowerCase();
const password = process.env.MASTER_ADMIN_PASSWORD;

async function main() {
  if (!password || password.length < 6) {
    console.error('[seed] .env faylında MASTER_ADMIN_PASSWORD təyin edin (min 6 simvol).');
    process.exit(1);
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const name = process.env.MASTER_ADMIN_NAME || 'Master Admin';
  const phone = (process.env.MASTER_ADMIN_PHONE || '000000000000').trim();

  const user = await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name,
      phone,
      passwordHash,
      role: 'admin',
      isMasterAdmin: true,
      phoneVerifiedAt: new Date()
    },
    update: {
      passwordHash,
      role: 'admin',
      isMasterAdmin: true,
      name,
      phoneVerifiedAt: new Date()
    }
  });

  await prisma.user.updateMany({
    where: { email: { not: email } },
    data: { isMasterAdmin: false }
  });

  console.log('[seed] Master admin hazırdır:', user.email, 'role=', user.role);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
