import type { TableSort } from './types';

/**
 * How a press on a sortable head steps: `'with-none'` goes ascending, descending, none;
 * `'asc-desc'` goes ascending, descending, ascending, and never back to none.
 */
export type SortCycle = 'with-none' | 'asc-desc';

/**
 * The sort after a click on a sortable header, for the `cycle` event of `SortableHead`: asc ->
 * desc -> none (`null`); a click on any other column, or on an unsorted table, starts that
 * column at asc. `key` is the column's own key; a caller that needs another name for it
 * (`sortKey`) maps it itself. Pure: it returns the next sort and writes nothing, so the caller
 * stores the result, sorts its own rows, and passes it back to the heads as `sort`.
 *
 * `cycle` is `'with-none'` unless given. Under `'asc-desc'` a descending column goes back to
 * ascending, so a table whose rows always have an order never returns `null` from it.
 */
export function nextSort(sort: TableSort, key: string, cycle: SortCycle = 'with-none'): TableSort {
    if (sort?.column !== key) {
        return { column: key, direction: 'asc' };
    }
    if (sort.direction === 'asc') {
        return { column: key, direction: 'desc' };
    }
    return cycle === 'asc-desc' ? { column: key, direction: 'asc' } : null;
}
