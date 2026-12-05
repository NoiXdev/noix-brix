export interface SplitButtonItem {
    /** Emitted by `select` when the entry is chosen; also names its `-item-{value}` test id. */
    value: string;
    label: string;
    /** Quiet text beside the label: where the action leads ("Detail page"). */
    hint?: string;
}
