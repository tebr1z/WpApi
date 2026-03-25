const { asyncHandler } = require('../middleware/asyncHandler');
const authService = require('../services/auth.service');
const emailVerificationService = require('../services/emailVerification.service');

function toUserDto(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isMasterAdmin: Boolean(user.isMasterAdmin),
    phoneVerified: Boolean(user.phoneVerifiedAt),
    emailVerified: Boolean(user.emailVerifiedAt)
  };
}

function maskPhoneLast4(phone) {
  const d = String(phone ?? '').replace(/\D/g, '');
  if (d.length < 4) return '••••';
  return `•••• ${d.slice(-4)}`;
}

const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body);
  res.status(201).json({
    success: true,
    data: {
      user: toUserDto(result.user),
      needsPhoneVerification: true,
      phoneMasked: maskPhoneLast4(result.user.phone)
    }
  });
});

const verifyPhone = asyncHandler(async (req, res) => {
  const { user, token } = await authService.verifyPhone(req.body);
  res.json({ success: true, data: { user: toUserDto(user), token } });
});

const resendPhoneOtp = asyncHandler(async (req, res) => {
  await authService.resendPhoneOtp(req.body);
  res.json({ success: true, data: { ok: true } });
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);
  if (result.needsPhoneVerification) {
    return res.json({
      success: true,
      data: {
        needsPhoneVerification: true,
        email: result.user.email,
        phoneMasked: maskPhoneLast4(result.user.phone)
      }
    });
  }
  res.json({
    success: true,
    data: { user: toUserDto(result.user), token: result.token, needsPhoneVerification: false }
  });
});

const me = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { user: toUserDto(req.user) } });
});

const sendEmailVerification = asyncHandler(async (req, res) => {
  await emailVerificationService.sendVerificationCode(req.user.id);
  res.json({ success: true, data: { ok: true } });
});

const verifyEmail = asyncHandler(async (req, res) => {
  const user = await emailVerificationService.verifyEmailCode(req.user.id, req.body.code);
  res.json({ success: true, data: { user: toUserDto(user) } });
});

module.exports = {
  register,
  verifyPhone,
  resendPhoneOtp,
  login,
  me,
  sendEmailVerification,
  verifyEmail
};
