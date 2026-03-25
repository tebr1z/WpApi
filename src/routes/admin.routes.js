const express = require('express');
const { validate } = require('../middleware/validate.middleware');
const { requireAuth, requireEmailVerified } = require('../middleware/auth.middleware');
const { requireAdmin } = require('../middleware/requireAdmin.middleware');
const adminController = require('../controllers/admin.controller');
const { adminBroadcastSchema, adminUserIdParamsSchema } = require('../validations/schemas');

const router = express.Router();
router.use(requireAuth);
router.use(requireAdmin);

router.get('/users', adminController.listUsers);
const verifyEmailValidators = [validate(adminUserIdParamsSchema, 'params'), adminController.verifyUserEmail];
const verifyPhoneValidators = [validate(adminUserIdParamsSchema, 'params'), adminController.verifyUserPhone];
router.patch('/users/:id/verify-email', ...verifyEmailValidators);
router.post('/users/:id/verify-email', ...verifyEmailValidators);
router.patch('/users/:id/verify-phone', ...verifyPhoneValidators);
router.post('/users/:id/verify-phone', ...verifyPhoneValidators);
router.delete('/users/:id', validate(adminUserIdParamsSchema, 'params'), adminController.deleteUser);
router.post('/broadcast', requireEmailVerified, validate(adminBroadcastSchema), adminController.broadcast);

module.exports = router;
