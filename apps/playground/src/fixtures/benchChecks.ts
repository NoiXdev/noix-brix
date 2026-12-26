/** The radar chart page's demo data: the bench's checks, marked out of five. */
export interface BenchAxis {
    id: string;
    label: string;
    max?: number;
}

export interface BenchSeries {
    id: string;
    label: string;
    values: number[];
}

/** The six checks on the bench, each marked out of five. */
export const benchChecks: BenchAxis[] = [
    { id: 'brakes', label: 'Brakes', max: 5 },
    { id: 'gears', label: 'Gears', max: 5 },
    { id: 'wheels', label: 'Wheels', max: 5 },
    { id: 'frame', label: 'Frame', max: 5 },
    { id: 'lights', label: 'Lights', max: 5 },
    { id: 'tyres', label: 'Tyres', max: 5 },
];

/** One touring bicycle, checked as it came in and as it went out. */
export const serviceCheck: BenchSeries[] = [
    { id: 'before', label: 'Before the service', values: [2, 3, 4, 5, 1, 2] },
    { id: 'after', label: 'After the service', values: [5, 4, 5, 5, 4, 5] },
];

/** Five bicycles on the bench this morning, one series each. */
export const morningBench: BenchSeries[] = [
    { id: 'tourer', label: 'Tourer', values: [4, 3, 5, 5, 2, 3] },
    { id: 'cargo', label: 'Cargo bike', values: [3, 4, 3, 4, 5, 4] },
    { id: 'road', label: 'Road bike', values: [5, 5, 4, 3, 1, 4] },
    { id: 'city', label: 'City bike', values: [2, 2, 3, 4, 4, 2] },
    { id: 'gravel', label: 'Gravel bike', values: [4, 4, 4, 5, 3, 5] },
];

/** Axes with tops of their own: what the workshop measured, against what each can reach. */
export const shopAxes: BenchAxis[] = [
    { id: 'jobs', label: 'Jobs done', max: 40 },
    { id: 'hours', label: 'Bench hours', max: 40 },
    { id: 'returns', label: 'Returns', max: 10 },
    { id: 'parts', label: 'Parts fitted', max: 30 },
];

export const shopWeek: BenchSeries[] = [
    { id: 'this', label: 'This week', values: [31, 36, 2, 24] },
    { id: 'last', label: 'Last week', values: [27, 38, 5, 19] },
];
