/** One part of a segmented bar. */
export interface BarSegment {
    /** Stable across renders; written on the part and its legend item as `data-segment`. */
    id: string;
    /** What the part is, in the legend and in the bar's name. */
    label: string;
    /** The part's size. A negative value is drawn as 0; a part at 0 is left out of the bar. */
    value: number;
    /**
     * The colour role this part takes, as the custom property's own name (`--warning`), over the
     * palette's. A role and never a value.
     */
    role?: string;
}
