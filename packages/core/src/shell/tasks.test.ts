import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    createTaskClearer,
    TASK_GROUPS,
    groupTasks,
    taskActions,
    taskGroup,
    taskOutcome,
    taskSummary,
    taskTone,
    type TaskLike,
    type TaskState,
} from './tasks';
import { TASK_LIST_LABELS } from '../labels/task-list';

const task = (id: string, state: TaskState, extra: Partial<TaskLike> = {}): TaskLike => ({
    id,
    state,
    ...extra,
});

describe('taskGroup', () => {
    it.each([
        ['failed', 'failed'],
        ['running', 'running'],
        ['queued', 'waiting'],
        ['paused', 'waiting'],
        ['done', 'finished'],
        ['cancelled', 'finished'],
    ] as const)('draws a %s task in %s', (state, group) => {
        expect(taskGroup(state)).toBe(group);
    });

    it('orders the groups failed first', () => {
        expect(TASK_GROUPS).toEqual(['failed', 'running', 'waiting', 'finished']);
    });
});

describe('taskActions', () => {
    it.each([
        ['queued', false, ['cancel']],
        ['queued', true, ['cancel']],
        ['running', false, ['cancel']],
        ['running', true, ['pause', 'cancel']],
        ['paused', false, ['resume', 'cancel']],
        ['paused', true, ['resume', 'cancel']],
        ['done', true, ['open', 'remove']],
        ['failed', true, ['retry', 'remove']],
        ['cancelled', false, ['retry', 'remove']],
    ] as const)('offers a %s task (pausable %s) %j', (state, pausable, actions) => {
        expect(taskActions(state, pausable)).toEqual(actions);
    });

    it('offers no retry for a task that cannot be tried again', () => {
        expect(taskActions('failed', false, false)).toEqual(['remove']);
        expect(taskActions('cancelled', false, false)).toEqual(['remove']);
        expect(taskActions('running', true, false)).toEqual(['pause', 'cancel']);
    });
});

describe('taskTone', () => {
    it.each([
        ['queued', null],
        ['running', null],
        ['paused', 'neutral'],
        ['cancelled', 'neutral'],
        ['done', 'success'],
        ['failed', 'danger'],
    ] as const)('tones a %s task %s', (state, tone) => {
        expect(taskTone({ state })).toBe(tone);
    });

    it("takes the task's own tone over its state's", () => {
        expect(taskTone({ state: 'done', tone: 'warning' })).toBe('warning');
        expect(taskTone({ state: 'running', tone: 'info' })).toBe('info');
    });
});

describe('groupTasks', () => {
    it("keeps the caller's order within a group and drops the empty groups", () => {
        const items = [
            task('a', 'running'),
            task('b', 'done'),
            task('c', 'failed'),
            task('d', 'running'),
            task('e', 'cancelled'),
        ];
        expect(
            groupTasks(items).map(({ group, items: rows }) => [group, rows.map((r) => r.id)]),
        ).toEqual([
            ['failed', ['c']],
            ['running', ['a', 'd']],
            ['finished', ['b', 'e']],
        ]);
    });
});

describe('taskSummary', () => {
    it("counts the tray's set: one failed, three running, one done", () => {
        const items = [
            task('a', 'failed'),
            task('b', 'running'),
            task('c', 'running'),
            task('d', 'running'),
            task('e', 'done'),
        ];
        expect(taskSummary(items)).toEqual({ unfinished: 3, running: 3, failed: 1, tone: null });
    });

    it('tones the end: success, warning for a warning done task, danger for a failure', () => {
        expect(taskSummary([task('a', 'done'), task('b', 'done')]).tone).toBe('success');
        expect(taskSummary([task('a', 'done'), task('b', 'done', { tone: 'warning' })]).tone).toBe(
            'warning',
        );
        expect(taskSummary([task('a', 'done'), task('b', 'failed')]).tone).toBe('danger');
    });

    it('counts queued and paused as unfinished, and nothing for no tasks', () => {
        expect(taskSummary([task('a', 'queued'), task('b', 'paused')]).unfinished).toBe(2);
        expect(taskSummary([])).toEqual({ unfinished: 0, running: 0, failed: 0, tone: null });
    });
});

