const nodemailer = require('nodemailer');
const logger = require('../config/logger');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 2525),
  auth: process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    : undefined,
});

/**
 * Sends an email. Never throws - failures are logged so a flaky mail
 * provider never crashes a request or a cron job.
 */
async function sendMail({ to, subject, html, text }) {
  try {
    const info = await transporter.sendMail({
      from: process.env.MAIL_FROM || 'Task Management <notifications@example.com>',
      to,
      subject,
      html,
      text,
    });

    logger.info('Email sent', { to, subject, messageId: info.messageId });
    return { success: true, messageId: info.messageId };
  } catch (err) {
    logger.error('Failed to send email', { to, subject, error: err.message });
    return { success: false, error: err.message };
  }
}

module.exports = { sendMail, transporter };
