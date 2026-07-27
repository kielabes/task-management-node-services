const logger = require('../config/logger');
const { sendMail } = require('../services/mailer');
const { fetchAllTasks, fetchAllUsers } = require('./helpers');

/**
 * Runs every 2 hours: reminds assignees about tasks due within 24 hours.
 */
async function runDeadlineReminder() {
  logger.info('Running deadline reminder job');

  try {
    const [tasks, users] = await Promise.all([fetchAllTasks(), fetchAllUsers()]);
    const usersById = new Map(users.map((u) => [u.id, u]));

    const now = new Date();
    const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);

    const dueSoon = tasks.filter((t) => {
      if (!t.due_date || !t.assigned_to) return false;
      if (['completed', 'cancelled'].includes(t.status)) return false;
      const due = new Date(t.due_date);
      return due >= now && due <= in24h;
    });

    let sent = 0;
    for (const task of dueSoon) {
      const user = usersById.get(task.assigned_to);
      if (!user) continue;

      const result = await sendMail({
        to: user.email,
        subject: `Reminder: "${task.title}" is due soon`,
        html: `<p>Hi ${user.name}, your task <strong>${task.title}</strong> is due at ${task.due_date}.</p>`,
      });

      if (result.success) sent += 1;
    }

    logger.info('Deadline reminder job complete', { reminders_sent: sent });
  } catch (err) {
    logger.error('Deadline reminder job failed', { error: err.message });
  }
}

module.exports = { runDeadlineReminder };
