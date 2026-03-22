const { startSubscriptionReminderCron } = require('./subscriptionReminder.job');
const { startSubscriptionEndingSlotsCron } = require('./subscriptionEndingSlots.job');
const { startScheduledMessagesCron } = require('./scheduledMessages.job');

function startAllCrons() {
  startSubscriptionReminderCron();
  startSubscriptionEndingSlotsCron();
  startScheduledMessagesCron();
  console.log(
    '[cron] Jobs: daily subscription, ending slots (5 min), scheduled messages'
  );
}

module.exports = { startAllCrons };
