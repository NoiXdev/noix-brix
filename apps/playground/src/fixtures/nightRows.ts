/**
 * The workshop's nights: the test rig, the front bay and the night desk over two days, as instants
 * read in the workshop's zone. Shared by both playgrounds' timeline rows pages, so it names neither
 * package: the shapes below are the families' own, written out.
 */
interface TimelineRow {
    id: string;
    label: string;
    window: { start: string; end: string };
}
interface TimelineBlock {
    id: string;
    rowId: string;
    start: string;
    end: string;
    title: string;
    tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger';
}

/** The zone the workshop's nights are read in. */
export const NIGHT_ZONE = 'Europe/Berlin';

/** Friday 22 October 18:00 to Saturday 10:00, the run the nights are drawn over. */
export const nightAxis = { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T10:00:00+02:00' };

export const nightRows: TimelineRow[] = [
    {
        id: 'rig',
        label: 'Test rig',
        window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-23T08:00:00+02:00' },
    },
    {
        id: 'bay',
        label: 'Front bay',
        window: { start: '2027-10-22T18:00:00+02:00', end: '2027-10-22T22:00:00+02:00' },
    },
    {
        id: 'desk',
        label: 'Night desk',
        window: { start: '2027-10-22T22:00:00+02:00', end: '2027-10-23T06:00:00+02:00' },
    },
];

/** The night's jobs: the endurance test runs over midnight as one block. */
export const nightJobs: TimelineBlock[] = [
    {
        id: 'endurance',
        rowId: 'rig',
        start: '2027-10-22T20:00:00+02:00',
        end: '2027-10-23T06:00:00+02:00',
        title: 'Brake endurance test',
        tone: 'info',
    },
    {
        id: 'build',
        rowId: 'bay',
        start: '2027-10-22T18:30:00+02:00',
        end: '2027-10-22T21:00:00+02:00',
        title: 'Wheel build',
        tone: 'success',
    },
    {
        id: 'check',
        rowId: 'desk',
        start: '2027-10-22T23:30:00+02:00',
        end: '2027-10-23T00:30:00+02:00',
        title: 'Night check',
        tone: 'warning',
    },
    {
        id: 'courier',
        rowId: 'desk',
        start: '2027-10-23T05:00:00+02:00',
        end: '2027-10-23T05:30:00+02:00',
        title: 'Courier',
        tone: 'neutral',
    },
];

/** The late desk, 22:00 to 01:00: three hours over midnight, which fill the box. */
export const lateRows: TimelineRow[] = [
    {
        id: 'late-desk',
        label: 'Late desk',
        window: { start: '2027-10-22T22:00:00+02:00', end: '2027-10-23T01:00:00+02:00' },
    },
];

export const lateJobs: TimelineBlock[] = [
    {
        id: 'handover',
        rowId: 'late-desk',
        start: '2027-10-22T22:00:00+02:00',
        end: '2027-10-22T23:00:00+02:00',
        title: 'Handover of the day bench',
        tone: 'info',
    },
    {
        id: 'lock-up',
        rowId: 'late-desk',
        start: '2027-10-22T23:30:00+02:00',
        end: '2027-10-23T00:30:00+02:00',
        title: 'Lock-up round',
        tone: 'warning',
    },
];

/** Saturday 30 October 20:00 to Sunday 06:00, the night the clocks go back: eleven real hours. */
export const backRows: TimelineRow[] = [
    {
        id: 'rig',
        label: 'Test rig',
        window: { start: '2027-10-30T22:00:00+02:00', end: '2027-10-31T06:00:00+01:00' },
    },
    {
        id: 'desk',
        label: 'Night desk',
        window: { start: '2027-10-30T20:00:00+02:00', end: '2027-10-31T06:00:00+01:00' },
    },
];

export const backJobs: TimelineBlock[] = [
    {
        id: 'ride',
        rowId: 'rig',
        start: '2027-10-30T22:00:00+02:00',
        end: '2027-10-31T06:00:00+01:00',
        title: 'Overnight ride test · 9 h',
        tone: 'info',
    },
    {
        id: 'alarm',
        rowId: 'desk',
        start: '2027-10-31T02:30:00+02:00',
        end: '2027-10-31T02:30:00+01:00',
        title: 'Alarm check',
        tone: 'warning',
    },
];

/** Sunday 28 March 00:00 to 06:00, the night the clocks go forward: five real hours, no 02:00. */
export const forwardRows: TimelineRow[] = [
    {
        id: 'rig',
        label: 'Test rig',
        window: { start: '2027-03-28T00:00:00+01:00', end: '2027-03-28T06:00:00+02:00' },
    },
];

export const forwardJobs: TimelineBlock[] = [
    {
        id: 'soak',
        rowId: 'rig',
        start: '2027-03-28T01:00:00+01:00',
        end: '2027-03-28T04:00:00+02:00',
        title: 'Battery soak · 2 h',
        tone: 'success',
    },
];

/** Writes a kept change into a night's jobs. */
export function applyNightChange<
    T extends { id: string; rowId: string; start: string; end: string },
>(jobs: T[], change: { id: string; rowId: string; start: string; end: string }): T[] {
    return jobs.map((job) =>
        job.id === change.id
            ? { ...job, rowId: change.rowId, start: change.start, end: change.end }
            : job,
    );
}
