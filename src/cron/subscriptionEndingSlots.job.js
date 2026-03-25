const cron = require('node-cron');

const subscriptionService = require('../services/subscription.service');

const { sendWhatsAppMessage, waSessionKeyForUser } = require('../services/whatsapp.service');

const { createMessageLog } = require('../services/messageLog.service');
const { sendSubscriptionEmailIfEnabled } = require('../services/subscriptionEmail.service');



/**

 * Slot cron:
 * 1) Bitmə tarixli abunəliklər üçün gün+saat slotları
 * 2) Sonsuz aylıq abunəliklər üçün növbəti billing-dən əvvəl slotlar

 * Hər 5 dəqiqədə yoxlanır — vaxt keçəndən sonra bir dəfə göndərilir

 */

function startSubscriptionEndingSlotsCron() {

  const schedule = process.env.SUBSCRIPTION_ENDING_SLOTS_CRON || '*/5 * * * *';

  const options = {};

  if (process.env.CRON_TZ) {

    options.timezone = process.env.CRON_TZ;

  }

  const task = cron.schedule(

    schedule,

    async () => {

      try {

        const now = new Date();
        const list = await subscriptionService.findEndingSlotsDue(now);

        for (const { sub, slot } of list) {

          const text = subscriptionService.getTextForSlot(sub, slot);

          const sentAt = new Date();

          try {

            await sendWhatsAppMessage(sub.phone, text, waSessionKeyForUser(sub.ownerUserId));
            await sendSubscriptionEmailIfEnabled(sub, text).catch((e) => {
              console.error('[cron] Ending slot email failed:', e.message);
            });

            await subscriptionService.markReminderSlotSent(sub.id, slot);

            await createMessageLog({

              userId: sub.userId,
              ownerUserId: sub.ownerUserId,

              phone: sub.phone,

              message: text,

              status: 'sent',

              type: 'auto',

              sentAt

            });

            console.log(`[cron] Ending slot ${slot} → ${sub.phone}`);

          } catch (e) {

            console.error(`[cron] Ending slot ${slot} failed ${sub.phone}:`, e.message);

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

        const recurring = await subscriptionService.findRecurringSlotsDue(now);
        for (const { sub, slot, nextBillingAt } of recurring) {
          const text = subscriptionService.getTextForSlot(sub, slot);
          const sentAt = new Date();
          try {
            await sendWhatsAppMessage(sub.phone, text, waSessionKeyForUser(sub.ownerUserId));
            await sendSubscriptionEmailIfEnabled(sub, text).catch((e) => {
              console.error('[cron] Recurring slot email failed:', e.message);
            });
            await subscriptionService.markRecurringSlotSent(sub.id, slot, nextBillingAt);
            await createMessageLog({
              userId: sub.userId,
              ownerUserId: sub.ownerUserId,
              phone: sub.phone,
              message: text,
              status: 'sent',
              type: 'auto',
              sentAt
            });
            console.log(`[cron] Recurring slot ${slot} (${nextBillingAt.toISOString()}) → ${sub.phone}`);
          } catch (e) {
            console.error(`[cron] Recurring slot ${slot} failed ${sub.phone}:`, e.message);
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

      } catch (e) {

        console.error('[cron] subscriptionEndingSlots:', e);

      }

    },

    options

  );

  return task;

}



module.exports = { startSubscriptionEndingSlotsCron };

