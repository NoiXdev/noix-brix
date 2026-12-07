import type { TableSort } from './types';

/**
 * The sort after a click on a sortable header, for the `cycle` event of `SortableHead`: asc ->
 * desc -> none (`null`); a click on any other column, or on an unsorted table, starts that
 * column at asc. `key` is the column's own key; a caller that needs another name for it
 * (`sortKey`) maps it itself. Pure: it returns the next sort and writes nothing, so the caller
 * stores the result, sorts its own rows, and passes it back to the heads as `sort`.
 */
export function nextSort(sort: TableSort, key: string): TableSort {
    if (sort?.column !== key) {
        return { column: key, direction: 'asc' };
    }
    return sort.direction === 'asc' ? { column: key, direction: 'desc' } : null;
}
