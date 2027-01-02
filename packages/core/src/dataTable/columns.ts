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

/**
 * Which columns a table draws, in which order. `'columns'` keeps the definition order and draws a
 * column that is `alwaysVisible` or named in `visibleKeys`, as a table always has. `'visibleKeys'`
 * draws the named columns in the order of the keys, a key naming no column skipped and a repeated
 * key counted once (the first), with every `alwaysVisible` column the keys do not name drawn
 * before them, in definition order. Pure, so a table built by hand orders by the same rule.
 */
export function orderedColumns(
    columns: readonly DataTableColumn[],
    visibleKeys: readonly string[],
    order: 'columns' | 'visibleKeys',
): DataTableColumn[] {
    const named = new Set(visibleKeys);
    if (order === 'columns') {
        return columns.filter((c) => c.alwaysVisible === true || named.has(c.key));
    }
    const byKey = new Map(columns.map((c) => [c.key, c] as const));
    const pinned = columns.filter((c) => c.alwaysVisible === true && !named.has(c.key));
    const seen = new Set<string>();
    const listed: DataTableColumn[] = [];
    for (const key of visibleKeys) {
        const column = byKey.get(key);
        if (column !== undefined && !seen.has(key)) {
            seen.add(key);
            listed.push(column);
        }
    }
    return [...pinned, ...listed];
}

/** A length of its own, rather than a share of the table or a keyword. */
const LENGTH = /^(\d|\.\d|(calc|min|max|clamp)\()/;
const sets = (column: DataTableColumn, utility: RegExp): boolean =>
    utility.test(`${column.class ?? ''} ${column.headClass ?? ''}`);

/**
 * The keys of the drawn columns whose `width` a table has to write as their least width too.
 *
 * A `truncate` column with no `width` asks for all of the table, and the automatic table layout then
 * takes every other column down to its content, whatever `width` it was given; a least width holds.
 * So beside such a column each `width` that is a length is one. A share (`'40%'`) is left alone,
 * because the layout weighs it itself, and so is a column with a `minWidth` or a `min-w-*` of the
 * caller's. Pure, so a table built by hand holds its widths by the same rule.
 */
export function columnsHoldingWidth(drawn: readonly DataTableColumn[]): ReadonlySet<string> {
    const takesAll = drawn.some((column) => column.truncate === true && column.width === undefined);
    return new Set(
        takesAll
            ? drawn
                  .filter(
                      (column) =>
                          column.width !== undefined &&
                          column.minWidth === undefined &&
                          LENGTH.test(column.width) &&
                          !column.width.includes('%') &&
                          !sets(column, /(^|\s)min-w-/),
                  )
                  .map((column) => column.key)
            : [],
    );
}
