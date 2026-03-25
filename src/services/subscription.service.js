const { prisma } = require('../lib/prisma');

const { AppError } = require('../utils/AppError');

const {

  addCalendarMonths,

  startOfDay,

  sameCalendarDay,

  computeNextBillingDateTime,

  computeReminderSlotDateTime

} = require('../utils/subscriptionDates');



function endOfDay(d) {

  const x = new Date(d);

  x.setHours(23, 59, 59, 999);

  return x;

}



function daysBetween(from, to) {

  const a = startOfDay(from).getTime();

  const b = startOfDay(to).getTime();

  return Math.round((b - a) / (24 * 60 * 60 * 1000));

}



function isMonthlyReminderDay(dayOfMonth, date = new Date()) {

  const d = new Date(date);

  const y = d.getFullYear();

  const m = d.getMonth();

  const lastInMonth = new Date(y, m + 1, 0).getDate();

  const target = Math.min(dayOfMonth, lastInMonth);

  return d.getDate() === target;

}



function sameCalendarMonth(a, b) {

  const x = new Date(a);

  const y = new Date(b);

  return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth();

}

function isRecurringNoEnd(sub) {
  return Boolean(sub?.staggeredMonthlyFromStart && !sub?.endDate);
}

function getRecurringSlotBillingField(slot) {
  return `recurringSlot${slot}BillingAt`;
}

function attachRecurringCycleInfo(sub, now = new Date()) {
  if (!isRecurringNoEnd(sub)) {
    return { ...sub, nextBillingAt: null, daysUntilNextBilling: null };
  }
  const nextBillingAt = computeNextBillingDateTime(sub.startDate, now);
  const daysUntilNextBilling = nextBillingAt ? daysBetween(now, nextBillingAt) : null;
  return { ...sub, nextBillingAt, daysUntilNextBilling };
}



/** slot: 1, 2 və ya 3 */

function getTextForSlot(sub, slot) {

  const key = `reminderMessage${slot}`;

  const raw = sub[key];

  const txt = raw != null ? String(raw).trim() : '';

  return txt || `Abunəlik xatırlatması (${slot})`;

}



function getTextMonthlyEndless(sub) {

  const idx = sub.remindersSent % 3;

  const keys = ['reminderMessage1', 'reminderMessage2', 'reminderMessage3'];

  const raw = sub[keys[idx]];

  const txt = raw != null ? String(raw).trim() : '';

  return txt || `Abunəlik xatırlatması (aylıq ${idx + 1})`;

}



function getReminderTextForSend(sub) {

  if (isRecurringNoEnd(sub)) {

    return getTextMonthlyEndless(sub);

  }

  const fallback = (sub.reminderMessage && String(sub.reminderMessage).trim()) || '';

  return fallback || `Abunəlik xatırlatması: ${sub.userId}`;

}



async function createSubscription(data) {

  return prisma.subscription.create({ data });

}



async function getSubscriptionById(id, ownerUserId) {
  if (ownerUserId) {
    return prisma.subscription.findFirst({ where: { id, ownerUserId } });
  }
  return prisma.subscription.findUnique({ where: { id } });

}



async function updateSubscription(id, data, ownerUserId) {
  if (!ownerUserId) return prisma.subscription.update({ where: { id }, data });
  const existing = await getSubscriptionById(id, ownerUserId);
  if (!existing) throw new AppError('Abunəlik tapılmadı', 404);
  return prisma.subscription.update({ where: { id }, data });

}

async function deleteSubscription(id, ownerUserId) {
  if (!ownerUserId) return prisma.subscription.delete({ where: { id } });
  const existing = await getSubscriptionById(id, ownerUserId);
  if (!existing) throw new AppError('Abunəlik tapılmadı', 404);
  return prisma.subscription.delete({ where: { id } });
}



async function listSubscriptions(ownerUserId) {
  const where = ownerUserId ? { ownerUserId } : undefined;
  const rows = await prisma.subscription.findMany({ where, orderBy: { createdAt: 'desc' } });
  return rows.map((x) => attachRecurringCycleInfo(x, new Date()));

}



