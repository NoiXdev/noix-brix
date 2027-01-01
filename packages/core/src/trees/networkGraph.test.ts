import { describe, expect, it } from 'vitest';
import {
    GRAPH_FORCE_LIMIT,
    GRAPH_NODE,
    graphArrowDirection,
    graphDrawn,
    graphFilter,
    graphFit,
    graphForceLayout,
    graphGroupRole,
    graphGroups,
    graphLayeredLayout,
    graphLayout,
    graphLinkWidths,
    graphLoadReport,
    graphNearest,
    graphNeighbours,
    graphPath,
    graphReadingOrder,
    graphReportEmpty,
    isGraphDocument,
    type GraphDocument,
} from './networkGraph';

const bench: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes' },
        { key: 'gravel', label: 'Gravel bike', group: 'Bikes' },
        { key: 'ebike', label: 'E-bike', group: 'Bikes' },
        { key: 'pads', label: 'Disc brake pads', group: 'Brakes' },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'motor', label: 'Hub motor', group: 'Drive' },
    ],
    edges: [
        { key: 'e1', from: 'road', to: 'tube' },
        { key: 'e2', from: 'gravel', to: 'tube' },
        { key: 'e3', from: 'gravel', to: 'pads' },
        { key: 'e4', from: 'ebike', to: 'pads' },
        { key: 'e5', from: 'ebike', to: 'tube', weight: 4 },
    ],
};

describe('the saved object', () => {
    it('knows a version 1 document and keeps unknown keys allowed', () => {
        expect(isGraphDocument(bench)).toBe(true);
        expect(isGraphDocument({ ...bench, extra: { kept: true } })).toBe(true);
        expect(isGraphDocument({ ...bench, version: 2 })).toBe(false);
        expect(isGraphDocument({ version: 1, nodes: [{ key: 'a' }], edges: [] })).toBe(false);
        expect(isGraphDocument({ version: 1, nodes: [], edges: [{ key: 'x', from: 'a' }] })).toBe(
            false,
        );
        expect(
            isGraphDocument({ ...bench, positions: { road: { x: 'one', y: 2 } } } as unknown),
        ).toBe(false);
        expect(isGraphDocument({ ...bench, view: { layout: 'free', zoom: 1, x: 0, y: 0 } })).toBe(
            true,
        );
        expect(isGraphDocument(null)).toBe(false);
    });

    it('reports missing ends and duplicate keys, and draws the first of each key', () => {
        const doc = {
            nodes: [
                { key: 'a', label: 'A' },
                { key: 'a', label: 'A again' },
                { key: 'b', label: 'B' },
            ],
            edges: [
                { key: 'x', from: 'a', to: 'b' },
                { key: 'x', from: 'b', to: 'a' },
                { key: 'y', from: 'a', to: 'nowhere' },
            ],
        };
        const report = graphLoadReport(doc);
        expect(report).toEqual({
            missingEnds: ['y'],
            duplicateNodes: ['a'],
            duplicateEdges: ['x'],
        });
        expect(graphReportEmpty(report)).toBe(false);
        expect(graphReportEmpty(graphLoadReport(bench))).toBe(true);
        const drawn = graphDrawn(doc);
        expect(drawn.nodes.map((n) => n.label)).toEqual(['A', 'B']);
        expect(drawn.edges).toEqual([{ key: 'x', from: 'a', to: 'b' }]);
    });
});

