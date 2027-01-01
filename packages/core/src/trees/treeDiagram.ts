/**
 * The tree diagram's pure parts (stage 23, B): the tidy-tree layout, the filter's hits, the path to
 * the root, the nodes in view, the fit and the zoom, and where a pointer would drop a dragged node.
 * Framework-free and pure, so a server places every card and a suite pins every shape.
 *
 * THE LAYOUT is Buchheim, Jünger and Leipert's linear form of Walker's tidy tree, over the nodes
 * the diagram draws (each node under an open one): parents centred over their children, subtrees
 * as close as the sibling gap allows, and the same shape drawn the same wherever it appears. Every
 * node is the same size, so the separation between two neighbours is one unit, whatever their
 * parents. A forest (more than one top node) is laid out under a root nobody draws.
 */
import { treeRows, type TreeRow } from '../dataTable/tree';
import type { TreeCarryPlace } from './treeMove';

/** Where the root is: at the top, at the foot, at the inline start or at the inline end. */
export type TreeDiagramOrientation = 'down' | 'up' | 'across' | 'across-reverse';

/** What the layout reads of a node: the data table's flat tree shape. */
export interface TreeDiagramLayoutRow {
    key: string;
    /** The node this one is drawn under; none, `null` or a key no node has: a top node. */
    parentKey?: string | null;
    /** Its children are not in the rows yet: it is a parent all the same. */
    unloaded?: boolean;
}

/** A node's box in the canvas, and where it sits in the tree. */
export interface TreeDiagramPlace {
    key: string;
    /** The box's left and top edges in the canvas, in CSS pixels at zoom 1. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** Its depth, from 1 for a top node. */
    level: number;
    /** Its place among its siblings, from 1, and their count, itself included. */
    position: number;
    setSize: number;
    /** The node it is drawn under, `null` for a top node. */
    parent: string | null;
    /** Whether any node names it as its parent, or it is `unloaded`. */
    hasChildren: boolean;
    /** Whether its children are drawn. */
    open: boolean;
    /** Drawn in a compact stack under its parent. */
    stacked: boolean;
    /**
     * The short line a shut branch draws beyond its outer edge, from the edge to the point the
     * count (or the spinner) is centred on.
     */
    stub: { x1: number; y1: number; x2: number; y2: number };
}

/** One connector: from a parent's outer edge to a child's inner edge, in orthogonal elbows. */
export interface TreeDiagramLink {
    /** The child's key; a node has one connector, to its parent. */
    key: string;
    parent: string;
    /** The SVG path, `M` then `L` steps, in canvas pixels. */
    d: string;
}

/** The layout of the drawn nodes. */
export interface TreeDiagramLayout {
    /** Every drawn node, in depth-first order: the order of the markup and of the arrows. */
    places: TreeDiagramPlace[];
    links: TreeDiagramLink[];
    /** The canvas the places fill. */
    width: number;
    height: number;
}

/** How a layout is drawn. */
export interface TreeDiagramLayoutOptions {
    orientation?: TreeDiagramOrientation;
    /** Stack the children of a node whose children are all leaves in one column under it. */
    compact?: boolean;
    /** Every node's box, 200×64 by default (the card). */
    size?: { width: number; height: number };
    /**
     * The gap between two neighbours (`sibling`) and between two levels (`level`): 24 and 48 down
     * and up, 12 and 48 across.
     */
    gap?: { sibling?: number; level?: number };
    /** The reading direction: right to left mirrors the inline axis. */
    dir?: 'ltr' | 'rtl';
    /** The open nodes; every node is open when none are given. */
    open?: Iterable<string>;
}

/** The card's box: 200×64. */
export const TREE_DIAGRAM_CARD = Object.freeze({ width: 200, height: 64 });
/** The pill's box: 150×32. */
export const TREE_DIAGRAM_PILL = Object.freeze({ width: 150, height: 32 });
/** The least zoom: 25%. */
export const TREE_DIAGRAM_ZOOM_MIN = 0.25;
/** The greatest zoom: 200%. */
export const TREE_DIAGRAM_ZOOM_MAX = 2;
/** The step `+`, `-` and the plate's buttons zoom by: 25%. */
export const TREE_DIAGRAM_ZOOM_STEP = 0.25;
/** The room kept round a node that takes the focus, and round a fitted tree. */
export const TREE_DIAGRAM_MARGIN = 24;
/** Above this many drawn nodes the diagram draws only those in view, unless told otherwise. */
export const TREE_DIAGRAM_VIRTUAL_ABOVE = 200;
/** A compact stack's gap between two cards, and its cards' indent from the parent's start. */
const STACK_GAP = 12;
const STACK_INDENT = 24;

