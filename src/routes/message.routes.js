const express = require('express');
const messageController = require('../controllers/message.controller');
const { validate } = require('../middleware/validate.middleware');
const {
  sendMessageSchema,
  scheduleMessageSchema,
  messagesQuerySchema,
  scheduledListQuerySchema,
  scheduledMessageIdParamsSchema
} = require('../validations/schemas');

const router = express.Router();

router.post('/send-message', validate(sendMessageSchema), messageController.sendManual);
router.post('/schedule-message', validate(scheduleMessageSchema), messageController.schedule);
router.get('/scheduled-messages', validate(scheduledListQuerySchema, 'query'), messageController.listScheduled);
router.delete(
  '/scheduled-messages/:id',
  validate(scheduledMessageIdParamsSchema, 'params'),
  messageController.deleteScheduled
);
router.get('/messages', validate(messagesQuerySchema, 'query'), messageController.listMessages);

module.exports = router;
