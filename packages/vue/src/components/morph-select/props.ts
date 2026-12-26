// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface MorphSelectProps<T extends string | number = number> {
    /**
     * The type and the entry chosen, or `null` for none. `T` is the entry's id type, a number or
     * a string, taken from what `search` answers with.
     */
    modelValue: { type: string; id: T } | null;
    /** The types on offer in the first control, each a `value` and a `label`. */
    types: { value: string; label: string }[];
    /**
     * Answers a search for entries of a type: called with the type and the text typed, it resolves
     * to the matching entries.
     */
    search: (type: string, q: string) => Promise<{ id: T; label: string }[]>;
    /** Placeholder for the type select. Overrides the label contract's `typePlaceholder`. */
    placeholder?: string;
    /** Placeholder for the entity Combobox, once a type is selected. */
    entityPlaceholder?: string;
    /** Accessible name of the entry combobox, which a `FormField` label cannot also name. */
    entityLabel?: string;
    /** Preloaded label for the current `modelValue`, so the Combobox doesn't render empty until a search runs (e.g. edit-form population). */
    initialOption?: { id: T; label: string };
    /**
     * Offers a quick-create row in the entry for a typed term that matches no entry exactly:
     * `true` for every type, or the type values that offer it.
     */
    creatable?: boolean | readonly string[];
}