/** Buchheim's working node. */
interface Walk {
    key: string | null;
    level: number;
    parent: Walk | null;
    children: Walk[];
    /** Its index among its siblings. */
    i: number;
    /** Ancestor, preliminary place, modifier, change, shift, thread, default ancestor. */
    a: Walk;
    z: number;
    m: number;
    c: number;
    s: number;
    t: Walk | null;
    A: Walk | null;
    x: number;
}

function walkNode(key: string | null, level: number, parent: Walk | null, i: number): Walk {
    const node = {
        key,
        level,
        parent,
        children: [],
        i,
        z: 0,
        m: 0,
        c: 0,
        s: 0,
        t: null,
        A: null,
        x: 0,
    } as unknown as Walk;
    node.a = node;
    return node;
}

const nextLeft = (v: Walk): Walk | null => (v.children.length > 0 ? v.children[0]! : v.t);
const nextRight = (v: Walk): Walk | null =>
    v.children.length > 0 ? v.children[v.children.length - 1]! : v.t;

function moveSubtree(wm: Walk, wp: Walk, shift: number): void {
    const change = shift / (wp.i - wm.i);
    wp.c -= change;
    wp.s += shift;
    wm.c += change;
    wp.z += shift;
    wp.m += shift;
}

function executeShifts(v: Walk): void {
    let shift = 0;
    let change = 0;
    for (let i = v.children.length - 1; i >= 0; i -= 1) {
        const w = v.children[i]!;
        w.z += shift;
        w.m += shift;
        change += w.c;
        shift += w.s + change;
    }
}

const nextAncestor = (vim: Walk, v: Walk, ancestor: Walk): Walk =>
    vim.a.parent === v.parent ? vim.a : ancestor;

function apportion(v: Walk, w: Walk | null, ancestor: Walk): Walk {
    if (w === null) return ancestor;
    let vip: Walk | null = v;
    let vop: Walk = v;
    let vim: Walk | null = w;
    let vom: Walk = v.parent!.children[0]!;
    let sip = vip.m;
    let sop = vop.m;
    let sim = vim.m;
    let som = vom.m;
    for (;;) {
        vim = nextRight(vim);
        vip = nextLeft(vip);
        if (vim === null || vip === null) break;
        vom = nextLeft(vom)!;
        vop = nextRight(vop)!;
        vop.a = v;
        const shift = vim.z + sim - (vip.z + sip) + 1;
        if (shift > 0) {
            moveSubtree(nextAncestor(vim, v, ancestor), v, shift);
            sip += shift;
            sop += shift;
        }
        sim += vim.m;
        sip += vip.m;
        som += vom.m;
        sop += vop.m;
    }
    if (vim !== null && nextRight(vop) === null) {
        vop.t = vim;
        vop.m += sim - sop;
    }
    if (vip !== null && nextLeft(vom) === null) {
        vom.t = vip;
        vom.m += sip - som;
        ancestor = v;
    }
    return ancestor;
}

/**
 * The nodes in post-order (every node after its children, siblings left to right) and in
 * pre-order, without recursion, so a chain of any depth is laid out.
 */
function orders(root: Walk): { post: Walk[]; pre: Walk[] } {
    const pre: Walk[] = [];
    const stack = [root];
    while (stack.length > 0) {
        const node = stack.pop()!;
        pre.push(node);
        for (let i = node.children.length - 1; i >= 0; i -= 1) stack.push(node.children[i]!);
    }
    // A pre-order that takes the last child first, reversed, is a post-order that takes the
    // first child first.
    const mirror: Walk[] = [];
    const again = [root];
    while (again.length > 0) {
        const node = again.pop()!;
        mirror.push(node);
        for (const child of node.children) again.push(child);
    }
    return { post: mirror.reverse(), pre };
}

