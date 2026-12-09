/** A list-valued field's change: what stayed, what went and what came in. */
export interface ChangeList {
    /** Items present before and after, drawn plain. */
    kept?: string[];
    /** Items the change took out, drawn struck through with a minus. */
    removed?: string[];
    /** Items the change put in, drawn bold with a plus. */
    added?: string[];
}

/** One field of a change: its name and what it was and is now, as text already formatted. */
export interface ChangeEntry {
    /** The field's name, drawn as the term. */
    field: string;
    /** The old value. `null`, `undefined` and an empty string are empty. */
    before?: string | null;
    /** The new value. `null`, `undefined` and an empty string are empty. */
    after?: string | null;
    /** The change of a list-valued field. It wins over `before` and `after`. */
    list?: ChangeList;
    /** Stable identity of the entry. Defaults to its index and field. */
    key?: string;
}

/** True for a value that draws as empty: `null`, `undefined` and the empty string. */
export const isEmptyValue = (value: string | null | undefined): boolean =>
    value == null || value === '';

/** True when an entry shows no difference by its own data: a slot value is judged apart. */
export function isUnchanged(entry: ChangeEntry): boolean {
    if (entry.list) return !entry.list.removed?.length && !entry.list.added?.length;
    if (isEmptyValue(entry.before) && isEmptyValue(entry.after)) return true;
    return (entry.before ?? '') === (entry.after ?? '');
}

/** The identity of an entry: its own key, else its index in the given list and its field. */
export const entryKey = (entry: ChangeEntry, index: number): string =>
    entry.key ?? `${index}-${entry.field}`;
