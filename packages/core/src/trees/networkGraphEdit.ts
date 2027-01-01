/**
 * The network graph's edits (stage 25, N-9): one function that applies an edit to a
 * `GraphDocument` and says what it changed as a `GraphChange`, the undo history (stage 24's W-14 A,
 * 50 changes), a carry's step, and the stored point under a point of the drawn canvas. Pure, so a
 * suite pins every shape and both packages write the same object.
 *
 * THE OBJECT. Every edit returns a new document and leaves the one given alone; every key the graph
 * does not know (on the document, a node, an edge or a position) is kept where it was found. The
 * first change writes `positions`: every drawn node without a usable stored position gets the centre
 * it is drawn at under `free` (`centres`), so nothing moves when the document comes back.
 */
import {
    graphDrawn,
    graphUsablePositions,
    type GraphChange,
    type GraphDirection,
    type GraphDocument,
    type GraphEdge,
    type GraphLayoutResult,
    type GraphNode,
    type GraphPoint,
    type GraphPosition,
} from './networkGraph';

/** What the graph asks of the document; `applyGraphEdit` turns it into a `GraphChange`. */
export type GraphEdit =
    /** Moves a node's centre to `x` and `y` and pins it there. */
    | { kind: 'move'; key: string; x: number; y: number }
    /** Adds `node`, stored (not pinned) at `at`. */
    | { kind: 'add'; node: GraphNode; at: GraphPoint }
    /** Removes a node with every link that touches it. */
    | { kind: 'remove'; key: string }
    /** Links two nodes: a new edge, keyed `key` or the first free `link-<n>`. */
    | { kind: 'link'; from: string; to: string; key?: string }
    /** Removes a link by its key. */
    | { kind: 'unlink'; key: string }
    /** Gives a node a new label. */
    | { kind: 'rename'; key: string; label: string }
    /**
     * Pins or unpins a node where it stands: at `at`, its drawn centre, when given (a layout other
     * than `free` draws a node elsewhere than its stored point), else at its stored point.
     */
    | { kind: 'pin'; key: string; pinned: boolean; at?: GraphPoint };

/** A carry's step: 16px, 4px with Shift (N-9 A). */
export const GRAPH_CARRY_STEP = Object.freeze({ step: 16, fine: 4 });

/** The most changes undo goes back (stage 24's W-14 A). */
export const GRAPH_HISTORY_LIMIT = 50;

/** One change undo can take back: the document before it, and what it changed. */
export interface GraphHistoryEntry {
    doc: GraphDocument;
    change: GraphChange;
}

/** The graph's own undo history. */
export interface GraphHistory {
    past: GraphHistoryEntry[];
    future: GraphHistoryEntry[];
}

/** The first key of the form `<prefix>-<n>` that `taken` does not hold, from 1. */
export function graphFreeKey(taken: Iterable<string>, prefix: 'node' | 'link'): string {
    const used = new Set(taken);
    for (let n = 1; ; n += 1) {
        const key = `${prefix}-${n}`;
        if (!used.has(key)) return key;
    }
}

/** Whether two nodes are linked already, in either direction. */
export function graphLinked(
    edges: readonly Pick<GraphEdge, 'from' | 'to'>[],
    a: string,
    b: string,
): boolean {
    return edges.some((e) => (e.from === a && e.to === b) || (e.from === b && e.to === a));
}

/** The positions after the first change: every drawn node's stored position, or its drawn centre. */
function filled(
    doc: GraphDocument,
    centres: Readonly<Record<string, GraphPoint>> | undefined,
): Record<string, GraphPosition> {
    const out: Record<string, GraphPosition> = { ...(doc.positions ?? {}) };
    if (centres === undefined) return out;
    const usable = graphUsablePositions(doc.positions);
    for (const node of graphDrawn(doc).nodes) {
        if (usable[node.key] !== undefined) continue;
        const at = centres[node.key];
        if (at !== undefined) out[node.key] = { ...out[node.key], x: at.x, y: at.y };
    }
    return out;
}

/**
 * The document after `edit`, and the change it made; `null` for an edit that changes nothing: a
 * node or a link that is not there, a move to where a pinned node stands, a label it has, a pin it
 * has, a link from a node to itself or between two nodes linked already, an add whose key is taken.
 * `centres` are the drawn centres under `free`, written for every node without a stored position.
 */
