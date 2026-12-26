// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SearchFieldProps {
    /** The field's text. */
    modelValue?: string;
    /** Milliseconds of no typing before `search` is emitted. */
    debounce?: number;
    /** The input's accessible name, when no `FormField` label names it. */
    label?: string;
    /** The text shown while the field is empty. */
    placeholder?: string;
    /** Fades the field and takes it out of use; a search waiting for the debounce is dropped. */
    disabled?: boolean;
    /**
     * The text can be read and searched on Enter but not changed: no clear button, and Escape
     * is left to whatever holds the field. A search waiting for the debounce is dropped.
     */
    readonly?: boolean;
    class?: HTMLAttributes['class'];
}
