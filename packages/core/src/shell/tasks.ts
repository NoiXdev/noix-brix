/** A background task's state. */
export type TaskState = 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled';
/** The group a task list draws a task in, when it groups by state. */
export type TaskGroup = 'failed' | 'running' | 'waiting' | 'finished';
/** An action a task's row can offer. */
export type TaskAction = 'cancel' | 'pause' | 'resume' | 'retry' | 'open' | 'remove';
/** A state tone, in the shape both component packages' `StateTone` takes. */
export type TaskTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** What the task rules read of a task. */
export interface TaskLike {
    id: string;
    state: TaskState;
    pausable?: boolean;
    tone?: TaskTone;
}

/** The groups a task list draws, in their fixed order: the failed first. */
export const TASK_GROUPS: readonly TaskGroup[] = Object.freeze([
    'failed',
    'running',
    'waiting',
    'finished',
] as const);

const GROUP_OF: Readonly<Record<TaskState, TaskGroup>> = {
    failed: 'failed',
    running: 'running',
    queued: 'waiting',
    paused: 'waiting',
    done: 'finished',
    cancelled: 'finished',
};

/** The group a task in this state is drawn in: queued and paused wait, done and cancelled finish. */
export function taskGroup(state: TaskState): TaskGroup {
    return GROUP_OF[state];
}

/**
 * The actions a task in this state offers, in the order they are drawn.
 *
 * Queued: cancel. Running: pause (when `pausable`) and cancel. Paused: resume and cancel. Done:
 * open and remove. Failed and cancelled: retry (unless `retryable` is `false`) and remove.
 */
export function taskActions(state: TaskState, pausable = false, retryable = true): TaskAction[] {
    switch (state) {
        case 'queued':
            return ['cancel'];
        case 'running':
            return pausable ? ['pause', 'cancel'] : ['cancel'];
        case 'paused':
            return ['resume', 'cancel'];
        case 'done':
            return ['open', 'remove'];
        default:
            return retryable ? ['retry', 'remove'] : ['remove'];
    }
}

const TONE_OF: Readonly<Record<TaskState, TaskTone | null>> = {
    queued: null,
    running: null,
    paused: 'neutral',
    cancelled: 'neutral',
    done: 'success',
    failed: 'danger',
};

/**
 * The tone a task's bar and state word take: the task's own `tone`, else its state's (paused and
 * cancelled neutral, done success, failed danger), else `null`, the primary fill, for queued and
 * running.
 */
export function taskTone(task: Pick<TaskLike, 'state' | 'tone'>): TaskTone | null {
    return task.tone ?? TONE_OF[task.state];
}

/** The tasks by group, in the fixed group order, each keeping the caller's order; no empty group. */
export function groupTasks<T extends TaskLike>(
    items: readonly T[],
): { group: TaskGroup; items: T[] }[] {
    return TASK_GROUPS.map((group) => ({
        group,
        items: items.filter((item) => taskGroup(item.state) === group),
    })).filter((entry) => entry.items.length > 0);
}

/**
 * The counts a task tray summarises, and its bar's tone once nothing is left.
 *
 * `unfinished` counts the queued, running and paused tasks. While any is unfinished the tone is
 * `null`; after that it is `danger` if any task failed, else `warning` if a done task carries the
 * warning tone, else `success`. With no tasks it is `null`.
 */
export function taskSummary(items: readonly TaskLike[]): {
    unfinished: number;
    running: number;
    failed: number;
    tone: TaskTone | null;
} {
    const count = (states: TaskState[]) =>
        items.filter((item) => states.includes(item.state)).length;
    const unfinished = count(['queued', 'running', 'paused']);
    const failed = count(['failed']);
    let tone: TaskTone | null = null;
    if (unfinished === 0 && items.length > 0) {
        if (failed > 0) tone = 'danger';
        else if (items.some((item) => item.state === 'done' && item.tone === 'warning'))
            tone = 'warning';
        else tone = 'success';
    }
    return { unfinished, running: count(['running']), failed, tone };
}

