/** One fact of a description list: a label and the value that belongs to it. */
export interface DescriptionItem {
    /** The term. It also names the copy button ("Copy frame number"), written as given. */
    label: string;
    /** The value, drawn as text. `null`, `undefined` and an empty string are empty. */
    value?: string | null;
    /** Draws a copy button after a non-empty string value. */
    copy?: boolean;
    /** What the copy button copies. Defaults to `value`. */
    copyValue?: string;
    /** Stable identity of the item. Defaults to its index and label. */
    key?: string;
}
