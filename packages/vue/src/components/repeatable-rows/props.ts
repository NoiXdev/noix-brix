// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BreakpointName } from '@noix-dev/brix-core';
import type { KeyValueRow, RepeatableRowsColumn, RepeatableRowsParse, RowErrors } from './types';

export interface RepeatableRowsProps<T> {
    /** The rows the field holds, without the empty ones unless `keepEmpty`. */
    modelValue: T[];
    /** Makes a new row. */
    create: () => T;
    /** The columns: their headings, their controls' names and their grid tracks. */
    columns: readonly RepeatableRowsColumn[];
    /** The fewest rows: at this many every remove button is disabled. */
    min?: number;
    /** The most rows: at this many the add button is disabled. */
    max?: number;
    /** A row's name in the remove button and the announcements; none when it gives ''. */
    rowLabel?: (row: T, index: number) => string;
    /** Run on every change, over every row on screen, in order. */
    validate?: (rows: T[]) => (RowErrors | undefined)[];
    /** Whether a row counts as empty; no row does when not given. */
    isEmpty?: (row: T) => boolean;
    /** Emits an empty row too. */
    keepEmpty?: boolean;
    /** Draws a handle before each row that moves it. */
    reorder?: boolean;
    /** Draws a move-up and a move-down button before every row's remove button. */
    moveButtons?: boolean;
    /**
     * Whether a row may be removed. `false` disables its remove button; a text disables it and says
     * why, on a button that stays focusable. The text view removes whatever row is not in its text:
     * check the value it gives, or refuse the text in `parse`.
     */
    canRemove?: (row: T, index: number) => boolean | string;
    /** Reads the text view; with `format`, it turns the text view on. */
    parse?: (text: string) => RepeatableRowsParse<T>;
    /** Writes the rows as the text view's text. */
    format?: (rows: T[]) => string;
    /** The view shown, as `v-model:view`; the text view needs both `parse` and `format`. */
    view?: 'rows' | 'text';
    /** The view at first: the rows when not given, or the text when `defaultText` cannot be read. */
    defaultView?: 'rows' | 'text';
    /**
     * A stored text `parse` cannot read, which the text view opens with, beside its message. Read
     * once, at first; a text that can be read is left for the value, which is the truth.
     */
    defaultText?: string;
    /** The field's name, for the group, the view switch and the text view. */
    label?: string;
    /**
     * Shows `label` over the rows, in the look of a form field's label, and names the group by it.
     * Not for a field inside a `FormField`, whose own label is the visible one.
     */
    showLabel?: boolean;
    /**
     * Below this width of the field itself (not the window's), each row is a bordered block: its
     * number, then its fields under one another with their columns' labels, then its buttons.
     * The `row` slot draws exactly one element per column, in the columns' order, and an empty one for a
     * column with nothing to show.
     */
    stackBelow?: BreakpointName;
    /** What the empty state says; the label contract's line when not given. */
    emptyText?: string;
    /** What the add button says; the label contract's "Add a row" when not given. */
    addLabel?: string;
    /**
     * The word for one row, "Part": it stands in the announcements ("Part 2 added") and in a row's
     * default name ("Part 2 of 3"). The label contract's "Row" when not given.
     */
    itemLabel?: string;
    /** Disables every control the family draws, and the built-in pair's fields. */
    disabled?: boolean;
    /**
     * Messages a server gave, by the row's index in the value (or by `rowKey`), shown until
     * that row changes. A new object shows its messages again and the same object does not,
     * so hold it in state: an object literal built on every render re-shows them each time.
     */
    errors?: Readonly<Record<string | number, RowErrors>>;
    /**
     * Matches `errors` by this key instead of the row's index in the value. A number is compared
     * as text, so a numeric id matches the key `errors` holds it under.
     */
    rowKey?: (row: T) => string | number;
    class?: string;
}

export interface KeyValueRowsProps {
    /** The pairs the field holds. */
    modelValue: KeyValueRow[];
    /** The first column's heading; the label contract's "Name" when not given. */
    keyLabel?: string;
    /** The second column's heading; the label contract's "Value" when not given. */
    valueLabel?: string;
    /** Adds the `name=value` text view. */
    textView?: boolean;
    /**
     * Draws the values as password fields. A row is named by its name alone, `rowLabel` is given the
     * row with an empty value, and there is no text view, whatever `textView` and `view` say.
     * `defaultText` is not read then.
     */
    maskValues?: boolean;
    /** The view shown, as `v-model:view`; the text view needs `textView`. */
    view?: 'rows' | 'text';
    /** The view at first: the rows when not given, or the text when `defaultText` cannot be read. */
    defaultView?: 'rows' | 'text';
    /**
     * A stored text that is not `name=value` lines, which the text view opens with, beside its
     * message. Read once, at first; a text that can be read is left for the value, which is the
     * truth.
     */
    defaultText?: string;
    /** The fewest rows: at this many every remove button is disabled. */
    min?: number;
    /** The most rows: at this many the add button is disabled. */
    max?: number;
    /** A row's name; "name=value" when not given. */
    rowLabel?: (row: KeyValueRow, index: number) => string;
    /** Run on every change, over every row on screen, in order. */
    validate?: (rows: KeyValueRow[]) => (RowErrors | undefined)[];
    /** Whether a row counts as empty; both fields blank when not given. */
    isEmpty?: (row: KeyValueRow) => boolean;
    /** Emits an empty row too. */
    keepEmpty?: boolean;
    /** Draws a handle before each row that moves it. */
    reorder?: boolean;
    /**
     * Whether a row may be removed. `false` disables its remove button; a text disables it and says
     * why, on a button that stays focusable. The text view removes whatever row is not in its text:
     * check the value it gives.
     */
    canRemove?: (row: KeyValueRow, index: number) => boolean | string;
    /** The field's name, for the group, the view switch and the text view. */
    label?: string;
    /**
     * Shows `label` over the rows, in the look of a form field's label, and names the group by it.
     * Not for a field inside a `FormField`, whose own label is the visible one.
     */
    showLabel?: boolean;
    /**
     * Below this width of the field itself (not the window's), each row is a bordered block: its
     * number, then its fields under one another with their columns' labels, then its buttons.
     */
    stackBelow?: BreakpointName;
    /** What the empty state says; the label contract's line when not given. */
    emptyText?: string;
    /** What the add button says; the label contract's "Add a row" when not given. */
    addLabel?: string;
    /**
     * The word for one row, "Part": it stands in the announcements ("Part 2 added") and in a row's
     * default name ("Part 2 of 3"). The label contract's "Row" when not given.
     */
    itemLabel?: string;
    /** Disables every control the family draws, and the built-in pair's fields. */
    disabled?: boolean;
    class?: string;
}
