/** A state tone, in the shape both packages' `StateTone` takes. */
type StateTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
type TaskState = 'queued' | 'running' | 'paused' | 'done' | 'failed' | 'cancelled';

/** One task, in the shape both packages' `TaskItem` takes. */
export interface DemoTask {
    id: string;
    name: string;
    state: TaskState;
    value?: number | null;
    max?: number;
    readout?: string;
    detail?: string;
    error?: string;
    tone?: StateTone;
    kind?: 'upload' | 'download';
    pausable?: boolean;
}

/** Every state, and both kinds, on the workshop's own work. */
export const everyState = (): DemoTask[] => [
    {
        id: 'photos',
        name: 'Uploading photos for job 1042',
        state: 'running',
        value: 9.6,
        max: 31,
        readout: '9.6 MB of 31 MB · 2.1 MB/s · 11 s left',
        detail: 'rear-hub-close-up-after-the-bearing-swap.jpg',
        kind: 'upload',
        pausable: true,
    },
    {
        id: 'catalogue',
        name: 'Importing the parts catalogue',
        state: 'running',
        value: null,
        readout: 'Reading the file…',
        kind: 'download',
    },
    {
        id: 'quotes',
        name: 'Uploading the signed quotes',
        state: 'paused',
        value: 9.6,
        max: 20,
        readout: '9.6 MB of 20 MB',
        kind: 'upload',
        pausable: true,
    },
    {
        id: 'backup',
        name: 'Backing up the job archive',
        state: 'queued',
        kind: 'upload',
    },
    {
        id: 'invoices',
        name: 'Exporting the March invoices',
        state: 'failed',
        value: 19.8,
        max: 31,
        readout: '19.8 MB of 31 MB',
        error: 'The archive refused the file: it is larger than 25 MB.',
        kind: 'download',
    },
    {
        id: 'stock',
        name: 'Counting the stock on the shelf',
        state: 'done',
        value: 100,
        readout: '412 parts',
    },
    {
        id: 'labels',
        name: 'Printing the shelf labels',
        state: 'done',
        value: 100,
        readout: '3 labels skipped',
        tone: 'warning',
    },
    {
        id: 'receipts',
        name: 'Uploading the receipts for job 1039',
        state: 'cancelled',
        value: 4,
        max: 12,
        readout: '4 of 12 files',
        kind: 'upload',
    },
];

/** A batch of photos, one task each: the long set the grouping is for. */
export const longSet = (): DemoTask[] => [
    ...Array.from({ length: 2 }, (_, at) => ({
        id: `failed-${at}`,
        name: `rear-wheel-${at + 1}.jpg`,
        state: 'failed' as const,
        error: 'The connection was lost.',
        kind: 'upload' as const,
    })),
    ...Array.from({ length: 2 }, (_, at) => ({
        id: `running-${at}`,
        name: `chain-wear-${at + 1}.jpg`,
        state: 'running' as const,
        value: 40 + at * 20,
        readout: `${(1.2 + at).toFixed(1)} MB of 3.0 MB`,
        kind: 'upload' as const,
    })),
    ...Array.from({ length: 214 }, (_, at) => ({
        id: `queued-${at}`,
        name: `job-1042-photo-${String(at + 1).padStart(3, '0')}.jpg`,
        state: 'queued' as const,
        kind: 'upload' as const,
    })),
    ...Array.from({ length: 38 }, (_, at) => ({
        id: `done-${at}`,
        name: `frame-detail-${at + 1}.jpg`,
        state: 'done' as const,
        value: 100,
        kind: 'upload' as const,
    })),
];

/** The same batch as one task, the alternative the grouping is not needed for. */
export const oneBatch = (): DemoTask[] => [
    {
        id: 'batch',
        name: 'Uploading 256 photos for job 1042',
        state: 'running',
        value: 38,
        readout: '38 of 256 photos · 2 failed',
        detail: 'chain-wear-2.jpg',
        kind: 'upload',
        pausable: true,
    },
];

/** The live run's start: an upload, an import, and a backup that will fail. */
export const liveStart = (): DemoTask[] => [
    {
        id: 'photos',
        name: 'Uploading photos for job 1042',
        state: 'running',
        value: 0,
        max: 31,
        readout: '0 MB of 31 MB',
        kind: 'upload',
        pausable: true,
    },
    {
        id: 'catalogue',
        name: 'Importing the parts catalogue',
        state: 'running',
        value: null,
        readout: 'Reading the file…',
        kind: 'download',
    },
    { id: 'backup', name: 'Backing up the job archive', state: 'queued', kind: 'upload' },
];

/** One step of the live run: the upload moves on, then finishes, the import ends, the backup fails. */
export function liveStep(tasks: DemoTask[], tick: number): DemoTask[] {
    return tasks.map((task) => {
        if (task.id === 'photos' && task.state === 'running') {
            const value = Math.min((task.value ?? 0) + 3.1, 31);
            return value >= 31
                ? { ...task, state: 'done', value: 31, readout: '31 MB' }
                : { ...task, value, readout: `${value.toFixed(1)} MB of 31 MB` };
        }
        if (task.id === 'catalogue' && task.state === 'running' && tick === 6)
            return { ...task, state: 'done', value: 100, readout: '1,284 parts' };
        if (task.id === 'backup' && task.state === 'queued' && tick === 3)
            return { ...task, state: 'running', value: 2, max: 10, readout: '2 of 10 GB' };
        if (task.id === 'backup' && task.state === 'running' && tick === 8)
            return { ...task, state: 'failed', error: 'The disk is full.' };
        return task;
    });
}

/** What each action does on this page: the family only reports it. */
export function applyAction(tasks: DemoTask[], action: string, id: string): DemoTask[] {
    if (action === 'remove') return tasks.filter((task) => task.id !== id);
    const next: Partial<Record<string, TaskState>> = {
        cancel: 'cancelled',
        pause: 'paused',
        resume: 'running',
        retry: 'queued',
    };
    const state = next[action];
    return state === undefined
        ? tasks
        : tasks.map((task) =>
              task.id === id
                  ? {
                        ...task,
                        state,
                        ...(state === 'queued' ? { value: 0, error: undefined } : {}),
                    }
                  : task,
          );
}

/** Clear finished: done and cancelled tasks leave. */
export const clearFinished = (tasks: DemoTask[]): DemoTask[] =>
    tasks.filter((task) => task.state !== 'done' && task.state !== 'cancelled');

/** Cancel all: what is unfinished is cancelled. */
export const cancelAll = (tasks: DemoTask[]): DemoTask[] =>
    tasks.map((task) =>
        ['queued', 'running', 'paused'].includes(task.state)
            ? { ...task, state: 'cancelled' as const }
            : task,
    );
