const logger = require('../config/logger');
const { callAsService } = require('./laravelClient');
const { sendMail } = require('./mailer');

const EVENT_SUBJECTS = {
  assigned: (task) => `New task assigned: ${task.title}`,
  status_changed: (task) => `Task status updated: ${task.title}`,
};

function renderTaskEmail(eventType, task, details) {
  const label = eventType === 'assigned' ? 'assigned to you' : `updated to "${details.status || task.status}"`;

  return `
    <h2>Task ${label}</h2>
    <p><strong>${task.title}</strong></p>
    <p>${task.description || ''}</p>
    <p>Priority: ${task.priority} &middot; Due: ${task.due_date || 'No due date'}</p>
  `.trim();
}

/**
 * Processes a single notification job: fetches task + user details from
 * Laravel, sends the email, and logs the outcome. Errors are caught and
 * logged, never thrown, so a bad job never crashes the process.
 */
async function processNotification({ task_id: taskId, user_id: userId, event_type: eventType, details = {} }) {
  try {
    const [taskRes, userRes] = await Promise.all([
      callAsService('get', `/tasks/${taskId}`),
      callAsService('get', `/users/${userId}`),
    ]);

    const task = taskRes.data;
    const user = userRes.data;

    const subjectFn = EVENT_SUBJECTS[eventType] || (() => `Task update: ${task.title}`);

    const result = await sendMail({
      to: user.email,
      subject: subjectFn(task),
      html: renderTaskEmail(eventType, task, details),
    });

    logger.info('Notification processed', {
      task_id: taskId,
      user_id: userId,
      event_type: eventType,
      email_sent: result.success,
    });

    return result;
  } catch (err) {
    logger.error('Failed to process notification', {
      task_id: taskId,
      user_id: userId,
      event_type: eventType,
      error: err.message,
    });
    return { success: false, error: err.message };
  }
}

module.exports = { processNotification };
