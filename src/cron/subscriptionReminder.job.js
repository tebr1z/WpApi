const cron = require('node-cron');

const subscriptionService = require('../services/subscription.service');

const { sendWhatsAppMessage, waSessionKeyForUser } = require('../services/whatsapp.service');

const { createMessageLog } = require('../services/messageLog.service');
const { sendSubscriptionEmailIfEnabled } = require('../services/subscriptionEmail.service');



async function sendLegacyReminder(sub, text) {

  const sentAt = new Date();

  try {

    await sendWhatsAppMessage(sub.phone, text, waSessionKeyForUser(sub.ownerUserId));
    await sendSubscriptionEmailIfEnabled(sub, text).catch((e) => {
      console.error('[cron] Legacy email failed:', e.message);
    });

    await createMessageLog({

      userId: sub.userId,
      ownerUserId: sub.ownerUserId,

      phone: sub.phone,

      message: text,

      status: 'sent',

      type: 'auto',

      sentAt

    });

    console.log(`[cron] Legacy reminder sent to ${sub.phone}`);

  } catch (e) {

    console.error(`[cron] Legacy reminder failed ${sub.phone}:`, e.message);

    await createMessageLog({

      userId: sub.userId,
      ownerUserId: sub.ownerUserId,

      phone: sub.phone,

      message: text,

      status: 'failed',

      type: 'auto',

      sentAt

    }).catch(() => {});

  }

}



async function sendCountedReminder(sub, text) {

  const sentAt = new Date();

  try {

    await sendWhatsAppMessage(sub.phone, text, waSessionKeyForUser(sub.ownerUserId));
    await sendSubscriptionEmailIfEnabled(sub, text).catch((e) => {
      console.error('[cron] Counted email failed:', e.message);
    });

    await subscriptionService.incrementReminderStats(sub.id);

    await createMessageLog({

      userId: sub.userId,
      ownerUserId: sub.ownerUserId,

      phone: sub.phone,

      message: text,

      status: 'sent',

      type: 'auto',

      sentAt

    });

    console.log(`[cron] Counted reminder sent to ${sub.phone}`);

  } catch (e) {

    console.error(`[cron] Counted reminder failed ${sub.phone}:`, e.message);

    await createMessageLog({

      userId: sub.userId,
      ownerUserId: sub.ownerUserId,

      phone: sub.phone,

      message: text,

      status: 'failed',

      type: 'auto',

      sentAt

    }).catch(() => {});

  }

}



/** Günlük: köhnə məntiq və köhnə təqvim ayı (slot cron-lar ayrı job-da) */

function startSubscriptionReminderCron() {

  const schedule = process.env.SUBSCRIPTION_CRON || '0 8 * * *';

  const options = {};

  if (process.env.CRON_TZ) {

    options.timezone = process.env.CRON_TZ;

  }

  const task = cron.schedule(

    schedule,

    async () => {

      console.log('[cron] Subscription reminder job started');

      try {

        await subscriptionService.markExpiredSubscriptions();



        const legacySubs = await subscriptionService.findSubscriptionsNeedingReminderToday();

        for (const sub of legacySubs) {

          const text =

            (sub.reminderMessage && String(sub.reminderMessage).trim()) ||

            `Abunəliyinizin bitməsinə ${sub.reminderDays} gün qalıb`;

          await sendLegacyReminder(sub, text);

        }



        const monthlySubs = await subscriptionService.findSubscriptionsNeedingMonthlyReminderToday();

        for (const sub of monthlySubs) {

          const text = subscriptionService.getReminderTextForSend(sub);

          await sendCountedReminder(sub, text);

        }

      } catch (e) {

        console.error('[cron] Subscription reminder error:', e);

      }

    },

    options

  );

  return task;

}



module.exports = { startSubscriptionReminderCron };

