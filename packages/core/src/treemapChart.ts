import { foldOther } from './chartMarks';
import type { ChartMarkKeyEvent } from './chartMarks';
import { segmentShares } from './segmentShares';

/**
 * A treemap's and a sunburst's layout, framework-free and deterministic, so a server and a client
 * draw the same marks (stage 25, T): one tree of shares, its levels folded past five colours, the
 * squarified tiles of the shown level and the sunburst's two rings of arcs. Right to left mirrors
 * the drawing, never these figures.
 */

/** One part of a tree of shares, as a caller gives it. */
export interface ShareTreeSource {
    id: string;
    label: string;
    /** A leaf's size; a branch's value is the sum of its leaves', and its own is ignored. */
    value?: number;
    children?: readonly ShareTreeSource[];
    /** A custom property's name (`--warning`) in place of the series colour. */
    role?: string;
}

/** One node of a tree of shares as laid out. */
export interface ShareTreeNode<T> {
    /** The caller's node, or `null` for an "Other" that holds the rest of its level. */
    source: T | null;
    /** The node's id, or `\u0000other` under its parent's for "Other": unique in the tree. */
    key: string;
    /** A leaf's value, or the sum of a branch's leaves'. */
    value: number;
    /** What an "Other" holds, in the caller's order; empty for a node of the caller's. */
    holds: T[];
    /** The children that are drawn: above 0, in the caller's order, "Other" last. */
    children: ShareTreeNode<T>[];
    /**
     * The custom property the node is drawn in: its top-level group's series role (`--series-1`
     * to `--series-5`, by the group's place), its own `role` or its group's; `null` for an "Other"
     * and everything under one, which is hatched.
     */
    colour: string | null;
}

/** A treemap's width before its box is measured, and on a server, in its own units. */
export const TREEMAP_CHART_WIDTH = 640;
/** A treemap's height, in its own units. */
export const TREEMAP_CHART_HEIGHT = 360;
/** The space between two tiles: each tile is drawn 1 in from its share of the drawing. */
export const TREEMAP_GAP = 2;
/** A tile under this on either side is folded into "Other" (T-4 A). */
export const TREEMAP_MIN_SIDE = 6;
/** A tile under this width draws no words (T-4 A). */
export const TREEMAP_WORDS_WIDTH = 56;
/** A tile under this height draws no words (T-4 A). */
export const TREEMAP_WORDS_HEIGHT = 34;
/** The name's font size, which the words' fit is estimated at. */
export const TREEMAP_NAME_SIZE = 12.5;
/** The value's font size, which the words' fit is estimated at. */
export const TREEMAP_VALUE_SIZE = 11.5;
/** How far in from a tile's start the words sit, past the 3px edge. */
export const TREEMAP_WORDS_INSET = 10;
/** The focus ring's middle, past a tile's edge: the 1px gap and half of the 2px ring. */
export const TREEMAP_RING_OFFSET = 2;
/** The side of the sunburst's square drawing, in its own units. */
export const SUNBURST_SIZE = 240;
/** The radius of the sunburst's hole, where its inner ring starts. */
export const SUNBURST_HOLE = 46;
/** The radius where the sunburst's inner ring ends and its outer ring starts. */
export const SUNBURST_MIDDLE = 78;
/** The radius where the sunburst's outer ring ends. */
export const SUNBURST_RADIUS = 110;

const OTHER = '\u0000other';
const ROLE = /^--[\w-]+$/;

const counted = (value: number | undefined): number =>
    typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;

/**
 * The tree of shares under `root` (stage 25, T-1 A): a leaf keeps its value when it is above 0
 * and a finite number, a branch's value is the sum of its children's, and a node whose value is
 * then 0 is left out. Each level keeps its children in the caller's order and folds the smallest
 * into one "Other", always last, by `foldOther` with `maxCategories` (six marks by default, five
 * colours and "Other"). "Other" is a leaf: it holds the folded nodes and draws none of them. The
 * top-level groups take the series roles by their place, a node's valid `role` replaces its colour
 * for it and its children, and a node with no colour of its own takes its group's.
 */
