const logger = require('../config/logger');
const { callInternal } = require('../services/laravelClient');
const { fetchAllTasks } = require('./helpers');

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Runs daily at midnight: soft-deletes (archives) cancelled tasks older
 * than 30 days via Laravel's internal archive endpoint. Retries once on
 * failure per task before giving up and logging it.
 */
async function runTaskCleanup() {
  logger.info('Running task cleanup job');

  try {
    const tasks = await fetchAllTasks();
    const cutoff = Date.now() - THIRTY_DAYS_MS;

    const stale = tasks.filter((t) => t.status === 'cancelled' && new Date(t.updated_at).getTime() < cutoff);

    let archived = 0;
    for (const task of stale) {
      const ok = await archiveWithRetry(task.id);
      if (ok) archived += 1;
    }

    logger.info('Task cleanup job complete', { candidates: stale.length, archived });
  } catch (err) {
    logger.error('Task cleanup job failed', { error: err.message });
  }
}

async function archiveWithRetry(taskId, attemptsLeft = 2) {
  try {
    await callInternal('delete', `/tasks/${taskId}/archive`);
    return true;
  } catch (err) {
    if (attemptsLeft > 1) {
      logger.warn('Archive attempt failed, retrying', { task_id: taskId, error: err.message });
      return archiveWithRetry(taskId, attemptsLeft - 1);
    }
    logger.error('Failed to archive task after retries', { task_id: taskId, error: err.message });
    return false;
  }
}

module.exports = { runTaskCleanup };
