const { asyncHandler } = require('../middleware/asyncHandler');
const { AppError } = require('../utils/AppError');
const { sendWhatsAppMessage } = require('../services/whatsapp.service');
const { createMessageLog, listMessageLogs } = require('../services/messageLog.service');
const scheduledMessageService = require('../services/scheduledMessage.service');

const sendManual = asyncHandler(async (req, res) => {
  const { userId, phone, message } = req.body;
  const sentAt = new Date();

  try {
    await sendWhatsAppMessage(phone, message);
    await createMessageLog({
      userId,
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
  const row = await scheduledMessageService.createScheduledMessage({
    phone,
    message,
    sendDate,
    status: 'pending'
  });
  res.status(201).json({ success: true, data: row });
});

const listMessages = asyncHandler(async (req, res) => {
  const q = req.query;
  const result = await listMessageLogs({
    userId: q.userId,
    limit: q.limit,
    offset: q.offset
  });
  res.json({ success: true, ...result });
});

const listScheduled = asyncHandler(async (req, res) => {
  const result = await scheduledMessageService.listScheduled(req.query);
  res.json({ success: true, ...result });
});

const deleteScheduled = asyncHandler(async (req, res) => {
  const { id } = req.params;
  await scheduledMessageService.deleteScheduledMessage(id);
  res.json({ success: true, message: 'Planlaşdırılmış mesaj silindi.' });
});

module.exports = { sendManual, schedule, listMessages, listScheduled, deleteScheduled };