export function applyGraphEdit(
    doc: GraphDocument,
    edit: GraphEdit,
    centres?: Readonly<Record<string, GraphPoint>>,
): { doc: GraphDocument; change: GraphChange } | null {
    const drawn = graphDrawn(doc);
    const has = (key: string) => drawn.nodes.some((node) => node.key === key);
    switch (edit.kind) {
        case 'move': {
            if (!has(edit.key) || !Number.isFinite(edit.x) || !Number.isFinite(edit.y)) return null;
            const was = graphUsablePositions(doc.positions)[edit.key];
            if (was !== undefined && was.x === edit.x && was.y === edit.y && was.pinned === true)
                return null;
            const positions = filled(doc, centres);
            positions[edit.key] = { ...positions[edit.key], x: edit.x, y: edit.y, pinned: true };
            return { doc: { ...doc, positions }, change: { kind: 'move', keys: [edit.key] } };
        }
        case 'add': {
            const key = edit.node.key;
            if (doc.nodes.some((node) => node.key === key)) return null;
            const positions = filled(doc, centres);
            positions[key] = { x: edit.at.x, y: edit.at.y };
            return {
                doc: { ...doc, nodes: [...doc.nodes, edit.node], positions },
                change: { kind: 'add', keys: [key] },
            };
        }
        case 'remove': {
            if (!has(edit.key)) return null;
            const gone = doc.edges.filter((e) => e.from === edit.key || e.to === edit.key);
            const positions = filled(doc, centres);
            delete positions[edit.key];
            return {
                doc: {
                    ...doc,
                    nodes: doc.nodes.filter((node) => node.key !== edit.key),
                    edges: doc.edges.filter((e) => e.from !== edit.key && e.to !== edit.key),
                    positions,
                },
                change: { kind: 'remove', keys: [edit.key, ...gone.map((e) => e.key)] },
            };
        }
        case 'link': {
            if (edit.from === edit.to || !has(edit.from) || !has(edit.to)) return null;
            if (graphLinked(drawn.edges, edit.from, edit.to)) return null;
            const taken = doc.edges.map((e) => e.key);
            if (edit.key !== undefined && taken.includes(edit.key)) return null;
            const key = edit.key ?? graphFreeKey(taken, 'link');
            return {
                doc: {
                    ...doc,
                    edges: [...doc.edges, { key, from: edit.from, to: edit.to }],
                    positions: filled(doc, centres),
                },
                change: { kind: 'link', keys: [key] },
            };
        }
        case 'unlink': {
            if (!drawn.edges.some((e) => e.key === edit.key)) return null;
            return {
                doc: {
                    ...doc,
                    edges: doc.edges.filter((e) => e.key !== edit.key),
                    positions: filled(doc, centres),
                },
                change: { kind: 'unlink', keys: [edit.key] },
            };
        }
        case 'rename': {
            const node = drawn.nodes.find((n) => n.key === edit.key);
            if (node === undefined || node.label === edit.label) return null;
            return {
                doc: {
                    ...doc,
                    nodes: doc.nodes.map((n) => (n === node ? { ...n, label: edit.label } : n)),
                    positions: filled(doc, centres),
                },
                change: { kind: 'rename', keys: [edit.key] },
            };
        }
        case 'pin': {
            if (!has(edit.key)) return null;
            const positions = filled(doc, centres);
            const stored = positions[edit.key];
            if (stored === undefined || (stored.pinned === true) === edit.pinned) return null;
            const at =
                edit.at !== undefined && Number.isFinite(edit.at.x) && Number.isFinite(edit.at.y)
                    ? edit.at
                    : stored;
            const next: GraphPosition = { ...stored, x: at.x, y: at.y };
            if (edit.pinned) next.pinned = true;
            else delete next.pinned;
            positions[edit.key] = next;
            return { doc: { ...doc, positions }, change: { kind: 'pin', keys: [edit.key] } };
        }
    }
}

/** An empty history. */
export function emptyGraphHistory(): GraphHistory {
    return { past: [], future: [] };
}

