/**
 * Moving the rows of a tree that is given flat, each naming its parent by `parentKey`: where a row
 * lands for a key or a pointer, and the flat rows with the move applied. Framework-free and pure,
 * so every family that moves tree rows (the tree navigation's `movable`, the sortable tree) moves
 * one way. The pointer's press, capture and scrolling are core's `createPointerDrag`; this module
 * reads only the pointer's height over the drawn rows. `treeNavMove.ts` re-exports every name here
 * under the tree navigation's shipped names.
 *
 * A PLACE is held by the carried row's neighbours (`TreeCarryPlace`), as the carried-item rule
 * holds a carry by its id rather than by an index: a sibling the caller adds or removes during a
 * carry, or a row that opens, never moves where it drops.
 */
import type { TreeRow } from '../dataTable/tree';
import { treeNavVisible } from './treeNav';

/**
 * A row of a tree that moves: its key, the key of the row it is drawn under (none, `null` or a key
 * no row has: a top row) and its name, which the carry's words read. A row marked `unloaded` waits
 * for children the rows do not hold yet, and no row is moved into it.
 */
export interface TreeMoveNode {
    key: string;
    parentKey?: string | null;
    label: string;
    unloaded?: boolean;
}

/** A move of a tree row: its key, its new parent (`null` for the top) and its index there. */
export interface TreeMoveEvent {
    key: string;
    parentKey: string | null;
    /** The insertion index among the new parent's children with the moved row left out. */
    index: number;
}

/**
 * Where a carried row is: under `parentKey`, straight after the sibling `after` (first when
 * `null`), else straight before `before`, else at `slot`, clamped.
 */
export interface TreeCarryPlace {
    parentKey: string | null;
    after: string | null;
    before: string | null;
    slot: number;
}

/** A row's parent as the tree draws it: `null` for a top row, cycles broken as drawn. */
function parentsOf(rows: readonly TreeMoveNode[]): Map<string, string | null> {
    const parents = new Map<string, string | null>();
    for (const row of treeNavVisible(
        rows,
        rows.map((each) => each.key),
    )) {
        parents.set(row.row.key, row.parent === null ? null : String(row.parent));
    }
    return parents;
}

/**
 * Whether a drawn row waits for its children: `unloaded`, and no row names it as its parent. A
 * carried row never goes into one, because the rows it does not hold yet would land round it.
 */
function waitsFor(parents: Map<string, string | null>): (tree: TreeRow<TreeMoveNode>) => boolean {
    const holders = new Set(parents.values());
    return (tree) => tree.row.unloaded === true && !holders.has(tree.row.key);
}

/** The keys of the children of `parent`, in order, `without` left out. */
function childrenOf(
    rows: readonly TreeMoveNode[],
    parents: Map<string, string | null>,
    parent: string | null,
    without: string,
): string[] {
    const out: string[] = [];
    const seen = new Set<string>();
    for (const row of rows) {
        if (row.key === without || seen.has(row.key)) continue;
        seen.add(row.key);
        if ((parents.get(row.key) ?? null) === parent) out.push(row.key);
    }
    return out;
}

/** The row and every row below it, as the tree draws them. Empty for a key no row has. */
export function treeSubtree(rows: readonly TreeMoveNode[], key: string): Set<string> {
    const parents = parentsOf(rows);
    const out = new Set<string>();
    if (!parents.has(key)) return out;
    for (const row of parents.keys()) {
        let at: string | null = row;
        while (at !== null) {
            if (at === key) {
                out.add(row);
                break;
            }
            at = parents.get(at) ?? null;
        }
    }
    return out;
}

/** The carried row's own place: where it is now. */
export function treeCarryHome(rows: readonly TreeMoveNode[], key: string): TreeCarryPlace {
    const parents = parentsOf(rows);
    const parentKey = parents.get(key) ?? null;
    const siblings = childrenOf(rows, parents, parentKey, '');
    const at = siblings.indexOf(key);
    return {
        parentKey,
        after: at > 0 ? siblings[at - 1]! : null,
        before: at >= 0 && at + 1 < siblings.length ? siblings[at + 1]! : null,
        slot: Math.max(0, at),
    };
}

/**
 * The parent and the index a place names in the rows as they are now. A parent that has left the
 * rows, or that is now under the carried row, reads as the end of the top.
 */
export function treeCarryResolve(
    rows: readonly TreeMoveNode[],
    key: string,
    place: TreeCarryPlace,
): { parentKey: string | null; index: number } {
    const parents = parentsOf(rows);
    let parentKey = place.parentKey;
    let fallback = false;
    if (parentKey !== null && (!parents.has(parentKey) || treeSubtree(rows, key).has(parentKey))) {
        parentKey = null;
        fallback = true;
    }
    const siblings = childrenOf(rows, parents, parentKey, key);
    if (fallback) return { parentKey, index: siblings.length };
    const after = place.after === null ? -1 : siblings.indexOf(place.after);
    const before = place.before === null ? -1 : siblings.indexOf(place.before);
    let index: number;
    if (place.after === null) index = 0;
    else if (after >= 0) index = after + 1;
    else if (before >= 0) index = before;
    else index = Math.max(0, Math.min(place.slot, siblings.length));
    return { parentKey, index };
}

