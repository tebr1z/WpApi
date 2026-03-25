const express = require('express');
const { validate } = require('../middleware/validate.middleware');
const { requireAuth } = require('../middleware/auth.middleware');
const authController = require('../controllers/auth.controller');
const {
  authRegisterSchema,
  authLoginSchema,
  authVerifyPhoneSchema,
  authResendPhoneOtpSchema,
  authVerifyEmailSchema
} = require('../validations/schemas');

const router = express.Router();

router.post('/register', validate(authRegisterSchema), authController.register);
router.post('/verify-phone', validate(authVerifyPhoneSchema), authController.verifyPhone);
router.post('/resend-phone-otp', validate(authResendPhoneOtpSchema), authController.resendPhoneOtp);
router.post('/login', validate(authLoginSchema), authController.login);
router.get('/me', requireAuth, authController.me);
router.post('/send-email-verification', requireAuth, authController.sendEmailVerification);
router.post(
  '/verify-email',
  requireAuth,
  validate(authVerifyEmailSchema),
  authController.verifyEmail
);

module.exports = router;
