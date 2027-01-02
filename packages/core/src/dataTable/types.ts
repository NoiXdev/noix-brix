export interface DataTableColumn {
    key: string;
    label: string;
    defaultVisible?: boolean;
    sortable?: boolean;
    // The sort key a caller wants back when it differs from `key`. The table never reads it:
    // a click emits `key`, and what the caller does with `sortKey` is the caller's business.
    sortKey?: string;
    /**
     * The direction a press on the head sorts by first, `'asc'` unless given. With `'desc'` the
     * head steps descending, ascending, none (or descending, ascending, descending under a data
     * table's `sortCycle="asc-desc"`), and a sort menu lists the column's descending entry before
     * its ascending one. A `sortChoices` entry takes it from the column it names, else from the
     * column that offers it.
     */
    sortFirst?: 'asc' | 'desc';
    /**
     * The words for the column's two sort directions, such as "oldest first" and "newest first",
     * in place of the table-wide `tableSortAscending` and `tableSortDescending` labels: in a sort
     * menu, and on the cards' sort control and in its name. A `sortChoices` entry takes them from
     * the column it names, else from the column that offers it. `aria-sort` on the head stays
     * `ascending` or `descending`.
     */
    sortLabels?: { asc: string; desc: string };
    align?: 'left' | 'right';
    /**
     * `'start'` keeps the column at the table's start edge while the others scroll sideways, in a
     * `flush` data table: the selection box and the expand caret before it are kept with it. It
     * stays at its place in the order and sticks once the scroll reaches it, beside any pinned
     * column before it. Pins that would take more than two thirds of the box's width hold nothing.
     * A pinned cell's fill is the table's own, so a background in `class` or `cellClass` does not
     * reach it. A table that is not `flush` ignores it, with one warning in development, and the
     * cards do too.
     */
    pinned?: 'start';
    // Cannot be hidden through the column menu.
    alwaysVisible?: boolean;
    // A column that shows several fields and sorts by one of them: its header opens a menu
    // with an ascending and a descending entry per choice instead of cycling. Each `column` is
    // the key of another, sortable column, so the sort it sets is that column's sort.
    sortChoices?: DataTableSortChoice[];
    /**
     * The column's width, any CSS length (`'6rem'`, `'40%'`), written as inline style on its
     * head cell; the body cells follow the column. A value is data, never a compiled utility.
     */
    width?: string;
    /** The column's least width, any CSS length, written on its head cell as `width` is. */
    minWidth?: string;
    /**
     * A short sentence on what the column holds. The head draws an info button beside its label,
     * named "About {label}" (`tableColumnHint`), whose tooltip says it on hover, on keyboard focus
     * and on a press; a card says it as a muted second line under the field's label. A head never
     * cuts its label, so a hinted column is 28px wider (52px at the touch size). An empty string
     * is no hint.
     */
    hint?: string;
    /**
     * Cuts the cells' content to one line with an ellipsis. Only while a cell is actually cut it
     * is a tab stop and names its whole text in a tooltip. A truncated column with no `width`
     * takes the room the other columns leave: their content's, or the `width` they are given.
     */
    truncate?: boolean;
    /**
     * Lets the column's body cells and its total wrap, breaking long words anywhere, instead of
     * forcing a sideways scroll (Safari from 15.4; an older one breaks at spaces only). The head
     * keeps its one line. Without a width of the caller's (`width`, `minWidth`, or a `w-*` or
     * `min-w-*` in `class` or `headClass`) the column keeps 12rem, and takes the room the others
     * leave above it, except beside a `truncate` column with no `width`, which takes all of it.
     * While a column wraps, every cell of a row sits at its top, unless the caller's `class` or
     * `cellClass` gives it an `align-*`. `truncate` wins on the same column, and a windowed table
     * (`virtual`) draws every row on one line and ignores it, each with one warning in
     * development. The cards wrap every value already.
     */
    wrap?: boolean;
    /**
     * Classes on the head cell, every body cell and the totals cell of the column (a data
     * table's footer cells), after the table's own.
     */
    class?: string;
    /** Classes on the head cell only, after `class`. */
    headClass?: string;
    /** Classes on the body cells only, after `class`: not on the head cell nor the totals cell. */
    cellClass?: string;
    /**
     * `false` leaves the column out of a data table's card (`cardsBelow`); it stays in the table
     * and in the column menu. The card's title and status columns are drawn whatever it says.
     */
    card?: boolean;
}

export interface DataTableSortChoice {
    column: string;
    label: string;
}

export type TableSort = { column: string; direction: 'asc' | 'desc' } | null;

/**
 * The key of a data table's current row (`currentKey`): the row whose record is open beside the
 * list, compared with `rowKey`, or `null` for none. The comparison is strict: a route parameter is
 * a string, so `'5'` never names the row whose key is `5`. Set by the caller, never by the table. At
 * most one row is current; a key that matches no drawn row marks nothing.
 */
export type DataTableCurrentKey = string | number | null;
