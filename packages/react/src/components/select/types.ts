/** One option of a `SelectField`. */
export interface SelectFieldOption {
    /**
     * What the field's value becomes when this option is chosen. A string, because the React
     * engine takes nothing else; `''` is the engines' "nothing chosen" and such an option is not
     * drawn.
     */
    value: string;
    /** The option's text, which is also what the trigger shows while it is chosen. */
    label: string;
    /** Drawn, but cannot be chosen. */
    disabled?: boolean;
    /**
     * The heading of the group the option is drawn under. Options of one group are drawn together
     * wherever they stand in the array, the groups in the order of their first option, and the
     * options without a group (or with an empty one) as one run at the place of the first of them.
     */
    group?: string;
}

/**
 * The value a `SelectField` holds and reports: `T`, with `null` joined only when `emptyLabel` is
 * given (`E` is then a `string`).
 */
export type SelectFieldModel<T extends string, E extends string | undefined> = E extends string
    ? T | null
    : T;
