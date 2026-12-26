// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface TimePickerLabels {
    timePickerHour: string;
    timePickerMinute: string;
    timePickerChoose: string;
    timePickerClear: string;
    timePickerDone: string;
}

export interface TimePickerProps {
    /** `'HH:MM'` (`'HH:MM:SS'` is shortened); `''` for no time. */
    modelValue?: string;
    /** The visible label above the field, which names the input. */
    label?: string;
    /** Text shown in the empty input. */
    placeholder?: string;
    /** Marks the field as required. */
    required?: boolean;
    /** Greys the field out; it cannot be typed into and the list does not open. */
    disabled?: boolean;
    /** The error message. It marks the input invalid and is announced with it. */
    error?: string;
    /** A line under the field, announced with it. */
    hint?: string;
    /** The raster of the minute column. */
    minuteStep?: number;
    /** Overrides the five words below member by member; the rest keep the contract's. */
    labels?: Partial<TimePickerLabels>;
    /** Draws Clear and Done under the columns. Clear is left out on a required field. */
    footer?: boolean;
    class?: HTMLAttributes['class'];
}
