/**
 * The network graph's pure parts (stage 25, N): the saved object and its load report, the force and
 * the layered layouts, the drawn places and links, the path between two nodes, the nearest node in
 * an arrow's direction, the filter and the groups. Framework-free and pure, so a server places every
 * node exactly where the client does, and a suite pins every shape.
 *
 * COORDINATES. A node's stored position is its centre, in CSS pixels at zoom 1, as an offset from the
 * inline start and the top: `x` grows toward the inline end in either reading direction. The drawn
 * places (`graphLayout`) are the canvas's physical boxes, mirrored for a right-to-left page.
 *
 * DETERMINISM. Both layouts are seeded and run a fixed number of steps with no trigonometry, so the
 * same document lays out to the same integers on every engine: a server's markup and the client's
 * first render agree. A node's starting point comes from a hash of its own key, so adding a node
 * does not move another node's start.
 */
import { graphSeparate } from './networkGraphSeparate';
import { treeDiagramClampZoom, TREE_DIAGRAM_MARGIN, TREE_DIAGRAM_ZOOM_MIN } from './treeDiagram';

/** A node of a graph. Every key the graph does not know is kept where it was found. */
export interface GraphNode {
    key: string;
    label: string;
    /** Its group: the legend's entry and the dot's colour (the first five groups take a series role). */
    group?: string;
    /** A note the caller keeps with it; the graph does not draw it. */
    note?: string;
    [own: string]: unknown;
}

/** A link between two nodes. */
export interface GraphEdge {
    key: string;
    from: string;
    to: string;
    label?: string;
    /** Its weight: its width in three bands, and its length for a path by weight. */
    weight?: number;
    /** Drawn with an arrowhead, and walked only from `from` to `to` by a path. */
    directed?: boolean;
    [own: string]: unknown;
}

/** A node's stored centre; a pinned one is never moved by a layout. */
export interface GraphPosition {
    x: number;
    y: number;
    pinned?: boolean;
}

/** The view a graph stores with `storeView`. */
export interface GraphView {
    layout: 'free' | 'force' | 'layered';
    zoom: number;
    x: number;
    y: number;
}

/** The saved object, version 1: one JSON object that loads and comes back unchanged. */
export interface GraphDocument {
    version: 1;
    nodes: GraphNode[];
    edges: GraphEdge[];
    /** Written with the first change. */
    positions?: Record<string, GraphPosition>;
    view?: GraphView;
    [own: string]: unknown;
}

/**
 * One change, as an update carries it. The read-only graph writes none. A `remove` of a node names
 * the node's key first and then the keys of the links it took with it, so `keys` mixes node and
 * link keys there (and in the `add` that undoes it): look a key up to tell which it is.
 */
export type GraphChange =
    | { kind: 'move'; keys: string[] }
    | { kind: 'layout'; keys: string[] }
    | { kind: 'add'; keys: string[] }
    | { kind: 'remove'; keys: string[] }
    | { kind: 'link'; keys: string[] }
    | { kind: 'unlink'; keys: string[] }
    | { kind: 'rename'; keys: string[] }
    | { kind: 'pin'; keys: string[] }
    | { kind: 'view'; keys: [] };

/** What a document holds that the graph cannot draw: counted, kept, drawn nowhere. */
export interface GraphLoadReport {
    /** Edges whose `from` or `to` names no node. */
    missingEnds: string[];
    /** Node keys given more than once: the first is drawn. */
    duplicateNodes: string[];
    /** Edge keys given more than once: the first is drawn. */
    duplicateEdges: string[];
}

/** A node's pill at zoom 1: stage 23's. */
export const GRAPH_NODE = Object.freeze({ width: 150, height: 32 });
/** The force layout's number of steps. */
export const GRAPH_FORCE_STEPS = 300;
/** Above this many nodes the force layout is off and the layered one places the rest. */
export const GRAPH_FORCE_LIMIT = 500;
/** Up to this many nodes a force layout's median link is its full `length`; past it, shorter. */
export const GRAPH_FORCE_DENSE = 170;
/** How many groups take a series role; the rest are drawn as "Other", the hollow dot. */
export const GRAPH_GROUP_ROLES = 5;

const isObject = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const isFiniteNumber = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);

/**
 * Whether `value` has the shape of a version 1 document: nodes with a string key and label, edges
 * with a string key, from and to, and positions with finite numbers. Unknown keys are allowed.
 */
export function isGraphDocument(value: unknown): value is GraphDocument {
    if (!isObject(value) || value.version !== 1) return false;
    if (!Array.isArray(value.nodes) || !Array.isArray(value.edges)) return false;
    for (const node of value.nodes) {
        if (!isObject(node) || typeof node.key !== 'string' || typeof node.label !== 'string')
            return false;
        if (node.group !== undefined && typeof node.group !== 'string') return false;
    }
    for (const edge of value.edges) {
        if (!isObject(edge)) return false;
        if (typeof edge.key !== 'string' || typeof edge.from !== 'string') return false;
        if (typeof edge.to !== 'string') return false;
        if (edge.weight !== undefined && !isFiniteNumber(edge.weight)) return false;
    }
    if (value.positions !== undefined) {
        if (!isObject(value.positions)) return false;
        for (const at of Object.values(value.positions)) {
            if (!isObject(at) || !isFiniteNumber(at.x) || !isFiniteNumber(at.y)) return false;
        }
    }
    if (value.view !== undefined) {
        const view = value.view;
        if (!isObject(view) || !['free', 'force', 'layered'].includes(view.layout as string))
            return false;
        if (!isFiniteNumber(view.zoom) || !isFiniteNumber(view.x) || !isFiniteNumber(view.y))
            return false;
    }
    return true;
}

/** The nodes and the edges a document draws: the first of each key, edges whose ends exist. */
export function graphDrawn(document: Pick<GraphDocument, 'nodes' | 'edges'>): {
    nodes: GraphNode[];
    edges: GraphEdge[];
} {
    const nodes: GraphNode[] = [];
    const seen = new Set<string>();
    for (const node of document.nodes) {
        if (seen.has(node.key)) continue;
        seen.add(node.key);
        nodes.push(node);
    }
    const edges: GraphEdge[] = [];
    const seenEdges = new Set<string>();
    for (const edge of document.edges) {
        if (seenEdges.has(edge.key)) continue;
        seenEdges.add(edge.key);
        if (seen.has(edge.from) && seen.has(edge.to)) edges.push(edge);
    }
    return { nodes, edges };
}

