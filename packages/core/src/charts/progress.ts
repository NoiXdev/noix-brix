/** The shortest time between two quarter announcements, in ms. */
export const PROGRESS_ANNOUNCE_INTERVAL = 10_000;

/**
 * The whole percent a progress bar exposes as `aria-valuenow`, or `null` while indeterminate.
 *
 * `null` or `undefined` is indeterminate. A value that is not a finite number, at or under 0, or
 * any value over a `max` at or under 0 reads 0; a value over `max` reads 100. Otherwise the share
 * of `max` is rounded to a whole percent with `Math.round`, as the toast's countdown writes it.
 */
export function progressPercent(value: number | null | undefined, max = 100): number | null {
    if (value === null || value === undefined) return null;
    if (!Number.isFinite(max) || max <= 0 || !Number.isFinite(value) || value <= 0) return 0;
    return Math.round((Math.min(value, max) / max) * 100);
}

/**
 * Whether a progress bar's opt-in announcement is due: at the end, or at a new quarter.
 *
 * `previous` is the percent at the last announcement (or when announcing began), `next` the
 * current percent (`null` while indeterminate), `lastAt` the time of the last announcement in ms
 * (`null` if none) and `now` the time. The end is due at once whenever `next` reaches 100 from under
 * it; a new quarter (25, 50 or 75) only when the last announcement is at least
 * {@link PROGRESS_ANNOUNCE_INTERVAL} old, and two quarters crossed at once are one announcement.
 */
export function announceDue(
    previous: number,
    next: number | null,
    lastAt: number | null,
    now: number,
): 'done' | 'quarter' | null {
    if (next === null) return null;
    if (next >= 100) return previous < 100 ? 'done' : null;
    const crossed = Math.floor(Math.min(next, 99) / 25) > Math.floor(previous / 25);
    if (!crossed) return null;
    return lastAt === null || now - lastAt >= PROGRESS_ANNOUNCE_INTERVAL ? 'quarter' : null;
}