/** The breadth of each node in units: Buchheim's places over `root`. */
function tidy(root: Walk): void {
    const { post, pre } = orders(root);
    // Post-order: every node after its children, siblings visited left to right.
    for (const v of post) {
        if (v.parent === null) continue;
        const siblings = v.parent.children;
        const w = v.i > 0 ? siblings[v.i - 1]! : null;
        if (v.children.length > 0) {
            executeShifts(v);
            const midpoint = (v.children[0]!.z + v.children[v.children.length - 1]!.z) / 2;
            if (w !== null) {
                v.z = w.z + 1;
                v.m = v.z - midpoint;
            } else {
                v.z = midpoint;
            }
        } else if (w !== null) {
            v.z = w.z + 1;
        }
        v.parent.A = apportion(v, w, v.parent.A ?? siblings[0]!);
    }
    root.m = -root.z;
    for (const v of pre) {
        if (v.parent === null) {
            v.x = v.z + v.m;
            continue;
        }
        v.x = v.z + v.parent.m;
        v.m += v.parent.m;
    }
}

/**
 * The drawn nodes of `rows`: each node followed by its children when it is open, as the tree
 * navigation draws them (`treeRows`, cycles broken and drawn, an `unloaded` node a parent).
 */
export function treeDiagramDrawn<T extends TreeDiagramLayoutRow>(
    rows: readonly T[],
    open?: Iterable<string>,
): TreeRow<T>[] {
    const opened = new Set<string | number>(open ?? rows.map((row) => row.key));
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

const round = (value: number): number => Math.round(value * 100) / 100;

/**
 * Where every drawn node of `rows` goes, and the connectors between them. The places come in
 * depth-first order; `up` and `across-reverse` mirror the depth axis, and right to left mirrors
 * the inline axis, so `across` puts the root at the inline start in both reading directions.
 * `compact` (down and up only: across, siblings already stand in a column) stacks the children of
 * a node whose drawn children are all leaves in one column under it, 12px apart, indented 24px
 * from its start, joined by a spine down their start side; it widens every unit by that indent.
 */
export function treeDiagramLayout(
    rows: readonly TreeDiagramLayoutRow[],
    options: TreeDiagramLayoutOptions = {},
): TreeDiagramLayout {
    const orientation = options.orientation ?? 'down';
    const across = orientation === 'across' || orientation === 'across-reverse';
    const size = options.size ?? TREE_DIAGRAM_CARD;
    const sibling = options.gap?.sibling ?? (across ? 12 : 24);
    const levelGap = options.gap?.level ?? 48;
    const compact = options.compact === true && !across;
    const drawn = treeDiagramDrawn(rows, options.open);
    // Breadth and depth in the logical frame: breadth along the siblings, depth away from the root.
    const B = across ? size.height : size.width;
    const D = across ? size.width : size.height;
    const unit = B + sibling + (compact ? STACK_INDENT : 0);
    const stepD = D + levelGap;

    const childrenOf = new Map<string | null, TreeRow<TreeDiagramLayoutRow>[]>();
    for (const tree of drawn) {
        const parent = tree.parent === null ? null : String(tree.parent);
        const list = childrenOf.get(parent) ?? [];
        list.push(tree);
        childrenOf.set(parent, list);
    }
    // A node whose drawn children are all leaves stacks them, under `compact`.
    const stacks = new Set<string>();
    if (compact) {
        for (const tree of drawn) {
            const kids = childrenOf.get(tree.row.key) ?? [];
            if (kids.length > 0 && kids.every((kid) => !kid.hasChildren)) {
                stacks.add(tree.row.key);
            }
        }
    }

    // Buchheim over the drawn nodes, the stacked ones left out, under a root nobody draws.
    const root = walkNode(null, 0, null, 0);
    const walks = new Map<string, Walk>();
    for (const tree of drawn) {
        const key = tree.row.key;
        const parentKey = tree.parent === null ? null : String(tree.parent);
        if (parentKey !== null && stacks.has(parentKey)) continue;
        const parent = parentKey === null ? root : walks.get(parentKey);
        if (parent === undefined) continue;
        const walk = walkNode(key, tree.level, parent, parent.children.length);
        parent.children.push(walk);
        walks.set(key, walk);
    }
    // A stack is a leaf to the tidy pass, but it reaches down past its parent's level. Each stacking
    // parent takes a chain of walks nobody draws, one a level the stack (and the connectors drawn
    // above a neighbour at that level) covers, so the contours keep its breadth clear.
    for (const parentKey of stacks) {
        const parent = walks.get(parentKey);
        if (parent === undefined) continue;
        const count = (childrenOf.get(parentKey) ?? []).length;
        const reach = D + levelGap / 2 + count * D + (count - 1) * STACK_GAP + levelGap / 2;
        const levels = Math.max(1, Math.ceil(reach / stepD) - 1);
        let above = parent;
        for (let level = 1; level <= levels; level += 1) {
            const held = walkNode(null, parent.level + level, above, 0);
            above.children.push(held);
            above = held;
        }
    }
    if (root.children.length > 0) tidy(root);
    let minUnit = Infinity;
    for (const walk of walks.values()) minUnit = Math.min(minUnit, walk.x);
    if (!Number.isFinite(minUnit)) minUnit = 0;

    // Logical boxes: b along the breadth, d along the depth.
    const logical = new Map<string, { b: number; d: number }>();
    for (const tree of drawn) {
        const key = tree.row.key;
        const walk = walks.get(key);
        if (walk !== undefined) {
            logical.set(key, { b: (walk.x - minUnit) * unit, d: (tree.level - 1) * stepD });
        }
    }
    for (const parentKey of stacks) {
        const at = logical.get(parentKey);
        if (at === undefined) continue;
        (childrenOf.get(parentKey) ?? []).forEach((kid, i) => {
            logical.set(kid.row.key, {
                b: at.b + STACK_INDENT,
                d: at.d + D + levelGap / 2 + i * (D + STACK_GAP),
            });
        });
    }
    let extentB = 0;
    let extentD = 0;
    for (const { b, d } of logical.values()) {
        extentB = Math.max(extentB, b + B);
        extentD = Math.max(extentD, d + D);
    }
    // A shut branch's stub reaches half a level beyond the deepest edge.
    extentD += drawn.some((tree) => tree.hasChildren && !tree.open) ? levelGap / 2 + 12 : 0;

    const flipDepth = orientation === 'up' || orientation === 'across-reverse';
    const width = across ? extentD : extentB;
    const height = across ? extentB : extentD;
    const flipX = (across ? orientation === 'across-reverse' : false) !== (options.dir === 'rtl');
    const flipY = !across && flipDepth;
    // A logical point to a canvas point.
    const point = (b: number, d: number): { x: number; y: number } => {
        let x = across ? d : b;
        let y = across ? b : d;
        if (flipX) x = width - x;
        if (flipY) y = height - y;
        return { x: round(x), y: round(y) };
    };

    const places: TreeDiagramPlace[] = [];
    const links: TreeDiagramLink[] = [];
    const stubLength = levelGap / 2;
    for (const tree of drawn) {
        const key = tree.row.key;
        const at = logical.get(key);
        if (at === undefined) continue;
        const a = point(at.b, at.d);
        const c = point(at.b + B, at.d + D);
        const stub0 = point(at.b + B / 2, at.d + D);
        const stub1 = point(at.b + B / 2, at.d + D + stubLength);
        const parentKey = tree.parent === null ? null : String(tree.parent);
        places.push({
            key,
            x: Math.min(a.x, c.x),
            y: Math.min(a.y, c.y),
            width: size.width,
            height: size.height,
            level: tree.level,
            position: tree.position,
            setSize: tree.setSize,
            parent: parentKey,
            hasChildren: tree.hasChildren,
            open: tree.open,
            stacked: parentKey !== null && stacks.has(parentKey),
            stub: { x1: stub0.x, y1: stub0.y, x2: stub1.x, y2: stub1.y },
        });
        if (parentKey === null) continue;
        const from = logical.get(parentKey);
        if (from === undefined) continue;
        let steps: { x: number; y: number }[];
        if (stacks.has(parentKey)) {
            const spine = from.b + STACK_INDENT / 2;
            steps = [
                point(spine, from.d + D),
                point(spine, at.d + D / 2),
                point(at.b, at.d + D / 2),
            ];
        } else {
            const mid = from.d + D + levelGap / 2;
            steps = [
                point(from.b + B / 2, from.d + D),
                point(from.b + B / 2, mid),
                point(at.b + B / 2, mid),
                point(at.b + B / 2, at.d),
            ];
        }
        links.push({
            key,
            parent: parentKey,
            d: steps.map((step, i) => `${i === 0 ? 'M' : 'L'}${step.x} ${step.y}`).join(' '),
        });
    }
    return { places, links, width: round(width), height: round(height) };
}

/** The nodes `openDepth` levels deep that have children: the default open set. */
export function treeDiagramOpenTo(rows: readonly TreeDiagramLayoutRow[], depth: number): string[] {
    return treeDiagramDrawn(rows)
        .filter((tree) => tree.hasChildren && tree.level <= depth)
        .map((tree) => tree.row.key);
}

/** The keys from the top node down to `key`, `key` included; empty for a key no node has. */
export function treeDiagramPath(rows: readonly TreeDiagramLayoutRow[], key: string): string[] {
    const parents = new Map<string, string | null>();
    for (const tree of treeDiagramDrawn(rows)) {
        parents.set(tree.row.key, tree.parent === null ? null : String(tree.parent));
    }
    if (!parents.has(key)) return [];
    const chain = [key];
    const seen = new Set(chain);
    let at = parents.get(key) ?? null;
    while (at !== null && !seen.has(at)) {
        chain.push(at);
        seen.add(at);
        at = parents.get(at) ?? null;
    }
    return chain.reverse();
}

/** Each key's children in `rows`, in order: one pass, for the walks below. */
function childMap(rows: readonly TreeDiagramLayoutRow[]): Map<string | null, string[]> {
    const keys = new Set(rows.map((row) => row.key));
    const out = new Map<string | null, string[]>();
    for (const row of rows) {
        const parent = row.parentKey != null && keys.has(row.parentKey) ? row.parentKey : null;
        const list = out.get(parent) ?? [];
        list.push(row.key);
        out.set(parent, list);
    }
    return out;
}

/** The keys of `key` and every node under it in `rows`, depth first; empty for a key no node has. */
export function treeDiagramBranch(rows: readonly TreeDiagramLayoutRow[], key: string): string[] {
    if (!rows.some((row) => row.key === key)) return [];
    const kids = childMap(rows);
    const out: string[] = [];
    const seen = new Set<string>();
    const stack = [key];
    while (stack.length > 0) {
        const at = stack.pop()!;
        if (seen.has(at)) continue;
        seen.add(at);
        out.push(at);
        const list = kids.get(at) ?? [];
        for (let i = list.length - 1; i >= 0; i -= 1) stack.push(list[i]!);
    }
    return out;
}

/**
 * The rows under `root` (itself included, drawn as a top node), in their order; every row when
 * `root` is `null` or a key no row has. One walk over the rows, so a deep tree costs what it holds.
 */
export function treeDiagramScope<T extends TreeDiagramLayoutRow>(
    rows: readonly T[],
    root: string | null,
): T[] {
    if (root === null || !rows.some((row) => row.key === root)) return [...rows];
    const keep = new Set(treeDiagramBranch(rows, root));
    return rows
        .filter((row) => keep.has(row.key))
        .map((row) => (row.key === root ? { ...row, parentKey: null } : row));
}

/** The keys on the paths from the top nodes down to each of `keys`, theirs included. */
export function treeDiagramPathSet(
    rows: readonly TreeDiagramLayoutRow[],
    keys: Iterable<string>,
): Set<string> {
    const parents = new Map<string, string | null>();
    for (const row of rows) parents.set(row.key, row.parentKey ?? null);
    const out = new Set<string>();
    for (const key of keys) {
        let at: string | null = parents.has(key) ? key : null;
        // A key already in the set has its path in it too, so the walk stops there.
        while (at !== null && !out.has(at)) {
            out.add(at);
            const up = parents.get(at) ?? null;
            at = up !== null && parents.has(up) ? up : null;
        }
    }
    return out;
}

/** How deep the tree in `rows` goes with every node open: 1 for top nodes only, 0 for none. */
export function treeDiagramDepth(rows: readonly TreeDiagramLayoutRow[]): number {
    let deepest = 0;
    for (const tree of treeDiagramDrawn(rows)) deepest = Math.max(deepest, tree.level);
    return deepest;
}

/**
 * Each node's count of the nodes under it in `rows`, at any depth. Iterative, so a chain of any
 * depth is counted.
 */
export function treeDiagramBelow(rows: readonly TreeDiagramLayoutRow[]): Map<string, number> {
    const kids = childMap(rows);
    const count = new Map<string, number>();
    const order: string[] = [];
    const seen = new Set<string>();
    const stack = [...(kids.get(null) ?? [])];
    while (stack.length > 0) {
        const at = stack.pop()!;
        if (seen.has(at)) continue;
        seen.add(at);
        order.push(at);
        for (const kid of kids.get(at) ?? []) stack.push(kid);
    }
    // A node in a cycle no top node reaches is counted from itself.
    for (const row of rows) if (!seen.has(row.key)) count.set(row.key, 0);
    for (let i = order.length - 1; i >= 0; i -= 1) {
        const at = order[i]!;
        let total = 0;
        for (const kid of kids.get(at) ?? []) if (seen.has(kid)) total += 1 + (count.get(kid) ?? 0);
        count.set(at, total);
    }
    return count;
}

/** What the filter reads of a node: its title and its second line. */
export interface TreeDiagramSearchRow extends TreeDiagramLayoutRow {
    label: string;
    detail?: string;
}

/** The filter's hits, in tree order, and the nodes to open for every hit to be drawn. */
export interface TreeDiagramMatches {
    keys: string[];
    open: string[];
}

/**
 * The nodes whose title or second line (`fields`) holds `query`, ignoring case, in the order the
 * whole tree draws them, and the nodes above them, top first, that have to be open for them to be
 * drawn. A query of only spaces finds nothing.
 */
export function treeDiagramMatches(
    rows: readonly TreeDiagramSearchRow[],
    query: string,
    fields: readonly ('label' | 'detail')[] = ['label', 'detail'],
): TreeDiagramMatches {
    const wanted = query.trim().toLocaleLowerCase();
    if (wanted === '') return { keys: [], open: [] };
    const whole = treeDiagramDrawn(rows);
    const parents = new Map(
        whole.map((tree) => [tree.row.key, tree.parent === null ? null : String(tree.parent)]),
    );
    const keys: string[] = [];
    const above = new Set<string>();
    for (const tree of whole) {
        const hit = fields.some((field) =>
            (tree.row[field] ?? '').toLocaleLowerCase().includes(wanted),
        );
        if (!hit) continue;
        keys.push(tree.row.key);
        let at = parents.get(tree.row.key) ?? null;
        while (at !== null && !above.has(at)) {
            above.add(at);
            at = parents.get(at) ?? null;
        }
    }
    return { keys, open: whole.map((tree) => tree.row.key).filter((key) => above.has(key)) };
}

/** A piece of a text: a hit of the query, or the text between two hits. */
export interface TreeDiagramMark {
    text: string;
    hit: boolean;
}

/** `text` cut into the stretches that match `query` (ignoring case) and those that do not. */
export function treeDiagramMarks(text: string, query: string): TreeDiagramMark[] {
    const wanted = query.trim().toLocaleLowerCase();
    if (wanted === '' || text === '') return text === '' ? [] : [{ text, hit: false }];
    const lower = text.toLocaleLowerCase();
    const out: TreeDiagramMark[] = [];
    let from = 0;
    for (;;) {
        const at = lower.indexOf(wanted, from);
        if (at < 0) break;
        if (at > from) out.push({ text: text.slice(from, at), hit: false });
        out.push({ text: text.slice(at, at + wanted.length), hit: true });
        from = at + wanted.length;
    }
    if (from < text.length) out.push({ text: text.slice(from), hit: false });
    return out;
}

/** A rectangle of the canvas, at zoom 1. */
export interface TreeDiagramRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** The keys of the places that touch `view` grown by `margin` on every side, in order. */
export function treeDiagramInView(
    places: readonly TreeDiagramPlace[],
    view: TreeDiagramRect,
    margin = 0,
): string[] {
    const left = view.x - margin;
    const top = view.y - margin;
    const right = view.x + view.width + margin;
    const bottom = view.y + view.height + margin;
    return places
        .filter(
            (place) =>
                place.x < right &&
                place.x + place.width > left &&
                place.y < bottom &&
                place.y + place.height > top,
        )
        .map((place) => place.key);
}

/** A zoom and the box's scroll offsets at it. */
export interface TreeDiagramView {
    zoom: number;
    x: number;
    y: number;
}

/** `zoom` held between the bounds, to two decimals. */
export function treeDiagramClampZoom(zoom: number): number {
    if (!Number.isFinite(zoom)) return 1;
    const clamped = Math.min(TREE_DIAGRAM_ZOOM_MAX, Math.max(TREE_DIAGRAM_ZOOM_MIN, zoom));
    return Math.round(clamped * 100) / 100;
}

/** The keys of `key`'s place and of every place drawn under it. */
function branchOf(places: readonly TreeDiagramPlace[], key: string): Set<string> {
    const out = new Set<string>([key]);
    for (const place of places) {
        if (place.parent !== null && out.has(place.parent)) out.add(place.key);
    }
    return out;
}

/**
 * The zoom that fits the whole tree, or the branch under `key`, into `box` with `margin` round it
 * (held between the bounds, never above 1 for the whole tree), and the scroll offsets that centre
 * it there.
 */
export function treeDiagramFit(
    places: readonly TreeDiagramPlace[],
    box: { width: number; height: number },
    key?: string,
    margin = TREE_DIAGRAM_MARGIN,
): TreeDiagramView {
    const keys = key === undefined ? null : branchOf(places, key);
    const chosen = keys === null ? places : places.filter((place) => keys.has(place.key));
    if (chosen.length === 0 || box.width <= 0 || box.height <= 0) return { zoom: 1, x: 0, y: 0 };
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const place of chosen) {
        left = Math.min(left, place.x);
        top = Math.min(top, place.y);
        right = Math.max(right, place.x + place.width);
        bottom = Math.max(bottom, place.y + place.height);
    }
    const wide = right - left + margin * 2;
    const tall = bottom - top + margin * 2;
    let zoom = Math.min(box.width / wide, box.height / tall);
    if (keys === null) zoom = Math.min(zoom, 1);
    zoom = Math.floor(treeDiagramClampZoom(zoom) * 100) / 100;
    zoom = Math.max(TREE_DIAGRAM_ZOOM_MIN, zoom);
    const cx = ((left + right) / 2) * zoom;
    const cy = ((top + bottom) / 2) * zoom;
    return {
        zoom,
        x: Math.max(0, Math.round(cx - box.width / 2)),
        y: Math.max(0, Math.round(cy - box.height / 2)),
    };
}