/** What `document` holds that is drawn nowhere: missing ends and duplicate keys, in order. */
export function graphLoadReport(document: Pick<GraphDocument, 'nodes' | 'edges'>): GraphLoadReport {
    const nodeKeys = new Set<string>();
    const duplicateNodes: string[] = [];
    for (const node of document.nodes) {
        if (nodeKeys.has(node.key)) {
            if (!duplicateNodes.includes(node.key)) duplicateNodes.push(node.key);
        } else nodeKeys.add(node.key);
    }
    const edgeKeys = new Set<string>();
    const duplicateEdges: string[] = [];
    const missingEnds: string[] = [];
    for (const edge of document.edges) {
        if (edgeKeys.has(edge.key)) {
            if (!duplicateEdges.includes(edge.key)) duplicateEdges.push(edge.key);
            continue;
        }
        edgeKeys.add(edge.key);
        if (!nodeKeys.has(edge.from) || !nodeKeys.has(edge.to)) missingEnds.push(edge.key);
    }
    return { missingEnds, duplicateNodes, duplicateEdges };
}

/** Whether a report holds anything. */
export function graphReportEmpty(report: GraphLoadReport): boolean {
    return (
        report.missingEnds.length === 0 &&
        report.duplicateNodes.length === 0 &&
        report.duplicateEdges.length === 0
    );
}

// ---- Layouts ------------------------------------------------------------------------------------

/** A centre, in CSS pixels at zoom 1, from the inline start and the top. */
export interface GraphPoint {
    x: number;
    y: number;
}

