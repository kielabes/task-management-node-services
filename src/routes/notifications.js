const express = require('express');
const rateLimit = require('express-rate-limit');
const { verifyInternalKey } = require('../middleware/verifyInternalKey');
const { processNotification } = require('../services/notificationProcessor');
const logger = require('../config/logger');

const router = express.Router();

const notificationLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: Number(process.env.NOTIFICATION_RATE_LIMIT_PER_MINUTE || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many notification requests, please slow down.' },
});

/**
 * POST /api/notifications/send
 * Called internally by Laravel when a task is assigned or its status changes.
 * Body: { task_id, user_id, event_type: "assigned" | "status_changed", details }
 * Responds immediately; the email is sent asynchronously.
 */
router.post('/send', verifyInternalKey, notificationLimiter, (req, res) => {
  const { task_id: taskId, user_id: userId, event_type: eventType } = req.body;

  if (!taskId || !userId || !eventType) {
    return res.status(422).json({ message: 'task_id, user_id, and event_type are required' });
  }

  if (!['assigned', 'status_changed'].includes(eventType)) {
    return res.status(422).json({ message: 'event_type must be "assigned" or "status_changed"' });
  }

  // Return immediately; process the job in the background.
  res.status(202).json({ message: 'Notification queued' });

  setImmediate(() => {
    processNotification(req.body).catch((err) => {
      logger.error('Unhandled error processing notification', { error: err.message });
    });
  });
});

module.exports = router;