async function listExpiringWithinDays(days = 3, ownerUserId) {

  const now = new Date();

  const until = new Date(now);

  until.setDate(until.getDate() + days);

  until.setHours(23, 59, 59, 999);



  return prisma.subscription.findMany({

    where: {

      ...(ownerUserId ? { ownerUserId } : {}),
      status: 'active',

      endDate: { not: null, gte: now, lte: until }

    },

    orderBy: { endDate: 'asc' }

  });

}



async function markExpiredSubscriptions() {

  const now = new Date();

  const result = await prisma.subscription.updateMany({

    where: {

      status: 'active',

      endDate: { not: null, lt: now }

    },

    data: { status: 'expired' }

  });

  return result.count;

}



async function findSubscriptionsNeedingReminderToday() {

  const today = new Date();

  const subs = await prisma.subscription.findMany({

    where: {

      status: 'active',

      staggeredMonthlyFromStart: false,

      endingSoon531: false,

      monthlyReminderDay: null,

      endDate: { not: null, gte: today }

    }

  });



  return subs.filter((s) => {

    const left = daysBetween(today, s.endDate);

    return left === s.reminderDays;

  });

}



function filterMonthlyRemindersForToday(subs, now = new Date()) {

  const todayEnd = endOfDay(now);

  return subs.filter((s) => {

    if (!s.monthlyReminderDay) return false;

    if (s.remindersSent >= s.maxReminders) return false;

    if (startOfDay(s.startDate) > todayEnd) return false;

    if (s.endDate && startOfDay(s.endDate) < startOfDay(now)) return false;

    if (!isMonthlyReminderDay(s.monthlyReminderDay, now)) return false;

    if (s.lastReminderSentAt && sameCalendarMonth(s.lastReminderSentAt, now)) return false;

    return true;

  });

}



async function findSubscriptionsNeedingMonthlyReminderToday(now = new Date()) {

  const all = await prisma.subscription.findMany({

    where: {

      status: 'active',

      staggeredMonthlyFromStart: false,

      monthlyReminderDay: { not: null }

    }

  });

  return filterMonthlyRemindersForToday(all, now);

}



function computeRecurringSlotDateTime(nextBillingAt, daysBefore, timeHHmm) {
  const target = computeReminderSlotDateTime(nextBillingAt, daysBefore, timeHHmm);
  if (!target) return null;
  if (target.getTime() >= new Date(nextBillingAt).getTime()) return null;
  return target;
}

/**
 * Sonsuz aylıq abunəlik: növbəti billing tarixindən əvvəl 1..3 slot
 */
async function findRecurringSlotsDue(now = new Date()) {
  const subs = await prisma.subscription.findMany({
    where: {
      status: 'active',
      staggeredMonthlyFromStart: true,
      endDate: null
    }
  });

  const out = [];
  for (const sub of subs) {
    const nextBillingAt = computeNextBillingDateTime(sub.startDate, now);
    if (!nextBillingAt) continue;

    const max = Math.min(3, Math.max(1, sub.maxReminders || 3));
    for (let slot = 1; slot <= max; slot++) {
      const field = getRecurringSlotBillingField(slot);
      const sentFor = sub[field];
      if (sentFor && new Date(sentFor).getTime() === nextBillingAt.getTime()) continue;

      const daysBefore = sub[`reminder${slot}DaysBefore`] ?? 0;
      const time = sub[`reminder${slot}Time`] ?? '09:00';
      const target = computeRecurringSlotDateTime(nextBillingAt, daysBefore, time);
      if (!target) continue;
      if (now.getTime() < target.getTime()) continue;

      out.push({ sub, slot, nextBillingAt });
    }
  }
  return out;
}



/**

 * Bitmə tarixi + ayarlanmış gün/saat — vaxtı keçibsə və hələ göndərilməyibsə

 */

