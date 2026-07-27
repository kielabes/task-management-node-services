const express = require('express');
const { authenticate, requireRole } = require('../middleware/auth');
const { callAsUser } = require('../services/laravelClient');
const { buildTaskSummary, buildTeamProductivity, buildUpcomingDeadlines } = require('../services/analytics');
const cache = require('../services/cache');
const logger = require('../config/logger');

const router = express.Router();
const CACHE_TTL = Number(process.env.ANALYTICS_CACHE_TTL || 3600);

function bearerToken(req) {
  return (req.headers.authorization || '').replace('Bearer ', '');
}

/**
 * Confirms the requesting manager actually belongs to the requested team.
 * Admins can view any team. Throws a { status, message } style object on failure.
 */
async function authorizeTeamAccess(req, teamId) {
  if (req.user.role === 'admin') return;

  const token = bearerToken(req);
  const { data: team } = await callAsUser('get', `/teams/${teamId}`, token);
  const isMember = (team.members || []).some((m) => m.id === req.user.id);

  if (!isMember) {
    const err = new Error('Not authorized for this team');
    err.status = 403;
    throw err;
  }
}

router.get('/task-summary', authenticate, requireRole('admin', 'manager'), async (req, res) => {
  const { team_id: teamId, date_from: dateFrom, date_to: dateTo } = req.query;

  if (!teamId) {
    return res.status(422).json({ message: 'team_id is required' });
  }

  const cacheKey = `task-summary:${teamId}:${dateFrom || ''}:${dateTo || ''}`;
  const cached = cache.get(cacheKey);
  if (cached) return res.json({ ...cached, cached: true });

  try {
    await authorizeTeamAccess(req, teamId);

    const token = bearerToken(req);
    const { data } = await callAsUser('get', `/teams/${teamId}/tasks?per_page=1000`, token);
    let tasks = data.data || [];

    if (dateFrom) tasks = tasks.filter((t) => new Date(t.created_at) >= new Date(dateFrom));
    if (dateTo) tasks = tasks.filter((t) => new Date(t.created_at) <= new Date(dateTo));

    const summary = buildTaskSummary(tasks);
    cache.set(cacheKey, summary, CACHE_TTL);

    return res.json(summary);
  } catch (err) {
    logger.error('task-summary failed', { error: err.message });
    return res.status(err.status || 500).json({ message: err.message || 'Failed to build task summary' });
  }
});

router.get('/team-productivity', authenticate, requireRole('admin', 'manager'), async (req, res) => {
  const { team_id: teamId } = req.query;

  if (!teamId) {
    return res.status(422).json({ message: 'team_id is required' });
  }

  const cacheKey = `team-productivity:${teamId}`;
  const cached = cache.get(cacheKey);
  if (cached) return res.json({ data: cached, cached: true });

  try {
    await authorizeTeamAccess(req, teamId);

    const token = bearerToken(req);
    const [{ data: teamData }, { data: taskData }] = await Promise.all([
      callAsUser('get', `/teams/${teamId}`, token),
      callAsUser('get', `/teams/${teamId}/tasks?per_page=1000`, token),
    ]);

    const productivity = buildTeamProductivity(taskData.data || [], teamData.members || []);
    cache.set(cacheKey, productivity, CACHE_TTL);

    return res.json({ data: productivity });
  } catch (err) {
    logger.error('team-productivity failed', { error: err.message });
    return res.status(err.status || 500).json({ message: err.message || 'Failed to build team productivity' });
  }
});

router.get('/upcoming-deadlines', authenticate, requireRole('admin', 'manager'), async (req, res) => {
  const { team_id: teamId } = req.query;

  if (!teamId) {
    return res.status(422).json({ message: 'team_id is required' });
  }

  const cacheKey = `upcoming-deadlines:${teamId}`;
  const cached = cache.get(cacheKey);
  if (cached) return res.json({ data: cached, cached: true });

  try {
    await authorizeTeamAccess(req, teamId);

    const token = bearerToken(req);
    const { data } = await callAsUser('get', `/teams/${teamId}/tasks?per_page=1000`, token);

    const grouped = buildUpcomingDeadlines(data.data || []);
    cache.set(cacheKey, grouped, CACHE_TTL);

    return res.json({ data: grouped });
  } catch (err) {
    logger.error('upcoming-deadlines failed', { error: err.message });
    return res.status(err.status || 500).json({ message: err.message || 'Failed to build upcoming deadlines' });
  }
});

module.exports = router;
