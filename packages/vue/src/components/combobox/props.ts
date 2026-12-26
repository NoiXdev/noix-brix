// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface ComboboxProps<T extends string | number = number> {
    /**
     * The chosen option's id, or `null` for none. `T` is the id type, a number or a string,
     * taken from the ids in `options`.
     */
    modelValue: T | null;
    /**
     * The options to show for the current search, each an `id` (a number or a string) and a
     * `label`; the caller supplies them.
     */
    options: readonly { id: T; label: string }[];
    // The component does not check for a `FormField`: it sets `aria-label` from this prop
    // whenever it is given, and `aria-label` out-ranks a `<label for>`.

    /**
     * A short caption inside the field. It is also the field's accessible name whenever it
     * is given, so inside a `FormField` it replaces the visible label as that name. Pass it
     * only where there is no other label, or pass an `aria-label` of your own, which wins.
     */
    label?: string;
    /** Text shown in the empty field. */
    placeholder?: string;
    /** Overrides the label contract's `noMatches` for this field's empty list. */
    emptyText?: string;
    /** Shows a loading line in the list while the caller fetches options. */
    loading?: boolean;
    /** Greys the field out and ignores input. */
    disabled?: boolean;
    /**
     * Offers a quick-create row for a typed term that matches no option's label exactly,
     * compared trimmed and folded as the search folds (case, accents and `ß`).
     */
    creatable?: boolean;
    /**
     * Draws the clear button while a value is chosen; `true` by default. `false` is for a field
     * that always holds a value: no clear button and no Tab stop for one, nothing reports `null`,
     * and a chevron at the field's end shows that it opens a list.
     */
    clearable?: boolean;
}
