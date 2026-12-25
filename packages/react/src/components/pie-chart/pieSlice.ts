/** One part of a pie chart. */
export interface PieSlice {
    /** Says which part it is, unique in the chart; what `onSlicePress` hands back. */
    id: string;
    /** The part's name, in the legend, the table and what a screen reader hears. */
    label: string;
    /** Its size; a value at 0 or under, or not a finite number, is left out and said in the summary. */
    value: number;
    /**
     * A custom property's name (`--warning`) to fill the slice with, in place of its series colour.
     * Anything else is ignored. A role the caller names is theirs to measure.
     */
    role?: string;
}

/** What the `centre` render function is given: the total, and the slice the keyboard or the pointer holds. */
export interface PieCentre {
    /** The sum of every slice drawn, formatted. */
    total: string;
    /** The held slice, or `null` at rest. */
    active: { label: string; value: string; share: string; other: boolean } | null;
}