export function shareTree<T extends ShareTreeSource>(root: T, maxCategories = 6): ShareTreeNode<T> {
    const build = (node: T, colour: string | null, depth: number): ShareTreeNode<T> => {
        const own = node.role !== undefined && ROLE.test(node.role) ? node.role : null;
        const given = (node.children ?? []) as readonly T[];
        if (given.length === 0) {
            return {
                source: node,
                key: node.id,
                value: counted(node.value),
                holds: [],
                children: [],
                colour: own ?? colour,
            };
        }
        const drawn = given
            .map((child, index) => ({ child, index }))
            .map(({ child, index }) => {
                const role =
                    depth === 0
                        ? `--series-${(index % 5) + 1}`
                        : (own ?? colour ?? `--series-${(index % 5) + 1}`);
                return build(child, role, depth + 1);
            })
            .filter((child) => child.value > 0);
        const { kept, folded } = foldOther(drawn, maxCategories, (child) => child.value);
        // The top level's colours follow the kept groups' places, so a fold never skips a colour.
        const children =
            depth === 0
                ? kept.map((child, index) => recolour(child, `--series-${(index % 5) + 1}`))
                : kept;
        if (folded.length > 0) children.push(otherOf(folded, node.id));
        return {
            source: node,
            key: node.id,
            value: children.reduce((sum, child) => sum + child.value, 0),
            holds: [],
            children,
            colour: own ?? colour,
        };
    };
    return build(root, null, 0);
}

function recolour<T extends ShareTreeSource>(
    node: ShareTreeNode<T>,
    series: string,
): ShareTreeNode<T> {
    return recolourUnder(node, series);
}

function recolourUnder<T extends ShareTreeSource>(
    node: ShareTreeNode<T>,
    colour: string,
): ShareTreeNode<T> {
    const own =
        node.source?.role !== undefined && ROLE.test(node.source.role) ? node.source.role : null;
    const mine = own ?? colour;
    return {
        ...node,
        colour: mine,
        children: node.children.map((child) =>
            child.source === null ? child : recolourUnder(child, mine),
        ),
    };
}

function otherOf<T extends ShareTreeSource>(
    folded: readonly ShareTreeNode<T>[],
    parent: string,
): ShareTreeNode<T> {
    return {
        source: null,
        key: `${parent}${OTHER}`,
        value: folded.reduce((sum, node) => sum + node.value, 0),
        holds: folded.flatMap((node) => (node.source === null ? node.holds : [node.source])),
        children: [],
        colour: null,
    };
}

/** Where a path leads in a tree of shares. */
export interface ShareTreeShown<T> {
    /** The nodes from the root to the shown one, the root first. */
    chain: ShareTreeNode<T>[];
    /** The ids below the root that lead there: the part of the given path that could be followed. */
    path: string[];
}

/**
 * The node a path of ids shows (T-3 A): each id is a child of the node before it, starting below
 * the root, that has children of its own. The path is followed as far as it can be, so an id that
 * names nothing, a leaf or an "Other" ends it there and the rest is dropped.
 */
export function shareTreeShown<T>(
    root: ShareTreeNode<T>,
    path: readonly string[] | undefined,
): ShareTreeShown<T> {
    const chain = [root];
    const kept: string[] = [];
    for (const id of path ?? []) {
        const next = chain
            .at(-1)!
            .children.find(
                (child) => child.source !== null && child.key === id && child.children.length > 0,
            );
        if (next === undefined) break;
        chain.push(next);
        kept.push(id);
    }
    return { chain, path: kept };
}

/** A rectangle, in the drawing's own units. */
export interface ShareRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

/** A figure to two decimals, so a drawing reads the same wherever it is laid out. */
const n = (value: number): number => Math.round(value * 100) / 100;

/**
 * The squarified layout of Bruls, Huizing and van Wijk: `values`, largest first, laid out in rows
 * along the shorter side of what is left of the rectangle, a value joining the current row while it
 * does not make the row's worst aspect ratio worse. The rectangles are in the order of `values`,
 * filling `width` by `height` from the top-left corner, their figures to two decimals. A value at 0
 * or under, or not a finite number, takes no room.
 */
