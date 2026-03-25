const { asyncHandler } = require('../middleware/asyncHandler');
const { AppError } = require('../utils/AppError');
const { sendWhatsAppMessage } = require('../services/whatsapp.service');
const { waSessionKeyForUser } = require('../services/whatsapp.service');
const { createMessageLog, listMessageLogs } = require('../services/messageLog.service');
const scheduledMessageService = require('../services/scheduledMessage.service');
const mailSettingService = require('../services/mailSetting.service');

const sendManual = asyncHandler(async (req, res) => {
  const { userId, phone, message } = req.body;
  const ownerUserId = req.user.id;
  const sentAt = new Date();
  const sessionKey = waSessionKeyForUser(ownerUserId);

  try {
    await sendWhatsAppMessage(phone, message, sessionKey);
    await createMessageLog({
      userId,
      ownerUserId,
      phone,
      message,
      status: 'sent',
      type: 'manual',
      sentAt
    });
    res.json({ success: true, message: 'Mesaj göndərildi və loga yazıldı.' });
  } catch (err) {
    await createMessageLog({
      userId,
      ownerUserId,
      phone,
      message,
      status: 'failed',
      type: 'manual',
      sentAt
    }).catch(() => {});
    if (err.code === 'WA_NOT_READY') {
      throw new AppError(err.message, 503, err.code);
    }
    throw new AppError(err.message || 'Göndərmə uğursuz', 500);
  }
});

const schedule = asyncHandler(async (req, res) => {
  const { phone, message, sendDate } = req.body;
  const ownerUserId = req.user.id;
  const row = await scheduledMessageService.createScheduledMessage({
    ownerUserId,
    phone,
    senderSessionKey: waSessionKeyForUser(ownerUserId),
    message,
    sendDate,
    status: 'pending'
  });
  res.status(201).json({ success: true, data: row });
});

const listMessages = asyncHandler(async (req, res) => {
  const q = req.query;
  const result = await listMessageLogs({
    ownerUserId: req.user.id,
    userId: q.userId,
    limit: q.limit,
    offset: q.offset
  });
  res.json({ success: true, ...result });
});

const listScheduled = asyncHandler(async (req, res) => {
  const result = await scheduledMessageService.listScheduled({ ...req.query, ownerUserId: req.user.id });
  const items = result.items.map((x) => {
    const { senderSessionKey: _s, ...rest } = x;
    return rest;
  });
  res.json({ success: true, ...result, items });
});

const deleteScheduled = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await scheduledMessageService.deleteScheduledMessage(id, req.user.id);
  res.json({ success: true, message: 'Planlaşdırılmış mesaj silindi.' });
});

const sendEmail = asyncHandler(async (req, res) => {
  const { toEmail, subject, message } = req.body;
  const setting = await mailSettingService.getMailSetting(req.user.id);
  await mailSettingService.sendEmail(setting, {
    toEmail,
    subject,
    text: message
  });
  res.json({ success: true, message: 'Email göndərildi.' });
});

module.exports = { sendManual, schedule, listMessages, listScheduled, deleteScheduled, sendEmail };
