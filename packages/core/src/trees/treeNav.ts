import { treeKeyAction, treeRows, type TreeRow } from '../dataTable/tree';
import type { LinkTarget } from '../shell/linkDoor';
import { isNavCount } from '../shell/navCount';

/** The tone of a tree row's count: the column's neutral pill, or the urgent one. */
export type TreeNavCountTone = 'neutral' | 'danger';

/**
 * One row of a tree navigation, flat: the data table's tree shape. Both component packages extend
 * it with their own `icon`. A row whose `parentKey` names no row is a top row.
 */
export interface TreeNavNode {
    key: string;
    /** The key of the row this one is drawn under; none, `null` or a key no row has: a top row. */
    parentKey?: string | null;
    label: string;
    /** Where the row leads, through the link door; none: the row emits `select`. */
    to?: LinkTarget;
    /** What waits in the folder; only a finite number above 0 is drawn. */
    count?: number;
    countTone?: TreeNavCountTone;
    /** The count as read in the row's name, in place of the bare number. */
    countLabel?: string;
    /** The name in bold: the caller's flag, never derived from the count. */
    strong?: boolean;
    /** Focusable and heard, opens and shuts, but follows nothing and takes no drop. */
    disabled?: boolean;
    /**
     * The row has children the rows do not hold yet: it is a folder, and the tree asks for them when
     * it opens. Clear it when you answer, with the children or with none: while it is set the row is
     * a folder whatever the rows hold, so a flagged row whose children all leave (moved out, or
     * deleted) waits again the next time it is opened. A tree that saw the answer does not ask again
     * before the folder is shut.
     */
    unloaded?: boolean;
    /**
     * Loading its children failed: an open folder draws a failed row under it, whose words a string
     * replaces. Ignored on a row that is not `unloaded`. Clear it when Try again asks: the tree draws
     * the spinner again only once the error is gone, and a second failure set to the same value is
     * no change it can see or say.
     */
    loadError?: boolean | string;
}

/** How long typed characters build one type-ahead prefix. */
export const TREE_NAV_TYPEAHEAD_MS = 500;
/** How long a drag rests on a shut folder before the folder opens. */
export const TREE_NAV_DRAG_OPEN_MS = 700;

/** The start of the key a failed row is drawn under; no caller's key is expected to begin so. */
const FAILED = '\u0000failed:';

/** The key of the failed row an open folder whose load failed draws under it. */
export function treeNavFailedKey(folder: string): string {
    return `${FAILED}${folder}`;
}

/** The folder a failed row's key belongs to; `undefined` for any other key. */
export function treeNavFailedOf(key: string): string | undefined {
    return key.startsWith(FAILED) ? key.slice(FAILED.length) : undefined;
}

/**
 * The rows a tree navigation draws, in order: each row followed by its children when it is open.
 * The data table's `treeRows` over the rows' `key` and `parentKey`: a row whose parent names no
 * row is a top row, a cycle is broken and drawn, and levels count from 1. An `unloaded` row that
 * no row names as its parent is a folder all the same: it `hasChildren`, and it is `open` when its
 * key is, with nothing drawn under it.
 */
export function treeNavVisible<T extends TreeNavNode>(
    rows: readonly T[],
    open: Iterable<string>,
): TreeRow<T>[] {
    const opened = new Set<string | number>(open);
    return treeRows(
        rows,
        (row) => row.key,
        (row) => row.parentKey ?? null,
        opened,
    ).map((tree) =>
        tree.row.unloaded === true && !tree.hasChildren
            ? { ...tree, hasChildren: true, open: opened.has(tree.row.key) }
            : tree,
    );
}

/** Every row drawn as if every folder were open: the tree's shape, cycles broken as drawn. */
function wholeTree<T extends TreeNavNode>(rows: readonly T[]): TreeRow<T>[] {
    return treeNavVisible(
        rows,
        rows.map((row) => row.key),
    );
}

/**
 * The keys of the rows above `key`, the top row first: the folders to open for it to be drawn.
 * Empty for a top row and for a key no row has.
 */