/**
 * The scroll offsets that keep the canvas point under `at` (a point of the box, from its padding
 * edge) where it is while the zoom goes from `from` to `to`.
 */
export function treeDiagramZoomAt(
    scroll: { x: number; y: number },
    at: { x: number; y: number },
    from: number,
    to: number,
): { x: number; y: number } {
    const ratio = to / from;
    return {
        x: Math.max(0, Math.round((scroll.x + at.x) * ratio - at.x)),
        y: Math.max(0, Math.round((scroll.y + at.y) * ratio - at.y)),
    };
}

/**
 * The scroll offsets that bring `place` into a box of `view` size scrolled to `scroll`, at `zoom`,
 * with `margin` to spare; the offsets unchanged when it is in view already.
 */
export function treeDiagramReveal(
    place: TreeDiagramRect,
    scroll: { x: number; y: number },
    view: { width: number; height: number },
    zoom: number,
    margin = TREE_DIAGRAM_MARGIN,
): { x: number; y: number } {
    const axis = (start: number, extent: number, offset: number, room: number): number => {
        const lo = start * zoom - margin;
        const hi = (start + extent) * zoom + margin;
        if (lo < offset) return Math.max(0, Math.round(lo));
        if (hi > offset + room) return Math.max(0, Math.round(Math.min(lo, hi - room)));
        return offset;
    };
    return {
        x: axis(place.x, place.width, scroll.x, view.width),
        y: axis(place.y, place.height, scroll.y, view.height),
    };
}

