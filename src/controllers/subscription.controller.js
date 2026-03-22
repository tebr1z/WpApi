const { asyncHandler } = require('../middleware/asyncHandler');

const { AppError } = require('../utils/AppError');

const { sendWhatsAppMessage } = require('../services/whatsapp.service');

const { createMessageLog } = require('../services/messageLog.service');

const subscriptionService = require('../services/subscription.service');

function normalizeNullableDate(value) {
  if (value == null || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  // Protect against accidental epoch dates from bad payloads (0, 1970, etc.).
  if (d.getUTCFullYear() <= 1971) return null;
  return d;
}


const create = asyncHandler(async (req, res) => {

  const data = req.body;

  const normalizedEndDate = normalizeNullableDate(data.endDate);
  const hasEnd = normalizedEndDate != null;

  const sub = await subscriptionService.createSubscription({

    userId: data.userId,

    phone: data.phone,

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

  res.status(201).json({ success: true, data: sub });

});



const list = asyncHandler(async (req, res) => {

  const items = await subscriptionService.listSubscriptions();

  res.json({ success: true, data: items });

});



const expiring = asyncHandler(async (req, res) => {

  const days = req.query.days != null ? Number(req.query.days) : 3;

  const items = await subscriptionService.listExpiringWithinDays(days);

  res.json({ success: true, data: items, days });

});



const update = asyncHandler(async (req, res) => {

  const { id } = req.params;

  const body = { ...req.body };

  if (body.endDate !== undefined) {
    body.endDate = normalizeNullableDate(body.endDate);

    const hasEnd = body.endDate != null;

    body.staggeredMonthlyFromStart = !hasEnd;

    body.endingSoon531 = hasEnd;

    if (hasEnd) body.monthlyReminderDay = null;

  }

  const sub = await subscriptionService.updateSubscription(id, body);

  res.json({ success: true, data: sub });

});

const remove = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await subscriptionService.deleteSubscription(id);
  res.json({ success: true, message: 'Abunəlik silindi.' });
});



const sendReminder = asyncHandler(async (req, res) => {

  const { id } = req.params;

  const result = await subscriptionService.sendSubscriptionReminderNow(id);

  const { sub, text, mode, slot } = result;

  const sentAt = new Date();

  try {

    await sendWhatsAppMessage(sub.phone, text);

    if (mode === 'ending' && slot != null) {

      await subscriptionService.markReminderSlotSent(id, slot);

    } else if (mode === 'recurring' && slot != null && result.nextBillingAt) {
      await subscriptionService.markRecurringSlotSent(id, slot, result.nextBillingAt);
    } else {

      await subscriptionService.incrementReminderStats(id);

    }

    await createMessageLog({

      userId: sub.userId,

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