/**
 * The one outcome a change of a task list is announced by, or `null`.
 *
 * Only a task present before and after the change counts. A task that became `failed` wins; then,
 * when the change finished a task and leaves nothing unfinished, `all-done`; then the first task
 * that became `done`, in the order of `after`. A cancel, progress, an added and a removed task say
 * nothing.
 */
export function taskOutcome(
    before: readonly TaskLike[],
    after: readonly TaskLike[],
): { kind: 'failed' | 'done' | 'all-done'; id?: string } | null {
    const was = new Map(before.map((task) => [task.id, task.state]));
    const became = (state: TaskState) =>
        after.find((task) => {
            const previous = was.get(task.id);
            return previous !== undefined && previous !== state && task.state === state;
        });
    const failed = became('failed');
    if (failed) return { kind: 'failed', id: failed.id };
    const done = became('done');
    if (!done) return null;
    if (taskSummary(after).unfinished === 0) return { kind: 'all-done' };
    return { kind: 'done', id: done.id };
}

/** What `createTaskClearer` returns: the self-clearing timers of a task list or a tray. */
export interface TaskClearer {
    /**
     * Brings the timers in line with `items`: a done task gets a timer of `after` ms, once per id;
     * a task that is no longer done loses its timer. With `after` undefined no task is cleared.
     */
    sync(items: readonly Pick<TaskLike, 'id' | 'state'>[], after: number | undefined): void;
    /**
     * Holds every timer while `held` is true (the pointer or the focus is inside); on release each
     * restarts with what it had left, but at least 1000 ms.
     */
    setHeld(held: boolean): void;
    /** Clears every timer, for an unmount. */
    dispose(): void;
}

/**
 * The self-clearing of finished tasks (`clearDoneAfter`), shared by `TaskList` and `TaskTray` in
 * both component packages: `clear(id)` is called once per id when its timer runs out, never twice
 * for the same id, even if the caller keeps the task. Never for a failed or cancelled task. It
 * starts timers, so call it on the client only, after mount.
 */
export function createTaskClearer(clear: (id: string) => void): TaskClearer {
    type Timer = { handle?: ReturnType<typeof setTimeout>; left: number; at: number };
    const timers = new Map<string, Timer>();
    const cleared = new Set<string>();
    let held = false;

    const arm = (id: string, entry: Timer): void => {
        entry.at = Date.now();
        entry.handle = setTimeout(() => {
            timers.delete(id);
            if (cleared.has(id)) return;
            cleared.add(id);
            clear(id);
        }, entry.left);
    };

    return {
        sync(items, after) {
            const done = new Set(
                after === undefined
                    ? []
                    : items.filter((item) => item.state === 'done').map((item) => item.id),
            );
            for (const [id, entry] of timers) {
                if (done.has(id)) continue;
                if (entry.handle !== undefined) clearTimeout(entry.handle);
                timers.delete(id);
            }
            if (after === undefined) return;
            for (const id of done) {
                if (timers.has(id) || cleared.has(id)) continue;
                const entry: Timer = { left: after, at: Date.now() };
                timers.set(id, entry);
                if (!held) arm(id, entry);
            }
        },
        setHeld(next) {
            if (next === held) return;
            held = next;
            if (held) {
                const now = Date.now();
                for (const entry of timers.values()) {
                    if (entry.handle === undefined) continue;
                    clearTimeout(entry.handle);
                    entry.handle = undefined;
                    entry.left = Math.max(entry.left - (now - entry.at), 0);
                }
                return;
            }
            for (const [id, entry] of timers) {
                if (entry.handle !== undefined) continue;
                entry.left = Math.max(entry.left, 1000);
                arm(id, entry);
            }
        },
        dispose() {
            for (const entry of timers.values())
                if (entry.handle !== undefined) clearTimeout(entry.handle);
            timers.clear();
        },
    };
}
