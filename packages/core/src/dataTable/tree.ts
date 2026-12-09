import type { SelectionKey } from './selection';

/** One row of a tree as a table draws it: the row, where it sits, and whether it is open. */
export interface TreeRow<T> {
    row: T;
    key: SelectionKey;
    /** Its depth, from 1 for a row with no parent drawn. */
    level: number;
    /** How many siblings it has, itself included. */
    setSize: number;
    /** Its place among its siblings, from 1. */
    position: number;
    /** Whether any row names it as its parent, whether or not those rows are drawn. */
    hasChildren: boolean;
    /** Whether its children are drawn: it has children and its key is open. */
    open: boolean;
    /** The key of the row it is drawn under, or `null` for a row at level 1. */
    parent: SelectionKey | null;
}

/**
 * The rows of a tree in the order a table draws them: each row followed by its children, in the
 * order the rows are given, and nothing under a row that is not open. Every row carries its
 * level (from 1), its position among its siblings and their count, whether it has children and
 * whether it is open, which is what `aria-level`, `aria-posinset`, `aria-setsize` and
 * `aria-expanded` say.
 *
 * Sorting is the caller's: siblings keep their order in `rows`, so a list sorted as a whole is
 * drawn sorted within every set of siblings, and never across levels.
 *
 * THREE SHAPES ARE NOT A TREE, AND EACH IS DRAWN RATHER THAN DROPPED. A row whose parent key
 * names no row (its parent is on another page, or filtered out) is drawn at level 1. A row that
 * names itself is drawn at level 1. A cycle (a under b under a) is broken at the row that closes
 * it, the first of its rows in the order given, which is drawn at level 1 with the others under
 * it; the function never loops. A key given twice keeps its first row; the second is left out.
 */
export function treeRows<T>(
    rows: readonly T[],
    keyOf: (row: T) => SelectionKey,
    parentKey: (row: T) => SelectionKey | null,
    openKeys: ReadonlySet<SelectionKey>,
): TreeRow<T>[] {
    const keys: SelectionKey[] = [];
    const items: T[] = [];
    const index = new Map<SelectionKey, number>();
    for (const row of rows) {
        const key = keyOf(row);
        if (index.has(key)) continue;
        index.set(key, items.length);
        keys.push(key);
        items.push(row);
    }
    const parents: (SelectionKey | null)[] = items.map((row, i) => {
        const declared = parentKey(row);
        return declared !== null && declared !== keys[i] && index.has(declared) ? declared : null;
    });
    // Break every cycle at its first row in the given order: that row's walk upwards comes back
    // to itself before any other row of the cycle has been walked.
    for (let i = 0; i < items.length; i += 1) {
        const seen = new Set<SelectionKey>([keys[i]!]);
        let current = parents[i];
        while (current !== null && current !== undefined) {
            if (seen.has(current)) {
                if (current === keys[i]) parents[i] = null;
                break;
            }
            seen.add(current);
            current = parents[index.get(current)!];
        }
    }
    const children = new Map<SelectionKey | null, number[]>();
    parents.forEach((parent, i) => {
        const list = children.get(parent);
        if (list === undefined) children.set(parent, [i]);
        else list.push(i);
    });
    const out: TreeRow<T>[] = [];
    const draw = (parent: SelectionKey | null, level: number): void => {
        const siblings = children.get(parent) ?? [];
        siblings.forEach((i, at) => {
            const key = keys[i]!;
            const hasChildren = (children.get(key)?.length ?? 0) > 0;
            const open = hasChildren && openKeys.has(key);
            out.push({
                row: items[i]!,
                key,
                level,
                setSize: siblings.length,
                position: at + 1,
                hasChildren,
                open,
                parent,
            });
            if (open) draw(key, level + 1);
        });
    };
    draw(null, 1);
    return out;
}

/** What ArrowRight or ArrowLeft asks of a tree row. */
export type TreeKeyAction = 'open' | 'close' | 'first-child' | 'parent';

/**
 * What a key pressed on a tree row asks for, or `null`: the treegrid pattern's two keys.
 * `ArrowRight` opens a closed row that has children and moves into an open one (to its first
 * child); `ArrowLeft` closes an open row and otherwise moves to the row's parent. A row without
 * children has nothing to open, and a row at level 1 has no parent to move to. Every other key is
 * `null`, for the caller's own handling (the arrows up and down, Home, End, Enter).
 *
 * The keys are physical, as the table's other keys are: a right-to-left page is not mirrored.
 * The caller decides whether the key was pressed on the row itself and without a modifier, as
 * `rowKeyAction` does, and calls `preventDefault()` on an action it carries out.
 */
export function treeKeyAction(key: string, row: TreeRow<unknown>): TreeKeyAction | null {
    if (key === 'ArrowRight') {
        if (!row.hasChildren) return null;
        return row.open ? 'first-child' : 'open';
    }
    if (key === 'ArrowLeft') {
        if (row.open) return 'close';
        return row.parent === null ? null : 'parent';
    }
    return null;
}