export function squarify(values: readonly number[], width: number, height: number): ShareRect[] {
    const weights = values.map(counted);
    const total = weights.reduce((sum, value) => sum + value, 0);
    const out: ShareRect[] = weights.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
    if (total <= 0 || width <= 0 || height <= 0) return out;
    const scale = (width * height) / total;
    const areas = weights.map((weight) => weight * scale);
    let x = 0;
    let y = 0;
    let w = width;
    let h = height;
    const worst = (row: number[], side: number): number => {
        const sum = row.reduce((a, b) => a + areas[b]!, 0);
        const most = Math.max(...row.map((at) => areas[at]!));
        const least = Math.min(...row.map((at) => areas[at]!));
        return Math.max((side * side * most) / (sum * sum), (sum * sum) / (side * side * least));
    };
    const lay = (row: number[]): void => {
        const sum = row.reduce((a, b) => a + areas[b]!, 0);
        if (w >= h) {
            const across = h > 0 ? sum / h : 0;
            let at = y;
            for (const index of row) {
                const tall = across > 0 ? areas[index]! / across : 0;
                out[index] = { x: n(x), y: n(at), width: n(across), height: n(tall) };
                at += tall;
            }
            x += across;
            w -= across;
        } else {
            const down = w > 0 ? sum / w : 0;
            let at = x;
            for (const index of row) {
                const wide = down > 0 ? areas[index]! / down : 0;
                out[index] = { x: n(at), y: n(y), width: n(wide), height: n(down) };
                at += wide;
            }
            y += down;
            h -= down;
        }
    };
    const rest = weights.map((_, index) => index).filter((index) => weights[index]! > 0);
    let row: number[] = [];
    while (rest.length > 0) {
        const side = Math.min(w, h);
        const next = rest[0]!;
        if (row.length === 0 || worst([...row, next], side) <= worst(row, side)) {
            row.push(next);
            rest.shift();
            continue;
        }
        lay(row);
        row = [];
    }
    if (row.length > 0) lay(row);
    return out;
}

/** One tile of a treemap's shown level, as drawn. */
export interface TreemapTile<T> {
    node: ShareTreeNode<T>;
    /** The tile as drawn, 1 in from its share of the drawing on every side. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** Its share of the shown level's value, in tenths of a percent; the shares add up to 1 000. */
    share: number;
}

/**
 * The tiles of a treemap's shown level (T-2 A, T-4 A): the children of `shown`, largest first and
 * "Other" last (a tie keeps the caller's order), squarified over `width` by `height`, each drawn
 * `TREEMAP_GAP / 2` in from its share so two tiles stand 2 apart. A tile of the caller's that would
 * be drawn under `TREEMAP_MIN_SIDE` on either side is folded into the level's "Other", which is made
 * when there is none, and the level is laid out again; an "Other" that is itself under the side is
 * given more room than its value, up to a tenth of the level, so every tile stays a target. The tiles are
 * in the drawing's reading order, which is the order the keys walk.
 */
export function treemapTiles<T extends ShareTreeSource>(
    shown: ShareTreeNode<T>,
    width = TREEMAP_CHART_WIDTH,
    height = TREEMAP_CHART_HEIGHT,
): TreemapTile<T>[] {
    let level = order(shown.children);
    const half = TREEMAP_GAP / 2;
    const under = (rect: ShareRect): boolean =>
        rect.width - TREEMAP_GAP < TREEMAP_MIN_SIDE || rect.height - TREEMAP_GAP < TREEMAP_MIN_SIDE;
    let rects: ShareRect[] = [];
    for (let pass = 0; pass < level.length + 1; pass += 1) {
        rects = squarify(
            level.map((node) => node.value),
            width,
            height,
        );
        const small = level.filter((node, index) => node.source !== null && under(rects[index]!));
        if (small.length === 0) break;
        const other = level.find((node) => node.source === null);
        const folded = [...(other ? [other] : []), ...small];
        const merged = otherOf(folded, shown.key);
        merged.holds = [...(other ? other.holds : []), ...small.map((node) => node.source as T)];
        level = order([...level.filter((node) => node !== other && !small.includes(node)), merged]);
    }
    // An "Other" that is itself under the side is drawn larger than its value until it is a target
    // too: its room in the layout doubles, never past a tenth of the level. Its share and its value
    // stay its own.
    const otherIndex = level.findIndex((node) => node.source === null);
    if (otherIndex >= 0 && level.length > 1) {
        const total = level.reduce((sum, node) => sum + node.value, 0);
        let room = level[otherIndex]!.value;
        while (under(rects[otherIndex]!) && room < total / 10) {
            room = Math.min(total / 10, Math.max(room * 2, total / 1000));
            rects = squarify(
                level.map((node, index) => (index === otherIndex ? room : node.value)),
                width,
                height,
            );
        }
    }
    const shares = segmentShares(level.map((node) => node.value));
    return level.map((node, index) => {
        const rect = rects[index]!;
        return {
            node,
            x: n(rect.x + half),
            y: n(rect.y + half),
            width: n(Math.max(0, rect.width - TREEMAP_GAP)),
            height: n(Math.max(0, rect.height - TREEMAP_GAP)),
            share: shares[index]!,
        };
    });
}

