import type { DataTableColumn } from './types';

/**
 * The one definition of "visible by default", shared by the column menu's reset and by any
 * per-user preference default a caller keeps: a column is on unless it opts out with
 * `defaultVisible: false`, and an `alwaysVisible` column is on regardless (it cannot be hidden,
 * so a reset must keep it).
 */
export function defaultVisibleKeys(columns: readonly DataTableColumn[]): string[] {
    return columns
        .filter((c) => c.alwaysVisible === true || c.defaultVisible !== false)
        .map((c) => c.key);
}
