const express = require('express');
const messageController = require('../controllers/message.controller');
const { validate } = require('../middleware/validate.middleware');
const { requireAuth, requireEmailVerified } = require('../middleware/auth.middleware');
const {
  sendMessageSchema,
  sendEmailSchema,
  scheduleMessageSchema,
  messagesQuerySchema,
  scheduledListQuerySchema,
  scheduledMessageIdParamsSchema
} = require('../validations/schemas');

const router = express.Router();
router.use(requireAuth);

router.post('/send-message', requireEmailVerified, validate(sendMessageSchema), messageController.sendManual);
router.post('/send-email', validate(sendEmailSchema), messageController.sendEmail);
router.post('/schedule-message', requireEmailVerified, validate(scheduleMessageSchema), messageController.schedule);
router.get('/scheduled-messages', validate(scheduledListQuerySchema, 'query'), messageController.listScheduled);
router.delete(
  '/scheduled-messages/:id',
  validate(scheduledMessageIdParamsSchema, 'params'),
  messageController.deleteScheduled
);
router.get('/messages', validate(messagesQuerySchema, 'query'), messageController.listMessages);

module.exports = router;
