/**
 * The heatmap pages' demo data: repair jobs finished a day from July to December, and bicycles
 * checked in at the bench by weekday and hour. Drawn from a fixed seed, so every load, every test
 * and both playgrounds draw the same days.
 */

function seeded(seed: number): () => number {
    let state = seed >>> 0;
    return () => {
        state = (state * 1664525 + 1013904223) >>> 0;
        return state / 2 ** 32;
    };
}

const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Jobs finished each day from 1 July to 22 December 2026: none on a Sunday, two days unknown. */
export const jobsFinished: Record<string, number | null> = (() => {
    const random = seeded(7);
    const days: Record<string, number | null> = {};
    for (let time = Date.UTC(2026, 6, 1); time <= Date.UTC(2026, 11, 22); time += DAY) {
        const weekday = new Date(time).getUTCDay();
        const busy = weekday === 6 ? 0.5 : 1;
        days[iso(time)] = weekday === 0 ? 0 : Math.round(random() * 9 * busy);
    }
    days['2026-08-12'] = null;
    days['2026-08-13'] = null;
    return days;
})();

export const benchWeekdays = [
    { id: 'mon', label: 'Monday' },
    { id: 'tue', label: 'Tuesday' },
    { id: 'wed', label: 'Wednesday' },
    { id: 'thu', label: 'Thursday' },
    { id: 'fri', label: 'Friday' },
    { id: 'sat', label: 'Saturday' },
];

export const benchHours = Array.from({ length: 11 }, (_, index) => {
    const hour = String(8 + index).padStart(2, '0');
    return { id: hour, label: hour };
});

/** Bicycles checked in at the bench, a row per weekday, a column per hour; Saturday shuts at 13. */
export const benchCheckIns: Array<number | null> = (() => {
    const random = seeded(11);
    return benchWeekdays.flatMap((_, row) =>
        benchHours.map((_, column) => {
            if (row === 5 && column > 4) return null;
            const peak = column === 1 || column === 9 ? 3 : 0;
            return Math.round(random() * 4 + peak);
        }),
    );
})();
