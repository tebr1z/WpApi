const cron = require('node-cron');
const scheduledMessageService = require('../services/scheduledMessage.service');
const { sendWhatsAppMessage } = require('../services/whatsapp.service');
const { createMessageLog } = require('../services/messageLog.service');

/**
 * Hər dəqiqə — vaxtı çatan planlaşdırılmış mesajlar
 */
function startScheduledMessagesCron() {
  const task = cron.schedule('* * * * *', async () => {
    try {
      const due = await scheduledMessageService.findPendingDue();
      for (const sm of due) {
        const sentAt = new Date();
        try {
          await sendWhatsAppMessage(sm.phone, sm.message);
          await scheduledMessageService.markSent(sm.id);
          await createMessageLog({
            userId: 'scheduled',
            phone: sm.phone,
            message: sm.message,
            status: 'sent',
            type: 'scheduled',
            sentAt
          });
        } catch (e) {
          console.error(`[cron] Scheduled send failed ${sm.id}:`, e.message);
          await createMessageLog({
            userId: 'scheduled',
            phone: sm.phone,
            message: sm.message,
            status: 'failed',
            type: 'scheduled',
            sentAt
          }).catch(() => {});
        }
      }
    } catch (e) {
      console.error('[cron] Scheduled messages job error:', e);
    }
  });
  return task;
}

module.exports = { startScheduledMessagesCron };
