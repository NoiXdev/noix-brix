import type { GanttChartChange, GanttTask } from '@noix-dev/brix-vue/gantt-chart';

/**
 * The workshop's frame rebuild: the parts, the build and the hand-over, with the days the shop is
 * shut over the holidays. Dates are calendar days, the end inclusive.
 */
export const REBUILD_TODAY = '2026-12-08';

export const REBUILD_CLOSED = [
    '2026-12-24',
    '2026-12-25',
    '2026-12-26',
    '2026-12-31',
    '2027-01-01',
];

export const rebuildTasks: GanttTask[] = [
    { key: 'parts', label: 'Parts' },
    {
        key: 'order',
        parentKey: 'parts',
        label: 'Order the frame',
        start: '2026-12-01',
        end: '2026-12-04',
        progress: 1,
        assignee: { name: 'Mira Holt', initials: 'MH' },
        baseline: { start: '2026-12-01', end: '2026-12-03' },
    },
    {
        key: 'wait',
        parentKey: 'parts',
        label: 'Wait for delivery',
        start: '2026-12-07',
        end: '2026-12-14',
        progress: 0.6,
        tone: 'warning',
        dependsOn: ['order'],
        baseline: { start: '2026-12-04', end: '2026-12-10' },
    },
    { key: 'build', label: 'Build' },
    {
        key: 'fit',
        parentKey: 'build',
        label: 'Fit the groupset',
        start: '2026-12-15',
        end: '2026-12-21',
        dependsOn: ['wait'],
        assignee: { name: 'Ada Lane', initials: 'AL' },
        baseline: { start: '2026-12-11', end: '2026-12-17' },
    },
    {
        key: 'true',
        parentKey: 'build',
        label: 'True the wheels',
        start: '2026-12-21',
        end: '2026-12-23',
        dependsOn: [{ key: 'fit', kind: 'SS', lag: 4 }],
        assignee: { name: 'Jonas Reed', initials: 'JR' },
    },
    {
        key: 'paint',
        parentKey: 'build',
        label: 'Touch up the paint',
        start: '2026-12-16',
        end: '2026-12-17',
        readonly: true,
        tone: 'success',
    },
    {
        key: 'test',
        label: 'Test ride',
        start: '2026-12-28',
        end: '2026-12-30',
        dependsOn: ['fit', 'true'],
        tone: 'success',
    },
    {
        key: 'ready',
        label: 'Ready for pickup',
        start: '2027-01-04',
        milestone: true,
        dependsOn: ['test'],
    },
];

/** Writes a kept change into the tasks: the task's own dates and progress, and every push. */
export function applyRebuildChange(tasks: GanttTask[], change: GanttChartChange): GanttTask[] {
    const moved = new Map(change.pushed.map((each) => [each.key, each]));
    return tasks.map((task) => {
        if (task.key === change.key) {
            return { ...task, start: change.start, end: change.end, progress: change.progress };
        }
        const pushed = moved.get(task.key);
        return pushed === undefined ? task : { ...task, start: pushed.start, end: pushed.end };
    });
}
