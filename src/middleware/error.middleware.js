const { ZodError } = require('zod');

// eslint-disable-next-line no-unused-vars
function errorMiddleware(err, req, res, next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: 'Validation failed',
      details: err.flatten()
    });
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';
  const code = err.code;

  if (process.env.NODE_ENV !== 'production') {
    console.error(err);
  } else {
    console.error(message);
  }

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(code && { code }),
    ...(process.env.NODE_ENV !== 'production' && err.stack && { stack: err.stack })
  });
}

function notFoundHandler(req, res) {
  res.status(404).json({ success: false, error: 'Route not found' });
}

module.exports = { errorMiddleware, notFoundHandler };
