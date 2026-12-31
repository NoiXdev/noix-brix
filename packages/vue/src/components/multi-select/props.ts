// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { MultiSelectOption } from './types';
import type { HTMLAttributes } from 'vue';

export interface MultiSelectProps {
    /** The chosen ids, in the order they were chosen. */
    modelValue: string[];
    /** The options to choose from, each a `value` and a `label`. */
    options: readonly MultiSelectOption[];
    /**
     * Chosen options the caller knows but `options` does not hold right now, as while
     * `serverFilter` holds only the current results. Used for the chips only and never listed;
     * `options` wins where both hold a value.
     */
    selectedOptions?: readonly MultiSelectOption[];
    /** The query input's id, so a `<label for>` can name it. */
    id?: string;
    /** What the chips are called in the chip list's name; the label contract's "Chosen". */
    listLabel?: string;
    /** The most values that can be chosen. At the limit the picker shuts by itself. */
    max?: number;
    /** Shuts the picker, not the chips: the list does not open and the chips stay removable. */
    pickerDisabled?: boolean;
    /** Why the picker is shut, drawn under the box. At `max` the label contract says it. */
    pickerDisabledReason?: string;
    /** Fades the field and takes every part of it out of use. */
    disabled?: boolean;
    /** Draws the chips without remove buttons and never opens the list. */
    readonly?: boolean;
    /**
     * The label of a chip whose value neither `options` nor `selectedOptions` holds. Without it
     * the chip shows the id.
     */
    missingLabel?: (id: string) => string;
    /** How many chips are drawn before a "+N more" chip folds the rest away. */
    maxVisible?: number;
    /**
     * Lets a person change the order of the chips: a chip is dragged by itself, or moved with
     * Alt+ArrowUp and Alt+ArrowDown on its remove button. The value is emitted in the new
     * order, once per step or drop.
     */
    reorder?: boolean;
    /** The query input's placeholder; the label contract's `search` when not given. */
    placeholder?: string;
    /** Overrides the label contract's `noMatches` for the empty list. */
    emptyText?: string;
    /** Shows a loading line in place of the list while the caller fetches options. */
    loading?: boolean;
    /** Stops filtering locally: typing emits a debounced `search` and `options` is the answer. */
    serverFilter?: boolean;
    /** With `serverFilter`, opening the list emits `search` with `''` at once. */
    searchOnOpen?: boolean;
    /**
     * Offers a quick-create row for a typed term that matches no option's label exactly,
     * compared trimmed and folded as the search folds (case, accents and `ß`).
     */
    creatable?: boolean;
    class?: HTMLAttributes['class'];
}
