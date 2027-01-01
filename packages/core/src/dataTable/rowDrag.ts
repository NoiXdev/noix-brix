import type { DraggedItem } from '../moving/dragItems';

/** Whether rows can be dragged: one answer for the table, or one per row. */
export type RowDraggable<T> = boolean | ((row: T) => boolean);

/**
 * Whether `row` can be dragged under `setting`; `undefined` and `false` say no, `true` says yes for
 * every row, and a predicate is asked about this row. A data table calls it per row on every
 * render, so a predicate should be cheap and pure.
 */
export function isRowDraggable<T>(setting: RowDraggable<T> | undefined, row: T): boolean {
    if (typeof setting === 'function') {
        return setting(row);
    }
    return setting === true;
}

/**
 * The keys a drag from this row carries: the selection in its order when the row is chosen, else
 * the row. The selection is taken whole, keys on no page the table shows included.
 */
export function dragKeys(
    key: string | number,
    selectedKeys: readonly (string | number)[] | undefined,
): (string | number)[] {
    return selectedKeys?.includes(key) ? [...selectedKeys] : [key];
}

/** The default payload items: each key as `{ id: String(key), kind: 'row', label: String(key) }`. */
export function defaultDragItems(keys: readonly (string | number)[]): DraggedItem[] {
    return keys.map((key) => ({ id: String(key), kind: 'row', label: String(key) }));
}
