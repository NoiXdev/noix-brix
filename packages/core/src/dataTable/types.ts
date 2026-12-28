export interface DataTableColumn {
    key: string;
    label: string;
    defaultVisible?: boolean;
    sortable?: boolean;
    // The sort key a caller wants back when it differs from `key`. The table never reads it:
    // a click emits `key`, and what the caller does with `sortKey` is the caller's business.
    sortKey?: string;
    align?: 'left' | 'right';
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
     * takes the room the other columns leave.
     */
    truncate?: boolean;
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
