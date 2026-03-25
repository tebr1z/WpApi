const { prisma } = require('../lib/prisma');

async function createMessageLog(data) {
  return prisma.messageLog.create({ data });
}

async function listMessageLogs(query = {}) {
  const { ownerUserId, userId, limit = 100, offset = 0 } = query;
  const where = { ownerUserId };
  if (userId) where.userId = userId;
  const [items, total] = await Promise.all([
    prisma.messageLog.findMany({
      where,
      orderBy: { sentAt: 'desc' },
      take: Math.min(Number(limit) || 100, 500),
      skip: Number(offset) || 0
    }),
    prisma.messageLog.count({ where })
  ]);
  return { items, total };
}

module.exports = { createMessageLog, listMessageLogs };
