import { foldOther, type ChartMarkAction, type ChartMarkKeyEvent } from './chartMarks';

/**
 * A sankey's layout, framework-free and deterministic, so a server and a client draw the same marks
 * (stage 25, K). Nodes stand in columns by their longest path from a source, each as tall as its
 * flow; the order in a column lowers the crossings by barycentres; the links are bands of cubic
 * curves. Figures are in the drawing's own units, left to right: a right-to-left chart mirrors the
 * drawing, never these figures.
 */

/** The width a sankey is laid out at before its box is measured, and on a server. */
export const SANKEY_CHART_WIDTH = 640;
/** The height of a sankey's drawing, when the caller names none. */
export const SANKEY_CHART_HEIGHT = 280;
/** The width of a node's bar. */
export const SANKEY_NODE_WIDTH = 10;
/** The room between two nodes of one column, which a crowded column narrows. */
export const SANKEY_NODE_GAP = 10;
/** The least room between two nodes of a crowded column. */
export const SANKEY_NODE_GAP_MIN = 2;
/** The focus ring's middle, past a bar's edge: the 1px gap and half of the 2px ring. */
export const SANKEY_RING_OFFSET = 2;
/** The fewest units a node with flow is drawn tall, so the smallest still takes a ring. */
export const SANKEY_NODE_MIN = 2;
/** The least side of a node's hit area, a pointer's target (stage 25, X-12: 24px square). */
export const SANKEY_HIT_MIN = 24;
/** The colour key of every node that names no group: they share one colour (X-2 A). */
export const SANKEY_UNGROUPED = '\u0000ungrouped';

/** A node as the caller gives it. */
export interface SankeyNodeInput {
    id: string;
    group?: string;
}

/** A link as the caller gives it. */
export interface SankeyLinkInput {
    from: string;
    to: string;
    value: number;
}

/** A group as the caller gives it. */
export interface SankeyGroupInput {
    id: string;
}

/** The colour of a node: a series role by its number, or the hatched "Other". */
export type SankeyColour = { series: number } | 'other';

/** One node as laid out. */
export interface SankeyLayoutNode<N> {
    /** The caller's node. */
    node: N;
    /** Its column, 0 for a source; its order in that column, from the top. */
    column: number;
    order: number;
    /** Its bar, in the drawing's units. */
    x: number;
    y: number;
    height: number;
    /** What flows in and out of it, and the larger of the two, which sets its height. */
    in: number;
    out: number;
    value: number;
    /** The links into and out of it, as places in `links`, from the top of the bar. */
    incoming: number[];
    outgoing: number[];
    /** The group its colour stands for: the node's `group`, or `SANKEY_UNGROUPED` without one. */
    colourKey: string;
    colour: SankeyColour;
    /**
     * Its hit area, a pointer's target round the bar: `SANKEY_HIT_MIN` wide and tall where it has
     * room, but cut halfway to the nodes above and below it, so two never overlap: less if crowded.
     */
    hit: { x: number; y: number; width: number; height: number };
}

/** One link as laid out. */
export interface SankeyLayoutLink<L> {
    /** The caller's link. */
    link: L;
    /** Its ends, as places in `nodes`. */
    source: number;
    target: number;
    value: number;
    /** The band's thickness, and its top at each end. */
    width: number;
    sourceY: number;
    targetY: number;
    /** The band: two cubic curves closed by its ends. */
    path: string;
}

/** A sankey's layout. */
export interface SankeyLayout<N, L> {
    /** The nodes that carry a flow, in the caller's order. */
    nodes: SankeyLayoutNode<N>[];
    /** The links drawn, in the caller's order. */
    links: SankeyLayoutLink<L>[];
    /** The nodes of each column, as places in `nodes`, from the top. */
    columns: number[][];
    /** The links left out because they would close a loop, a link to its own node among them. */
    loops: L[];
    /** The links left out because their value is 0 or under or not a number, or an end is unknown. */
    left: L[];
    /** The colour keys that keep a series colour, in the order they take one; the rest are "Other". */
    colourKeys: string[];
    /**
     * The width the layout was made for, and its height: the height asked for, or more where a
     * crowded column cannot stand in it even at the least gap and the least bar, so that no node
     * ever leaves the drawing.
     */
    width: number;
    height: number;
}

