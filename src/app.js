const express = require('express');
const path = require('path');
const cors = require('cors');
const subscriptionRoutes = require('./routes/subscription.routes');
const messageRoutes = require('./routes/message.routes');
const panelRoutes = require('./routes/panel.routes');
const { errorMiddleware, notFoundHandler } = require('./middleware/error.middleware');

function createApp() {
  const app = express();

  app.use(
    cors({
      origin: process.env.CORS_ORIGIN?.split(',').map((s) => s.trim()) || true,
      credentials: true
    })
  );

  app.use(express.json({ limit: '2mb' }));

  app.use(express.static(path.join(process.cwd(), 'public')));

  // REST API — /api prefiksi (React SPA /messages, /subscriptions yenilənəndə toqquşma olmasın)
  app.use('/api/subscriptions', subscriptionRoutes);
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