/** The place a parent and an index name, held by their neighbours. */
function placeAt(
    rows: readonly TreeMoveNode[],
    parents: Map<string, string | null>,
    key: string,
    parentKey: string | null,
    index: number,
): TreeCarryPlace {
    const siblings = childrenOf(rows, parents, parentKey, key);
    const at = Math.max(0, Math.min(index, siblings.length));
    return {
        parentKey,
        after: at > 0 ? siblings[at - 1]! : null,
        before: siblings[at] ?? null,
        slot: at,
    };
}

/**
 * A copy of the flat rows with `move` applied: the row takes `parentKey` (`null` for the top, and
 * a parent no row has reads as the top) and lands at `index` among its new siblings, clamped. The
 * rows below it follow it, because they name it. A key no row has, or a parent that is the row
 * itself or below it, gives an unchanged copy. The input is never changed.
 */
export function moveTreeRow<T extends TreeMoveNode>(rows: readonly T[], move: TreeMoveEvent): T[] {
    const parents = parentsOf(rows);
    const carried = rows.find((row) => row.key === move.key);
    if (carried === undefined) return rows.slice();
    const parentKey =
        move.parentKey !== null && parents.has(move.parentKey) ? move.parentKey : null;
    if (parentKey !== null && treeSubtree(rows, move.key).has(parentKey)) return rows.slice();
    const siblings = childrenOf(rows, parents, parentKey, move.key);
    const index = Math.max(0, Math.min(move.index, siblings.length));
    const others = rows.filter((row) => row !== carried);
    const moved = { ...carried, parentKey } as T;
    let at: number;
    if (index < siblings.length) {
        at = others.findIndex((row) => row.key === siblings[index]);
    } else if (siblings.length > 0) {
        at = others.findIndex((row) => row.key === siblings[siblings.length - 1]) + 1;
    } else if (parentKey !== null) {
        at = others.findIndex((row) => row.key === parentKey) + 1;
    } else {
        at = others.length;
    }
    others.splice(at, 0, moved);
    return others;
}

/** What the announcements read of a place: its folder's name (`null` at the top) and its rank. */
export interface TreeCarryWords {
    folder: string | null;
    position: number;
    count: number;
}

/** The folder, the 1-based position and the count of siblings, the carried row included. */
export function treeCarryWords(
    rows: readonly TreeMoveNode[],
    key: string,
    place: TreeCarryPlace,
): TreeCarryWords {
    const { parentKey, index } = treeCarryResolve(rows, key, place);
    const parents = parentsOf(rows);
    const folder =
        parentKey === null ? null : (rows.find((row) => row.key === parentKey)?.label ?? null);
    return {
        folder,
        position: index + 1,
        count: childrenOf(rows, parents, parentKey, key).length + 1,
    };
}

/**
 * Whether a carried row may go under a parent (`null` for the top): the place the structure or the
 * caller allows. A place it refuses is never offered, by a key or by a pointer.
 */
export type TreeCarryAccepts = (parentKey: string | null, key: string) => boolean;

/** What a key does to a carry: the next place, and a shut folder it opened to get there. */
export interface TreeCarryStep {
    place: TreeCarryPlace;
    open?: string;
}

const CARRY_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * Where a carried row goes for `pressed` (a `KeyboardEvent.key`); `null` for a key that is not a
 * carry key. The places are the gaps of the drawn tree with the carried row and its sub-tree left
 * out, each at a depth from the depth of the row below it (1 at the end) to one deeper than the row
 * above it. ArrowUp and ArrowDown go to the next gap and keep the depth, clamped into it, but
 * never nest under a row that does not already show children. Home goes to the first place and
 * End to the last place of the top level, where a pointer below the last row lands. ArrowRight
 * (ArrowLeft in a right-to-left page) goes one deeper, into the folder above, and opens it when it
 * is shut; ArrowLeft goes one level out. A folder that waits for its children (`unloaded`, with no
 * row under it) is never gone into. A key at an end gives the same place.
 *
 * With `accepts`, a place under a parent it refuses is skipped: ArrowUp, ArrowDown, Home and End go
 * on in their direction, at the depth closest to the one held, to the next place it allows;
 * ArrowRight and ArrowLeft go on deeper or further out. Where none is left, the place stays. Without
 * it every place is offered, as before.
 */
