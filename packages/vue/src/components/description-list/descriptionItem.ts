/** One fact of a description list: a label and the value that belongs to it. */
export interface DescriptionItem {
    /** The term. It also names the copy button ("Copy frame number"), written as given. */
    label: string;
    /**
     * The value, drawn as text: a string as it is, a number, bigint or boolean through `String()`.
     * `null`, `undefined` and an empty string are empty, and so is anything else (an object, a
     * `Date`, a function, a symbol), which is drawn as empty and never throws.
     */
    value?: string | number | bigint | boolean | null;
    /** Draws a copy button after a value that is drawn as text. */
    copy?: boolean;
    /** What the copy button copies. Defaults to the value as it is drawn. */
    copyValue?: string;
    /**
     * Lets a value drawn as text wrap onto as many lines as it needs instead of being cut. Wins over
     * the list's `wrap` in both directions. A value drawn by the caller is left as it is drawn.
     */
    wrap?: boolean;
    /**
     * Draws a value drawn as text in the monospace face, for an identifier or a path. It wraps,
     * after a `_`, `.`, `-` or `/` where it can and anywhere else otherwise, on as many lines as it
     * needs; copied text stays as it is. `wrap: false` keeps it on one line, cut. A value
     * drawn by the caller, and the empty mark, are left as they are drawn.
     */
    mono?: boolean;
    /** Stable identity of the item. Defaults to its index and label. */
    key?: string;
}

/**
 * The text a value is drawn as, or `null` when it is drawn as empty: a non-empty string as it is,
 * a number, bigint or boolean through `String()`, and nothing for `null`, `undefined`, the empty
 * string or anything else. Private to the family.
 */
export function valueText(value: unknown): string | null {
    if (typeof value === 'string') return value === '' ? null : value;
    if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') {
        return String(value);
    }
    return null;
}