/** Where a pointer would drop a dragged node, and what the diagram draws for it. */
export interface TreeDiagramPointerTarget {
    place: TreeCarryPlace;
    /** The node marked as the one it goes into; `null` for a place between two siblings. */
    into: string | null;
    /** The drop line between two siblings, in canvas pixels; `null` when the target is a node. */
    line: TreeDiagramRect | null;
}

/** The keys of `parent`'s children in `rows`, in order, `without` left out. */
function kinOf(
    rows: readonly TreeDiagramLayoutRow[],
    parents: Map<string, string | null>,
    parent: string | null,
    without: string,
): string[] {
    return rows
        .filter((row) => row.key !== without && (parents.get(row.key) ?? null) === parent)
        .map((row) => row.key);
}

function placeIn(kin: readonly string[], parentKey: string | null, at: number): TreeCarryPlace {
    const slot = Math.max(0, Math.min(at, kin.length));
    return {
        parentKey,
        after: slot > 0 ? kin[slot - 1]! : null,
        before: kin[slot] ?? null,
        slot,
    };
}

/**
 * The pointer's target at the canvas point `at` (zoom 1) while `key` is dragged, over the drawn
 * `places` of the layout that drew them. Over a node, the first and the last quarter of its breadth
 * (along its siblings, in the order they read) is the place before and after it, with a line drawn
 * in the gap; the middle half takes the dragged node into it, the last of its children. In the gap
 * between two siblings it is the place between them. A node in `refuse` (locked, or waiting for its
 * children) takes nothing into it: its halves are the places beside it. Over the dragged node, its
 * branch or nothing, `null`: a release there puts it back.
 */