describe('the force layout', () => {
    it('is deterministic, places every node in whole pixels and keeps stored positions', () => {
        const positions = { road: { x: 0, y: 0, pinned: true } };
        const one = graphForceLayout(bench.nodes, bench.edges, { positions });
        const two = graphForceLayout(bench.nodes, bench.edges, { positions });
        expect(one).toEqual(two);
        expect(one.road).toEqual({ x: 0, y: 0 });
        for (const key of Object.keys(one)) {
            expect(Number.isInteger(one[key]!.x), key).toBe(true);
            expect(Number.isInteger(one[key]!.y), key).toBe(true);
        }
    });

    it('leaves no two free pills overlapping', () => {
        const at = graphForceLayout(bench.nodes, bench.edges);
        const keys = Object.keys(at);
        for (let i = 0; i < keys.length; i += 1) {
            for (let j = i + 1; j < keys.length; j += 1) {
                const a = at[keys[i]!]!;
                const b = at[keys[j]!]!;
                const apart =
                    Math.abs(a.x - b.x) >= GRAPH_NODE.width ||
                    Math.abs(a.y - b.y) >= GRAPH_NODE.height;
                expect(apart, `${keys[i]} and ${keys[j]}`).toBe(true);
            }
        }
    });

    it('starts a node from its own key, so a seed changes the drawing', () => {
        const a = graphForceLayout(bench.nodes, bench.edges, { seed: 1 });
        const b = graphForceLayout(bench.nodes, bench.edges, { seed: 2 });
        expect(a).not.toEqual(b);
    });

    it('pulls linked nodes nearer than unlinked ones', () => {
        const at = graphForceLayout(bench.nodes, bench.edges);
        const d = (p: string, q: string): number =>
            Math.hypot(at[p]!.x - at[q]!.x, at[p]!.y - at[q]!.y);
        expect(d('road', 'tube')).toBeLessThan(d('road', 'motor'));
    });

    it('hands a graph above the limit to the layered layout', () => {
        const nodes = Array.from({ length: GRAPH_FORCE_LIMIT + 1 }, (_, i) => ({ key: `n${i}` }));
        expect(graphForceLayout(nodes, [])).toEqual(graphLayeredLayout(nodes, []));
    });
});

describe('the layered layout', () => {
    it('layers by the longest path, down', () => {
        const nodes = [{ key: 'a' }, { key: 'b' }, { key: 'c' }];
        const edges = [
            { from: 'a', to: 'b' },
            { from: 'b', to: 'c' },
            { from: 'a', to: 'c' },
        ];
        const at = graphLayeredLayout(nodes, edges);
        expect(at.a!.y).toBeLessThan(at.b!.y);
        expect(at.b!.y).toBeLessThan(at.c!.y);
        expect(at.a).toEqual({ x: 75, y: 16 });
        expect(at.c).toEqual({ x: 75, y: 16 + 2 * 96 });
    });

    it('turns a loop round in node order, and lays across', () => {
        const nodes = [{ key: 'a' }, { key: 'b' }];
        const edges = [
            { from: 'a', to: 'b' },
            { from: 'b', to: 'a' },
        ];
        const down = graphLayeredLayout(nodes, edges);
        expect(down.a!.y).toBeLessThan(down.b!.y);
        const across = graphLayeredLayout(nodes, edges, { orientation: 'across' });
        expect(across.a!.x).toBeLessThan(across.b!.x);
        expect(across.a!.y).toBe(across.b!.y);
    });

    it('lowers crossings by barycentres', () => {
        const nodes = [{ key: 'p' }, { key: 'q' }, { key: 'x' }, { key: 'y' }];
        const edges = [
            { from: 'p', to: 'y' },
            { from: 'q', to: 'x' },
        ];
        const at = graphLayeredLayout(nodes, edges);
        // y sits under p and x under q: the two links do not cross.
        expect(at.y!.x).toBeLessThan(at.x!.x);
    });

    it('keeps a stored position', () => {
        const at = graphLayeredLayout([{ key: 'a' }, { key: 'b' }], [{ from: 'a', to: 'b' }], {
            positions: { b: { x: 500, y: 500 } },
        });
        expect(at.b).toEqual({ x: 500, y: 500 });
    });
});

