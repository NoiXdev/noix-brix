import { describe, expect, it } from 'vitest';
import {
    SANKEY_CHART_HEIGHT,
    SANKEY_CHART_WIDTH,
    SANKEY_NODE_GAP,
    SANKEY_NODE_MIN,
    SANKEY_NODE_GAP_MIN,
    SANKEY_NODE_WIDTH,
    SANKEY_HIT_MIN,
    SANKEY_UNGROUPED,
    sankeyKeyAction,
    sankeyLayout,
    sankeyNamed,
} from './sankeyChart';

const NODES = [
    { id: 'wholesaler', label: 'Wholesaler', group: 'supply' },
    { id: 'second', label: 'Second-hand', group: 'supply' },
    { id: 'own', label: "Customer's own", group: 'supply' },
    { id: 'fitted', label: 'Fitted to a bike', group: 'bench' },
    { id: 'spares', label: 'Kept as spares', group: 'bench' },
    { id: 'billed', label: 'Billed', group: 'out' },
    { id: 'warranty', label: 'Under warranty', group: 'out' },
    { id: 'returned', label: 'Returned', group: 'out' },
];
const LINKS = [
    { from: 'wholesaler', to: 'fitted', value: 100 },
    { from: 'wholesaler', to: 'spares', value: 20 },
    { from: 'second', to: 'fitted', value: 30 },
    { from: 'second', to: 'spares', value: 10 },
    { from: 'own', to: 'fitted', value: 20 },
    { from: 'fitted', to: 'billed', value: 128 },
    { from: 'fitted', to: 'warranty', value: 22 },
    { from: 'spares', to: 'returned', value: 30 },
];

const ids = (layout: ReturnType<typeof sankeyLayout>, column: number) =>
    layout.columns[column]!.map((node) => layout.nodes[node]!.node.id);

