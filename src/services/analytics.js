/**
 * Pure calculation helpers for the analytics endpoints. Kept separate
 * from the route/HTTP layer so they're easy to unit test.
 */

function hoursBetween(start, end) {
  return (new Date(end).getTime() - new Date(start).getTime()) / (1000 * 60 * 60);
}

function buildTaskSummary(tasks) {
  const completed = tasks.filter((t) => t.status === 'completed');
  const pending = tasks.filter((t) => t.status === 'pending');

  const completionTimes = completed
    .filter((t) => t.created_at && t.updated_at)
    .map((t) => hoursBetween(t.created_at, t.updated_at));

  const avgCompletionTime = completionTimes.length
    ? completionTimes.reduce((sum, h) => sum + h, 0) / completionTimes.length
    : 0;

  return {
    total_tasks: tasks.length,
    completed_tasks: completed.length,
    pending_tasks: pending.length,
    avg_completion_time: Number(avgCompletionTime.toFixed(2)),
  };
}

function buildTeamProductivity(tasks, members) {
  return members.map((member) => {
    const memberTasks = tasks.filter((t) => t.assigned_to === member.id);
    const completed = memberTasks.filter((t) => t.status === 'completed');

    const completionTimes = completed
      .filter((t) => t.created_at && t.updated_at)
      .map((t) => hoursBetween(t.created_at, t.updated_at));

    const avgCompletionTime = completionTimes.length
      ? completionTimes.reduce((sum, h) => sum + h, 0) / completionTimes.length
      : 0;

    return {
      user_id: member.id,
      name: member.name,
      task_count: memberTasks.length,
      completed_count: completed.length,
      completion_rate: memberTasks.length ? Number(((completed.length / memberTasks.length) * 100).toFixed(1)) : 0,
      avg_completion_time: Number(avgCompletionTime.toFixed(2)),
    };
  });
}

function buildUpcomingDeadlines(tasks, withinDays = 7) {
  const now = new Date();
  const horizon = new Date(now.getTime() + withinDays * 24 * 60 * 60 * 1000);

  const upcoming = tasks.filter((t) => {
    if (!t.due_date || ['completed', 'cancelled'].includes(t.status)) return false;
    const due = new Date(t.due_date);
    return due >= now && due <= horizon;
  });

  const grouped = {};
  for (const task of upcoming) {
    const key = task.assigned_to ?? 'unassigned';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push({
      id: task.id,
      title: task.title,
      due_date: task.due_date,
      priority: task.priority,
      status: task.status,
    });
  }

  return grouped;
}

module.exports = { buildTaskSummary, buildTeamProductivity, buildUpcomingDeadlines, hoursBetween };
