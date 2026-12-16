/** One option of a `SegmentedChoice`; `V` is the type of its value, `string` unless narrowed. */
export interface SegmentedOption<V extends string = string> {
    /** The value passed on when this one is chosen. */
    value: V;
    label: string;
    disabled?: boolean;
}