describe('sankeyLayout', () => {
    it('puts each node in the column of its longest path from a source', () => {
        const layout = sankeyLayout(NODES, LINKS);
        expect(layout.columns).toHaveLength(3);
        expect(layout.nodes.map((node) => node.column)).toEqual([0, 0, 0, 1, 1, 2, 2, 2]);
        const long = sankeyLayout(NODES, [
            ...LINKS,
            { from: 'wholesaler', to: 'returned', value: 5 },
        ]);
        expect(long.nodes.find((node) => node.node.id === 'returned')!.column).toBe(2);
    });

    it('makes a node as tall as the larger of its flows, the fullest column filling the height', () => {
        const layout = sankeyLayout(NODES, LINKS);
        const fitted = layout.nodes[3]!;
        expect(fitted.in).toBe(150);
        expect(fitted.out).toBe(150);
        const spares = layout.nodes[4]!;
        expect(spares.in).toBe(30);
        expect(spares.out).toBe(30);
        // The first and the last column hold 180; three nodes leave two gaps.
        const scale = (SANKEY_CHART_HEIGHT - 2 * SANKEY_NODE_GAP) / 180;
        expect(layout.nodes[0]!.height).toBeCloseTo(120 * scale, 6);
        const last = layout.columns[2]!.map((node) => layout.nodes[node]!);
        const bottom = last[last.length - 1]!;
        expect(bottom.y + bottom.height).toBeCloseTo(SANKEY_CHART_HEIGHT, 6);
    });

    it('spreads the columns over the width', () => {
        const layout = sankeyLayout(NODES, LINKS, { width: 500 });
        expect(layout.width).toBe(500);
        expect(layout.nodes[0]!.x).toBe(0);
        expect(layout.nodes[3]!.x).toBe((500 - SANKEY_NODE_WIDTH) / 2);
        expect(layout.nodes[5]!.x).toBe(500 - SANKEY_NODE_WIDTH);
        expect(sankeyLayout(NODES, LINKS).width).toBe(SANKEY_CHART_WIDTH);
    });

    it('orders a column by barycentres when that crosses fewer links', () => {
        const layout = sankeyLayout(NODES, LINKS);
        // Second-hand above Wholesaler crosses 600 (30 by 20) where the caller's order crosses 1000.
        expect(ids(layout, 0)).toEqual(['second', 'wholesaler', 'own']);
        expect(ids(layout, 1)).toEqual(['spares', 'fitted']);
        expect(ids(layout, 2)).toEqual(['returned', 'billed', 'warranty']);
        expect(layout.nodes.find((node) => node.node.id === 'spares')!.order).toBe(0);
    });

    it("keeps the caller's order where nothing crosses", () => {
        const layout = sankeyLayout(NODES.slice(0, 2).concat(NODES.slice(5, 7)), [
            { from: 'wholesaler', to: 'billed', value: 3 },
            { from: 'second', to: 'warranty', value: 9 },
        ]);
        expect(ids(layout, 0)).toEqual(['wholesaler', 'second']);
        expect(ids(layout, 1)).toEqual(['billed', 'warranty']);
    });

    it("stacks a node's bands in the order of the nodes at their other end", () => {
        const layout = sankeyLayout(NODES, LINKS);
        const wholesaler = layout.nodes[0]!;
        const out = wholesaler.outgoing.map((index) => layout.links[index]!);
        // Kept as spares stands above Fitted to a bike, so its band leaves first.
        expect(out.map((link) => link.link.to)).toEqual(['spares', 'fitted']);
        expect(out[0]!.sourceY).toBe(wholesaler.y);
        expect(out[1]!.sourceY).toBeCloseTo(wholesaler.y + out[0]!.width, 6);
        const fitted = layout.nodes[3]!;
        const into = fitted.incoming.map((index) => layout.links[index]!.link.from);
        expect(into).toEqual(['second', 'wholesaler', 'own']);
    });

    it('draws a link as a band of two cubic curves, in figures to two decimals', () => {
        const layout = sankeyLayout(NODES, LINKS);
        const path = layout.links[0]!.path;
        expect(path).toMatch(/^M[\d.]+ [\d.]+C.*V[\d.]+C.*Z$/);
        expect(path).not.toMatch(/\d\.\d{3}/);
        expect(layout.links.map((link) => link.link)).toEqual(LINKS);
    });

    it('leaves out a link that would close a loop, a link to its own node among them', () => {
        const back = { from: 'billed', to: 'wholesaler', value: 4 };
        const self = { from: 'fitted', to: 'fitted', value: 2 };
        const layout = sankeyLayout(NODES, [...LINKS, back, self]);
        expect(layout.loops).toEqual([back, self]);
        expect(layout.links).toHaveLength(LINKS.length);
        expect(layout.columns).toHaveLength(3);
    });

    it('leaves out a link with no value above 0 or an unknown end, and a node no link touches', () => {
        const zero = { from: 'wholesaler', to: 'fitted', value: 0 };
        const odd = { from: 'wholesaler', to: 'fitted', value: Number.NaN };
        const unknown = { from: 'nobody', to: 'fitted', value: 3 };
        const layout = sankeyLayout(
            [...NODES, { id: 'lone', label: 'Bells' }],
            [...LINKS, zero, odd, unknown],
        );
        expect(layout.left).toEqual([zero, odd, unknown]);
        expect(layout.nodes.map((node) => node.node.id)).not.toContain('lone');
        expect(sankeyLayout(NODES, []).nodes).toEqual([]);
        expect(sankeyLayout(NODES, []).columns).toEqual([]);
    });

    it('draws a tiny node at least two units tall, its bands spread over it', () => {
        const layout = sankeyLayout(NODES.slice(0, 2).concat(NODES.slice(5, 6)), [
            { from: 'wholesaler', to: 'billed', value: 1000 },
            { from: 'second', to: 'billed', value: 0.001 },
        ]);
        const second = layout.nodes[1]!;
        expect(second.height).toBe(SANKEY_NODE_MIN);
    });

    it('colours by group, the groups the caller names first, five colours and Other', () => {
        const layout = sankeyLayout(NODES, LINKS, {
            groups: [{ id: 'out' }, { id: 'bench' }, { id: 'supply' }],
        });
        expect(layout.colourKeys).toEqual(['out', 'bench', 'supply']);
        expect(layout.nodes[0]!.colour).toEqual({ series: 3 });
        expect(layout.nodes[5]!.colour).toEqual({ series: 1 });
        // Past five groups the ones with the least flow fold into Other.
        const many = sankeyLayout(
            NODES.map(({ id, label }) => ({ id, label, group: id })),
            LINKS,
        );
        expect(many.colourKeys).toHaveLength(5);
        expect(
            many.nodes.filter((node) => node.colour === 'other').map((node) => node.node.id),
        ).toEqual(['own', 'warranty', 'returned']);
    });

    it('draws every node that names no group in one colour, the first series', () => {
        const ungrouped = sankeyLayout(
            NODES.map(({ id, label }) => ({ id, label })),
            LINKS,
        );
        expect(ungrouped.colourKeys).toEqual([SANKEY_UNGROUPED]);
        expect(ungrouped.nodes.every((node) => node.colour !== 'other')).toBe(true);
        expect(new Set(ungrouped.nodes.map((node) => JSON.stringify(node.colour)))).toEqual(
            new Set([JSON.stringify({ series: 1 })]),
        );
    });

    const fan = (count: number) => ({
        nodes: [
            { id: 'shelf', label: 'Shelf' },
            ...Array.from({ length: count }, (_, index) => ({
                id: `bike-${index}`,
                label: `Bike ${index}`,
            })),
        ],
        links: Array.from({ length: count }, (_, index) => ({
            from: 'shelf',
            to: `bike-${index}`,
            value: index === 0 ? 1000 : 1,
        })),
    });
    const bottom = (layout: ReturnType<typeof sankeyLayout>) =>
        Math.max(...layout.nodes.map((node) => node.y + node.height));

    it('makes a crowded drawing taller rather than let a node leave it: 40 nodes at height 100', () => {
        const { nodes, links } = fan(40);
        const layout = sankeyLayout(nodes, links, { height: 100 });
        const least = 40 * SANKEY_NODE_MIN + 39 * SANKEY_NODE_GAP_MIN;
        expect(layout.height).toBe(least);
        expect(bottom(layout)).toBeLessThanOrEqual(layout.height + 1e-9);
        const column = layout.columns[1]!.map((node) => layout.nodes[node]!);
        for (let index = 1; index < column.length; index += 1) {
            const gap = column[index]!.y - (column[index - 1]!.y + column[index - 1]!.height);
            expect(gap).toBeGreaterThanOrEqual(SANKEY_NODE_GAP_MIN - 1e-9);
        }
    });

    it('narrows the gap of a column of more than 24 nodes so it stands in 280', () => {
        for (const count of [25, 30, 60]) {
            const { nodes, links } = fan(count);
            const layout = sankeyLayout(nodes, links);
            expect(layout.height, String(count)).toBe(SANKEY_CHART_HEIGHT);
            expect(bottom(layout), String(count)).toBeLessThanOrEqual(SANKEY_CHART_HEIGHT + 1e-9);
            const column = layout.columns[1]!.map((node) => layout.nodes[node]!);
            const gap = column[1]!.y - (column[0]!.y + column[0]!.height);
            expect(gap).toBeLessThan(SANKEY_NODE_GAP);
            expect(gap).toBeGreaterThanOrEqual(SANKEY_NODE_GAP_MIN);
        }
    });

    it('takes the bars at their least height from the room before it scales the rest', () => {
        const layout = sankeyLayout(
            NODES.slice(0, 2).concat(NODES.slice(5, 6)),
            [
                { from: 'wholesaler', to: 'billed', value: 1000 },
                { from: 'second', to: 'billed', value: 0.001 },
            ],
            { height: 100 },
        );
        expect(bottom(layout)).toBeLessThanOrEqual(100 + 1e-9);
        expect(layout.height).toBe(100);
    });

    it('gives each node a hit area at least 24 square, cut halfway to its neighbours', () => {
        const layout = sankeyLayout(NODES, LINKS);
        for (const node of layout.nodes) {
            expect(node.hit.width).toBeGreaterThanOrEqual(SANKEY_HIT_MIN);
            expect(node.hit.height).toBeGreaterThanOrEqual(SANKEY_HIT_MIN);
            expect(node.hit.x).toBeGreaterThanOrEqual(0);
            expect(node.hit.x + node.hit.width).toBeLessThanOrEqual(layout.width + 1e-9);
            expect(node.hit.y).toBeLessThanOrEqual(node.y + 1e-9);
            expect(node.hit.y + node.hit.height).toBeGreaterThanOrEqual(
                node.y + node.height - 1e-9,
            );
        }
        // In a crowded column no two hit areas overlap.
        const { nodes, links } = fan(40);
        const crowded = sankeyLayout(nodes, links, { height: 100 });
        const column = crowded.columns[1]!.map((node) => crowded.nodes[node]!);
        for (let index = 1; index < column.length; index += 1) {
            const above = column[index - 1]!.hit;
            expect(column[index]!.hit.y).toBeGreaterThanOrEqual(above.y + above.height - 1e-9);
        }
    });

    it('counts a link that skips a column among the crossings', () => {
        // A's long link to F runs past column 1; counted, it puts A below B in the first column.
        const layout = sankeyLayout(
            ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, label: id.toUpperCase() })),
            [
                { from: 'd', to: 'f', value: 4 },
                { from: 'e', to: 'f', value: 1 },
                { from: 'c', to: 'd', value: 5 },
                { from: 'b', to: 'e', value: 5 },
                { from: 'a', to: 'f', value: 9 },
            ],
        );
        expect(ids(layout, 0)).toEqual(['b', 'a', 'c']);
        expect(ids(layout, 1)).toEqual(['e', 'd']);
    });

    it('lays out the same drawing every time', () => {
        expect(sankeyLayout(NODES, LINKS)).toEqual(sankeyLayout(NODES, LINKS));
    });
});

