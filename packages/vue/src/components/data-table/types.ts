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
}

export interface DataTableSortChoice {
    column: string;
    label: string;
}

export type TableSort = { column: string; direction: 'asc' | 'desc' } | null;
