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
 * it; the function never loops, and it walks each row once and keeps a stack of its own, so a
 * chain of any depth is drawn without recursion. A key given twice keeps its first row; the
 * second is left out, where a table without a tree draws both.
 *
 * Keys are compared strictly, as everywhere in the table: `parentKey` has to answer the same type
 * `keyOf` does. A parent key `'1'` names no row keyed `1`, so that row's children are drawn at
 * level 1, and nothing says so.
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
    // Break every cycle at its first row in the given order. Each row is walked once: a walk
    // upwards stops at a row already known to reach the top, and a walk that comes back to a row
    // of its own path has found a cycle, which is broken at its row that comes first in `rows`.
    // A chain of any length takes one pass, and nothing recurses.
    const DONE = 2;
    const ON_PATH = 1;
    const state = new Uint8Array(items.length);
    for (let i = 0; i < items.length; i += 1) {
        if (state[i] === DONE) continue;
        const path: number[] = [];
        let at: number | undefined = i;
        while (at !== undefined && state[at] !== DONE) {
            if (state[at] === ON_PATH) {
                const cycle = path.slice(path.indexOf(at));
                parents[Math.min(...cycle)] = null;
                break;
            }
            state[at] = ON_PATH;
            path.push(at);
            const parent: SelectionKey | null = parents[at]!;
            at = parent === null ? undefined : index.get(parent);
        }
        for (const walked of path) state[walked] = DONE;
    }
    const children = new Map<SelectionKey | null, number[]>();
    parents.forEach((parent, i) => {
        const list = children.get(parent);
        if (list === undefined) children.set(parent, [i]);
        else list.push(i);
    });
    const out: TreeRow<T>[] = [];
    // Drawn depth first with a stack of its own, in the given order, so a deep tree cannot run
    // out of call stack.
    const frames: { siblings: number[]; at: number; level: number; parent: SelectionKey | null }[] =
        [{ siblings: children.get(null) ?? [], at: 0, level: 1, parent: null }];
    while (frames.length > 0) {
        const frame = frames[frames.length - 1]!;
        if (frame.at >= frame.siblings.length) {
            frames.pop();
            continue;
        }
        const i = frame.siblings[frame.at]!;
        frame.at += 1;
        const key = keys[i]!;
        const own = children.get(key);
        const hasChildren = (own?.length ?? 0) > 0;
        const open = hasChildren && openKeys.has(key);
        out.push({
            row: items[i]!,
            key,
            level: frame.level,
            setSize: frame.siblings.length,
            position: frame.at,
            hasChildren,
            open,
            parent: frame.parent,
        });
        if (open) frames.push({ siblings: own!, at: 0, level: frame.level + 1, parent: key });
    }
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
 * The two keys follow the reading direction, as the treegrid pattern says: with `dir` `'rtl'`,
 * ArrowLeft opens and moves in and ArrowRight closes and moves out. The caller reads the row's
 * direction, decides whether the key was pressed on the row itself, without a modifier and not
 * held (`repeat` may move, never open or close), and calls `preventDefault()` on an action it
 * carries out.
 */
export function treeKeyAction(
    key: string,
    row: TreeRow<unknown>,
    dir: 'ltr' | 'rtl' = 'ltr',
): TreeKeyAction | null {
    const inward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const outward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (key === inward) {
        if (!row.hasChildren) return null;
        return row.open ? 'first-child' : 'open';
    }
    if (key === outward) {
        if (row.open) return 'close';
        return row.parent === null ? null : 'parent';
    }
    return null;
}
