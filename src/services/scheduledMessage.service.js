const { prisma } = require('../lib/prisma');
const { AppError } = require('../utils/AppError');

async function createScheduledMessage(data) {
  return prisma.scheduledMessage.create({ data });
}

async function findPendingDue(now = new Date()) {
  return prisma.scheduledMessage.findMany({
    where: {
      status: 'pending',
      sendDate: { lte: now }
    },
    orderBy: { sendDate: 'asc' }
  });
}

async function markSent(id) {
  return prisma.scheduledMessage.update({
    where: { id },
    data: { status: 'sent' }
  });
}

async function listScheduled(query = {}) {
  const { ownerUserId, status, limit = 100, offset = 0 } = query;
  const where = { ownerUserId };
  if (status === 'pending' || status === 'sent') {
    where.status = status;
  }
  const take = Math.min(Number(limit) || 100, 500);
  const skip = Number(offset) || 0;
  const [items, total] = await Promise.all([
    prisma.scheduledMessage.findMany({
      where,
      orderBy: [{ status: 'asc' }, { sendDate: 'asc' }],
      take,
      skip
    }),
    prisma.scheduledMessage.count({ where })
  ]);
  return { items, total };
}

async function deleteScheduledMessage(id, ownerUserId) {
  const result = await prisma.scheduledMessage.deleteMany({ where: { id, ownerUserId } });
  if (result.count === 0) {
    throw new AppError('Planlaşdırılmış mesaj tapılmadı', 404);
  }
}

module.exports = {
  createScheduledMessage,
  findPendingDue,
  markSent,
  listScheduled,
  deleteScheduledMessage
};
