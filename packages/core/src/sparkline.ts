/** The drawing box of a sparkline, in user units: `0 0 100 24`. */
export const SPARKLINE_VIEWBOX = '0 0 100 24';

/** Units kept clear above and below the line, so a stroke never touches the box edge. */
const PAD = 2;
const HEIGHT = 24;

/** The shapes of a sparkline on a `0 0 100 24` box. */
export interface SparklineGeometry {
    /** One `points` string per run of two or more finite values, for a `polyline`. */
    lines: string[];
    /** One zero-length path (`M x,y l0,0`) per lone value between gaps; a round cap draws a dot. */
    dots: string[];
}

/** The smallest and largest finite value and how many there are. */
export interface SparklineRange {
    min: number;
    max: number;
    count: number;
}

function finite(value: number | null | undefined): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

/**
 * The smallest and largest of the finite values, and how many there are. `NaN`, `±Infinity`,
 * `null` and `undefined` are gaps and are not counted. `null` when no value is finite.
 */
export function sparklineRange(
    values: readonly (number | null | undefined)[],
): SparklineRange | null {
    let min = Infinity;
    let max = -Infinity;
    let count = 0;
    for (const value of values) {
        if (!finite(value)) continue;
        count += 1;
        if (value < min) min = value;
        if (value > max) max = value;
    }
    return count === 0 ? null : { min, max, count };
}

/** A coordinate at two decimals at most, without trailing zeros. */
function unit(value: number): string {
    return String(Math.round(value * 100) / 100);
}

/**
 * The shapes of a sparkline on a `0 0 100 24` box. The x of index `i` is `i / (n - 1) * 100` over
 * the whole array, gaps included. The y maps the domain to `[22, 2]`, so the line is two units
 * clear of every edge; the domain is `[min, max]` of the finite values unless `domain` is given,
 * and a fixed domain clamps a value outside it to the edge. When the domain is a single value the
 * line sits at `y = 12`. A domain that is not two finite numbers is ignored.
 *
 * A hole in a sparse array is a gap, as `null` is. Each run of two or more finite values is one
 * `points` string; a run of one is a dot, drawn as a zero-length path so a round cap makes a
 * circle whatever the box's shape. With fewer than two finite values in all, both lists are
 * empty. A domain wider than the largest number (`[-1e308, 1e308]`) is drawn as any other.
 */
export function sparklineGeometry(
    values: readonly (number | null | undefined)[],
    domain?: readonly [number, number],
): SparklineGeometry {
    const lines: string[] = [];
    const dots: string[] = [];
    const range = sparklineRange(values);
    if (range === null || range.count < 2) return { lines, dots };

    let lo = range.min;
    let hi = range.max;
    if (domain && finite(domain[0]) && finite(domain[1])) {
        lo = Math.min(domain[0], domain[1]);
        hi = Math.max(domain[0], domain[1]);
    }
    // On halves, a span between two values near the ends of the number range stays finite;
    // halving is exact, so the share is the same as on the whole values.
    const span = hi / 2 - lo / 2;
    const top = HEIGHT - PAD;
    const y = (value: number): number => {
        if (span === 0) return HEIGHT / 2;
        const share = (Math.min(Math.max(value, lo), hi) / 2 - lo / 2) / span;
        return top - share * (top - PAD);
    };

    const last = values.length - 1;
    let run: string[] = [];
    const flush = (): void => {
        if (run.length >= 2) lines.push(run.join(' '));
        else if (run.length === 1) dots.push(`M${run[0]} l0,0`);
        run = [];
    };
    // An index loop, so a hole in a sparse array is a gap like `null` (`forEach` skips it).
    for (let index = 0; index < values.length; index++) {
        const value = values[index];
        if (!finite(value)) {
            flush();
            continue;
        }
        run.push(`${unit((index / last) * 100)},${unit(y(value))}`);
    }
    flush();
    return { lines, dots };
}