describe('the drawing', () => {
    it('places pills from the margin and draws every link between two drawn nodes', () => {
        const positions = {
            road: { x: 100, y: 100 },
            tube: { x: 400, y: 100 },
            gravel: { x: 400, y: 300 },
            pads: { x: 700, y: 300 },
            ebike: { x: 700, y: 100 },
            motor: { x: 1000, y: 100 },
        };
        const drawn = graphLayout(bench.nodes, bench.edges, { positions });
        const road = drawn.places.find((p) => p.key === 'road')!;
        expect(road).toMatchObject({ x: 24, y: 40, width: 150, height: 32, cx: 99, cy: 56 });
        expect(drawn.width).toBe(900 + 150 + 48);
        expect(drawn.links).toHaveLength(5);
        // A straight link, cut at both pills' edges.
        expect(drawn.links[0]).toMatchObject({ key: 'e1', d: 'M174 56L324 56', arrow: null });
        expect(drawn.links.find((l) => l.key === 'e5')!.width).toBe(4);
    });

    it('mirrors the canvas for right to left', () => {
        const positions = { road: { x: 0, y: 0 }, tube: { x: 300, y: 0 } };
        const nodes = bench.nodes.filter((n) => n.key === 'road' || n.key === 'tube');
        const ltr = graphLayout(nodes, [], { positions });
        const rtl = graphLayout(nodes, [], { positions, dir: 'rtl' });
        const at = (layout: typeof ltr, key: string) => layout.places.find((p) => p.key === key)!;
        expect(at(rtl, 'road').x).toBe(ltr.width - at(ltr, 'road').x - 150);
        expect(at(rtl, 'road').cx).toBeGreaterThan(at(rtl, 'tube').cx);
    });

    it('bows parallel links apart, draws an arrowhead when directed and a loop above a node', () => {
        const nodes = [
            { key: 'a', label: 'A' },
            { key: 'b', label: 'B' },
        ];
        const edges = [
            { key: 'one', from: 'a', to: 'b', directed: true },
            { key: 'two', from: 'a', to: 'b' },
            { key: 'self', from: 'a', to: 'a' },
        ];
        const drawn = graphLayout(nodes, edges, {
            positions: { a: { x: 0, y: 0 }, b: { x: 300, y: 0 } },
        });
        const [one, two, self] = drawn.links;
        expect(one!.d).toContain('Q');
        expect(two!.d).toContain('Q');
        expect(one!.labelAt.y).not.toBe(two!.labelAt.y);
        expect(one!.arrow).toMatch(/^M.*Z$/);
        expect(two!.arrow).toBeNull();
        expect(self!.d).toContain('C');
    });

    it('bands the widths by weight', () => {
        const widths = graphLinkWidths([
            { key: 'a', weight: 1 },
            { key: 'b', weight: 5 },
            { key: 'c', weight: 10 },
            { key: 'd' },
        ]);
        expect([...widths.values()]).toEqual([1.5, 2.5, 4, 1.5]);
        expect([...graphLinkWidths([{ key: 'a' }, { key: 'b', weight: 1 }]).values()]).toEqual([
            1.5, 1.5,
        ]);
    });

    it('fits the places into a box, never above 1', () => {
        const places = [
            { key: 'a', x: 0, y: 0, width: 150, height: 32 },
            { key: 'b', x: 1850, y: 0, width: 150, height: 32 },
        ];
        expect(graphFit(places, { width: 1000, height: 400 }).zoom).toBe(0.48);
        expect(graphFit(places, { width: 4000, height: 400 }).zoom).toBe(1);
        expect(graphFit([], { width: 100, height: 100 })).toEqual({ zoom: 1, x: 0, y: 0 });
    });
});

