const { asyncHandler } = require('../middleware/asyncHandler');

const { AppError } = require('../utils/AppError');

const { sendWhatsAppMessage } = require('../services/whatsapp.service');

const { createMessageLog } = require('../services/messageLog.service');

const subscriptionService = require('../services/subscription.service');
const { waSessionKeyForUser } = require('../services/whatsapp.service');
const { sendSubscriptionEmailIfEnabled } = require('../services/subscriptionEmail.service');

function normalizeNullableDate(value) {
  if (value == null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  // Protect against accidental epoch dates from bad payloads (0, 1970, etc.).
  if (d.getUTCFullYear() <= 1971) return null;
  return d;
}

function toPublicSub(sub) {
  const { senderSessionKey: _ignored, ...rest } = sub;
  return rest;
}


const create = asyncHandler(async (req, res) => {

  const data = req.body;
  const ownerUserId = req.user.id;

  const normalizedEndDate = normalizeNullableDate(data.endDate);
  const hasEnd = normalizedEndDate != null;

  const sub = await subscriptionService.createSubscription({

    userId: data.userId,
    ownerUserId,

    phone: data.phone,

    senderSessionKey: waSessionKeyForUser(ownerUserId),
    emailEnabled: Boolean(data.emailEnabled),
    recipientEmail: data.recipientEmail || null,

    startDate: data.startDate,

    endDate: normalizedEndDate,

    status: data.status || 'active',

    reminderDays: data.reminderDays ?? 3,

    reminderMessage: data.reminderMessage ?? '',

    reminderMessage1: data.reminderMessage1 ?? '',

    reminderMessage2: data.reminderMessage2 ?? '',

    reminderMessage3: data.reminderMessage3 ?? '',

    reminder1DaysBefore: data.reminder1DaysBefore ?? 3,

    reminder1Time: data.reminder1Time ?? '09:00',

    reminder2DaysBefore: data.reminder2DaysBefore ?? 1,

    reminder2Time: data.reminder2Time ?? '12:00',

    reminder3DaysBefore: data.reminder3DaysBefore ?? 0,

    reminder3Time: data.reminder3Time ?? '22:00',

    staggeredMonthlyFromStart: !hasEnd,

    endingSoon531: hasEnd,

    monthlyReminderDay: hasEnd ? null : data.monthlyReminderDay ?? null,

    maxReminders: data.maxReminders ?? 3

  });

  res.status(201).json({ success: true, data: toPublicSub(sub) });

});



const list = asyncHandler(async (req, res) => {

  const items = await subscriptionService.listSubscriptions(req.user.id);

  res.json({ success: true, data: items.map((x) => toPublicSub(x)) });

});



const expiring = asyncHandler(async (req, res) => {

  const days = req.query.days != null ? Number(req.query.days) : 3;

  const items = await subscriptionService.listExpiringWithinDays(days, req.user.id);

  res.json({ success: true, data: items.map((x) => toPublicSub(x)), days });

});



const update = asyncHandler(async (req, res) => {

  const { id } = req.params;
  const ownerUserId = req.user.id;

  const body = { ...req.body };
  delete body.senderSessionKey;
  body.senderSessionKey = waSessionKeyForUser(ownerUserId);
  if (body.emailEnabled !== undefined) body.emailEnabled = Boolean(body.emailEnabled);
  if (body.recipientEmail !== undefined) {
    const v = String(body.recipientEmail || '').trim();
    body.recipientEmail = v || null;
  }

  if (body.endDate !== undefined) {
    body.endDate = normalizeNullableDate(body.endDate);

    const hasEnd = body.endDate != null;

    body.staggeredMonthlyFromStart = !hasEnd;

    body.endingSoon531 = hasEnd;

    if (hasEnd) body.monthlyReminderDay = null;

  }

  const sub = await subscriptionService.updateSubscription(id, body, ownerUserId);

  res.json({ success: true, data: toPublicSub(sub) });

});

const remove = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await subscriptionService.deleteSubscription(id, req.user.id);
  res.json({ success: true, message: 'Abunəlik silindi.' });
});



const sendReminder = asyncHandler(async (req, res) => {

  const { id } = req.params;
  const ownerUserId = req.user.id;

  const result = await subscriptionService.sendSubscriptionReminderNow(id, ownerUserId);

  const { sub, text, mode, slot } = result;

  const sentAt = new Date();

  try {

    await sendWhatsAppMessage(sub.phone, text, waSessionKeyForUser(ownerUserId));
    await sendSubscriptionEmailIfEnabled(sub, text).catch((e) => {
      console.error('[subscription email] send failed:', e.message);
    });

    if (mode === 'ending' && slot != null) {

      await subscriptionService.markReminderSlotSent(id, slot);

    } else if (mode === 'recurring' && slot != null && result.nextBillingAt) {
      await subscriptionService.markRecurringSlotSent(id, slot, result.nextBillingAt);
    } else {

      await subscriptionService.incrementReminderStats(id);

    }

    await createMessageLog({

      userId: sub.userId,
      ownerUserId,

      phone: sub.phone,

      message: text,

      status: 'sent',

      type: 'auto',

      sentAt

    });

    res.json({ success: true, message: 'Xatırlatma göndərildi.' });

  } catch (err) {

    await createMessageLog({

      userId: sub.userId,
      ownerUserId,

      phone: sub.phone,

      message: text,

      status: 'failed',

      type: 'auto',

      sentAt

    }).catch(() => {});

    if (err.code === 'WA_NOT_READY') {

      throw new AppError(err.message, 503, err.code);

    }

    throw new AppError(err.message || 'Göndərmə uğursuz', 500);

  }

});



module.exports = { create, list, expiring, update, remove, sendReminder };