async function findEndingSlotsDue(now = new Date()) {

  const subs = await prisma.subscription.findMany({

    where: {

      status: 'active',

      endingSoon531: true,

      endDate: { not: null, gte: startOfDay(now) }

    }

  });



  const out = [];

  for (const s of subs) {

    const max = Math.min(3, Math.max(1, s.maxReminders || 3));

    for (let slot = 1; slot <= max; slot++) {

      if (s[`reminderSlot${slot}SentAt`]) continue;

      const daysBefore = s[`reminder${slot}DaysBefore`] ?? 0;

      const time = s[`reminder${slot}Time`] ?? '09:00';

      const target = computeReminderSlotDateTime(s.endDate, daysBefore, time);

      if (!target) continue;

      if (now.getTime() < target.getTime()) continue;

      out.push({ sub: s, slot });

    }

  }

  return out;

}



async function incrementReminderStats(id) {

  return prisma.subscription.update({

    where: { id },

    data: {

      remindersSent: { increment: 1 },

      lastReminderSentAt: new Date()

    }

  });

}



async function markReminderSlotSent(id, slot) {

  const data = { lastReminderSentAt: new Date() };

  if (slot === 1) data.reminderSlot1SentAt = new Date();

  if (slot === 2) data.reminderSlot2SentAt = new Date();

  if (slot === 3) data.reminderSlot3SentAt = new Date();

  return prisma.subscription.update({ where: { id }, data });

}

async function markRecurringSlotSent(id, slot, nextBillingAt) {
  const field = getRecurringSlotBillingField(slot);
  const data = {
    remindersSent: { increment: 1 },
    lastReminderSentAt: new Date(),
    [field]: new Date(nextBillingAt)
  };
  return prisma.subscription.update({ where: { id }, data });
}



async function sendSubscriptionReminderNow(id, ownerUserId) {

  const sub = await getSubscriptionById(id, ownerUserId);

  if (!sub) throw new AppError('Abunəlik tapılmadı', 404);

  if (sub.status !== 'active') throw new AppError('Abunəlik aktiv deyil', 400);



  if (sub.endDate && sub.endingSoon531) {

    const max = Math.min(3, Math.max(1, sub.maxReminders || 3));

    for (let slot = 1; slot <= max; slot++) {

      if (!sub[`reminderSlot${slot}SentAt`]) {

        const text = getTextForSlot(sub, slot);

        return { sub, text, mode: 'ending', slot };

      }

    }

    throw new AppError('Seçilmiş bütün xatırlatmalar artıq göndərilib', 400);

  }



  if (isRecurringNoEnd(sub)) {
    const nextBillingAt = computeNextBillingDateTime(sub.startDate, new Date());
    if (!nextBillingAt) throw new AppError('Növbəti billing tarixi hesablana bilmədi', 400);

    const max = Math.min(3, Math.max(1, sub.maxReminders || 3));
    for (let slot = 1; slot <= max; slot++) {
      const field = getRecurringSlotBillingField(slot);
      const sentFor = sub[field];
      if (sentFor && new Date(sentFor).getTime() === nextBillingAt.getTime()) continue;

      const text = getTextForSlot(sub, slot);
      return { sub, text, mode: 'recurring', slot, nextBillingAt };
    }
    throw new AppError('Cari dövr üçün bütün xatırlatmalar artıq göndərilib', 400);
  }



  if (sub.remindersSent >= sub.maxReminders) {

    throw new AppError(`Maksimum xatırlatma sayı (${sub.maxReminders}) dolub`, 400);

  }

  const text = getReminderTextForSend(sub);

  return { sub, text, mode: 'other' };

}



module.exports = {

  createSubscription,

  getSubscriptionById,

  updateSubscription,

  deleteSubscription,

  listSubscriptions,

  listExpiringWithinDays,

  markExpiredSubscriptions,

  findSubscriptionsNeedingReminderToday,

  findSubscriptionsNeedingMonthlyReminderToday,

  findRecurringSlotsDue,

  findEndingSlotsDue,

  incrementReminderStats,

  markReminderSlotSent,

  markRecurringSlotSent,

  sendSubscriptionReminderNow,

  getReminderTextForSend,

  getTextForSlot,

  getTextMonthlyEndless,

  daysBetween,

  isMonthlyReminderDay,

  addCalendarMonths,

  computeNextBillingDateTime

};

