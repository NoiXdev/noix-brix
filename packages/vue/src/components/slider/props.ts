// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SliderProps<V extends number | [number, number] = number | [number, number]> {
    /**
     * The value: a number for one thumb, a pair for a range. Leave it out and the slider
     * keeps its own. `V` is its type, taken from the bound value: `number` or
     * `[number, number]`, or either when no model is bound.
     */
    modelValue?: V;
    /** The lower bound. */
    min?: number;
    /** The upper bound. */
    max?: number;
    /** The distance between two values a thumb can take. */
    step?: number;
    /** Fades the slider and takes no key and no pointer. */
    disabled?: boolean;
    /**
     * The name the value is submitted under in a form: `name` for one thumb, `name[]` for
     * each end of a range. A disabled slider submits nothing.
     */
    name?: string;
    /**
     * Writes a value with its unit: the value shown, the end labels (unless `minLabel` or
     * `maxLabel` names one) and `aria-valuetext`.
     */
    format?: (value: number) => string;
    /** Draws the value nowhere. */
    hideValue?: boolean;
    /** Leaves out the end labels under the track. */
    hideBounds?: boolean;
    /**
     * Words of its own for the label under the track's start, in place of `format(min)`. The
     * value shown and `aria-valuetext` keep `format`. The words describe each thumb
     * (`aria-describedby`), and an empty string draws no words at that end.
     */
    minLabel?: string;
    /**
     * Words of its own for the label under the track's end, in place of `format(max)`. The words
     * describe each thumb (`aria-describedby`), and an empty string draws no words at that end.
     */
    maxLabel?: string;
    /** A tick across the track at a value of note, with an optional caption under it. */
    marker?: { value: number; label?: string };
    /** Draws a tick under the track at every step, up to 21 stops. */
    ticks?: boolean;
    class?: HTMLAttributes['class'];
}
