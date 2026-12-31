// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface DurationFieldProps {
    /**
     * The duration in whole minutes from 0 (seconds with `unit="seconds"`), `null` when empty. Leave it out and the field
     * keeps its own.
     */
    modelValue?: number | null;
    /**
     * What the value, `min`, `max` and `step` count: `minutes`, read and written as `h:mm`, or
     * `seconds`, read and written with units (`30s`, `1m 30s`, `5m`, `1h`, `1d`).
     */
    unit?: 'minutes' | 'seconds';
    /** The shortest duration taken, in `unit`; a shorter one is refused. */
    min?: number;
    /** The longest duration taken, in `unit`; a longer one is refused. */
    max?: number;
    /** Rounds a reading up to the next multiple of this many of `unit`, and says so. */
    step?: number;
    /** Shown while the field is empty. */
    placeholder?: string;
    /** Greys the field out. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
