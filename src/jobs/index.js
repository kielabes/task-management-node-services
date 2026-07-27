const cron = require('node-cron');
const logger = require('../config/logger');
const { runDailyDigest } = require('./dailyDigest');
const { runDeadlineReminder } = require('./deadlineReminder');
const { runTaskCleanup } = require('./taskCleanup');

const scheduledTasks = [];

function schedule(cronExpression, name, fn) {
  const task = cron.schedule(cronExpression, async () => {
    logger.info(`Cron job started: ${name}`);
    await fn();
    logger.info(`Cron job finished: ${name}`);
  });

  scheduledTasks.push({ name, task });
}

function startCronJobs() {
  schedule('0 8 * * *', 'daily-digest', runDailyDigest); // every day at 8 AM
  schedule('0 */2 * * *', 'deadline-reminder', runDeadlineReminder); // every 2 hours
  schedule('0 0 * * *', 'task-cleanup', runTaskCleanup); // daily at midnight

  logger.info(`Scheduled ${scheduledTasks.length} cron jobs`, {
    jobs: scheduledTasks.map((t) => t.name),
  });
}

function stopCronJobs() {
  scheduledTasks.forEach(({ name, task }) => {
    task.stop();
    logger.info(`Stopped cron job: ${name}`);
  });
}

module.exports = { startCronJobs, stopCronJobs };
