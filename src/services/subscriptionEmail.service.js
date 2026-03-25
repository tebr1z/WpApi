const mailSettingService = require('./mailSetting.service');

async function sendSubscriptionEmailIfEnabled(sub, text) {
  if (!sub?.emailEnabled) return false;
  const toEmail = String(sub.recipientEmail || '').trim();
  if (!toEmail) return false;

  const setting = await mailSettingService.getMailSetting(sub.ownerUserId);
  await mailSettingService.sendEmail(setting, {
    toEmail,
    subject: `Abunəlik xatırlatması (${sub.userId})`,
    text
  });
  return true;
}

module.exports = { sendSubscriptionEmailIfEnabled };
