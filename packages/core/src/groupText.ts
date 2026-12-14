/**
 * Grouping a value into runs for reading, such as a key drawn in fours. Framework-free, so the
 * Vue and React copy families draw one grouping.
 */

/**
 * `value` in runs of `size` code points from the start, joined by `separator`; the last run may
 * be shorter. Throws a `RangeError` when `size` is not a positive integer.
 */
export function groupText(value: string, size: number, separator = ' '): string {
    if (!Number.isInteger(size) || size < 1) {
        throw new RangeError(`groupText: size must be a positive integer, got ${size}`);
    }
    const points = Array.from(value);
    const runs: string[] = [];
    for (let start = 0; start < points.length; start += size) {
        runs.push(points.slice(start, start + size).join(''));
    }
    return runs.join(separator);
}
