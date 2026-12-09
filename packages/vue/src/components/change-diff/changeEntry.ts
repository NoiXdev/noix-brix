/** A list-valued field's change: what stayed, what went and what came in. */
export interface ChangeList {
    /** Items present before and after, drawn plain. */
    kept?: (string | number | bigint | boolean | null)[];
    /** Items the change took out, drawn struck through with a minus. */
    removed?: (string | number | bigint | boolean | null)[];
    /** Items the change put in, drawn bold with a plus. */
    added?: (string | number | bigint | boolean | null)[];
}

/** One field of a change: its name and what it was and is now, as text already formatted. */
export interface ChangeEntry {
    /** The field's name, drawn as the term. */
    field: string;
    /**
     * The old value. A string is drawn as it is, a number, bigint or boolean through `String()`.
     * `null`, `undefined`, an empty string and any other kind (an object, a `Date`, a function, a
     * symbol) are empty, and never throw.
     */
    before?: string | number | bigint | boolean | null;
    /** The new value, drawn as `before` is. */
    after?: string | number | bigint | boolean | null;
    /** The change of a list-valued field. It wins over `before` and `after`. */
    list?: ChangeList;
    /** Stable identity of the entry. Defaults to its index and field. */
    key?: string;
}

/**
 * The text a value is drawn as, or `null` when it is drawn as empty: a non-empty string as it is,
 * a number, bigint or boolean through `String()`, and nothing for `null`, `undefined`, the empty
 * string or anything else.
 */
export function valueText(value: unknown): string | null {
    if (typeof value === 'string') return value === '' ? null : value;
    if (typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean') {
        return String(value);
    }
    return null;
}

/** The items of one part of a list change that are drawn, as text: an empty item is left out. */
export const listTexts = (items: readonly unknown[] | undefined): string[] =>
    (items ?? []).map(valueText).filter((text): text is string => text !== null);

/** True when an entry shows no difference by its own data: a slot value is judged apart. */
export function isUnchanged(entry: ChangeEntry): boolean {
    if (entry.list) {
        return (
            listTexts(entry.list.removed).length === 0 && listTexts(entry.list.added).length === 0
        );
    }
    return valueText(entry.before) === valueText(entry.after);
}

/** What a row's drawn text is, so a row can tell that its text changed under the same key. */
export const entryText = (entry: ChangeEntry): string =>
    JSON.stringify([valueText(entry.before), valueText(entry.after)]);

/** The identity of an entry: its own key, else its index in the given list and its field. */
export const entryKey = (entry: ChangeEntry, index: number): string =>
    entry.key ?? `${index}-${entry.field}`;
