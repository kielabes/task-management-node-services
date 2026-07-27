const logger = require('../config/logger');
const { sendMail } = require('../services/mailer');
const { fetchAllTasks, fetchAllUsers } = require('./helpers');

/**
 * Runs every morning at 8 AM: emails each user a summary of their
 * incomplete tasks.
 */
async function runDailyDigest() {
  logger.info('Running daily digest job');

  try {
    const [tasks, users] = await Promise.all([fetchAllTasks(), fetchAllUsers()]);
    const incomplete = tasks.filter((t) => !['completed', 'cancelled'].includes(t.status));

    const usersById = new Map(users.map((u) => [u.id, u]));
    const byUser = new Map();

    for (const task of incomplete) {
      if (!task.assigned_to) continue;
      if (!byUser.has(task.assigned_to)) byUser.set(task.assigned_to, []);
      byUser.get(task.assigned_to).push(task);
    }

    let sent = 0;
    for (const [userId, userTasks] of byUser.entries()) {
      const user = usersById.get(userId);
      if (!user) continue;

      const listHtml = userTasks
        .map((t) => `<li>${t.title} - <strong>${t.status}</strong> (priority: ${t.priority})</li>`)
        .join('');

      const result = await sendMail({
        to: user.email,
        subject: `Your daily task digest (${userTasks.length} open task${userTasks.length === 1 ? '' : 's'})`,
        html: `<h2>Good morning, ${user.name}</h2><p>Here's what's on your plate:</p><ul>${listHtml}</ul>`,
      });

      if (result.success) sent += 1;
    }

    logger.info('Daily digest job complete', { users_notified: sent });
  } catch (err) {
    logger.error('Daily digest job failed', { error: err.message });
  }
}

module.exports = { runDailyDigest };
