/**
 * One day in the workshop, hour by hour, for the line chart's pages: how many bikes were on the
 * bench, waiting for parts and ready for pick-up, from 06:00 to 22:00 on Wednesday 9 December
 * 2026 in Berlin. "Waiting for parts" was not counted from 13:00 to 14:00 (a gap); "Ready for
 * pick-up" has one count alone at 11:00 (an isolated point).
 */
export const BENCH_ZONE = 'Europe/Berlin';

const HOUR = 3_600_000;
const SIX = Date.parse('2026-12-09T06:00:00+01:00');

/** Every hour from 06:00 to 22:00, as epoch ms. */
export const benchHours: number[] = Array.from({ length: 17 }, (_, i) => SIX + i * HOUR);

export const benchSeries = [
    {
        id: 'bench',
        label: 'On the bench',
        values: [2, 3, 5, 7, 8, 9, 9, 8, 7, 8, 9, 10, 9, 7, 5, 3, 2],
    },
    {
        id: 'parts',
        label: 'Waiting for parts',
        values: [4, 4, 5, 5, 6, 6, 7, null, null, 6, 6, 5, 5, 5, 4, 4, 4],
    },
    {
        id: 'ready',
        label: 'Ready for pick-up',
        values: [1, 1, 2, null, null, 3, null, null, 4, 5, 6, 6, 7, 6, 4, 2, 1],
    },
];

/** The bench holds twelve bikes: the threshold the day is read against. */
export const benchCapacity = [
    { value: 12, label: 'Bench capacity 12', tone: 'warning' as const, band: 'above' as const },
];

/** Seven benches over the same day, one more than the five series roles. */
export const sevenBenches = Array.from({ length: 7 }, (_, bench) => ({
    id: `bench-${bench + 1}`,
    label: `Bench ${bench + 1}`,
    values: benchHours.map((_, hour) => ((bench * 3 + hour * (bench + 2)) % 9) + bench),
}));

/** The next count of a live feed: a step up or down from the last one, never below zero. */
export function nextCount(last: number, tick: number): number {
    const step = [1, -1, 2, 0, -2, 1, -1][tick % 7]!;
    return Math.max(0, last + step);
}
