const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/AppError');
const { sendWhatsAppMessage, waSessionKeyForUser } = require('./whatsapp.service');

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function listAllUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isMasterAdmin: true,
      phoneVerifiedAt: true,
      emailVerifiedAt: true,
      whatsappLinkedAt: true,
      whatsappPhoneE164: true,
      createdAt: true
    },
    orderBy: { createdAt: 'desc' }
  });
}

async function verifyUserEmailByAdmin(userId) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) throw new AppError('İstifadəçi tapılmadı', 404);
  return prisma.user.update({
    where: { id: userId },
    data: {
      emailVerifiedAt: new Date(),
      emailOtpHash: null,
      emailOtpExpiresAt: null
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isMasterAdmin: true,
      phoneVerifiedAt: true,
      emailVerifiedAt: true,
      whatsappLinkedAt: true,
      whatsappPhoneE164: true,
      createdAt: true
    }
  });
}

async function verifyUserPhoneByAdmin(userId) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u) throw new AppError('İstifadəçi tapılmadı', 404);
  return prisma.user.update({
    where: { id: userId },
    data: {
      phoneVerifiedAt: new Date(),
      phoneOtpHash: null,
      phoneOtpExpiresAt: null
    },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isMasterAdmin: true,
      phoneVerifiedAt: true,
      emailVerifiedAt: true,
      whatsappLinkedAt: true,
      whatsappPhoneE164: true,
      createdAt: true
    }
  });
}

async function deleteUserByAdmin(targetUserId, requestingUserId) {
  if (targetUserId === requestingUserId) {
    throw new AppError('Öz hesabınızı silə bilməzsiniz', 400);
  }
  const target = await prisma.user.findUnique({ where: { id: targetUserId } });
  if (!target) throw new AppError('İstifadəçi tapılmadı', 404);
  if (target.isMasterAdmin) {
    throw new AppError('Master admin hesabı silinə bilməz', 403);
  }

  await prisma.$transaction(async (tx) => {
    await tx.mailSetting.deleteMany({ where: { ownerUserId: targetUserId } });
    await tx.scheduledMessage.deleteMany({ where: { ownerUserId: targetUserId } });
    await tx.messageLog.deleteMany({ where: { ownerUserId: targetUserId } });
    await tx.subscription.deleteMany({ where: { ownerUserId: targetUserId } });
    await tx.user.delete({ where: { id: targetUserId } });
  });

  return { ok: true };
}

/**
 * Admin öz qoşulmuş WhatsApp hesabından çoxlu nömrəyə eyni mesajı göndərir.
 */
async function broadcastFromAdmin(adminUserId, message, phones) {
  const sessionKey = waSessionKeyForUser(adminUserId);
  const text = String(message ?? '').trim();
  if (!text) {
    const err = new Error('Mesaj boş ola bilməz');
    err.code = 'EMPTY_MESSAGE';
    throw err;
  }
  const delayMs = Math.max(0, parseInt(process.env.ADMIN_BROADCAST_DELAY_MS || '2000', 10));
  const results = [];
  for (const raw of phones) {
    const phone = String(raw ?? '').trim();
    if (phone.length < 5) continue;
    try {
      await sendWhatsAppMessage(phone, text, sessionKey);
      results.push({ phone, ok: true });
    } catch (e) {
      results.push({ phone, ok: false, error: e.message || String(e) });
    }
    if (delayMs > 0) await sleep(delayMs);
  }
  return { results, total: results.length, okCount: results.filter((r) => r.ok).length };
}

module.exports = {
  listAllUsers,
  broadcastFromAdmin,
  verifyUserEmailByAdmin,
  verifyUserPhoneByAdmin,
  deleteUserByAdmin
};
