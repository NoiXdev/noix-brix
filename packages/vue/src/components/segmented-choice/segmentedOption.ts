/** One option of a `SegmentedChoice`; `V` is the type of its value, `string` unless narrowed. */
export interface SegmentedOption<V extends string = string> {
    /** The value emitted when this one is chosen. */
    value: V;
    /** The option's words, and its accessible name where a `label` slot draws it. */
    label: string;
    disabled?: boolean;
}
