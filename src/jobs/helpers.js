const logger = require('../config/logger');
const { callAsService } = require('../services/laravelClient');

async function fetchAllTeams() {
  const { data } = await callAsService('get', '/teams?per_page=1000');
  return data.data || [];
}

async function fetchAllUsers() {
  const { data } = await callAsService('get', '/users?per_page=1000');
  return data.data || [];
}

/**
 * Fetches every task across every team. Small dataset assumption is fine
 * for a background job running every few hours; for very large datasets
 * this would be replaced by a dedicated paginated Laravel endpoint.
 */
async function fetchAllTasks() {
  const teams = await fetchAllTeams();
  const results = await Promise.allSettled(
    teams.map((team) => callAsService('get', `/teams/${team.id}/tasks?per_page=1000`))
  );

  const tasks = [];
  results.forEach((result, i) => {
    if (result.status === 'fulfilled') {
      tasks.push(...(result.value.data.data || []));
    } else {
      logger.warn('Failed to fetch tasks for team during cron job', {
        team_id: teams[i].id,
        error: result.reason?.message,
      });
    }
  });

  return tasks;
}

module.exports = { fetchAllTeams, fetchAllUsers, fetchAllTasks };