export function treeCarryKey(
    rows: readonly TreeMoveNode[],
    open: Iterable<string>,
    key: string,
    place: TreeCarryPlace,
    pressed: string,
    dir: 'ltr' | 'rtl' = 'ltr',
    accepts?: TreeCarryAccepts,
): TreeCarryStep | null {
    if (!CARRY_KEYS.has(pressed)) return null;
    const below = treeSubtree(rows, key);
    const others = rows.filter((row) => !below.has(row.key));
    const openSet = new Set(open);
    const drawn = treeNavVisible(others, openSet);
    const parents = parentsOf(rows);
    const waits = waitsFor(parents);
    const indexOf = new Map(drawn.map((row, index) => [row.row.key, index]));
    const { parentKey, index } = treeCarryResolve(rows, key, place);

    // The gap and the depth the place is at now.
    const parentAt = parentKey === null ? undefined : indexOf.get(parentKey);
    const depth = parentAt === undefined ? 1 : drawn[parentAt]!.level + 1;
    const siblings = childrenOf(rows, parents, parentKey, key);
    let gap: number;
    if (parentKey !== null && (parentAt === undefined || !drawn[parentAt]!.open)) {
        gap = parentAt === undefined ? drawn.length : parentAt + 1;
    } else if (index < siblings.length) {
        gap = indexOf.get(siblings[index]!) ?? drawn.length;
    } else if (siblings.length > 0) {
        gap = endOf(drawn, indexOf.get(siblings[siblings.length - 1]!) ?? drawn.length - 1);
    } else {
        gap = parentAt === undefined ? 0 : parentAt + 1;
    }

    const range = (at: number, step: boolean) => {
        const above = drawn[at - 1];
        const under = drawn[at];
        const min = under === undefined ? 1 : under.level;
        let max = above === undefined ? 1 : above.level + 1;
        // A step never nests: only an open folder that shows children is entered on the way. A
        // folder that waits for its children is never entered.
        if (above !== undefined && (waits(above) || (step && !(above.open && above.hasChildren)))) {
            max = above.level;
        }
        return { min, max: Math.max(min, max) };
    };
    const clamp = (value: number, { min, max }: { min: number; max: number }) =>
        Math.max(min, Math.min(max, value));

    const inward = (pressed === 'ArrowRight') === (dir === 'ltr');
    let nextGap = gap;
    let nextDepth = depth;
    switch (pressed) {
        case 'ArrowUp':
            nextGap = Math.max(0, gap - 1);
            nextDepth = clamp(depth, range(nextGap, true));
            break;
        case 'ArrowDown':
            nextGap = Math.min(drawn.length, gap + 1);
            nextDepth = clamp(depth, range(nextGap, true));
            break;
        case 'Home':
            nextGap = 0;
            nextDepth = clamp(depth, range(0, true));
            break;
        case 'End':
            nextGap = drawn.length;
            nextDepth = 1;
            break;
        default:
            nextDepth = clamp(depth + (inward ? 1 : -1), range(gap, false));
    }

    const target = (atGap: number, atDepth: number): TreeCarryStep => {
        const above = drawn[atGap - 1];
        if (above !== undefined && atDepth === above.level + 1) {
            // Into the row above: before its first child when it shows them, else after its last.
            const folder = above.row.key;
            const kids = childrenOf(rows, parents, folder, key);
            const showing = above.open;
            const step: TreeCarryStep = {
                place: placeAt(rows, parents, key, folder, showing ? 0 : kids.length),
            };
            if (above.hasChildren && !openSet.has(folder)) step.open = folder;
            return step;
        }
        if (above === undefined) return { place: placeAt(rows, parents, key, null, 0) };
        // After the ancestor of the row above that sits at the depth.
        let at: TreeRow<TreeMoveNode> = above;
        while (at.level > atDepth && at.parent !== null) {
            at = drawn[indexOf.get(String(at.parent))!]!;
        }
        const parent = at.parent === null ? null : String(at.parent);
        const kin = childrenOf(rows, parents, parent, key);
        return { place: placeAt(rows, parents, key, parent, kin.indexOf(at.row.key) + 1) };
    };

    const first = target(nextGap, nextDepth);
    if (accepts === undefined || accepts(first.place.parentKey, key)) return first;

    // A refused place is skipped: on in the key's direction to the next place `accepts` allows.
    const allowed = (step: TreeCarryStep) => accepts(step.place.parentKey, key);
    if (pressed === 'ArrowLeft' || pressed === 'ArrowRight') {
        const way = inward ? 1 : -1;
        const { min, max } = range(gap, false);
        for (let at = nextDepth + way; at >= min && at <= max; at += way) {
            const step = target(gap, at);
            if (allowed(step)) return step;
        }
        return { place };
    }
    const way = pressed === 'ArrowUp' || pressed === 'End' ? -1 : 1;
    for (let at = nextGap; at >= 0 && at <= drawn.length; at += way) {
        const { min, max } = range(at, true);
        const want = clamp(nextDepth, { min, max });
        const depths: number[] = [];
        for (let reach = 0; reach <= max - min; reach += 1) {
            if (want - reach >= min) depths.push(want - reach);
            if (reach > 0 && want + reach <= max) depths.push(want + reach);
        }
        for (const atDepth of depths) {
            const step = target(at, atDepth);
            if (allowed(step)) return step;
        }
    }
    return { place };
}