export function treeDiagramPointerPlace(
    rows: readonly TreeDiagramLayoutRow[],
    layout: TreeDiagramLayout,
    at: { x: number; y: number },
    key: string,
    options: {
        orientation?: TreeDiagramOrientation;
        dir?: 'ltr' | 'rtl';
        gap?: number;
        refuse?: ReadonlySet<string>;
    } = {},
): TreeDiagramPointerTarget | null {
    const orientation = options.orientation ?? 'down';
    const across = orientation === 'across' || orientation === 'across-reverse';
    const gap = options.gap ?? (across ? 12 : 24);
    const reversed = !across && options.dir === 'rtl';
    const parents = new Map<string, string | null>();
    for (const tree of treeDiagramDrawn(rows)) {
        parents.set(tree.row.key, tree.parent === null ? null : String(tree.parent));
    }
    const branch = new Set<string>([key]);
    for (const tree of treeDiagramDrawn(rows)) {
        const parent = tree.parent === null ? null : String(tree.parent);
        if (parent !== null && branch.has(parent)) branch.add(tree.row.key);
    }
    for (const place of layout.places) {
        if (!parents.has(place.key)) continue;
        // Siblings in a compact stack stand one under another: their order runs down the depth
        // axis (up the canvas for `up`), and the line between two of them is drawn across.
        const vertical = across || place.stacked;
        const between = place.stacked ? STACK_GAP : gap;
        const backwards = place.stacked ? orientation === 'up' : reversed;
        const start = vertical ? place.y : place.x;
        const extent = vertical ? place.height : place.width;
        const lo = vertical ? place.x : place.y;
        const hi = lo + (vertical ? place.width : place.height);
        const p = vertical ? at.y : at.x;
        const q = vertical ? at.x : at.y;
        if (q < lo || q > hi || p < start - between / 2 || p > start + extent + between / 2) {
            continue;
        }
        if (branch.has(place.key)) return null;
        let share = (p - start) / Math.max(1, extent);
        if (backwards) share = 1 - share;
        const refused = options.refuse?.has(place.key) === true;
        const parent = parents.get(place.key) ?? null;
        const kin = kinOf(rows, parents, parent, key);
        const index = kin.indexOf(place.key);
        const beside = (after: boolean): TreeDiagramPointerTarget => {
            // The line in the gap on the side the place is, in canvas terms.
            const visualAfter = after !== backwards;
            const middle = visualAfter ? start + extent + between / 2 : start - between / 2;
            const line = vertical
                ? { x: lo, y: round(middle - 1), width: hi - lo, height: 2 }
                : { x: round(middle - 1), y: lo, width: 2, height: hi - lo };
            return {
                place: placeIn(kin, parent, after ? index + 1 : index),
                into: null,
                line,
            };
        };
        if (share < (refused ? 0.5 : 0.25)) return beside(false);
        if (share >= 0.75 || refused) return beside(true);
        const kids = kinOf(rows, parents, place.key, key);
        return { place: placeIn(kids, place.key, kids.length), into: place.key, line: null };
    }
    return null;
}
