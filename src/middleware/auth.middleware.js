const jwt = require('jsonwebtoken');
const { AppError } = require('../utils/AppError');
const authService = require('../services/auth.service');

/** WhatsApp / QR üçün: giriş var, email SMTP ilə təsdiqlənməlidir (master admin istisna). */
function requireEmailVerified(req, res, next) {
  const u = req.user;
  if (!u) return next(new AppError('Unauthorized', 401));
  if (u.isMasterAdmin || u.emailVerifiedAt) return next();
  return next(new AppError('Email təsdiqlənməyib — paneldə emaili təsdiqləyin.', 403, 'EMAIL_NOT_VERIFIED'));
}

function getJwtSecret() {
  return process.env.JWT_SECRET || 'dev-secret-change-me';
}

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const m = header.match(/^Bearer\s+(.+)$/i);
    if (!m) {
      throw new AppError('Unauthorized', 401, 'NO_TOKEN');
    }
    let payload;
    try {
      payload = jwt.verify(m[1], getJwtSecret());
    } catch (jwtErr) {
      if (jwtErr.name === 'TokenExpiredError') {
        throw new AppError('Session expired', 401, 'TOKEN_EXPIRED');
      }
      throw new AppError('Session invalid', 401, 'INVALID_TOKEN');
    }
    const user = await authService.getUserById(payload.sub);
    if (!user) throw new AppError('Unauthorized', 401, 'USER_NOT_FOUND');
    if (!user.phoneVerifiedAt) {
      throw new AppError('Telefon təsdiqlənməyib', 403, 'PHONE_NOT_VERIFIED');
    }
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    next(new AppError('Unauthorized', 401, 'INVALID_TOKEN'));
  }
}

module.exports = { requireAuth, requireEmailVerified };