/** What the layout is made for. */
export interface SankeyLayoutOptions {
    width?: number;
    height?: number;
    /** The groups in the order they take a colour; a group no node names takes none. */
    groups?: readonly SankeyGroupInput[];
    /** The most colours, "Other" counted, as `foldOther` reads it; 6 when not given. */
    maxCategories?: number;
}

/** A figure to two decimals, so a path reads the same wherever it is drawn. */
const n = (value: number): string => String(Math.round(value * 100) / 100);

const SWEEPS = 4;

/**
 * The sankey of `nodes` and `links`, laid out for `width` by `height`.
 *
 * A link is drawn when both its ends are known nodes and its value is a finite number above 0;
 * otherwise it is in `left`. Links are taken in the caller's order, and one that would close a loop
 * (a link to its own node, or to a node that already reaches its source) is in `loops`. A node no
 * drawn link touches is left out. A node's column is its longest path from a source, so every
 * column but the first holds a node a link reaches from the one before. Its height is the larger of
 * its flow in and out, scaled so the fullest column fills `height` with `SANKEY_NODE_GAP` between
 * nodes, and never under `SANKEY_NODE_MIN`, whose bars are taken from the room before the rest is
 * scaled. A column too crowded for that gap narrows it, down to `SANKEY_NODE_GAP_MIN`, and one too
 * crowded even then makes the drawing taller (the layout's `height`), so no node leaves it. The
 * columns stand from the top and are spread over `width`. In each column the nodes start in the caller's order and are sorted by the barycentre of
 * their neighbours, forwards and then backwards, a few times; an order is kept only when it crosses
 * fewer links, weighted by their values, so the caller's order stands where nothing does better. Two
 * links cross where they swap places over the columns both span, so a link that skips a column is
 * counted too. A
 * node's links leave and arrive in the order of the nodes at their other end, so a node's own
 * bands never cross.
 *
 * A node's colour is its group's, and every node that names no group shares one key
 * (`SANKEY_UNGROUPED`), so a chart without groups is drawn in the first series colour: the colour
 * keys in the order `groups` names them, then the rest in the order their nodes come, folded by
 * `foldOther` by their flow, so at most five keep a series colour and the rest are "Other".
 */