describe('walking the graph', () => {
    it('finds the fewest-links path, and none where there is none', () => {
        expect(graphPath(bench.edges, 'road', 'pads')).toEqual({
            nodes: ['road', 'tube', 'gravel', 'pads'],
            edges: ['e1', 'e2', 'e3'],
        });
        expect(graphPath(bench.edges, 'road', 'motor')).toBeNull();
        expect(graphPath(bench.edges, 'road', 'road')).toEqual({ nodes: ['road'], edges: [] });
    });

    it('finds the lightest path by weight, and walks a directed link one way only', () => {
        const edges = [
            { key: 'short', from: 'a', to: 'c', weight: 10 },
            { key: 'ab', from: 'a', to: 'b', weight: 1 },
            { key: 'bc', from: 'b', to: 'c', weight: 1 },
        ];
        expect(graphPath(edges, 'a', 'c')!.edges).toEqual(['short']);
        expect(graphPath(edges, 'a', 'c', 'weight')!.edges).toEqual(['ab', 'bc']);
        const oneWay = [{ key: 'x', from: 'a', to: 'b', directed: true }];
        expect(graphPath(oneWay, 'a', 'b')).not.toBeNull();
        expect(graphPath(oneWay, 'b', 'a')).toBeNull();
    });

    it('lists the neighbours once each', () => {
        expect(graphNeighbours(bench.edges, 'tube')).toEqual(['road', 'gravel', 'ebike']);
        expect(graphNeighbours([{ from: 'a', to: 'a' }], 'a')).toEqual([]);
    });

    it('goes to the nearest node within 45 degrees, the edge included, and clamps', () => {
        const centres = [
            { key: 'o', x: 0, y: 0 },
            { key: 'far', x: 300, y: 0 },
            { key: 'edge', x: 100, y: 100 },
            { key: 'out', x: 50, y: 120 },
            { key: 'up', x: 0, y: -200 },
        ];
        expect(graphNearest(centres, 'o', 'end')).toBe('edge');
        expect(graphNearest(centres, 'o', 'down')).toBe('out');
        expect(graphNearest(centres, 'o', 'up')).toBe('up');
        expect(graphNearest(centres, 'o', 'start')).toBeUndefined();
        expect(graphNearest(centres, 'missing', 'end')).toBeUndefined();
    });

    it('breaks a tie by the nearer line, then by order', () => {
        const centres = [
            { key: 'o', x: 0, y: 0 },
            { key: 'slant', x: 80, y: 60 },
            { key: 'level', x: 100, y: 0 },
            { key: 'twin', x: 100, y: 0 },
        ];
        expect(graphNearest(centres, 'o', 'end')).toBe('level');
    });

    it('reads the arrows in the reading direction', () => {
        expect(graphArrowDirection('ArrowRight')).toBe('end');
        expect(graphArrowDirection('ArrowRight', 'rtl')).toBe('start');
        expect(graphArrowDirection('ArrowLeft', 'rtl')).toBe('end');
        expect(graphArrowDirection('ArrowUp', 'rtl')).toBe('up');
        expect(graphArrowDirection('Home')).toBeNull();
    });

    it('orders the nodes by row, then from the inline start', () => {
        expect(
            graphReadingOrder([
                { key: 'b', x: 200, y: 0 },
                { key: 'c', x: 0, y: 50 },
                { key: 'a', x: 0, y: 0 },
            ]),
        ).toEqual(['a', 'b', 'c']);
    });
});

describe('the filter and the groups', () => {
    it('shows the hits and their neighbours, or the hits alone', () => {
        const withNeighbours = graphFilter(bench.nodes, bench.edges, ' TUBE ');
        expect(withNeighbours.hits).toEqual(['tube']);
        expect([...withNeighbours.shown].sort()).toEqual(['ebike', 'gravel', 'road', 'tube']);
        const alone = graphFilter(bench.nodes, bench.edges, 'tube', { neighbours: false });
        expect([...alone.shown]).toEqual(['tube']);
        expect(graphFilter(bench.nodes, bench.edges, '   ').shown.size).toBe(6);
    });

    it('hides the groups the legend turned off', () => {
        const shown = graphFilter(bench.nodes, bench.edges, '', { hiddenGroups: ['Bikes'] }).shown;
        expect([...shown]).toEqual(['pads', 'tube', 'motor']);
        const hits = graphFilter(bench.nodes, bench.edges, 'tube', { hiddenGroups: ['Bikes'] });
        expect([...hits.shown]).toEqual(['tube']);
    });

    it('gives the first five groups a series role and the rest none', () => {
        const groups = graphGroups([
            ...bench.nodes,
            { group: 'Tools' },
            { group: 'Paint' },
            { group: '' },
        ]);
        expect(groups).toEqual(['Bikes', 'Brakes', 'Wheels', 'Drive', 'Tools', 'Paint']);
        expect(graphGroupRole(groups, 'Bikes')).toBe('--series-1');
        expect(graphGroupRole(groups, 'Tools')).toBe('--series-5');
        expect(graphGroupRole(groups, 'Paint')).toBeNull();
        expect(graphGroupRole(groups, undefined)).toBeNull();
    });
});
