import type { DataTableColumn, TableSort } from './types';

/**
 * How a press on a sortable head steps: `'with-none'` goes ascending, descending, none;
 * `'asc-desc'` goes ascending, descending, ascending, and never back to none.
 */
export type SortCycle = 'with-none' | 'asc-desc';

/**
 * The sort after a click on a sortable header, for the `cycle` event of `SortableHead`: asc ->
 * desc -> none (`null`); a click on any other column, or on an unsorted table, starts that
 * column at asc, or at `first`, the direction the column starts in. `key` is the column's own key; a caller that needs another name for it
 * (`sortKey`) maps it itself. Pure: it returns the next sort and writes nothing, so the caller
 * stores the result, sorts its own rows, and passes it back to the heads as `sort`.
 *
 * `cycle` is `'with-none'` unless given. Under `'asc-desc'` a descending column goes back to
 * ascending, so a table whose rows always have an order never returns `null` from it.
 *
 * `first` is `'asc'` unless given: a caller passes the
 * column's `sortFirst`. With `'desc'` the steps are desc -> asc -> none, or desc -> asc -> desc
 * under `'asc-desc'`.
 */
export function nextSort(
    sort: TableSort,
    key: string,
    cycle: SortCycle = 'with-none',
    first: 'asc' | 'desc' = 'asc',
): TableSort {
    if (sort?.column !== key) {
        return { column: key, direction: first };
    }
    if (sort.direction === first) {
        return { column: key, direction: first === 'asc' ? 'desc' : 'asc' };
    }
    return cycle === 'asc-desc' ? { column: key, direction: first } : null;
}

/**
 * What a sort key's columns say about a sort option: the column of that key first, then the
 * column whose `sortChoices` offer the key (`owner`, else the first such column), so a choice
 * says what the column it names says.
 */
function sortOption<K extends 'sortFirst' | 'sortLabels'>(
    option: K,
    key: string,
    columns: readonly DataTableColumn[],
    owner?: DataTableColumn,
): DataTableColumn[K] {
    const named = columns.find((column) => column.key === key);
    const offering =
        owner ?? columns.find((column) => column.sortChoices?.some((c) => c.column === key));
    return named?.[option] ?? offering?.[option];
}

/**
 * The two directions a sort menu lists for the sort key `key`, the first one first: the
 * `sortFirst` of the column of that key among `columns`, else of `owner`, the column whose
 * `sortChoices` offer it (without `owner`, the first of `columns` that does), else ascending.
 * `columns` is every column of the table, hidden ones included, because a choice usually names a
 * column that is not drawn.
 */
export function sortDirections(
    key: string,
    columns: readonly DataTableColumn[],
    owner?: DataTableColumn,
): ('asc' | 'desc')[] {
    return sortOption('sortFirst', key, columns, owner) === 'desc'
        ? ['desc', 'asc']
        : ['asc', 'desc'];
}

/**
 * The words a column gives a sort direction in place of the table-wide ones (`sortLabels`), for
 * the sort key `key`, or `undefined` where it gives none and the caller writes the table's. They
 * are looked up as `sortDirections` looks up the first direction: the column of that key among
 * `columns`, else `owner`, the column whose `sortChoices` offer it.
 */
export function sortDirectionLabel(
    key: string,
    direction: 'asc' | 'desc',
    columns: readonly DataTableColumn[],
    owner?: DataTableColumn,
): string | undefined {
    return sortOption('sortLabels', key, columns, owner)?.[direction];
}
