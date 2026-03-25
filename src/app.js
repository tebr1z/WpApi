const express = require('express');
const path = require('path');
const cors = require('cors');
const authRoutes = require('./routes/auth.routes');
const subscriptionRoutes = require('./routes/subscription.routes');
const messageRoutes = require('./routes/message.routes');
const panelRoutes = require('./routes/panel.routes');
const mailSettingRoutes = require('./routes/mailSetting.routes');
const adminRoutes = require('./routes/admin.routes');
const { errorMiddleware, notFoundHandler } = require('./middleware/error.middleware');

/** CORS_ORIGIN= vergül ilə: https://autonex360.online,https://www.autonex360.online */
function parseCorsOrigins() {
  const raw = process.env.CORS_ORIGIN;
  if (raw == null || String(raw).trim() === '') return null;
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function createApp() {
  const app = express();

  const corsList = parseCorsOrigins();

  app.use(
    cors({
      origin(origin, cb) {
        // Mobil / Postman / eyni-host — Origin başlığı olmaya bilər
        if (!origin) return cb(null, true);
        if (!corsList || corsList.length === 0) return cb(null, true);
        if (corsList.includes(origin)) return cb(null, true);
        if (process.env.NODE_ENV !== 'production') {
          console.warn('[cors] icazə verilməyən origin:', origin);
        }
        return cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
      maxAge: 86400
    })
  );

  app.use(express.json({ limit: '2mb' }));

  app.use(express.static(path.join(process.cwd(), 'public')));

  // REST API — /api prefiksi (React SPA /messages, /subscriptions yenilənəndə toqquşma olmasın)
  // Qeyd: /api/admin ümumi app.use('/api', ...) router-lərindən ƏVVƏL olmalıdır — əks halda PATCH/DELETE bəzən 404 verə bilər.
  app.use('/api/auth', authRoutes);
  app.use('/api/subscriptions', subscriptionRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/mail-settings', mailSettingRoutes);
  app.use('/api', messageRoutes);
  app.use('/api', panelRoutes);

  app.get('/health', (req, res) => {
    res.json({ ok: true, uptime: process.uptime() });
  });
  app.get('/api/health', (req, res) => {
    res.json({ ok: true, uptime: process.uptime() });
  });

  app.use(notFoundHandler);
  app.use(errorMiddleware);

  return app;
}

module.exports = { createApp };
