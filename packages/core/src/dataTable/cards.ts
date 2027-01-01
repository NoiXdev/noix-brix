import { BREAKPOINTS, type BreakpointName } from '../appearance/breakpoints';
import type { DataTableColumn, TableSort } from './types';

const NAMES = Object.keys(BREAKPOINTS) as BreakpointName[];

/**
 * The media query a data table's `cardsBelow` asks of the viewport. A breakpoint name gives
 * "narrower than" it, `(max-width: <px - 1>px)`, so `cardsQuery('md')` is `(max-width: 767px)` and
 * matches a phone; a string that starts with `(` is a media query of its own and is returned as
 * given, so `(min-width: 0px)` matches at every width. Anything else throws a `TypeError` naming
 * the accepted names, as `breakpointQuery` does. Touches neither `window` nor `document`.
 */
export function cardsQuery(target: BreakpointName | string): string {
    if (typeof target === 'string' && target.startsWith('(')) return target;
    if ((NAMES as string[]).includes(target)) {
        return `(max-width: ${BREAKPOINTS[target as BreakpointName] - 1}px)`;
    }
    throw new TypeError(
        `cardsQuery: "${String(target)}" is not a breakpoint; use one of ${NAMES.join(', ')}, ` +
            'or a media query in parentheses',
    );
}

/** What a data table's card draws of its drawn columns: a title, a status and the fields. */
export interface DataTableCardParts {
    /** The column whose cell is the card's title and carries the row link; `null` for none. */
    title: DataTableColumn | null;
    /** The column whose cell is drawn at the card's top end; `null` for none. */
    status: DataTableColumn | null;
    /** The other columns the card draws, each a labelled field, in the order they are drawn. */
    fields: DataTableColumn[];
}

/**
 * Splits the columns a table draws, in the order it draws them, into a card's parts. The status
 * is the drawn column `statusColumn` names, else none. The title is the drawn column
 * `titleColumn` names, else the one `linkColumn` names, else the first drawn column, never the
 * status; a named column that is not drawn (hidden in the column menu) is passed over, so the
 * next choice takes its place, and with no other column drawn there is no title. Every other
 * drawn column is a field unless it says `card: false`; the title and the status are drawn
 * whatever it says. Pure: a card list built by hand splits its columns by the same rule.
 */
export function cardParts(
    drawn: readonly DataTableColumn[],
    options: { titleColumn?: string; statusColumn?: string; linkColumn?: string } = {},
): DataTableCardParts {
    const named = (key: string | undefined) =>
        key === undefined ? undefined : drawn.find((c) => c.key === key);
    const status = named(options.statusColumn) ?? null;
    const choices = [named(options.titleColumn), named(options.linkColumn)];
    const title =
        choices.find((c) => c !== undefined && c !== status) ??
        drawn.find((c) => c !== status) ??
        null;
    return {
        title,
        status,
        fields: drawn.filter((c) => c !== title && c !== status && c.card !== false),
    };
}

/** One entry of a card list's sort menu: the column a sort names, and its words. */
export interface DataTableSortEntry {
    /** The key the sort names (`TableSort['column']`). */
    column: string;
    /** The words the menu prints before the direction. */
    label: string;
}

/**
 * The entries of the sort menu a card list draws in place of the sortable heads, in the order the
 * table draws its columns: a column with `sortChoices` lists each choice (its `column` and
 * `label`), and a `sortable` column lists itself (its `key` and `label`). A sort column listed
 * twice keeps its first entry. Each entry is drawn once ascending and once descending.
 */
export function sortEntries(drawn: readonly DataTableColumn[]): DataTableSortEntry[] {
    const out: DataTableSortEntry[] = [];
    const seen = new Set<string>();
    const add = (column: string, label: string) => {
        if (seen.has(column)) return;
        seen.add(column);
        out.push({ column, label });
    };
    for (const column of drawn) {
        if (column.sortChoices !== undefined && column.sortChoices.length > 0) {
            for (const choice of column.sortChoices) add(choice.column, choice.label);
        } else if (column.sortable === true) {
            add(column.key, column.label);
        }
    }
    return out;
}

/**
 * The words a card list's sort control prints for the sort in force: the entry that names its
 * column, else the column of that key among `columns` (one the column menu hides), else the key
 * itself; `null` while nothing is sorted.
 */
export function sortEntryLabel(
    sort: TableSort,
    entries: readonly DataTableSortEntry[],
    columns: readonly DataTableColumn[] = [],
): string | null {
    if (sort === null) return null;
    return (
        entries.find((e) => e.column === sort.column)?.label ??
        columns.find((c) => c.key === sort.column)?.label ??
        sort.column
    );
}
