const express = require('express');
const subscriptionController = require('../controllers/subscription.controller');
const { validate } = require('../middleware/validate.middleware');
const { requireAuth, requireEmailVerified } = require('../middleware/auth.middleware');
const {
  subscriptionCreateSchema,
  subscriptionUpdateSchema,
  subscriptionIdParamsSchema,
  expiringQuerySchema
} = require('../validations/schemas');

const router = express.Router();
router.use(requireAuth);

router.get('/expiring', validate(expiringQuerySchema, 'query'), subscriptionController.expiring);
router.get('/', subscriptionController.list);
router.post('/', validate(subscriptionCreateSchema), subscriptionController.create);
router.patch(
  '/:id',
  validate(subscriptionIdParamsSchema, 'params'),
  validate(subscriptionUpdateSchema),
  subscriptionController.update
);
router.delete('/:id', validate(subscriptionIdParamsSchema, 'params'), subscriptionController.remove);
router.post(
  '/:id/send-reminder',
  requireEmailVerified,
  validate(subscriptionIdParamsSchema, 'params'),
  subscriptionController.sendReminder
);

module.exports = router;
