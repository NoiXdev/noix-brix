/** A state tone, in the shape both packages' `StateTone` takes. */
type StateTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** One bar on the progress bar's page. */
export interface DemoBar {
    id: string;
    label: string;
    value: number | null;
    max?: number;
    readout?: string;
    share?: string;
    detail?: string;
    tone?: StateTone;
}

/** The bars on a card: a running upload, an import that cannot say how far it is, and a start. */
export const cardBars: DemoBar[] = [
    {
        id: 'photos',
        label: 'Uploading photos for job 1042',
        value: 9.6,
        max: 31,
        readout: '9.6 MB of 31 MB',
        share: '31%',
        detail: 'rear-hub-close-up-after-the-bearing-swap.jpg',
    },
    {
        id: 'catalogue',
        label: 'Importing the parts catalogue',
        value: null,
        readout: 'Reading the file…',
    },
    { id: 'archive', label: 'Backing up the job archive', value: 0, readout: 'Starting' },
];

/** One bar in each state tone, an outcome keeping the value it reached. */
export const toneBars: DemoBar[] = [
    {
        id: 'done',
        label: 'Backing up the job archive',
        value: 100,
        readout: 'Done',
        tone: 'success',
    },
    {
        id: 'failed',
        label: 'Uploading the invoice scans',
        value: 19.8,
        max: 31,
        readout: 'Failed at 19.8 MB of 31 MB',
        tone: 'danger',
    },
    {
        id: 'warning',
        label: 'Importing the tyre price list',
        value: 100,
        readout: 'Done, 3 rows skipped',
        tone: 'warning',
    },
    {
        id: 'cancelled',
        label: 'Exporting the March jobs',
        value: 40,
        readout: 'Cancelled at 40%',
        tone: 'neutral',
    },
    {
        id: 'info',
        label: 'Checking the stock counts',
        value: 62,
        readout: '62 of 100 shelves',
        tone: 'info',
    },
];

/** The table's rows: a job and its photo upload. */
export const jobRows = [
    { id: '1042', job: 'Job 1042 · Alder', work: 'Rear wheel, new bearings', value: 31 },
    { id: '1043', job: 'Job 1043 · Birch', work: 'Brake bleed', value: 72, state: 'hovered' },
    { id: '1044', job: 'Job 1044 · Cedar', work: 'Wheel build', value: 100, state: 'chosen' },
    { id: '1045', job: 'Job 1045 · Dunn', work: 'Service', value: 0 },
] as const;

/** The list's rows: each with a fixed 10rem bar and a short readout after it. */
export const listRows: DemoBar[] = [
    {
        id: 'spring',
        label: 'Parts catalogue, spring',
        value: 33,
        readout: '33%',
        detail: '3,800 parts',
    },
    { id: 'tyres', label: 'Price list, tyres', value: null, readout: 'Reading the file' },
    { id: 'chains', label: 'Price list, chains', value: 100, readout: 'Done', detail: '412 parts' },
];
