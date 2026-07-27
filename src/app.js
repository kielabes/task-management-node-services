const express = require('express');
const cors = require('cors');
const logger = require('./config/logger');

const notificationsRouter = require('./routes/notifications');
const analyticsRouter = require('./routes/analytics');
const exportRouter = require('./routes/export');

function createApp() {
  const app = express();

  app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
  app.use(express.json());

  // Request logging middleware (bonus: request/response logging)
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info('request', {
        method: req.method,
        path: req.originalUrl,
        status: res.statusCode,
        duration_ms: Date.now() - start,
      });
    });
    next();
  });

  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.get('/', (req, res) => res.json({ name: 'Task Management Node Services', status: 'ok' }));

  app.use('/api/notifications', notificationsRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/export', exportRouter);

  app.use((req, res) => {
    res.status(404).json({ message: 'Not found' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    logger.error('Unhandled error', { error: err.message, stack: err.stack });
    res.status(err.status || 500).json({ message: 'Internal server error' });
  });

  return app;
}

module.exports = createApp;