export function sankeyLayout<N extends SankeyNodeInput, L extends SankeyLinkInput>(
    nodes: readonly N[],
    links: readonly L[],
    options: SankeyLayoutOptions = {},
): SankeyLayout<N, L> {
    const width = options.width ?? SANKEY_CHART_WIDTH;
    const height = options.height ?? SANKEY_CHART_HEIGHT;
    const byId = new Map<string, number>();
    nodes.forEach((node, index) => {
        if (!byId.has(node.id)) byId.set(node.id, index);
    });

    // The links taken, in the caller's order, and those left out.
    const left: L[] = [];
    const loops: L[] = [];
    const taken: Array<{ link: L; source: number; target: number }> = [];
    const next = new Map<number, number[]>();
    const reaches = (from: number, to: number): boolean => {
        const seen = new Set<number>();
        const stack = [from];
        while (stack.length > 0) {
            const at = stack.pop()!;
            if (at === to) return true;
            if (seen.has(at)) continue;
            seen.add(at);
            for (const after of next.get(at) ?? []) stack.push(after);
        }
        return false;
    };
    for (const link of links) {
        const source = byId.get(link.from);
        const target = byId.get(link.to);
        if (
            source === undefined ||
            target === undefined ||
            !Number.isFinite(link.value) ||
            link.value <= 0
        ) {
            left.push(link);
            continue;
        }
        if (source === target || reaches(target, source)) {
            loops.push(link);
            continue;
        }
        taken.push({ link, source, target });
        next.set(source, [...(next.get(source) ?? []), target]);
    }

    // The nodes drawn: those a link touches, in the caller's order.
    const drawnIndex = new Map<number, number>();
    nodes.forEach((_, index) => {
        if (taken.some((t) => t.source === index || t.target === index)) {
            drawnIndex.set(index, drawnIndex.size);
        }
    });
    const drawn = [...drawnIndex.keys()];
    const count = drawn.length;
    const sourceOf = taken.map((t) => drawnIndex.get(t.source)!);
    const targetOf = taken.map((t) => drawnIndex.get(t.target)!);
    const flowIn = new Array<number>(count).fill(0);
    const flowOut = new Array<number>(count).fill(0);
    taken.forEach((t, index) => {
        flowOut[sourceOf[index]!]! += t.link.value;
        flowIn[targetOf[index]!]! += t.link.value;
    });

    // Columns by the longest path from a source; the graph has no loop left, so this settles.
    const column = new Array<number>(count).fill(0);
    for (let pass = 0; pass < count; pass += 1) {
        let moved = false;
        taken.forEach((_, index) => {
            const want = column[sourceOf[index]!]! + 1;
            if (column[targetOf[index]!]! < want) {
                column[targetOf[index]!] = want;
                moved = true;
            }
        });
        if (!moved) break;
    }
    const columnCount = count === 0 ? 0 : Math.max(...column) + 1;
    let columns: number[][] = Array.from({ length: columnCount }, () => []);
    for (let index = 0; index < count; index += 1) columns[column[index]!]!.push(index);

    // The order in each column: barycentre sweeps, keeping only an order that crosses less.
    const placeOf = (cols: number[][]): number[] => {
        const place = new Array<number>(count).fill(0);
        for (const col of cols) {
            col.forEach((node, order) => {
                place[node] = (order + 0.5) / col.length;
            });
        }
        return place;
    };
    const crossings = (cols: number[][]): number => {
        const place = placeOf(cols);
        let sum = 0;
        // A link's place at column `at`, along the straight line between its ends.
        const at = (link: number, col: number): number => {
            const from = column[sourceOf[link]!]!;
            const to = column[targetOf[link]!]!;
            const start = place[sourceOf[link]!]!;
            return start + ((place[targetOf[link]!]! - start) * (col - from)) / (to - from);
        };
        for (let a = 0; a < taken.length; a += 1) {
            for (let b = a + 1; b < taken.length; b += 1) {
                const from = Math.max(column[sourceOf[a]!]!, column[sourceOf[b]!]!);
                const to = Math.min(column[targetOf[a]!]!, column[targetOf[b]!]!);
                if (from >= to) continue;
                const top = at(a, from) - at(b, from);
                const bottom = at(a, to) - at(b, to);
                if (top * bottom < 0) sum += taken[a]!.link.value * taken[b]!.link.value;
            }
        }
        return sum;
    };
    const sweep = (cols: number[][], forward: boolean): number[][] => {
        const out = cols.map((col) => [...col]);
        const order = forward
            ? out.map((_, index) => index)
            : out.map((_, index) => out.length - 1 - index);
        for (const at of order) {
            const place = placeOf(out);
            const centre = new Map<number, number>();
            for (const node of out[at]!) {
                let weight = 0;
                let sum = 0;
                taken.forEach((t, index) => {
                    const near = forward
                        ? targetOf[index] === node
                            ? sourceOf[index]!
                            : -1
                        : sourceOf[index] === node
                          ? targetOf[index]!
                          : -1;
                    if (near < 0) return;
                    weight += t.link.value;
                    sum += place[near]! * t.link.value;
                });
                centre.set(node, weight > 0 ? sum / weight : place[node]!);
            }
            out[at] = out[at]!.map((node, index) => ({ node, index }))
                .sort((a, b) => centre.get(a.node)! - centre.get(b.node)! || a.index - b.index)
                .map((entry) => entry.node);
        }
        return out;
    };
    let best = crossings(columns);
    for (let round = 0; round < SWEEPS && best > 0; round += 1) {
        for (const forward of [true, false]) {
            const tried = sweep(columns, forward);
            const score = crossings(tried);
            if (score < best) {
                best = score;
                columns = tried;
            }
        }
    }

    // Heights, scaled so the fullest column fills the drawing. A crowded column narrows its gap,
    // and one that cannot stand in the drawing at the least gap and bar makes it taller.
    const value = drawn.map((_, index) => Math.max(flowIn[index]!, flowOut[index]!));
    const least = (col: number[]): number =>
        col.length * SANKEY_NODE_MIN + Math.max(0, col.length - 1) * SANKEY_NODE_GAP_MIN;
    const tallest = columns.reduce((most, col) => Math.max(most, least(col)), 0);
    const drawnHeight = Math.max(height, tallest);
    const gapOf = columns.map((col) =>
        col.length > 1
            ? Math.max(
                  SANKEY_NODE_GAP_MIN,
                  Math.min(
                      SANKEY_NODE_GAP,
                      (drawnHeight - col.length * SANKEY_NODE_MIN) / (col.length - 1),
                  ),
              )
            : 0,
    );
    // The scale a column allows: its bars at the least height are taken from the room first, and
    // the rest is shared by value, until no other bar falls under the least height.
    const columnScale = (col: number[], gap: number): number => {
        const room = drawnHeight - (col.length - 1) * gap;
        let small = new Set<number>();
        for (let pass = 0; pass <= col.length; pass += 1) {
            const rest = col.filter((node) => !small.has(node));
            const sum = rest.reduce((total, node) => total + value[node]!, 0);
            const left = room - small.size * SANKEY_NODE_MIN;
            if (sum <= 0 || left <= 0) return 0;
            const scaled = left / sum;
            const next = new Set(col.filter((node) => value[node]! * scaled < SANKEY_NODE_MIN));
            if (next.size === small.size) return scaled;
            small = next;
        }
        return 0;
    };
    let scale = Infinity;
    columns.forEach((col, at) => {
        if (col.some((node) => value[node]! > 0))
            scale = Math.min(scale, columnScale(col, gapOf[at]!));
    });
    if (!Number.isFinite(scale)) scale = 0;
    const span = columnCount > 1 ? (width - SANKEY_NODE_WIDTH) / (columnCount - 1) : 0;
    const x = new Array<number>(count).fill(0);
    const y = new Array<number>(count).fill(0);
    const tall = new Array<number>(count).fill(0);
    const order = new Array<number>(count).fill(0);
    columns.forEach((col, at) => {
        let top = 0;
        col.forEach((node, place) => {
            order[node] = place;
            x[node] = at * span;
            y[node] = top;
            tall[node] = Math.max(SANKEY_NODE_MIN, value[node]! * scale);
            top += tall[node]! + gapOf[at]!;
        });
    });

    // Each node's hit area: round its bar, SANKEY_HIT_MIN each way where there is room, inside the
    // drawing and cut halfway to its neighbours in the column, so a crowded one is smaller.
    const hit = drawn.map(() => ({ x: 0, y: 0, width: 0, height: 0 }));
    const hitWidth = Math.min(width, Math.max(SANKEY_HIT_MIN, SANKEY_NODE_WIDTH));
    columns.forEach((col) => {
        col.forEach((node, place) => {
            const middleX = x[node]! + SANKEY_NODE_WIDTH / 2;
            const left = Math.min(Math.max(0, middleX - hitWidth / 2), width - hitWidth);
            const above =
                place > 0 ? (y[col[place - 1]!]! + tall[col[place - 1]!]! + y[node]!) / 2 : 0;
            const below =
                place < col.length - 1
                    ? (y[node]! + tall[node]! + y[col[place + 1]!]!) / 2
                    : drawnHeight;
            const want = Math.max(SANKEY_HIT_MIN, tall[node]!);
            const middleY = y[node]! + tall[node]! / 2;
            const size = Math.min(want, below - above);
            const top = Math.min(Math.max(above, middleY - size / 2), below - size);
            hit[node] = { x: left, y: top, width: hitWidth, height: size };
        });
    });

    // Each node's links, from the top of its bar, in the order of the nodes at their other end.
    const centreOf = (node: number): number => y[node]! + tall[node]! / 2;
    const linksOf = (node: number, side: 'in' | 'out'): number[] =>
        taken
            .map((_, index) => index)
            .filter((index) => (side === 'out' ? sourceOf[index] : targetOf[index]) === node)
            .sort((a, b) => {
                const far = side === 'out' ? targetOf : sourceOf;
                return centreOf(far[a]!) - centreOf(far[b]!) || a - b;
            });
    const outgoing = drawn.map((_, node) => linksOf(node, 'out'));
    const incoming = drawn.map((_, node) => linksOf(node, 'in'));
    const linkWidth = taken.map((t) => t.link.value * scale);
    const sourceY = new Array<number>(taken.length).fill(0);
    const targetY = new Array<number>(taken.length).fill(0);
    // A node drawn at its least height spreads its bands over it.
    const fit = (node: number): number =>
        value[node]! * scale > 0 ? Math.max(1, tall[node]! / (value[node]! * scale)) : 1;
    for (let node = 0; node < count; node += 1) {
        let at = y[node]!;
        const stretch = fit(node);
        for (const index of outgoing[node]!) {
            sourceY[index] = at;
            at += linkWidth[index]! * stretch;
        }
        at = y[node]!;
        const stretchIn = stretch;
        for (const index of incoming[node]!) {
            targetY[index] = at;
            at += linkWidth[index]! * stretchIn;
        }
    }

    // Colours: the groups the caller names first, then the rest as their nodes come.
    const keyOf = drawn.map((index) => nodes[index]!.group ?? SANKEY_UNGROUPED);
    const keys: string[] = [];
    for (const group of options.groups ?? []) {
        if (keyOf.includes(group.id) && !keys.includes(group.id)) keys.push(group.id);
    }
    for (const key of keyOf) if (!keys.includes(key)) keys.push(key);
    const flowOfKey = (key: string): number =>
        keyOf.reduce((sum, k, node) => (k === key ? sum + value[node]! : sum), 0);
    const { kept } = foldOther(keys, options.maxCategories ?? 6, flowOfKey);

    const layoutNodes = drawn.map((index, node): SankeyLayoutNode<N> => ({
        node: nodes[index]!,
        column: column[node]!,
        order: order[node]!,
        x: x[node]!,
        y: y[node]!,
        height: tall[node]!,
        in: flowIn[node]!,
        out: flowOut[node]!,
        value: value[node]!,
        incoming: incoming[node]!,
        outgoing: outgoing[node]!,
        colourKey: keyOf[node]!,
        colour: kept.includes(keyOf[node]!) ? { series: kept.indexOf(keyOf[node]!) + 1 } : 'other',
        hit: hit[node]!,
    }));
    const layoutLinks = taken.map((t, index): SankeyLayoutLink<L> => {
        const source = sourceOf[index]!;
        const target = targetOf[index]!;
        const thick = linkWidth[index]! * fit(source);
        const thickIn = linkWidth[index]! * fit(target);
        const x0 = x[source]! + SANKEY_NODE_WIDTH;
        const x1 = x[target]!;
        const middle = (x0 + x1) / 2;
        const y0 = sourceY[index]!;
        const y1 = targetY[index]!;
        const path =
            `M${n(x0)} ${n(y0)}C${n(middle)} ${n(y0)} ${n(middle)} ${n(y1)} ${n(x1)} ${n(y1)}` +
            `V${n(y1 + thickIn)}C${n(middle)} ${n(y1 + thickIn)} ${n(middle)} ${n(y0 + thick)} ` +
            `${n(x0)} ${n(y0 + thick)}Z`;
        return {
            link: t.link,
            source,
            target,
            value: t.link.value,
            width: linkWidth[index]!,
            sourceY: y0,
            targetY: y1,
            path,
        };
    });
    return {
        nodes: layoutNodes,
        links: layoutLinks,
        columns,
        loops,
        left,
        colourKeys: kept,
        width,
        height: drawnHeight,
    };
}