/** Largest first, "Other" last, a tie to the earlier node. */
function order<T>(nodes: readonly ShareTreeNode<T>[]): ShareTreeNode<T>[] {
    return nodes
        .map((node, index) => ({ node, index }))
        .sort(
            (a, b) =>
                Number(a.node.source === null) - Number(b.node.source === null) ||
                b.node.value - a.node.value ||
                a.index - b.index,
        )
        .map(({ node }) => node);
}

/**
 * Whether a tile draws its words (T-4 A): it is at least `TREEMAP_WORDS_WIDTH` by
 * `TREEMAP_WORDS_HEIGHT`, and its name and its value fit beside the 3px edge, by an estimate of
 * their width from their characters (never measured, so a server and a client agree, X-10 A).
 */
export function treemapTileWords(
    width: number,
    height: number,
    name: string,
    value: string,
): boolean {
    if (width < TREEMAP_WORDS_WIDTH || height < TREEMAP_WORDS_HEIGHT) return false;
    const room = width - TREEMAP_WORDS_INSET - 6;
    return (
        name.length * TREEMAP_NAME_SIZE * 0.6 <= room &&
        value.length * TREEMAP_VALUE_SIZE * 0.6 <= room
    );
}

/** The width the hole's words are fitted to: its diameter, 4 in from each side. */
export const SUNBURST_CENTRE_ROOM = SUNBURST_HOLE * 2 - 8;

/**
 * The hole's words fitted to the hole: `text` as it is when it fits `SUNBURST_CENTRE_ROOM` at
 * `size`, by the same estimate from its characters as a tile's words (X-10 A), and otherwise cut
 * short with an ellipsis. The full name is in the mark's name and the readout, never only here.
 */
export function sunburstCentreFit(text: string, size: number): string {
    const fits = Math.max(1, Math.floor(SUNBURST_CENTRE_ROOM / (size * 0.6)));
    const chars = Array.from(text);
    if (chars.length <= fits) return text;
    return `${chars
        .slice(0, fits - 1)
        .join('')
        .trimEnd()}\u2026`;
}

/** One arc of a sunburst, as laid out. */
export interface SunburstArc<T> {
    node: ShareTreeNode<T>;
    /** The ring it is drawn on: 1 for the shown node's children, 2 for theirs. */
    depth: 1 | 2;
    /** The arc on the ring inside it that holds it, as an index of the list; `-1` on the first ring. */
    parent: number;
    /** Its first child's arc, as an index of the list, or `-1` when it draws none. */
    child: number;
    /** Where it starts and ends, in radians clockwise from twelve. */
    start: number;
    end: number;
    /** Its radii: the inner and the outer. */
    inner: number;
    outer: number;
    /** Its share of the shown node's value, in tenths of a percent. */
    share: number;
}

/**
 * The arcs of a sunburst (stage 25, T): the shown node's children on the first ring and their
 * children on the second, clockwise from twelve in the caller's order, "Other" last, each child
 * inside its parent's angle. The list is in depth-first order (a first-ring arc, then its own
 * children), which is the order the keys walk. Each ring's shares add up to its part of 1 000: a
 * first-ring leaf leaves its share of the second ring empty.
 */
export function sunburstArcs<T>(shown: ShareTreeNode<T>): SunburstArc<T>[] {
    const total = shown.value;
    const arcs: SunburstArc<T>[] = [];
    if (total <= 0) return arcs;
    const first = segmentShares(shown.children.map((node) => node.value));
    // The second ring's shares, with each first-ring leaf standing in for its empty angle, so the
    // ring's printed shares add up as the first ring's do.
    const outerValues = shown.children.flatMap((node) =>
        node.children.length > 0 ? node.children.map((child) => child.value) : [node.value],
    );
    const outerShares = segmentShares(outerValues);
    let outerAt = 0;
    let at = 0;
    shown.children.forEach((node, index) => {
        const start = at;
        at += (node.value / total) * Math.PI * 2;
        const end = index === shown.children.length - 1 ? Math.PI * 2 : at;
        const self = arcs.length;
        arcs.push({
            node,
            depth: 1,
            parent: -1,
            child: node.children.length > 0 ? self + 1 : -1,
            start,
            end,
            inner: SUNBURST_HOLE,
            outer: SUNBURST_MIDDLE,
            share: first[index]!,
        });
        if (node.children.length === 0) {
            outerAt += 1;
            return;
        }
        let inside = start;
        node.children.forEach((child, childIndex) => {
            const childStart = inside;
            inside += node.value > 0 ? (child.value / node.value) * (end - start) : 0;
            arcs.push({
                node: child,
                depth: 2,
                parent: self,
                child: -1,
                start: childStart,
                end: childIndex === node.children.length - 1 ? end : inside,
                inner: SUNBURST_MIDDLE,
                outer: SUNBURST_RADIUS,
                share: outerShares[outerAt]!,
            });
            outerAt += 1;
        });
    });
    return arcs;
}

