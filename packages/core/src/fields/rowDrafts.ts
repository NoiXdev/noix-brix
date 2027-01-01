/**
 * The drafts a list of repeatable rows draws: one per row, each with a key that follows the row
 * for as long as it is on screen. Framework-free, so both component packages keep the same keys
 * for the same value.
 */

/** One row on screen and the key it is drawn under. */
export interface RowDraft<T> {
    key: number;
    value: T;
}

const isPlain = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.getPrototypeOf(value) === Object.prototype;

/**
 * Whether two rows hold the same content: the same value, or two plain objects with the same keys
 * whose values are the same, so a copy of a row (`{ ...row }`) is the same row.
 */
export function sameRow(a: unknown, b: unknown): boolean {
    if (Object.is(a, b)) return true;
    if (!isPlain(a) || !isPlain(b)) return false;
    const keys = Object.keys(a);
    return (
        keys.length === Object.keys(b).length &&
        keys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]))
    );
}

/**
 * The drafts for a value handed in from outside, keeping every key it can. It decides which keys
 * survive, never whether the value is shown: the result always draws `value`. The drafts that are
 * in the value (`inValue`; an empty row a list keeps out of its value is not) are matched to it:
 *
 * - with as many rows as before and none that `inValue` refuses, by position, so an edit in place
 *   keeps its row's key and an empty draft keeps its place; when every row is the same row
 *   (`sameRow`, so a copy counts) the very `drafts` are returned;
 * - otherwise by content, in order: each row takes the key of the first draft not yet taken that
 *   holds the same row (so two identical rows keep two keys), and a row no draft holds gets a new
 *   key from `nextKey`. An empty draft is dropped here: a value with rows added or removed is the
 *   caller's, and it is what the rows show.
 */
export function reconcileDrafts<T>(
    drafts: RowDraft<T>[],
    value: readonly T[],
    inValue: (row: T) => boolean,
    nextKey: () => number,
): RowDraft<T>[] {
    const kept = drafts.filter((draft) => inValue(draft.value));
    if (kept.length === value.length && value.every(inValue)) {
        if (kept.every((draft, index) => sameRow(draft.value, value[index]))) return drafts;
        let at = 0;
        return drafts.map((draft) =>
            inValue(draft.value) ? { key: draft.key, value: value[at++]! } : draft,
        );
    }
    const taken = new Set<number>();
    return value.map((row) => {
        const match = kept.find((draft) => !taken.has(draft.key) && sameRow(draft.value, row));
        if (match === undefined) return { key: nextKey(), value: row };
        taken.add(match.key);
        return { key: match.key, value: row };
    });
}