describe('sankeyNamed', () => {
    it('keeps the largest name of a crowded column and drops the names too close to it', () => {
        const layout = {
            columns: [[0, 1, 2, 3]],
            nodes: [
                { y: 0, height: 4, value: 4 },
                { y: 6, height: 40, value: 40 },
                { y: 48, height: 4, value: 4 },
                { y: 90, height: 4, value: 4 },
            ],
        };
        expect(sankeyNamed(layout, 31)).toEqual([false, true, false, true]);
        expect(sankeyNamed(layout, 1)).toEqual([true, true, true, true]);
    });
});

describe('sankeyKeyAction', () => {
    const layout = sankeyLayout(NODES, LINKS);
    const at = (id: string) => layout.nodes.findIndex((node) => node.node.id === id);
    const key = (name: string, from: number, extra: object = {}, rtl = false) =>
        sankeyKeyAction({ key: name, ...extra }, from, layout, rtl);

    it('moves within a column and clamps at its ends', () => {
        expect(key('ArrowDown', at('wholesaler'))).toEqual({ kind: 'move', index: at('own') });
        expect(key('ArrowUp', at('wholesaler'))).toEqual({ kind: 'move', index: at('second') });
        expect(key('ArrowUp', at('second'))).toEqual({ kind: 'move', index: at('second') });
        expect(key('ArrowDown', at('own'))).toEqual({ kind: 'move', index: at('own') });
        expect(key('Home', at('own'))).toEqual({ kind: 'move', index: at('second') });
        expect(key('End', at('returned'))).toEqual({ kind: 'move', index: at('warranty') });
    });

    it('moves to the nearest node of the column before or after, in the reading direction', () => {
        expect(key('ArrowRight', at('own'))).toEqual({ kind: 'move', index: at('fitted') });
        expect(key('ArrowRight', at('fitted'))).toEqual({ kind: 'move', index: at('billed') });
        expect(key('ArrowLeft', at('spares'))).toEqual({ kind: 'move', index: at('second') });
        expect(key('ArrowRight', at('billed'))).toEqual({ kind: 'move', index: at('billed') });
        expect(key('ArrowLeft', at('second'))).toEqual({ kind: 'move', index: at('second') });
        expect(key('ArrowLeft', at('own'), {}, true)).toEqual({
            kind: 'move',
            index: at('fitted'),
        });
    });

    it('arrives at the first node of the first column from none', () => {
        expect(key('ArrowUp', -1)).toEqual({ kind: 'move', index: at('second') });
        expect(key('End', -1)).toEqual({ kind: 'move', index: at('second') });
    });

    it('lets go with Escape, presses once with Enter or Space, and leaves modified keys alone', () => {
        expect(key('Escape', at('fitted'))).toEqual({ kind: 'release' });
        expect(key('Escape', -1)).toBeNull();
        expect(key('Enter', at('fitted'))).toEqual({ kind: 'press' });
        expect(key(' ', at('fitted'), { repeat: true })).toEqual({ kind: 'held' });
        expect(key('Enter', -1)).toBeNull();
        expect(key('ArrowDown', 0, { altKey: true })).toBeNull();
        expect(key('ArrowDown', 0, { ctrlKey: true })).toBeNull();
        expect(key('Home', 0, { metaKey: true })).toBeNull();
        expect(key('a', 0)).toBeNull();
        expect(sankeyKeyAction({ key: 'ArrowDown' }, -1, { columns: [], nodes: [] })).toBeNull();
    });
});
