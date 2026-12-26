export interface SplitButtonItem {
    /** Passed to `onSelect` when the entry is chosen; also names its `-item-{value}` test id. */
    value: string;
    label: string;
    /** Quiet text beside the label: where the action leads ("Detail page"). */
    hint?: string;
    /**
     * Draws the menu entry in the destructive ink at rest (`MenuItem`'s `tone="destructive"`): a
     * delete, a revoke. Like `hint`, it is read in the arrow's menu only; the main part ignores it.
     */
    danger?: boolean;
}