export function treeNavAncestors(rows: readonly TreeNavNode[], key: string): string[] {
    const parents = new Map<string, string | null>();
    for (const row of wholeTree(rows)) {
        parents.set(row.row.key, row.parent === null ? null : String(row.parent));
    }
    const chain: string[] = [];
    let at = parents.get(key) ?? null;
    while (at !== null) {
        chain.unshift(at);
        at = parents.get(at) ?? null;
    }
    return chain;
}

/** What a tree row's count pill draws. */
export interface TreeNavCount {
    count: number;
    tone: TreeNavCountTone;
    /** Whether a hidden row's count is in it: the row is a shut folder that sums. */
    summed: boolean;
}

/**
 * The count every row draws, keyed by the row: an entry only for a row with something to draw.
 * An open or childless row draws its own count. A shut folder, under `sumShut`, draws its own count
 * and every descendant's (open or shut below it), danger when any of those is, and is `summed`
 * only when a descendant added to it; without `sumShut` it draws its own.
 */
export function treeNavCounts(
    rows: readonly TreeNavNode[],
    open: Iterable<string>,
    sumShut: boolean,
): ReadonlyMap<string, TreeNavCount> {
    const opened = new Set(open);
    const tree = wholeTree(rows);
    const below = new Map<string, { count: number; danger: boolean }>();
    const out = new Map<string, TreeNavCount>();
    // Children come after their parent in the drawn order, so a walk backwards meets every row
    // after all of its descendants.
    for (let i = tree.length - 1; i >= 0; i -= 1) {
        const { row, hasChildren, parent } = tree[i]!;
        const own = isNavCount(row.count) ? row.count : 0;
        const ownDanger = own > 0 && row.countTone === 'danger';
        const hidden = below.get(row.key) ?? { count: 0, danger: false };
        const subtree = { count: own + hidden.count, danger: ownDanger || hidden.danger };
        if (parent !== null) {
            const into = below.get(String(parent)) ?? { count: 0, danger: false };
            into.count += subtree.count;
            into.danger ||= subtree.danger;
            below.set(String(parent), into);
        }
        const sums = sumShut && hasChildren && !opened.has(row.key) && hidden.count > 0;
        const drawn = sums ? subtree : { count: own, danger: ownDanger };
        if (drawn.count > 0) {
            out.set(row.key, {
                count: drawn.count,
                tone: drawn.danger ? 'danger' : 'neutral',
                summed: sums,
            });
        }
    }
    return out;
}

/**
 * The row that takes the tree's one tab stop: the current row if it is drawn, else the row
 * focused last if it is drawn, else the first row; `undefined` for a tree with no rows.
 */
export function treeNavEntry(
    visible: readonly TreeRow<TreeNavNode>[],
    current: string | undefined,
    last: string | undefined,
): string | undefined {
    const drawn = (key: string | undefined) =>
        key !== undefined && visible.some((row) => row.row.key === key);
    if (drawn(current)) return current;
    if (drawn(last)) return last;
    return visible[0]?.row.key;
}

/**
 * Where the focus goes when the row that held it, `key`, is no longer drawn. A row still in `rows`
 * that a shut folder hides hands it to its nearest drawn folder. A row that left the data hands it
 * to its next drawn sibling, else the drawn sibling before it, else its parent, read from `before`,
 * the rows drawn until then; failing those, the first drawn row. A failed row that left hands it
 * to its folder, by the same steps. `drawn` holds the keys drawn now, in order. `undefined` when
 * nothing is drawn; `key` itself while it is still drawn.
 */