/** One mark of a hierarchy chart, as the keys see it. */
export interface ShareMark {
    /** The drawn mark that holds it, as an index; `-1` for none. */
    parent: number;
    /** Its first drawn child, as an index; `-1` for none. */
    child: number;
    /** It has children, drawn or not, so going into it shows them. */
    branch: boolean;
}

/** What a key does on a treemap or a sunburst. */
export type ShareKeyAction =
    | { kind: 'move'; index: number }
    | { kind: 'into'; index: number }
    | { kind: 'up' }
    | { kind: 'release' }
    | { kind: 'press' }
    | { kind: 'held' };

/**
 * What a key does on a treemap's tiles or a sunburst's arcs, the tree view pattern over the shown
 * level (stage 25, T-5 A; "Keyboard ends"). `index` is the focused mark, `-1` for none; `marks` are
 * in the order the keys walk; `rtl` turns ArrowLeft and ArrowRight round; `canUp` says the shown
 * node is not the root.
 *
 * ArrowDown and ArrowUp walk the marks and clamp (from none, the first and the last); Home and End
 * go to the first and the last. ArrowRight in the reading direction enters a mark's first drawn
 * child, or goes into a branch whose children are not drawn (`into`); ArrowLeft climbs to the mark
 * that holds it, or goes up a level from the shown level's own marks (`up`). Enter and Space go
 * into a branch and press a leaf. A key held down moves but never goes into or up a level, and a
 * press held down presses once: such a key, and a key that does nothing here (ArrowRight on a leaf,
 * ArrowLeft at the root), is `held`, the chart's key that does nothing, so its default is still
 * prevented. Escape lets go of the mark it holds. An arrow, Home, End, Enter or Space with Alt, Ctrl
 * or Meta is the browser's (`null`), and so is any key with no marks and Escape with none held.
 */
export function shareKeyAction(
    event: ChartMarkKeyEvent,
    index: number,
    marks: readonly ShareMark[],
    rtl = false,
    canUp = false,
): ShareKeyAction | null {
    if (marks.length === 0 || event.altKey || event.ctrlKey || event.metaKey) return null;
    const last = marks.length - 1;
    const held = index >= 0 && index <= last ? index : -1;
    const at = (next: number): ShareKeyAction => ({
        kind: 'move',
        index: Math.max(0, Math.min(last, next)),
    });
    const forward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const back = rtl ? 'ArrowRight' : 'ArrowLeft';
    if (event.key === 'ArrowDown') return at(held === -1 ? 0 : held + 1);
    if (event.key === 'ArrowUp') return at(held === -1 ? last : held - 1);
    if (event.key === 'Home') return at(0);
    if (event.key === 'End') return at(last);
    if (event.key === 'Escape') return held === -1 ? null : { kind: 'release' };
    if (held === -1) {
        if (event.key === forward || event.key === back) return at(0);
        return null;
    }
    const mark = marks[held]!;
    if (event.key === forward) {
        if (mark.child >= 0) return at(mark.child);
        if (mark.branch && !event.repeat) return { kind: 'into', index: held };
        return { kind: 'held' };
    }
    if (event.key === back) {
        if (mark.parent >= 0) return at(mark.parent);
        if (canUp && !event.repeat) return { kind: 'up' };
        return { kind: 'held' };
    }
    if (event.key === 'Enter' || event.key === ' ') {
        if (event.repeat) return { kind: 'held' };
        return mark.branch ? { kind: 'into', index: held } : { kind: 'press' };
    }
    return null;
}
