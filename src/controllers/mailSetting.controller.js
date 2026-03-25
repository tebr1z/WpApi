const { asyncHandler } = require('../middleware/asyncHandler');
const mailSettingService = require('../services/mailSetting.service');

const getSettings = asyncHandler(async (req, res) => {
  const row = await mailSettingService.getMailSetting(req.user.id);
  res.json({ success: true, data: mailSettingService.toPublic(row) });
});

const updateSettings = asyncHandler(async (req, res) => {
  const row = await mailSettingService.updateMailSetting(req.user.id, req.body || {});
  res.json({ success: true, data: mailSettingService.toPublic(row) });
});

const sendTest = asyncHandler(async (req, res) => {
  const row = await mailSettingService.getMailSetting(req.user.id);
  await mailSettingService.sendTestEmail(row, req.body.toEmail);
  res.json({ success: true, message: 'Test email göndərildi.' });
});

const verify = asyncHandler(async (req, res) => {
  const row = await mailSettingService.getMailSetting(req.user.id);
  await mailSettingService.verifyMailSetting(row);
  res.json({ success: true, message: 'SMTP bağlantısı uğurludur.' });
});

module.exports = { getSettings, updateSettings, sendTest, verify };
