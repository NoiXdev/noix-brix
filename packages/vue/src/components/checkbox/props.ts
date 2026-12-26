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
