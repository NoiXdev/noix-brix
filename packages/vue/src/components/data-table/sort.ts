import type { TableSort } from './types';

/**
 * The sort after a click on a sortable header: asc -> desc -> none; any other column starts
 * at asc. `key` is the column's own key; a caller that needs another name for it (`sortKey`)
 * maps it itself.
 */
export function nextSort(sort: TableSort, key: string): TableSort {
    if (sort?.column !== key) {
        return { column: key, direction: 'asc' };
    }
    return sort.direction === 'asc' ? { column: key, direction: 'desc' } : null;
}
