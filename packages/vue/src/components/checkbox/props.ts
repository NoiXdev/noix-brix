// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface CheckboxProps {
    // 'indeterminate' is display-only: the box reports `aria-checked="mixed"`, and a click
    // still emits a plain boolean for the caller to interpret.
    modelValue: boolean | 'indeterminate';
    /** Greys the box out and ignores presses. */
    disabled?: boolean;
    /** The id of the box, so a `<label for>` can name it. */
    id?: string;
    class?: HTMLAttributes['class'];
}

export interface CheckboxFieldProps {
    /** Whether the box is ticked. Leave it out and the row keeps its own state. */
    modelValue?: boolean;
    /** The visible name of the box. Leave it out only for a box named by `aria-label`. */
    label?: string;
    /** A line under the label, read as the box's description. */
    description?: string;
    /** Greys the row out and ignores presses. */
    disabled?: boolean;
    /**
     * Disables the row and says why: the box stays focusable (`aria-disabled`), ignores presses,
     * and the reason is read as part of its description.
     */
    disabledReason?: string;
    /**
     * A validation message under the row, announced as an alert and read as part of the box's
     * description; the box draws the invalid edge and is `aria-invalid` while it shows.
     */
    error?: string;
    /** Requires the box to be ticked before its form submits: the browser's own check. */
    required?: boolean;
    /** The id of the box; generated when left out. */
    id?: string;
    class?: HTMLAttributes['class'];
}
