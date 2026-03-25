const express = require('express');
const { validate } = require('../middleware/validate.middleware');
const mailSettingController = require('../controllers/mailSetting.controller');
const { mailSettingUpdateSchema, mailTestSchema } = require('../validations/schemas');
const { requireAuth } = require('../middleware/auth.middleware');

const router = express.Router();
router.use(requireAuth);

router.get('/', mailSettingController.getSettings);
router.patch('/', validate(mailSettingUpdateSchema), mailSettingController.updateSettings);
router.post('/test', validate(mailTestSchema), mailSettingController.sendTest);
router.post('/verify', mailSettingController.verify);

module.exports = router;
