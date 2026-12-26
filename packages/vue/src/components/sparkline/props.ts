// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SparklineProps {
    /** The values, in order. `null` (and `NaN`, `±Infinity`) is a gap. */
    values: (number | null)[];
    /** A fixed `[low, high]` instead of the smallest and largest value. */
    domain?: [number, number];
    /** A custom property name for the line's colour. Default `--series-1`. */
    color?: string;
    /** What the line measures; the summary follows it in the accessible name. */
    label?: string;
    /** Replaces the computed summary ("1 to 5"). */
    summary?: string;
    /** Hide it from assistive technology: no role, no name. */
    decorative?: boolean;
    class?: HTMLAttributes['class'];
}