describe('taskOutcome', () => {
    const two = [task('a', 'running'), task('b', 'running')];

    it('says a failure', () => {
        expect(taskOutcome(two, [task('a', 'failed'), task('b', 'running')])).toEqual({
            kind: 'failed',
            id: 'a',
        });
    });

    it('says a finish', () => {
        expect(taskOutcome(two, [task('a', 'running'), task('b', 'done')])).toEqual({
            kind: 'done',
            id: 'b',
        });
    });

    it('says the first finish in items order when two finish at once', () => {
        const three = [...two, task('c', 'running')];
        expect(
            taskOutcome(three, [task('a', 'running'), task('c', 'done'), task('b', 'done')]),
        ).toEqual({ kind: 'done', id: 'c' });
    });

    it('lets a failure win over a finish in the same change', () => {
        expect(taskOutcome(two, [task('a', 'done'), task('b', 'failed')])).toEqual({
            kind: 'failed',
            id: 'b',
        });
    });

    it('says all finished when the last running task finishes', () => {
        expect(
            taskOutcome(
                [task('a', 'done'), task('b', 'running')],
                [task('a', 'done'), task('b', 'done')],
            ),
        ).toEqual({ kind: 'all-done' });
    });

    it('says nothing for a cancel, an added task, a removed task or progress', () => {
        expect(taskOutcome(two, [task('a', 'cancelled'), task('b', 'running')])).toBeNull();
        expect(taskOutcome(two, [...two, task('c', 'done')])).toBeNull();
        expect(taskOutcome(two, [task('a', 'running')])).toBeNull();
        expect(taskOutcome(two, two)).toBeNull();
    });
});

describe('createTaskClearer', () => {
    afterEach(() => void vi.useRealTimers());
    const done = (id: string) => ({ id, state: 'done' as const });

    it('clears a done task once after its time, and never a failed or cancelled one', () => {
        vi.useFakeTimers();
        const clear = vi.fn();
        const clearer = createTaskClearer(clear);
        clearer.sync(
            [done('a'), { id: 'b', state: 'failed' }, { id: 'c', state: 'cancelled' }],
            500,
        );
        vi.advanceTimersByTime(499);
        expect(clear).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(clear.mock.calls).toEqual([['a']]);
        clearer.sync([done('a')], 500);
        vi.advanceTimersByTime(1000);
        expect(clear).toHaveBeenCalledTimes(1);
    });

    it('holds while held and restarts with at least 1000 ms', () => {
        vi.useFakeTimers();
        const clear = vi.fn();
        const clearer = createTaskClearer(clear);
        clearer.sync([done('a')], 500);
        vi.advanceTimersByTime(400);
        clearer.setHeld(true);
        vi.advanceTimersByTime(5000);
        expect(clear).not.toHaveBeenCalled();
        clearer.setHeld(false);
        vi.advanceTimersByTime(999);
        expect(clear).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(clear).toHaveBeenCalledWith('a');
    });

    it('drops a timer when the task stops being done, without the time, or on dispose', () => {
        vi.useFakeTimers();
        const clear = vi.fn();
        const clearer = createTaskClearer(clear);
        clearer.sync([done('a'), done('b')], 500);
        clearer.sync([{ id: 'a', state: 'running' }, done('b')], 500);
        clearer.sync([done('b')], undefined);
        clearer.sync([done('c')], 500);
        clearer.dispose();
        vi.advanceTimersByTime(5000);
        expect(clear).not.toHaveBeenCalled();
    });
});

describe('TASK_LIST_LABELS', () => {
    it('holds the 27 words of the task list and its tray, frozen', () => {
        expect(Object.keys(TASK_LIST_LABELS)).toHaveLength(27);
        expect(TASK_LIST_LABELS.taskListShowAll).toBe('Show all {count}');
        expect(TASK_LIST_LABELS.taskTrayName).toBe('{summary} {failed}');
        expect(Object.isFrozen(TASK_LIST_LABELS)).toBe(true);
    });
});
