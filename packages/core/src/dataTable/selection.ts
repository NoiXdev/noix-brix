/**
 * The arithmetic of a selection column: what the header box draws, and the list a press on a
 * row's box or on the header box asks for. Published beside the other parts (ADR 0022), so a
 * table built by hand picks rows by the same rules `DataTable` does. Pure: every function
 * returns a new array and writes nothing.
 *
 * THE LIST IS THE CALLER'S. The chosen keys come in as a list and a press returns the next one,
 * as `expandedKeys` does; the caller stores it and passes it back. A selection usually outlives
 * the page it was made on (paging, filtering, a folded group), so the table cannot own it: it
 * only ever sees one page.
 *
 * A KEY THAT IS NOT A PAGE KEY IS NEVER TOUCHED. The page keys are the keys of the rows that are
 * drawn and may be picked. Every other key in the list — a row on another page, a row under a
 * folded group, a row the caller refuses — is passed through in its place, because the table
 * cannot see that row and has no business deciding about it. Keys compare by identity: `1` and
 * `'1'` are two keys, and `0` and `''` are keys like any other.
 *
 * AN EMPTY PAGE IS NOT "ALL". With no key to pick, every key of the page is trivially chosen,
 * and a header box that said so would claim a selection nobody made and offer a press that does
 * nothing. It is drawn disabled and unchecked instead.
 */

/** A row's key, as `DataTable`'s `rowKey` returns it. */
export type SelectionKey = string | number;

/** What the header box draws for this page and this list. */
export function headSelection(
    pageKeys: readonly SelectionKey[],
    selected: readonly SelectionKey[],
): { checked: boolean | 'indeterminate'; disabled: boolean } {
    if (pageKeys.length === 0) {
        return { checked: false, disabled: true };
    }
    const chosen = new Set(selected);
    const count = pageKeys.filter((key) => chosen.has(key)).length;
    if (count === 0) {
        return { checked: false, disabled: false };
    }
    return { checked: count === pageKeys.length ? true : 'indeterminate', disabled: false };
}

/** The list after a press on one row's box: its key added at the end, or removed. */
export function withRowSelected(
    selected: readonly SelectionKey[],
    key: SelectionKey,
    on: boolean,
): SelectionKey[] {
    if (!on) {
        return selected.filter((k) => k !== key);
    }
    return selected.includes(key) ? [...selected] : [...selected, key];
}

/**
 * The list after a press on the header box: every missing page key added at the end, in row
 * order (a key the page lists twice is added once), or every page key removed. A caller passes `on` as the box's next value, which is
 * `true` from unchecked and from indeterminate and `false` from checked.
 */
export function withPageSelected(
    selected: readonly SelectionKey[],
    pageKeys: readonly SelectionKey[],
    on: boolean,
): SelectionKey[] {
    if (!on) {
        const page = new Set(pageKeys);
        return selected.filter((key) => !page.has(key));
    }
    const chosen = new Set(selected);
    const added: SelectionKey[] = [];
    for (const key of pageKeys) {
        if (!chosen.has(key)) {
            chosen.add(key);
            added.push(key);
        }
    }
    return [...selected, ...added];
}

/**
 * The list after a Shift-press on a row's box: every page key from the anchor to `key`, inclusive,
 * set to `on`. Keys the range adds go at the end in row order, as the header box adds them; a key
 * outside the page is never touched. Without an anchor, or with one or `key` no longer on the page,
 * it is a plain press on `key` (`withRowSelected`).
 */
export function withRangeSelected(
    selected: readonly SelectionKey[],
    pageKeys: readonly SelectionKey[],
    anchor: SelectionKey | null,
    key: SelectionKey,
    on: boolean,
): SelectionKey[] {
    const from = anchor === null ? -1 : pageKeys.indexOf(anchor);
    const to = pageKeys.indexOf(key);
    if (from < 0 || to < 0) {
        return withRowSelected(selected, key, on);
    }
    const range = pageKeys.slice(Math.min(from, to), Math.max(from, to) + 1);
    return withPageSelected(selected, range, on);
}
