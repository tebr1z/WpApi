const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/AppError');
const { waSessionKeyForUser, sendWhatsAppMessage } = require('./whatsapp.service');

const OTP_TTL_MS = 10 * 60 * 1000;

function getMasterAdminEmail() {
  return String(process.env.MASTER_ADMIN_EMAIL || 'tabrizyh@code.edu.az')
    .trim()
    .replace(/^["']+|["']+$/g, '')
    .toLowerCase();
}

/**
 * Master admin: əvvəlcə isMasterAdmin; yoxdursa .env MASTER_ADMIN_EMAIL ilə — bayraq və admin rolu bərpa olunur.
 */
async function resolveMasterAdminUser() {
  let master = await prisma.user.findFirst({
    where: { isMasterAdmin: true },
    select: { id: true, whatsappPhoneE164: true, email: true }
  });
  if (master) return master;

  const email = getMasterAdminEmail();
  let byEmail = await prisma.user.findUnique({
    where: { email },
    select: { id: true, whatsappPhoneE164: true, email: true }
  });
  if (!byEmail) {
    try {
      byEmail = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true, whatsappPhoneE164: true, email: true }
      });
    } catch {
      /* bəzi SQLite / providerlər */
    }
  }
  if (!byEmail) return null;

  await prisma.user.update({
    where: { id: byEmail.id },
    data: { isMasterAdmin: true, role: 'admin' }
  });
  return { id: byEmail.id, whatsappPhoneE164: byEmail.whatsappPhoneE164, email: byEmail.email };
}

async function deliverOtp(adminId, phone, otp) {
  const text = `Təsdiq kodu: ${otp}\nKod 10 dəqiqə keçərlidir.`;
  try {
    await sendWhatsAppMessage(phone, text, waSessionKeyForUser(adminId));
  } catch (e) {
    const errMsg =
      e.code === 'WA_NOT_READY'
        ? 'Admin panelində WhatsApp bağlı deyil — OTP göndərilmədi. Dashboardda QR ilə WhatsAppı qoşun.'
        : e.message || 'WhatsApp göndərmə xətası';
    throw new AppError(errMsg, 503);
  }
}

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-secret-change-me';
}

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role || 'user' },
    getJwtSecret(),
    { expiresIn: '30d' }
  );
}

/**
 * Hər yeni qeydiyyat: OTP (master WhatsApp sessiyası) — təsdiq olmadan token və giriş yoxdur.
 */
async function register({ name, email, phone, password }) {
  const emailNorm = String(email).trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (existing) throw new AppError('Bu email artıq qeydiyyatdan keçib', 400);

  const master = await resolveMasterAdminUser();
  if (!master?.id) {
    throw new AppError('Master admin tapılmadı — npm run seed:admin və DATABASE_URL yoxlayın.', 503);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, 10);
  const expires = new Date(Date.now() + OTP_TTL_MS);

  await deliverOtp(master.id, phone, otp);

  const user = await prisma.user.create({
    data: {
      name,
      email: emailNorm,
      phone,
      passwordHash,
      role: 'user',
      phoneVerifiedAt: null,
      phoneOtpHash: otpHash,
      phoneOtpExpiresAt: expires
    }
  });
  return { user, token: null, needsPhoneVerification: true };
}

async function verifyPhone({ email, code }) {
  const emailNorm = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (!user) throw new AppError('İstifadəçi tapılmadı', 404);
  if (user.phoneVerifiedAt) throw new AppError('Telefon artıq təsdiqlənib', 400);
  if (!user.phoneOtpHash || !user.phoneOtpExpiresAt) {
    throw new AppError('Təsdiq kodu tələb olunmur', 400);
  }
  if (new Date() > user.phoneOtpExpiresAt) {
    throw new AppError('Kodun müddəti bitib — «Kodu yenidən göndər» düyməsindən istifadə edin', 400);
  }

  const ok = await bcrypt.compare(String(code).trim(), user.phoneOtpHash);
  if (!ok) throw new AppError('Yanlış kod', 400);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: {
      phoneVerifiedAt: new Date(),
      phoneOtpHash: null,
      phoneOtpExpiresAt: null
    }
  });
  const token = signToken(updated);
  return { user: updated, token };
}

async function resendPhoneOtp({ email, password }) {
  const emailNorm = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (!user) throw new AppError('Email və ya şifrə yalnışdır', 401);
  const pwOk = await bcrypt.compare(password, user.passwordHash);
  if (!pwOk) throw new AppError('Email və ya şifrə yalnışdır', 401);
  if (user.phoneVerifiedAt) throw new AppError('Telefon artıq təsdiqlənib', 400);

  const master = await resolveMasterAdminUser();
  const adminId = master?.id ?? null;
  if (!adminId) {
    throw new AppError(
      `Master admin tapılmadı (${getMasterAdminEmail()}). DB-də master istifadəçi və ya WhatsApp OTP üçün master sessiyası yoxdur — npm run seed:admin, Dashboard QR.`,
      400
    );
  }

  const otp = String(crypto.randomInt(100000, 1000000));
  const otpHash = await bcrypt.hash(otp, 10);
  const expires = new Date(Date.now() + OTP_TTL_MS);

  await deliverOtp(adminId, user.phone, otp);

  await prisma.user.update({
    where: { id: user.id },
    data: { phoneOtpHash: otpHash, phoneOtpExpiresAt: expires }
  });
  return { ok: true };
}

async function login({ email, password }) {
  const emailNorm = String(email).trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email: emailNorm } });
  if (!user) throw new AppError('Email və ya şifrə yalnışdır', 401);
  const pwOk = await bcrypt.compare(password, user.passwordHash);
  if (!pwOk) throw new AppError('Email və ya şifrə yalnışdır', 401);
  if (!user.phoneVerifiedAt) {
    return { needsPhoneVerification: true, user };
  }
  const token = signToken(user);
  return { needsPhoneVerification: false, user, token };
}

async function getUserById(id) {
  return prisma.user.findUnique({ where: { id } });
}

module.exports = {
  register,
  verifyPhone,
  resendPhoneOtp,
  login,
  getUserById,
  getMasterAdminEmail,
  resolveMasterAdminUser
};