/** The gap after the drawn sub-tree of the row at `index`. */
function endOf(drawn: readonly TreeRow<TreeMoveNode>[], index: number): number {
    const level = drawn[index]?.level ?? 0;
    let at = index + 1;
    while (at < drawn.length && drawn[at]!.level > level) at += 1;
    return at;
}

/** Where a pointer would drop, and what the family draws for it. */
export interface TreePointerTarget {
    place: TreeCarryPlace;
    /** The row whose item's edge the drop line is drawn on; `null` when the target is a row. */
    line: { key: string; edge: 'before' | 'after' } | null;
    /** The row marked as the folder it goes into; `null` for a place between rows. */
    into: string | null;
}

/**
 * The pointer's place over the drawn rows (`drawn`, in order, each with its `rects` entry). The
 * top quarter of a row is the place before it, the bottom quarter the place after it (before the
 * first child of an open folder that shows others), and the middle half the row itself, the place
 * after its last child. A folder that waits for its children (`unloaded`, with no row under it) is
 * never a target: its top half is the place before it and its bottom half the place after it.
 * Above the first row is before it; below the last row is the end of the top. Over the carried row or a row below it, `null`: a release there puts the row back.
 *
 * With `accepts`, a row it refuses children is never a target either (its halves are the places
 * beside it), and a place under a parent it refuses is `null`: no line, no mark, and a release there
 * puts the row back. Without it every place is offered, as before.
 */
export function treePointerPlace(
    rows: readonly TreeMoveNode[],
    drawn: readonly TreeRow<TreeMoveNode>[],
    rects: readonly { top: number; bottom: number }[],
    y: number,
    key: string,
    accepts?: TreeCarryAccepts,
): TreePointerTarget | null {
    const found = pointerPlace(rows, drawn, rects, y, key, accepts);
    if (found === null || accepts === undefined) return found;
    return accepts(found.place.parentKey, key) ? found : null;
}

function pointerPlace(
    rows: readonly TreeMoveNode[],
    drawn: readonly TreeRow<TreeMoveNode>[],
    rects: readonly { top: number; bottom: number }[],
    y: number,
    key: string,
    accepts: TreeCarryAccepts | undefined,
): TreePointerTarget | null {
    if (drawn.length === 0) return null;
    const below = treeSubtree(rows, key);
    const parents = parentsOf(rows);
    const waits = waitsFor(parents);
    const last = rects[rects.length - 1]!;
    if (y >= last.bottom) {
        const tops = childrenOf(rows, parents, null, key);
        const end = tops[tops.length - 1];
        return {
            place: placeAt(rows, parents, key, null, tops.length),
            line: end === undefined ? null : { key: end, edge: 'after' },
            into: null,
        };
    }
    let index = rects.findIndex((rect) => y < rect.bottom);
    if (index < 0) index = rects.length - 1;
    const row = drawn[index]!;
    const rowKey = row.row.key;
    if (below.has(rowKey)) return null;
    const rect = rects[index]!;
    const height = Math.max(1, rect.bottom - rect.top);
    const share = (y - rect.top) / height;
    const parent = parents.get(rowKey) ?? null;
    const kin = childrenOf(rows, parents, parent, key);
    // A folder that waits for its children takes nothing: its halves are the places beside it.
    const into = !waits(row) && (accepts === undefined || accepts(rowKey, key));
    if (share < (into ? 0.25 : 0.5)) {
        return {
            place: placeAt(rows, parents, key, parent, kin.indexOf(rowKey)),
            line: { key: rowKey, edge: 'before' },
            into: null,
        };
    }
    const kids = childrenOf(rows, parents, rowKey, key);
    if (share >= 0.75 || !into) {
        if (row.open && kids.length > 0) {
            return {
                place: placeAt(rows, parents, key, rowKey, 0),
                line: { key: kids[0]!, edge: 'before' },
                into: null,
            };
        }
        return {
            place: placeAt(rows, parents, key, parent, kin.indexOf(rowKey) + 1),
            line: { key: rowKey, edge: 'after' },
            into: null,
        };
    }
    return {
        place: placeAt(rows, parents, key, rowKey, kids.length),
        line: null,
        into: rowKey,
    };
}
