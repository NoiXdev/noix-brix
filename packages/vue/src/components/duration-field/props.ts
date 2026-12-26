// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface DurationFieldProps {
    /**
     * The duration in whole minutes from 0, `null` when empty. Leave it out and the field
     * keeps its own.
     */
    modelValue?: number | null;
    /** The shortest duration taken, in minutes; a shorter one is refused. */
    min?: number;
    /** The longest duration taken, in minutes; a longer one is refused. */
    max?: number;
    /** Rounds a reading up to the next multiple of this many minutes, and says so. */
    step?: number;
    /** Shown while the field is empty. */
    placeholder?: string;
    /** Greys the field out. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}