/** A 32-bit hash of a string (FNV-1a), the seed of a node's start. */
function hash(text: string, seed: number): number {
    let h = (0x811c9dc5 ^ seed) >>> 0;
    for (let i = 0; i < text.length; i += 1) {
        h ^= text.charCodeAt(i);
        h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
}

/** Two numbers in [0, 1) from a node's key and the seed, from a small xorshift. */
function unitPair(key: string, seed: number): [number, number] {
    let s = hash(key, seed) || 0x9e3779b9;
    const next = (): number => {
        s ^= s << 13;
        s >>>= 0;
        s ^= s >>> 17;
        s ^= s << 5;
        s >>>= 0;
        return s / 4294967296;
    };
    return [next(), next()];
}

/** The options both layouts share. */
export interface GraphLayoutOptions {
    /** Positions to keep: a node with one is never moved. */
    positions?: Readonly<Record<string, GraphPosition>>;
    /** The seed of every node's start: 1. */
    seed?: number;
    /** The node's box: stage 23's pill. */
    node?: { width: number; height: number };
    /**
     * A node the drawing keeps where it was (its physical centre, `x` and `y`): every place moves
     * by the same amount, so a carried node that passes the drawing's top or inline start moves
     * on and the rest stay still, where the drawing would otherwise start at it.
     */
    anchor?: { key: string; x: number; y: number };
}

/** The layered layout's own options. */
export interface GraphLayeredOptions extends GraphLayoutOptions {
    /** `down` (layers from the top) or `across` (layers from the inline start). */
    orientation?: 'down' | 'across';
    /** The gap between two nodes of a layer, and between two layers: 24 and 64. */
    gap?: { sibling: number; layer: number };
}

/** The force layout's own options. */
export interface GraphForceOptions extends GraphLayoutOptions {
    /** The number of steps: 300. */
    steps?: number;
    /** The length a link pulls toward: 200. */
    length?: number;
}

const rounded = (value: number): number => Math.round(value);

/** The stored positions a layout may use: those with a finite `x` and `y`; the rest are ignored. */
export function graphUsablePositions(
    positions: Readonly<Record<string, GraphPosition>> | undefined,
): Record<string, GraphPosition> {
    const out: Record<string, GraphPosition> = {};
    if (positions === undefined || positions === null || typeof positions !== 'object') return out;
    for (const [key, at] of Object.entries(positions)) {
        if (isObject(at) && isFiniteNumber(at.x) && isFiniteNumber(at.y)) out[key] = at;
    }
    return out;
}

/** The smallest and the largest of `values`, read in one loop (never a spread, which overflows). */
function extent(values: Iterable<number>): { low: number; high: number } {
    let low = Infinity;
    let high = -Infinity;
    for (const value of values) {
        if (value < low) low = value;
        if (value > high) high = value;
    }
    return { low, high };
}

/**
 * The force layout: a fixed number of steps of spring and charge with a cooling schedule, over at
 * most 500 nodes, with no quadtree. Every node with a stored position stays where it is; the rest
 * start from a hash of their key and the seed. The result is every node's centre, rounded to the
 * pixel. Above `GRAPH_FORCE_LIMIT` nodes the layered layout places the free nodes instead.
 */
export function graphForceLayout(
    nodes: readonly Pick<GraphNode, 'key'>[],
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
    options: GraphForceOptions = {},
): Record<string, GraphPoint> {
    if (nodes.length > GRAPH_FORCE_LIMIT) return graphLayeredLayout(nodes, edges, options);
    const seed = options.seed ?? 1;
    const steps = options.steps ?? GRAPH_FORCE_STEPS;
    const length = options.length ?? 200;
    const size = options.node ?? GRAPH_NODE;
    const stored = graphUsablePositions(options.positions);
    const keys = nodes.map((node) => node.key);
    const index = new Map(keys.map((key, i) => [key, i]));
    const fixed = new Set(keys.filter((key) => stored[key] !== undefined));
    const at = new Map<string, GraphPoint>();
    // The free nodes start round the fixed ones' middle, or round the origin.
    let cx = 0;
    let cy = 0;
    for (const key of fixed) {
        cx += stored[key]!.x;
        cy += stored[key]!.y;
    }
    if (fixed.size > 0) {
        cx /= fixed.size;
        cy /= fixed.size;
    }
    const links = edges
        .map((edge) => [index.get(edge.from), index.get(edge.to)] as const)
        .filter(
            (pair): pair is readonly [number, number] =>
                pair[0] !== undefined && pair[1] !== undefined && pair[0] !== pair[1],
        );
    // A free node linked to stored ones starts round their middle and is drawn toward it, so a new
    // node hangs beside the stored node it belongs to rather than in the middle of the graph.
    const homeX = new Float64Array(keys.length).fill(cx);
    const homeY = new Float64Array(keys.length).fill(cy);
    const homeCount = new Uint32Array(keys.length);
    for (const [a, b] of links) {
        for (const [one, other] of [
            [a, b],
            [b, a],
        ] as const) {
            if (fixed.has(keys[one]!) || !fixed.has(keys[other]!)) continue;
            const anchor = stored[keys[other]!]!;
            if (homeCount[one] === 0) {
                homeX[one] = 0;
                homeY[one] = 0;
            }
            homeX[one]! += anchor.x;
            homeY[one]! += anchor.y;
            homeCount[one]! += 1;
        }
    }
    const queue: number[] = [];
    for (let i = 0; i < keys.length; i += 1) {
        if (homeCount[i]! === 0) continue;
        homeX[i]! /= homeCount[i]!;
        homeY[i]! /= homeCount[i]!;
        queue.push(i);
    }
    // A free node two links or more from every stored one takes the home of the free node it is
    // reached through, nearest first; a free node no stored one reaches keeps the middle.
    const homed = new Uint8Array(keys.length);
    for (const i of queue) homed[i] = 1;
    const around: number[][] = keys.map(() => []);
    for (const [a, b] of links) {
        around[a]!.push(b);
        around[b]!.push(a);
    }
    for (let q = 0; q < queue.length; q += 1) {
        const i = queue[q]!;
        for (const j of around[i]!) {
            if (homed[j] || fixed.has(keys[j]!)) continue;
            homed[j] = 1;
            homeX[j] = homeX[i]!;
            homeY[j] = homeY[i]!;
            queue.push(j);
        }
    }
    const spread = length * 2;
    keys.forEach((key, i) => {
        const keep = stored[key];
        if (keep !== undefined) {
            at.set(key, { x: keep.x, y: keep.y });
            return;
        }
        const [u, v] = unitPair(key, seed);
        // Round a stored neighbour the start is one link wide; round the middle, the whole spread.
        const reach = homeCount[i]! > 0 ? length / 2 : spread;
        at.set(key, { x: homeX[i]! + (u - 0.5) * reach * 2, y: homeY[i]! + (v - 0.5) * reach });
    });
    const free = keys.filter((key) => !fixed.has(key));
    if (free.length > 0 && steps > 0) {
        const n = keys.length;
        const xs = new Float64Array(n);
        const ys = new Float64Array(n);
        keys.forEach((key, i) => {
            xs[i] = at.get(key)!.x;
            ys[i] = at.get(key)!.y;
        });
        const isFree = keys.map((key) => !fixed.has(key));
        const dx = new Float64Array(n);
        const dy = new Float64Array(n);
        const k2 = length * length;
        for (let step = 0; step < steps; step += 1) {
            dx.fill(0);
            dy.fill(0);
            // Charge: every pair pushes apart, wider pills counted as wider.
            for (let i = 0; i < n; i += 1) {
                for (let j = i + 1; j < n; j += 1) {
                    let ex = xs[i]! - xs[j]!;
                    let ey = ys[i]! - ys[j]!;
                    if (ex === 0 && ey === 0) {
                        ex = (i - j) * 0.01;
                        ey = (j - i) * 0.013;
                    }
                    const d2 = ex * ex * 0.5 + ey * ey * 2 + 1;
                    const f = k2 / d2;
                    dx[i]! += ex * f * 0.05;
                    dy[i]! += ey * f * 0.05;
                    dx[j]! -= ex * f * 0.05;
                    dy[j]! -= ey * f * 0.05;
                }
            }
            // Springs: every link pulls toward its length.
            for (const [a, b] of links) {
                const ex = xs[b]! - xs[a]!;
                const ey = ys[b]! - ys[a]!;
                const d = Math.sqrt(ex * ex + ey * ey) + 0.01;
                const f = ((d - length) / d) * 0.08;
                dx[a]! += ex * f;
                dy[a]! += ey * f;
                dx[b]! -= ex * f;
                dy[b]! -= ey * f;
            }
            // Gravity toward the middle, and a step capped by the temperature.
            const temperature = length * (1 - step / steps) + 1;
            for (let i = 0; i < n; i += 1) {
                if (!isFree[i]) continue;
                dx[i]! += (homeX[i]! - xs[i]!) * 0.01;
                dy[i]! += (homeY[i]! - ys[i]!) * 0.01;
                const d = Math.sqrt(dx[i]! * dx[i]! + dy[i]! * dy[i]!);
                const scale = d > temperature ? temperature / d : 1;
                xs[i]! += dx[i]! * scale;
                ys[i]! += dy[i]! * scale;
            }
        }
        // The charge spreads a graph wider than its links ask, so the free nodes are scaled until
        // the median link that moves is `length` long, or shorter for a large graph (`length` times
        // the root of 170 over the node count, at least two pill heights), so 500 nodes still fit
        // at the smallest zoom; the overlap pass then parts pills. A link from a free node to a
        // stored one counts, and a free node is scaled about its home: the stored node it hangs off
        // (through other free nodes, nearest first), or else the middle of the nodes no stored one
        // reaches, which is the middle of the whole graph when nothing is stored.
        const spans: number[] = [];
        for (const [a, b] of links) {
            if (!isFree[a] && !isFree[b]) continue;
            spans.push(Math.hypot(xs[b]! - xs[a]!, ys[b]! - ys[a]!));
        }
        if (spans.length > 0) {
            spans.sort((p, q) => p - q);
            const median = spans[Math.floor((spans.length - 1) / 2)]!;
            if (median > 0) {
                const wanted = Math.max(
                    size.height * 2,
                    length * Math.min(1, Math.sqrt(GRAPH_FORCE_DENSE / n)),
                );
                const factor = Math.min(4, Math.max(0.1, wanted / median));
                let mx = 0;
                let my = 0;
                let alone = 0;
                for (let i = 0; i < n; i += 1) {
                    if (homed[i] || !isFree[i]) continue;
                    mx += xs[i]!;
                    my += ys[i]!;
                    alone += 1;
                }
                if (alone > 0) {
                    mx /= alone;
                    my /= alone;
                }
                for (let i = 0; i < n; i += 1) {
                    if (!isFree[i]) continue;
                    const px = homed[i] ? homeX[i]! : mx;
                    const py = homed[i] ? homeY[i]! : my;
                    xs[i] = px + (xs[i]! - px) * factor;
                    ys[i] = py + (ys[i]! - py) * factor;
                }
            }
        }
        keys.forEach((key, i) => at.set(key, { x: xs[i]!, y: ys[i]! }));
        graphSeparate(keys, at, fixed, size);
    }
    const out: Record<string, GraphPoint> = {};
    for (const key of keys) {
        const point = at.get(key)!;
        out[key] = fixed.has(key)
            ? { x: point.x, y: point.y }
            : { x: rounded(point.x), y: rounded(point.y) };
    }
    return out;
}

/**
 * The layered layout: layers by the longest path (a link that closes a loop is turned round, in
 * node order, and an undirected link is read from `from` to `to`), crossings lowered by
 * barycentres over four sweeps, down or across. Every node with a stored position stays where it
 * is; the rest take their layer's place. The result is every node's centre.
 */
export function graphLayeredLayout(
    nodes: readonly Pick<GraphNode, 'key'>[],
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
    options: GraphLayeredOptions = {},
): Record<string, GraphPoint> {
    const size = options.node ?? GRAPH_NODE;
    const gap = options.gap ?? { sibling: 24, layer: 64 };
    const across = options.orientation === 'across';
    const stored = graphUsablePositions(options.positions);
    const keys = nodes.map((node) => node.key);
    const n = keys.length;
    const index = new Map(keys.map((key, i) => [key, i]));
    const out = new Array<number[]>(n).fill([]).map(() => [] as number[]);
    for (const edge of edges) {
        const a = index.get(edge.from);
        const b = index.get(edge.to);
        if (a === undefined || b === undefined || a === b) continue;
        if (!out[a]!.includes(b)) out[a]!.push(b);
    }
    // Break the loops: a depth-first walk in node order turns every link back into the walk round.
    const state = new Uint8Array(n); // 0 unseen, 1 on the walk, 2 done
    const forward: number[][] = out.map(() => []);
    for (let start = 0; start < n; start += 1) {
        if (state[start] !== 0) continue;
        const stack: [number, number][] = [[start, 0]];
        state[start] = 1;
        while (stack.length > 0) {
            const top = stack[stack.length - 1]!;
            const [v, i] = top;
            if (i < out[v]!.length) {
                top[1] = i + 1;
                const w = out[v]![i]!;
                if (state[w] === 1) {
                    if (!forward[w]!.includes(v)) forward[w]!.push(v);
                } else {
                    if (!forward[v]!.includes(w)) forward[v]!.push(w);
                    if (state[w] === 0) {
                        state[w] = 1;
                        stack.push([w, 0]);
                    }
                }
            } else {
                state[v] = 2;
                stack.pop();
            }
        }
    }
    // The longest path from a source, in a topological order that keeps node order.
    const indegree = new Array<number>(n).fill(0);
    for (const targets of forward) for (const w of targets) indegree[w]! += 1;
    const layer = new Array<number>(n).fill(0);
    const queue: number[] = [];
    for (let v = 0; v < n; v += 1) if (indegree[v] === 0) queue.push(v);
    for (let q = 0; q < queue.length; q += 1) {
        const v = queue[q]!;
        for (const w of forward[v]!) {
            layer[w] = Math.max(layer[w]!, layer[v]! + 1);
            indegree[w]! -= 1;
            if (indegree[w] === 0) queue.push(w);
        }
    }
    const depth = n === 0 ? 0 : extent(layer).high + 1;
    const layers: number[][] = Array.from({ length: depth }, () => []);
    for (let v = 0; v < n; v += 1) layers[layer[v]!]!.push(v);
    // Barycentres, down then up, twice.
    const preds: number[][] = forward.map(() => []);
    forward.forEach((targets, v) => targets.forEach((w) => preds[w]!.push(v)));
    const order = new Array<number>(n).fill(0);
    const placeOrder = (): void => layers.forEach((row) => row.forEach((v, i) => (order[v] = i)));
    placeOrder();
    const sweep = (row: number[], from: (v: number) => number[]): void => {
        const centre = new Map<number, number>();
        for (const v of row) {
            const near = from(v);
            centre.set(
                v,
                near.length === 0
                    ? order[v]!
                    : near.reduce((sum, u) => sum + order[u]!, 0) / near.length,
            );
        }
        row.sort((a, b) => centre.get(a)! - centre.get(b)! || order[a]! - order[b]!);
        row.forEach((v, i) => (order[v] = i));
    };
    for (let round = 0; round < 2; round += 1) {
        for (let l = 1; l < depth; l += 1) sweep(layers[l]!, (v) => preds[v]!);
        for (let l = depth - 2; l >= 0; l -= 1) sweep(layers[l]!, (v) => forward[v]!);
    }
    const along = across ? size.height + gap.sibling : size.width + gap.sibling;
    const step = across ? size.width + gap.layer : size.height + gap.layer;
    const widest = Math.max(0, extent(layers.map((row) => row.length)).high);
    const at = new Map<string, GraphPoint>();
    const fixed = new Set<string>();
    layers.forEach((row, l) => {
        const offset = ((widest - row.length) * along) / 2;
        row.forEach((v, i) => {
            const key = keys[v]!;
            const keep = stored[key];
            if (keep !== undefined) {
                at.set(key, { x: keep.x, y: keep.y });
                fixed.add(key);
                return;
            }
            const a = offset + i * along + (across ? size.height : size.width) / 2;
            const b = l * step + (across ? size.width : size.height) / 2;
            at.set(key, across ? { x: b, y: a } : { x: a, y: b });
        });
    });
    // A layer's place can fall on a stored node: the free nodes move off it, never the stored one.
    if (fixed.size > 0) graphSeparate(keys, at, fixed, size);
    const result: Record<string, GraphPoint> = {};
    for (const key of keys) {
        const point = at.get(key)!;
        result[key] = fixed.has(key) ? point : { x: rounded(point.x), y: rounded(point.y) };
    }
    return result;
}

// ---- The drawing ---------------------------------------------------------------------------------

/** A node's box on the canvas: its physical left and top edges, at zoom 1. */
export interface GraphPlace {
    key: string;
    x: number;
    y: number;
    width: number;
    height: number;
    /** Its centre on the canvas, physical. */
    cx: number;
    cy: number;
}

/**
 * Where an arrowhead's tip sits, the way it points (a unit vector) and the drawn length of the link
 * it ends (`reach`), which caps the arrowhead's size.
 */
export interface GraphArrowTip {
    x: number;
    y: number;
    ux: number;
    uy: number;
    reach?: number;
}

/** A link's drawing on the canvas, at zoom 1. */
export interface GraphLinkDrawing {
    key: string;
    from: string;
    to: string;
    /** The SVG path from end to end, cut at the two nodes' boxes. */
    d: string;
    /** The arrowhead's path at zoom 1 when the link is directed, else `null`. */
    arrow: string | null;
    /**
     * Where the arrowhead's tip sits and the way it points (a unit vector), for an arrowhead drawn
     * at another zoom with `graphArrowPath`; `null` when the link is not directed.
     */
    arrowTip: GraphArrowTip | null;
    /** Its stroke width: 1.5, 2.5 or 4 by its weight's band. */
    width: number;
    /** Where its label's plate is centred. */
    labelAt: { x: number; y: number };
}

/** The drawn graph: every place, every link and the canvas's size, at zoom 1. */
export interface GraphLayoutResult {
    places: GraphPlace[];
    links: GraphLinkDrawing[];
    width: number;
    height: number;
}

/** The layouts a graph offers: `free` keeps every stored position, the others keep the pinned. */
export type GraphLayoutName = 'free' | 'force' | 'layered';

/** What `graphCentres` is given. */
export interface GraphCentresOptions extends GraphLayoutOptions {
    /**
     * `free` (the default) keeps every stored position and places the other nodes by force; `force`
     * and `layered` lay every node out again, keeping only the pinned ones where they are stored.
     */
    layout?: GraphLayoutName;
    /** The layered layout's orientation. */
    orientation?: 'down' | 'across';
}

/** What `graphDraw` is given. */
export interface GraphDrawPlacedOptions {
    /** `rtl` mirrors the canvas, so an offset from the inline start is drawn from the right. */
    dir?: 'ltr' | 'rtl';
    /** The room round the drawing: the tree diagram's 24px. */
    margin?: number;
    /** The node's box: stage 23's pill. */
    node?: { width: number; height: number };
    /**
     * A node the drawing keeps where it was (its physical centre, `x` and `y`): every place moves
     * by the same amount, so a carried node that passes the drawing's top or inline start moves
     * on and the rest stay still, where the drawing would otherwise start at it.
     */
    anchor?: { key: string; x: number; y: number };
}

/** What `graphLayout` is given. */
export interface GraphDrawOptions extends GraphCentresOptions, GraphDrawPlacedOptions {}

/** The stroke width of each edge's weight band: 1.5, 2.5 or 4, all 1.5 when every weight is one. */
export function graphLinkWidths(
    edges: readonly Pick<GraphEdge, 'key' | 'weight'>[],
): Map<string, number> {
    const { low, high } = extent(edges.map((edge) => edge.weight ?? 1));
    const out = new Map<string, number>();
    for (const edge of edges) {
        if (!(high > low)) {
            out.set(edge.key, 1.5);
            continue;
        }
        const band = Math.min(2, Math.floor((((edge.weight ?? 1) - low) / (high - low)) * 3));
        out.set(edge.key, [1.5, 2.5, 4][band]!);
    }
    return out;
}

const fixed2 = (value: number): string => String(Math.round(value * 100) / 100);

/** Where a ray from a box's centre toward `toward` leaves the box. */
function exitPoint(
    centre: GraphPoint,
    toward: GraphPoint,
    half: { width: number; height: number },
): GraphPoint {
    const dx = toward.x - centre.x;
    const dy = toward.y - centre.y;
    if (dx === 0 && dy === 0) return centre;
    const tx = dx === 0 ? Infinity : half.width / Math.abs(dx);
    const ty = dy === 0 ? Infinity : half.height / Math.abs(dy);
    const t = Math.min(tx, ty, 1);
    return { x: centre.x + dx * t, y: centre.y + dy * t };
}

/** The tip of an arrowhead at `tip`, pointing along the line from `from`. */
function tipAt(tip: GraphPoint, from: GraphPoint, reach: number): GraphArrowTip {
    const dx = tip.x - from.x;
    const dy = tip.y - from.y;
    const d = Math.sqrt(dx * dx + dy * dy) || 1;
    return { x: tip.x, y: tip.y, ux: dx / d, uy: dy / d, reach: Math.round(reach * 100) / 100 };
}

/** The largest share of its link an arrowhead may take, however far the canvas is zoomed out. */
export const GRAPH_ARROW_SHARE = 0.4;

/**
 * An arrowhead's path at its tip, for a link `width` wide, its size multiplied by `scale`: a canvas
 * drawn at a zoom passes `1 / zoom`, so the arrowhead keeps its size on screen at every zoom. Its
 * length never passes `GRAPH_ARROW_SHARE` of the tip's `reach`, so a short link zoomed far out is
 * not covered by its own arrowhead.
 */
export function graphArrowPath(tip: GraphArrowTip, width: number, scale = 1): string {
    let grow = scale;
    if (tip.reach !== undefined && tip.reach > 0) {
        grow = Math.min(grow, (tip.reach * GRAPH_ARROW_SHARE) / (8 + width));
    }
    const length = (8 + width) * grow;
    const half = (4 + width / 2) * grow;
    const bx = tip.x - tip.ux * length;
    const by = tip.y - tip.uy * length;
    return `M${fixed2(tip.x)} ${fixed2(tip.y)}L${fixed2(bx - tip.uy * half)} ${fixed2(by + tip.ux * half)}L${fixed2(bx + tip.uy * half)} ${fixed2(by - tip.ux * half)}Z`;
}

/**
 * Every node's centre, by the layout `layout` names: the expensive half of `graphLayout`, which a
 * component runs once per document and never again for a change of reading direction.
 */
export function graphCentres(
    nodes: readonly Pick<GraphNode, 'key'>[],
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
    options: GraphCentresOptions = {},
): Record<string, GraphPoint> {
    const stored = graphUsablePositions(options.positions);
    const layout = options.layout ?? 'free';
    let kept: Record<string, GraphPosition> = stored;
    if (layout !== 'free') {
        kept = {};
        for (const [key, at] of Object.entries(stored)) if (at.pinned === true) kept[key] = at;
    }
    const next = { ...options, positions: kept };
    return layout === 'layered'
        ? graphLayeredLayout(nodes, edges, next)
        : graphForceLayout(nodes, edges, next);
}

/**
 * The graph as drawn from its centres (`graphCentres`): every node placed, the canvas moved so the
 * drawing starts `margin` from its top and inline start and mirrored for `rtl`, and every link
 * between two drawn nodes as a straight line cut at both boxes, parallel links bowed apart by 24px
 * each, a link to itself as a loop above its node. Cheap: no layout runs here.
 */
export function graphDraw(
    nodes: readonly GraphNode[],
    edges: readonly GraphEdge[],
    centres: Readonly<Record<string, GraphPoint>>,
    options: GraphDrawPlacedOptions = {},
): GraphLayoutResult {
    const size = options.node ?? GRAPH_NODE;
    const margin = options.margin ?? TREE_DIAGRAM_MARGIN;
    if (nodes.length === 0) return { places: [], links: [], width: margin * 2, height: margin * 2 };
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    for (const node of nodes) {
        const c = centres[node.key]!;
        left = Math.min(left, c.x - size.width / 2);
        right = Math.max(right, c.x + size.width / 2);
        top = Math.min(top, c.y - size.height / 2);
        bottom = Math.max(bottom, c.y + size.height / 2);
    }
    // Room for a loop above the top nodes and a label under the lowest link.
    const width = Math.ceil(right - left + margin * 2);
    const height = Math.ceil(bottom - top + margin * 2 + 16);
    const shiftY = margin + 16 - top;
    const rtl = options.dir === 'rtl';
    const raw = (c: GraphPoint): GraphPoint => {
        const lx = c.x - left + margin;
        return { x: rtl ? width - lx : lx, y: c.y + shiftY };
    };
    let offX = 0;
    let offY = 0;
    const kept = options.anchor;
    const keptAt = kept === undefined ? undefined : centres[kept.key];
    if (kept !== undefined && keptAt !== undefined && nodes.some((n) => n.key === kept.key)) {
        const at = raw(keptAt);
        offX = kept.x - at.x;
        offY = kept.y - at.y;
    }
    const physical = (c: GraphPoint): GraphPoint => {
        const at = raw(c);
        return { x: at.x + offX, y: at.y + offY };
    };
    const places: GraphPlace[] = nodes.map((node) => {
        const c = physical(centres[node.key]!);
        return {
            key: node.key,
            x: c.x - size.width / 2,
            y: c.y - size.height / 2,
            width: size.width,
            height: size.height,
            cx: c.x,
            cy: c.y,
        };
    });
    const placeOf = new Map(places.map((place) => [place.key, place]));
    const widths = graphLinkWidths(edges);
    // Parallel links: every link between the same two nodes, in edge order.
    const pairOf = (edge: GraphEdge): string =>
        edge.from < edge.to ? `${edge.from}\u0000${edge.to}` : `${edge.to}\u0000${edge.from}`;
    const pairs = new Map<string, GraphEdge[]>();
    for (const edge of edges) {
        if (!placeOf.has(edge.from) || !placeOf.has(edge.to)) continue;
        const list = pairs.get(pairOf(edge)) ?? [];
        list.push(edge);
        pairs.set(pairOf(edge), list);
    }
    const half = { width: size.width / 2, height: size.height / 2 };
    const links: GraphLinkDrawing[] = [];
    for (const edge of edges) {
        const a = placeOf.get(edge.from);
        const b = placeOf.get(edge.to);
        if (a === undefined || b === undefined) continue;
        const width = widths.get(edge.key) ?? 1.5;
        if (a === b) {
            // A loop: a small arc above the node, from its top a third in to a third from the end.
            const y = a.y;
            const x1 = a.x + a.width / 3;
            const x2 = a.x + (a.width * 2) / 3;
            const d = `M${fixed2(x1)} ${fixed2(y)}C${fixed2(x1 - 8)} ${fixed2(y - 28)} ${fixed2(x2 + 8)} ${fixed2(y - 28)} ${fixed2(x2)} ${fixed2(y)}`;
            const arrowTip =
                edge.directed === true
                    ? tipAt({ x: x2, y }, { x: x2 + 4, y: y - 12 }, a.width / 3 + 28)
                    : null;
            links.push({
                key: edge.key,
                from: edge.from,
                to: edge.to,
                d,
                arrow: arrowTip === null ? null : graphArrowPath(arrowTip, width),
                arrowTip,
                width,
                labelAt: { x: a.cx, y: y - 24 },
            });
            continue;
        }
        const list = pairs.get(pairOf(edge))!;
        const at = list.indexOf(edge);
        // The bow: 0 for a lone link, then ±24px apart, signed by the pair's own order.
        const bow = (at - (list.length - 1) / 2) * 24 * (edge.from < edge.to ? 1 : -1);
        const p = { x: a.cx, y: a.cy };
        const q = { x: b.cx, y: b.cy };
        const ex = q.x - p.x;
        const ey = q.y - p.y;
        const len = Math.sqrt(ex * ex + ey * ey) || 1;
        // The control point, twice the bow off the middle, so the curve's apex is the bow.
        const c = {
            x: (p.x + q.x) / 2 - (ey / len) * bow * 2,
            y: (p.y + q.y) / 2 + (ex / len) * bow * 2,
        };
        const start = exitPoint(p, bow === 0 ? q : c, half);
        const end = exitPoint(q, bow === 0 ? p : c, half);
        const d =
            bow === 0
                ? `M${fixed2(start.x)} ${fixed2(start.y)}L${fixed2(end.x)} ${fixed2(end.y)}`
                : `M${fixed2(start.x)} ${fixed2(start.y)}Q${fixed2(c.x)} ${fixed2(c.y)} ${fixed2(end.x)} ${fixed2(end.y)}`;
        const labelAt =
            bow === 0
                ? { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }
                : {
                      x: 0.25 * start.x + 0.5 * c.x + 0.25 * end.x,
                      y: 0.25 * start.y + 0.5 * c.y + 0.25 * end.y,
                  };
        const arrowTip =
            edge.directed === true
                ? tipAt(end, bow === 0 ? start : c, Math.hypot(end.x - start.x, end.y - start.y))
                : null;
        links.push({
            key: edge.key,
            from: edge.from,
            to: edge.to,
            d,
            arrow: arrowTip === null ? null : graphArrowPath(arrowTip, width),
            arrowTip,
            width,
            labelAt: { x: Math.round(labelAt.x * 100) / 100, y: Math.round(labelAt.y * 100) / 100 },
        });
    }
    return { places, links, width: Math.ceil(width + offX), height: Math.ceil(height + offY) };
}

/** The graph as drawn: `graphDraw` over `graphCentres`, for a caller that needs both at once. */
export function graphLayout(
    nodes: readonly GraphNode[],
    edges: readonly GraphEdge[],
    options: GraphDrawOptions = {},
): GraphLayoutResult {
    return graphDraw(nodes, edges, graphCentres(nodes, edges, options), options);
}

/**
 * The zoom that fits every place, or the places of `keys`, into `box` with `margin` round them (held
 * between the bounds, never above 1), and the scroll offsets that centre them there.
 */
export function graphFit(
    places: readonly Pick<GraphPlace, 'key' | 'x' | 'y' | 'width' | 'height'>[],
    box: { width: number; height: number },
    keys?: readonly string[],
    margin = TREE_DIAGRAM_MARGIN,
): { zoom: number; x: number; y: number } {
    const wanted = keys === undefined ? null : new Set(keys);
    const chosen = wanted === null ? places : places.filter((place) => wanted.has(place.key));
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
    let zoom = Math.min(
        box.width / (right - left + margin * 2),
        box.height / (bottom - top + margin * 2),
        1,
    );
    // Floored before it is held, so a fit never rounds up past the box.
    zoom = Math.max(TREE_DIAGRAM_ZOOM_MIN, treeDiagramClampZoom(Math.floor(zoom * 100) / 100));
    return {
        zoom,
        x: Math.max(0, Math.round(((left + right) / 2) * zoom - box.width / 2)),
        y: Math.max(0, Math.round(((top + bottom) / 2) * zoom - box.height / 2)),
    };
}

// ---- Walking the graph --------------------------------------------------------------------------

/** The keys of the nodes linked to `key`, each once, in edge order. */
export function graphNeighbours(
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
    key: string,
): string[] {
    const out: string[] = [];
    for (const edge of edges) {
        const other = edge.from === key ? edge.to : edge.to === key ? edge.from : null;
        if (other !== null && other !== key && !out.includes(other)) out.push(other);
    }
    return out;
}

/**
 * Every node's neighbours, built once per drawn graph: the keys linked to it, each once, in edge
 * order, a link to itself left out, so `graphNeighbours` for every node costs one walk of the edges.
 */
export function graphAdjacency(
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
): Map<string, string[]> {
    const near = new Map<string, Set<string>>();
    const add = (a: string, b: string): void => {
        let set = near.get(a);
        if (set === undefined) {
            set = new Set();
            near.set(a, set);
        }
        set.add(b);
    };
    for (const edge of edges) {
        if (edge.from === edge.to) continue;
        add(edge.from, edge.to);
        add(edge.to, edge.from);
    }
    const out = new Map<string, string[]>();
    for (const [key, set] of near) out.set(key, [...set]);
    return out;
}

/** A path: its nodes from end to end and the edges between them. */
export interface GraphPathResult {
    nodes: string[];
    edges: string[];
}

/**
 * The fewest-links path from `from` to `to` (`by: 'links'`, the default), or the lightest
 * (`by: 'weight'`, Dijkstra over each edge's weight, one where none is given, a negative one read as
 * zero), or `null` when there is none. A directed edge is walked from `from` to `to` only, every
 * other edge both ways; of two equal paths the one through the earlier edges wins.
 */
export function graphPath(
    edges: readonly Pick<GraphEdge, 'key' | 'from' | 'to' | 'weight' | 'directed'>[],
    from: string,
    to: string,
    by: 'links' | 'weight' = 'links',
): GraphPathResult | null {
    if (from === to) return { nodes: [from], edges: [] };
    const out = new Map<string, { to: string; edge: string; cost: number }[]>();
    const add = (a: string, b: string, edge: string, cost: number): void => {
        const list = out.get(a) ?? [];
        list.push({ to: b, edge, cost });
        out.set(a, list);
    };
    for (const edge of edges) {
        if (edge.from === edge.to) continue;
        const cost = by === 'weight' ? Math.max(0, edge.weight ?? 1) : 1;
        add(edge.from, edge.to, edge.key, cost);
        if (edge.directed !== true) add(edge.to, edge.from, edge.key, cost);
    }
    const best = new Map<string, number>([[from, 0]]);
    const back = new Map<string, { node: string; edge: string }>();
    const done = new Set<string>();
    const open: string[] = [from];
    while (open.length > 0) {
        // The nearest open node; the earliest reached of two equal ones.
        let pick = 0;
        for (let i = 1; i < open.length; i += 1) {
            if (best.get(open[i]!)! < best.get(open[pick]!)!) pick = i;
        }
        const node = open.splice(pick, 1)[0]!;
        if (done.has(node)) continue;
        done.add(node);
        if (node === to) break;
        for (const step of out.get(node) ?? []) {
            if (done.has(step.to)) continue;
            const cost = best.get(node)! + step.cost;
            const known = best.get(step.to);
            if (known === undefined || cost < known) {
                best.set(step.to, cost);
                back.set(step.to, { node, edge: step.edge });
                if (!open.includes(step.to)) open.push(step.to);
            }
        }
    }
    if (!done.has(to)) return null;
    const nodes = [to];
    const used: string[] = [];
    let at = to;
    while (at !== from) {
        const step = back.get(at)!;
        used.unshift(step.edge);
        nodes.unshift(step.node);
        at = step.node;
    }
    return { nodes, edges: used };
}

/** A direction on the drawn plane, logical: `end` is toward the inline end. */
export type GraphDirection = 'start' | 'end' | 'up' | 'down';

/** The logical direction an arrow key moves in, in the page's reading direction. */
export function graphArrowDirection(
    key: string,
    dir: 'ltr' | 'rtl' = 'ltr',
): GraphDirection | null {
    if (key === 'ArrowUp') return 'up';
    if (key === 'ArrowDown') return 'down';
    if (key === 'ArrowRight') return dir === 'rtl' ? 'start' : 'end';
    if (key === 'ArrowLeft') return dir === 'rtl' ? 'end' : 'start';
    return null;
}

/**
 * The node nearest to `from` whose centre lies within 45° of `direction` (the edge of the cone
 * included), or `undefined` when none does: the arrow clamps. Nearer wins; of two as near, the one
 * nearer the direction's own line, then the earlier in `centres`.
 */
export function graphNearest(
    centres: readonly { key: string; x: number; y: number }[],
    from: string,
    direction: GraphDirection,
): string | undefined {
    const origin = centres.find((c) => c.key === from);
    if (origin === undefined) return undefined;
    let best: { key: string; distance: number; off: number } | undefined;
    for (const c of centres) {
        if (c.key === from) continue;
        const dx = c.x - origin.x;
        const dy = c.y - origin.y;
        const along =
            direction === 'end'
                ? dx
                : direction === 'start'
                  ? -dx
                  : direction === 'down'
                    ? dy
                    : -dy;
        const off = direction === 'end' || direction === 'start' ? Math.abs(dy) : Math.abs(dx);
        if (along <= 0 || off > along) continue;
        const distance = dx * dx + dy * dy;
        if (
            best === undefined ||
            distance < best.distance ||
            (distance === best.distance && off < best.off)
        )
            best = { key: c.key, distance, off };
    }
    return best?.key;
}

/**
 * The keys in reading order: by row from the top, then from the inline start. Centres within
 * `tolerance` of the row's first one (half a pill's height, 16) share its row, so a node 3px lower
 * than its neighbour is still read after it.
 */
export function graphReadingOrder(
    centres: readonly { key: string; x: number; y: number }[],
    tolerance = GRAPH_NODE.height / 2,
): string[] {
    const byTop = centres.map((c, i) => ({ c, i })).sort((a, b) => a.c.y - b.c.y || a.i - b.i);
    const rows: { c: { key: string; x: number; y: number }; i: number }[][] = [];
    let rowTop = -Infinity;
    for (const item of byTop) {
        if (rows.length === 0 || item.c.y - rowTop > tolerance) {
            rows.push([]);
            rowTop = item.c.y;
        }
        rows[rows.length - 1]!.push(item);
    }
    return rows.flatMap((row) =>
        row.sort((a, b) => a.c.x - b.c.x || a.i - b.i).map(({ c }) => c.key),
    );
}

// ---- The filter and the groups -------------------------------------------------------------------

/** The groups in the order their first node gives them. */
export function graphGroups(nodes: readonly Pick<GraphNode, 'group'>[]): string[] {
    const out: string[] = [];
    for (const node of nodes) {
        if (node.group !== undefined && node.group !== '' && !out.includes(node.group))
            out.push(node.group);
    }
    return out;
}

/** A group's series role (`--series-1` … `--series-5`), or `null` past the fifth: "Other". */
export function graphGroupRole(
    groups: readonly string[],
    group: string | undefined,
): string | null {
    if (group === undefined) return null;
    const at = groups.indexOf(group);
    return at < 0 || at >= GRAPH_GROUP_ROLES ? null : `--series-${at + 1}`;
}

/** What the filter shows. */
export interface GraphFilterResult {
    /** The nodes whose name holds the query, in node order. */
    hits: string[];
    /** Every node drawn: all, or the hits and (with `neighbours`) the nodes linked to them. */
    shown: Set<string>;
}

/**
 * The filter: the nodes whose label holds `query` (ignoring case) and, with `neighbours`, every node
 * linked to one, less the nodes of `hiddenGroups`. A query of only spaces shows everything. With
 * `around`, the key-based mode "Show its neighbours" sets, the query is not read: the node `around`
 * names and the nodes linked to it are shown, and `around` is the one hit. The node `around` names
 * stays shown while its own group is hidden, because it is the node that was asked for; a node
 * linked to it in a hidden group is not shown.
 */
export function graphFilter(
    nodes: readonly Pick<GraphNode, 'key' | 'label' | 'group'>[],
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
    query: string,
    options: {
        neighbours?: boolean;
        hiddenGroups?: readonly string[];
        around?: string | null;
    } = {},
): GraphFilterResult {
    const hidden = new Set(options.hiddenGroups ?? []);
    const allowed = nodes.filter((node) => node.group === undefined || !hidden.has(node.group));
    const allowedKeys = new Set(allowed.map((node) => node.key));
    const around = options.around ?? null;
    if (around !== null && nodes.some((node) => node.key === around)) {
        const shown = new Set<string>([around]);
        for (const edge of edges) {
            if (edge.from === around && allowedKeys.has(edge.to)) shown.add(edge.to);
            if (edge.to === around && allowedKeys.has(edge.from)) shown.add(edge.from);
        }
        return { hits: [around], shown };
    }
    const wanted = query.trim().toLocaleLowerCase();
    if (wanted === '') return { hits: [], shown: allowedKeys };
    const hits = allowed
        .filter((node) => node.label.toLocaleLowerCase().includes(wanted))
        .map((node) => node.key);
    const shown = new Set(hits);
    if (options.neighbours !== false) {
        const hitSet = new Set(hits);
        for (const edge of edges) {
            if (hitSet.has(edge.from) && allowedKeys.has(edge.to)) shown.add(edge.to);
            if (hitSet.has(edge.to) && allowedKeys.has(edge.from)) shown.add(edge.from);
        }
    }
    return { hits, shown };
}