export function treeNavRefocus(
    before: readonly TreeRow<TreeNavNode>[],
    rows: readonly TreeNavNode[],
    drawn: ReadonlySet<string>,
    key: string,
): string | undefined {
    if (drawn.has(key)) return key;
    const folder = treeNavFailedOf(key);
    if (folder !== undefined) return treeNavRefocus(before, rows, drawn, folder);
    if (rows.some((row) => row.key === key)) {
        const folder = treeNavAncestors(rows, key)
            .reverse()
            .find((up) => drawn.has(up));
        if (folder !== undefined) return folder;
    } else {
        const index = before.findIndex((row) => row.row.key === key);
        const gone = before[index];
        if (gone !== undefined) {
            const sibling = (row: TreeRow<TreeNavNode>) =>
                row.parent === gone.parent && drawn.has(row.row.key);
            for (let i = index + 1; i < before.length && before[i]!.level >= gone.level; i += 1) {
                if (sibling(before[i]!)) return before[i]!.row.key;
            }
            for (let i = index - 1; i >= 0 && before[i]!.level >= gone.level; i -= 1) {
                if (sibling(before[i]!)) return before[i]!.row.key;
            }
            if (gone.parent !== null && drawn.has(String(gone.parent))) return String(gone.parent);
        }
    }
    for (const first of drawn) return first;
    return undefined;
}

/** What a key on a tree row asks for. */
export type TreeNavMove =
    | { kind: 'focus'; key: string }
    | { kind: 'open'; key: string }
    | { kind: 'close'; key: string }
    | { kind: 'open-all'; keys: string[] };

/**
 * What a key pressed on the row `at` asks for, or `null`: the tree view pattern's keys. ArrowDown
 * and ArrowUp move to the next and the previous drawn row and clamp at the ends; Home and End go
 * to the first and the last. ArrowRight opens a shut folder and enters an open one, ArrowLeft
 * shuts an open folder and otherwise climbs to the parent (both follow `dir`, as `treeKeyAction`),
 * and neither does anything at a leaf, a shut top row or an open folder with nothing drawn in it. `*` opens every shut sibling of `at` that
 * has children. Every other key is `null`; the caller leaves a key with Alt, Ctrl or Meta alone
 * before asking.
 */
export function treeNavKey(
    key: string,
    visible: readonly TreeRow<TreeNavNode>[],
    at: string,
    dir: 'ltr' | 'rtl' = 'ltr',
): TreeNavMove | null {
    const index = visible.findIndex((row) => row.row.key === at);
    if (index < 0) return null;
    const row = visible[index]!;
    const focus = (target: TreeRow<TreeNavNode> | undefined): TreeNavMove | null =>
        target === undefined ? null : { kind: 'focus', key: target.row.key };
    switch (key) {
        case 'ArrowDown':
            return focus(visible[index + 1]);
        case 'ArrowUp':
            return focus(visible[index - 1]);
        case 'Home':
            return focus(visible[0]);
        case 'End':
            return focus(visible[visible.length - 1]);
        case '*': {
            const keys = visible
                .filter((other) => other.parent === row.parent && other.hasChildren && !other.open)
                .map((other) => other.row.key);
            return keys.length > 0 ? { kind: 'open-all', keys } : null;
        }
    }
    switch (treeKeyAction(key, row, dir)) {
        case 'open':
            return { kind: 'open', key: at };
        case 'close':
            return { kind: 'close', key: at };
        case 'first-child': {
            // An open folder whose children are not drawn yet (it is loading) has none to enter.
            const next = visible[index + 1];
            return next !== undefined && next.parent === row.row.key ? focus(next) : null;
        }
        case 'parent':
            return row.parent === null ? null : { kind: 'focus', key: String(row.parent) };
        default:
            return null;
    }
}

/**
 * The index of the row type-ahead moves to, or -1: the next label that starts with `prefix`,
 * ignoring case. A one-character prefix looks from the row after `from`, a longer one from `from`
 * itself, so typing on keeps the row it found; the search wraps once round the list.
 */
export function treeNavTypeAhead(labels: readonly string[], from: number, prefix: string): number {
    const count = labels.length;
    if (count === 0 || prefix === '') return -1;
    const wanted = prefix.toLocaleLowerCase();
    const start = prefix.length === 1 ? from + 1 : Math.max(from, 0);
    for (let i = 0; i < count; i += 1) {
        const index = (((start + i) % count) + count) % count;
        if (labels[index]!.toLocaleLowerCase().startsWith(wanted)) return index;
    }
    return -1;
}
