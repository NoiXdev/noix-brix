/** What a list knows of its open row menu, to say each change of it once. */
export interface RowMenuReport<T> {
    /** A row's menu opens. Another row's that was open is said to close first. */
    opened: (key: string | number, row: T, say: (row: T, open: boolean) => void) => void;
    /** A row's menu closes, whoever closes it. Says nothing for a menu that is not the open one. */
    closed: (key: string | number, say: (row: T, open: boolean) => void) => void;
}

/**
 * The bookkeeping behind a data table's and a tile grid's "a row's menu opened or closed", in both
 * component packages. A menu is opened and closed from several places (the kebab, a right-click,
 * the menu key, a second right-click that switches it, a row that leaves), and some of them report
 * the same close twice; this says every real change once, and a switch as a close and an open.
 *
 * Call it in the event, before the state that draws the menu is set: the menu takes the focus as it
 * is drawn, and a caller may want to change its selection first. The row said to close is the one
 * the menu was opened with.
 */
export function createRowMenuReport<T>(): RowMenuReport<T> {
    let open: { key: string | number; row: T } | null = null;
    return {
        opened(key, row, say) {
            if (open?.key === key) return;
            const was = open;
            open = { key, row };
            if (was !== null) say(was.row, false);
            say(row, true);
        },
        closed(key, say) {
            if (open === null || open.key !== key) return;
            const { row } = open;
            open = null;
            say(row, false);
        },
    };
}