/**
 * What a key does on a sankey, whose nodes stand in columns, clamping on both axes in the drawn
 * plane (stage 25, K-4 A; "Keyboard ends"). `index` is the held node's place in the layout's
 * `nodes`, `-1` for none, and `columns` the layout's columns.
 *
 * ArrowUp and ArrowDown move within the node's column and stay at its ends; ArrowLeft and
 * ArrowRight in the reading direction (`rtl`) move to the node of the column before or after whose
 * middle is nearest the held node's, the upper one on a tie, and stay in the first and the last
 * column; Home and End go to the first and the last node of the column. A key at an end still moves,
 * to the node it is on. Arriving from no node, every move goes to the first node of the first
 * column. Escape lets the held node go, and Enter or Space presses it, once however long it is held
 * (a repeat is `held`). Any key with Alt, Ctrl or Meta is the browser's (`null`), and so is any key
 * with no nodes, Escape with none held and a press with none held.
 */
export function sankeyKeyAction(
    event: ChartMarkKeyEvent,
    index: number,
    layout: Pick<SankeyLayout<SankeyNodeInput, SankeyLinkInput>, 'columns' | 'nodes'>,
    rtl = false,
): ChartMarkAction | null {
    const { columns, nodes } = layout;
    if (nodes.length === 0 || event.altKey || event.ctrlKey || event.metaKey) return null;
    const held = index >= 0 && index < nodes.length ? index : -1;
    const move = (to: number): ChartMarkAction => ({ kind: 'move', index: to });
    const first = columns[0]?.[0] ?? 0;
    const isMove = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(
        event.key,
    );
    if (held === -1 && isMove) return move(first);
    const at = held === -1 ? first : held;
    const col = columns[nodes[at]!.column]!;
    const place = col.indexOf(at);
    const centre = (node: number): number => nodes[node]!.y + nodes[node]!.height / 2;
    switch (event.key) {
        case 'ArrowUp':
            return move(col[Math.max(0, place - 1)]!);
        case 'ArrowDown':
            return move(col[Math.min(col.length - 1, place + 1)]!);
        case 'Home':
            return move(col[0]!);
        case 'End':
            return move(col[col.length - 1]!);
        case 'ArrowLeft':
        case 'ArrowRight': {
            const ahead = event.key === (rtl ? 'ArrowLeft' : 'ArrowRight');
            const toward = columns[nodes[at]!.column + (ahead ? 1 : -1)];
            if (!toward || toward.length === 0) return move(at);
            let nearest = toward[0]!;
            for (const node of toward) {
                if (Math.abs(centre(node) - centre(at)) < Math.abs(centre(nearest) - centre(at))) {
                    nearest = node;
                }
            }
            return move(nearest);
        }
        case 'Escape':
            return held === -1 ? null : { kind: 'release' };
        case 'Enter':
        case ' ':
            if (held === -1) return null;
            return event.repeat ? { kind: 'held' } : { kind: 'press' };
        default:
            return null;
    }
}

/**
 * Which nodes of a sankey draw their name beside the bar, where names stand `space` units tall:
 * in each column the nodes are taken by flow, largest first (the upper one on a tie), and a node
 * keeps its name only where its middle is at least `space` from the middle of every name kept
 * before it. A node whose name is not drawn is still named by its bar, the readout, the status
 * line and the table.
 */
export function sankeyNamed(
    layout: Pick<SankeyLayout<unknown, unknown>, 'columns'> & {
        nodes: readonly Pick<SankeyLayoutNode<unknown>, 'y' | 'height' | 'value'>[];
    },
    space: number,
): boolean[] {
    const named = layout.nodes.map(() => false);
    for (const col of layout.columns) {
        const kept: number[] = [];
        const byFlow = [...col].sort(
            (a, b) =>
                layout.nodes[b]!.value - layout.nodes[a]!.value || col.indexOf(a) - col.indexOf(b),
        );
        for (const node of byFlow) {
            const middle = layout.nodes[node]!.y + layout.nodes[node]!.height / 2;
            if (kept.every((other) => Math.abs(other - middle) >= space)) {
                kept.push(middle);
                named[node] = true;
            }
        }
    }
    return named;
}
