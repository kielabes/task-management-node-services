const { buildTaskSummary, buildTeamProductivity, buildUpcomingDeadlines } = require('../src/services/analytics');

describe('buildTaskSummary', () => {
  it('counts totals and computes average completion time', () => {
    const tasks = [
      { status: 'completed', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T02:00:00Z' },
      { status: 'completed', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T04:00:00Z' },
      { status: 'pending' },
      { status: 'in_progress' },
    ];

    const summary = buildTaskSummary(tasks);

    expect(summary.total_tasks).toBe(4);
    expect(summary.completed_tasks).toBe(2);
    expect(summary.pending_tasks).toBe(1);
    expect(summary.avg_completion_time).toBe(3); // (2h + 4h) / 2
  });

  it('handles an empty task list without dividing by zero', () => {
    const summary = buildTaskSummary([]);
    expect(summary).toEqual({
      total_tasks: 0,
      completed_tasks: 0,
      pending_tasks: 0,
      avg_completion_time: 0,
    });
  });
});

describe('buildTeamProductivity', () => {
  it('computes per-member counts and completion rate', () => {
    const members = [{ id: 1, name: 'Alice' }, { id: 2, name: 'Bob' }];
    const tasks = [
      { assigned_to: 1, status: 'completed', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T01:00:00Z' },
      { assigned_to: 1, status: 'pending' },
      { assigned_to: 2, status: 'completed', created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T05:00:00Z' },
    ];

    const result = buildTeamProductivity(tasks, members);

    expect(result.find((r) => r.user_id === 1)).toMatchObject({
      task_count: 2,
      completed_count: 1,
      completion_rate: 50,
    });
    expect(result.find((r) => r.user_id === 2)).toMatchObject({
      task_count: 1,
      completed_count: 1,
      completion_rate: 100,
      avg_completion_time: 5,
    });
  });
});

describe('buildUpcomingDeadlines', () => {
  it('groups tasks due within the next 7 days by assignee', () => {
    const soon = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString();
    const far = new Date(Date.now() + 20 * 24 * 60 * 60 * 1000).toISOString();

    const tasks = [
      { id: 1, assigned_to: 5, due_date: soon, status: 'pending', title: 'Soon task' },
      { id: 2, assigned_to: 5, due_date: far, status: 'pending', title: 'Far task' },
      { id: 3, assigned_to: 6, due_date: soon, status: 'completed', title: 'Done task' },
    ];

    const grouped = buildUpcomingDeadlines(tasks);

    expect(Object.keys(grouped)).toEqual(['5']);
    expect(grouped['5']).toHaveLength(1);
    expect(grouped['5'][0].title).toBe('Soon task');
  });
});