/**
 * The history after a change: it remembers the document before it (at most `limit`) and clears
 * what redo had. A `view` or `layout` change is not remembered.
 */
export function graphHistoryRecord(
    history: GraphHistory,
    before: GraphDocument,
    change: GraphChange,
    limit = GRAPH_HISTORY_LIMIT,
): GraphHistory {
    if (change.kind === 'view' || change.kind === 'layout') return history;
    return { past: [...history.past, { doc: before, change }].slice(-limit), future: [] };
}

/** What taking `change` back changes: an add becomes a remove, a link an unlink, and so on. */
export function graphInverseChange(change: GraphChange): GraphChange {
    switch (change.kind) {
        case 'add':
            return { kind: 'remove', keys: [...change.keys] };
        case 'remove':
            return { kind: 'add', keys: [...change.keys] };
        case 'link':
            return { kind: 'unlink', keys: [...change.keys] };
        case 'unlink':
            return { kind: 'link', keys: [...change.keys] };
        case 'view':
            return { kind: 'view', keys: [] };
        default:
            return { kind: change.kind, keys: [...change.keys] };
    }
}

/** Carries the current view onto a document undo or redo brings back. */
function keepView(doc: GraphDocument, current: GraphDocument): GraphDocument {
    const out = { ...doc };
    if (current.view === undefined) delete out.view;
    else out.view = current.view;
    return out;
}

/**
 * Undo: the document before the last change, with the current view, and the change that takes it
 * back (`graphInverseChange`); `null` with nothing to undo.
 */
export function graphUndo(
    history: GraphHistory,
    current: GraphDocument,
): { history: GraphHistory; doc: GraphDocument; change: GraphChange } | null {
    const last = history.past[history.past.length - 1];
    if (last === undefined) return null;
    return {
        history: {
            past: history.past.slice(0, -1),
            future: [{ doc: current, change: last.change }, ...history.future],
        },
        doc: keepView(last.doc, current),
        change: graphInverseChange(last.change),
    };
}

/** Redo: the document the last undo took back, and the change it makes again; `null` with none. */
export function graphRedo(
    history: GraphHistory,
    current: GraphDocument,
): { history: GraphHistory; doc: GraphDocument; change: GraphChange } | null {
    const next = history.future[0];
    if (next === undefined) return null;
    return {
        history: {
            past: [...history.past, { doc: current, change: next.change }],
            future: history.future.slice(1),
        },
        doc: keepView(next.doc, current),
        change: { kind: next.change.kind, keys: [...next.change.keys] } as GraphChange,
    };
}

/**
 * A carried node's centre after one arrow: `GRAPH_CARRY_STEP.step` that way, `fine` with Shift, in
 * stored coordinates (`start` and `end` are the reading direction's, as `graphArrowDirection` says).
 */
export function graphCarryStep(
    at: GraphPoint,
    direction: GraphDirection,
    fine = false,
): GraphPoint {
    const by = fine ? GRAPH_CARRY_STEP.fine : GRAPH_CARRY_STEP.step;
    if (direction === 'end') return { x: at.x + by, y: at.y };
    if (direction === 'start') return { x: at.x - by, y: at.y };
    if (direction === 'down') return { x: at.x, y: at.y + by };
    return { x: at.x, y: at.y - by };
}

/**
 * The stored point under a physical point of the drawn canvas at zoom 1 (from its left and top),
 * read off the drawing's first node: the inverse of `graphDraw`'s shift and mirror.
 */
export function graphStoredPoint(
    drawing: Pick<GraphLayoutResult, 'places' | 'width'>,
    centres: Readonly<Record<string, GraphPoint>>,
    point: GraphPoint,
    dir: 'ltr' | 'rtl' = 'ltr',
): GraphPoint {
    const logical = (x: number) => (dir === 'rtl' ? drawing.width - x : x);
    const first = drawing.places.find((place) => centres[place.key] !== undefined);
    if (first === undefined) return { x: Math.round(logical(point.x)), y: Math.round(point.y) };
    const centre = centres[first.key]!;
    return {
        x: Math.round(logical(point.x) - logical(first.cx) + centre.x),
        y: Math.round(point.y - first.cy + centre.y),
    };
}
