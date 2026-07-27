const express = require('express');
const { format: formatCsv } = require('fast-csv');
const XLSX = require('xlsx');
const { authenticate } = require('../middleware/auth');
const { callAsUser } = require('../services/laravelClient');
const logger = require('../config/logger');

const router = express.Router();

function bearerToken(req) {
  return (req.headers.authorization || '').replace('Bearer ', '');
}

function applyFilters(tasks, filters = {}) {
  let result = tasks;

  if (filters.status) {
    result = result.filter((t) => t.status === filters.status);
  }
  if (filters.date_from) {
    result = result.filter((t) => new Date(t.created_at) >= new Date(filters.date_from));
  }
  if (filters.date_to) {
    result = result.filter((t) => new Date(t.created_at) <= new Date(filters.date_to));
  }

  return result;
}

const EXPORT_COLUMNS = ['id', 'title', 'status', 'priority', 'due_date', 'assigned_to', 'created_at'];

function toPlainRows(tasks) {
  return tasks.map((t) => Object.fromEntries(EXPORT_COLUMNS.map((c) => [c, t[c] ?? ''])));
}

/**
 * POST /api/export/tasks
 * Body: { team_id, format: "csv" | "json" | "xlsx", filters: {...} }
 * Streams the generated file back to the client - nothing is persisted to disk.
 */
router.post('/tasks', authenticate, async (req, res) => {
  const { team_id: teamId, format = 'csv', filters = {} } = req.body;

  if (!teamId) {
    return res.status(422).json({ message: 'team_id is required' });
  }
  if (!['csv', 'json', 'xlsx'].includes(format)) {
    return res.status(422).json({ message: 'format must be csv, json, or xlsx' });
  }

  try {
    const token = bearerToken(req);
    const { data } = await callAsUser('get', `/teams/${teamId}/tasks?per_page=1000`, token);
    const tasks = applyFilters(data.data || [], filters);
    const rows = toPlainRows(tasks);

    logger.info('Task export requested', {
      user_id: req.user.id,
      team_id: teamId,
      format,
      row_count: rows.length,
    });

    const filename = `tasks-export-${teamId}-${Date.now()}`;

    if (format === 'json') {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.json"`);
      return res.json(rows);
    }

    if (format === 'xlsx') {
      const worksheet = XLSX.utils.json_to_sheet(rows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Tasks');
      const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}.xlsx"`);
      return res.send(buffer);
    }

    // CSV - streamed
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}.csv"`);

    const csvStream = formatCsv({ headers: true });
    csvStream.pipe(res);
    rows.forEach((row) => csvStream.write(row));
    csvStream.end();
  } catch (err) {
    logger.error('Task export failed', { error: err.message });
    return res.status(err.status || 500).json({ message: 'Failed to export tasks' });
  }
});

module.exports = router;
