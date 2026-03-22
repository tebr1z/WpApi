/**
 * Prisma CLI üçün .env + ensureDatabaseUrl() (DATABASE_USER / DATABASE_PASSWORD və s.)
 * — package.json-da sabit DATABASE_URL olmadan eyni məlumatla işləyir.
 */
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');
require('dotenv').config({ path: path.join(root, '.env') });

const { ensureDatabaseUrl } = require('../src/config/env');
ensureDatabaseUrl();

const prismaArgs = process.argv.slice(2);
if (prismaArgs.length === 0) {
  console.error('İstifadə: node scripts/run-prisma.js <prisma əmri> [arqumentlər]');
  console.error('Nümunə: node scripts/run-prisma.js db push');
  process.exit(1);
}

const result = spawnSync('npx', ['prisma', ...prismaArgs], {
  stdio: 'inherit',
  env: process.env,
  cwd: root,
  shell: true
});

process.exit(result.status ?? 1);
