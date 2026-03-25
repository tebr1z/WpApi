const { AppError } = require('../utils/AppError');

function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return next(new AppError('Bu əməliyyat üçün admin icazəsi lazımdır', 403));
  }
  next();
}

module.exports = { requireAdmin };
