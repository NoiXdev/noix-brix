/**
 * December's bills against the hours a job spent on the bench, by kind of job, for the scatter
 * chart's page in both playgrounds. Framework-free: the series' shape is the chart's own, restated
 * here so neither playground's import is the other's. Every figure is fixed, so a page reads the
 * same on every load.
 */
export interface BenchBillPoint {
    x: number;
    y: number;
    size?: number;
    label?: string;
}

export interface BenchBillSeries {
    id: string;
    label: string;
    points: BenchBillPoint[];
}

const raw: [string, string, [number, number, number][]][] = [
    [
        'tune',
        'Tune-up',
        [
            [0.6, 55, 1],
            [0.9, 70, 1],
            [1.2, 80, 2],
            [1.4, 95, 1],
            [1.8, 110, 2],
            [2.1, 120, 3],
            [2.6, 140, 2],
            [3.0, 150, 3],
            [3.4, 175, 4],
            [4.1, 190, 3],
            [4.6, 215, 4],
            [5.2, 240, 5],
            [5.6, 255, 4],
        ],
    ],
    [
        'brakes',
        'Brakes',
        [
            [0.5, 60, 2],
            [0.8, 85, 2],
            [1.1, 100, 3],
            [1.5, 120, 2],
            [1.9, 150, 4],
            [2.3, 160, 3],
            [2.7, 185, 4],
            [3.2, 210, 5],
            [3.6, 220, 4],
            [4.0, 245, 5],
            [4.4, 260, 6],
            [4.9, 290, 5],
            [5.4, 310, 6],
        ],
    ],
    [
        'wheels',
        'Wheels and tyres',
        [
            [0.7, 75, 2],
            [1.0, 95, 2],
            [1.3, 120, 3],
            [1.7, 140, 3],
            [2.0, 165, 4],
            [2.4, 175, 3],
            [2.9, 205, 5],
            [3.3, 230, 4],
            [3.8, 255, 5],
            [4.2, 270, 6],
            [4.7, 300, 5],
            [5.1, 330, 6],
            [5.7, 360, 6],
        ],
    ],
];

let job = 2401;
/** Thirty-nine jobs in three series, each with a job number, the hours, the bill and the parts. */
export const benchBills: BenchBillSeries[] = raw.map(([id, label, points]) => ({
    id,
    label,
    points: points.map(([x, y, size]) => ({ x, y, size, label: `Job ${job++}` })),
}));

/** The same jobs without the parts fitted: a plain scatter. */
export const benchBillsPlain: BenchBillSeries[] = benchBills.map((series) => ({
    ...series,
    points: series.points.map(({ x, y, label }) => ({ x, y, label })),
}));

/** Writes hours on the bench, as the page's axis does. */
export const formatHours = (value: number): string => `${value.toFixed(1)} h`;

/** Writes a bill, in whole euros. */
export const formatBill = (value: number): string => `EUR ${Math.round(value)}`;
