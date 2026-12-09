/** A column of repeatable rows: its heading, the name of its control, and its grid track. */
export interface RepeatableRowsColumn {
    key: string;
    label: string;
    /** A grid track, `minmax(0,1fr)` when not given. */
    width?: string;
}

/** What `validate` says about one row: a message for the row, and one per field. */
export interface RowErrors {
    row?: string;
    /** A message under the field's control, or `true` to mark it invalid with no message. */
    fields?: Record<string, string | true>;
}

/** A row of `KeyValueRows`. */
export interface KeyValueRow {
    key: string;
    value: string;
}

/** The attributes a caller binds on a column's control. */
export interface RepeatableRowsField {
    id: string;
    'aria-label': string;
    'aria-invalid'?: 'true';
    'aria-describedby'?: string;
}

/** What `parse` makes of the text view's text: rows, or the reason it could not. */
export type RepeatableRowsParse<T> = { rows: T[] } | { error: string };
