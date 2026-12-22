import type { TimelineBlock, TimelineRow, TimelineRowsChange } from '@noix-dev/brix-vue';

/** The workshop's two benches and the hours each is open today. */
export const benchRows: TimelineRow[] = [
    { id: 'bench-1', label: 'Bench 1', window: { start: '09:00', end: '15:00' } },
    { id: 'bench-2', label: 'Bench 2', window: { start: '13:00', end: '17:00' } },
];

/** Today's jobs on the benches: two overlap on Bench 1, so it draws two lanes. */
export const benchTimeline: TimelineBlock[] = [
    { id: 'truing', rowId: 'bench-1', start: '09:00', end: '10:30', title: 'Wheel truing' },
    {
        id: 'brakes',
        rowId: 'bench-1',
        start: '10:00',
        end: '11:30',
        title: 'Brake bleed',
        tone: 'warning',
    },
    {
        id: 'chain',
        rowId: 'bench-1',
        start: '12:00',
        end: '13:00',
        title: 'Chain swap',
        tone: 'success',
    },
    {
        id: 'fork',
        rowId: 'bench-2',
        start: '13:30',
        end: '14:30',
        title: 'Fork service',
        tone: 'info',
    },
    {
        id: 'respray',
        rowId: 'bench-2',
        start: '15:30',
        end: '16:30',
        title: 'Frame touch-up',
        tone: { colour: '#7c3aed' },
    },
];

/** The half hour Bench 2 is shut for its delivery, inside its window. */
export const benchTwoShut = { start: '15:00', end: '15:30' };

/** The reason a change that lands in Bench 2's shut half hour is refused. */
export const BENCH_TWO_SHUT = 'Bench 2 is not open then';

/** Whether a change puts a job on Bench 2 during its shut half hour. */
export function landsInShut(change: TimelineRowsChange): boolean {
    return (
        change.rowId === 'bench-2' &&
        change.start < benchTwoShut.end &&
        change.end > benchTwoShut.start
    );
}

/** A change written into the jobs. */
export function applyChange(jobs: TimelineBlock[], change: TimelineRowsChange): TimelineBlock[] {
    return jobs.map((job) =>
        job.id === change.id
            ? { ...job, rowId: change.rowId, start: change.start, end: change.end }
            : job,
    );
}
