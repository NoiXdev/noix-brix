import { describe, expect, it } from 'vitest';
import {
    graphAdjacency,
    graphArrowPath,
    graphCentres,
    graphDraw,
    graphFilter,
    graphFit,
    graphLayeredLayout,
    graphLayout,
    graphReadingOrder,
    graphUsablePositions,
    type GraphPlace,
} from './networkGraph';

/** The playground's parts map, its shape only: thirteen nodes and sixteen links. */
const PARTS = [
    'road',
    'gravel',
    'ebike',
    'cargo',
    'tube',
    'tyre',
    'rim',
    'pads',
    'rotor',
    'chain',
    'motor',
    'battery',
    'bell',
];
const LINKS = [
    ['road', 'tube'],
    ['road', 'rim'],
    ['road', 'chain'],
    ['gravel', 'tube'],
    ['gravel', 'tyre'],
    ['gravel', 'pads'],
    ['gravel', 'chain'],
    ['ebike', 'pads'],
    ['ebike', 'motor'],
    ['cargo', 'motor'],
    ['cargo', 'rotor'],
    ['pads', 'rotor'],
    ['tyre', 'rim'],
    ['battery', 'motor'],
    ['motor', 'cargo'],
    ['bell', 'road'],
] as const;
const parts = {
    nodes: PARTS.map((key) => ({ key, label: key })),
    edges: LINKS.map(([from, to]) => ({ key: `${from}-${to}`, from, to })),
};
/** Five hundred parts in a tree that branches three ways: the force layout's largest graph. */
const big = {
    nodes: Array.from({ length: 500 }, (_, i) => ({ key: `n${i}`, label: `Part ${i}` })),
    edges: Array.from({ length: 499 }, (_, i) => ({
        key: `e${i}`,
        from: `n${Math.floor(i / 3)}`,
        to: `n${i + 1}`,
    })),
};

function overlaps(places: readonly GraphPlace[]): number {
    let count = 0;
    for (let i = 0; i < places.length; i += 1) {
        for (let j = i + 1; j < places.length; j += 1) {
            const a = places[i]!;
            const b = places[j]!;
            if (Math.abs(a.cx - b.cx) < a.width && Math.abs(a.cy - b.cy) < a.height) count += 1;
        }
    }
    return count;
}

describe('the force layout keeps a graph as tight as its links', () => {
    it('lays the parts map out with its median link at the link length, fitting at 76%', () => {
        const centres = graphCentres(parts.nodes, parts.edges);
        const spans = parts.edges
            .map((e) =>
                Math.hypot(
                    centres[e.from]!.x - centres[e.to]!.x,
                    centres[e.from]!.y - centres[e.to]!.y,
                ),
            )
            .sort((a, b) => a - b);
        const median = spans[Math.floor((spans.length - 1) / 2)]!;
        expect(median).toBeGreaterThan(180);
        expect(median).toBeLessThan(230);
        const drawn = graphLayout(parts.nodes, parts.edges);
        expect(drawn.width).toBeLessThanOrEqual(1600);
        expect(drawn.height).toBeLessThanOrEqual(700);
        expect(graphFit(drawn.places, { width: 1200, height: 800 }).zoom).toBeGreaterThanOrEqual(
            0.75,
        );
        expect(overlaps(drawn.places)).toBe(0);
    });

    it('fits five hundred nodes into a 1200 by 800 box above the 25% floor, none overlapping', () => {
        const drawn = graphLayout(big.nodes, big.edges);
        // The zoom the box asks for before graphFit holds it at the floor.
        expect(Math.min(1200 / drawn.width, 800 / drawn.height)).toBeGreaterThanOrEqual(0.25);
        expect(graphFit(drawn.places, { width: 1200, height: 800 }).zoom).toBeGreaterThanOrEqual(
            0.25,
        );
        expect(overlaps(drawn.places)).toBe(0);
    }, 20000);

    it('keeps a new node beside the far stored node it hangs off', () => {
        // Nineteen stored parts in a cluster, a twentieth far off, and three new parts linked to it.
        const stored: Record<string, { x: number; y: number }> = {};
        for (let i = 0; i < 19; i += 1)
            stored[`s${i}`] = { x: (i % 5) * 250, y: Math.floor(i / 5) * 120 };
        stored.far = { x: 3200, y: 1800 };
        const nodes = [...Object.keys(stored), 'new0', 'new1', 'new2'].map((key) => ({ key }));
        const edges = [
            ...Array.from({ length: 18 }, (_, i) => ({ from: `s${i}`, to: `s${i + 1}` })),
            { from: 's18', to: 'far' },
            { from: 'far', to: 'new0' },
            { from: 'far', to: 'new1' },
            { from: 'new1', to: 'new2' },
        ];
        const centres = graphCentres(nodes, edges, { positions: stored });
        for (const key of Object.keys(stored)) expect(centres[key]).toEqual(stored[key]);
        const far = stored.far;
        const from = (key: string) => Math.hypot(centres[key]!.x - far.x, centres[key]!.y - far.y);
        expect(from('new0')).toBeLessThanOrEqual(300);
        expect(from('new1')).toBeLessThanOrEqual(300);
        // new2 hangs off new1, so it may sit two links out.
        expect(from('new2')).toBeLessThanOrEqual(600);
    });
});

describe('the layered layout and stored positions', () => {
    it('moves a free node off a stored one that sits on its layer place', () => {
        // `a`'s stored centre is put exactly on the place `b` takes in its layer without it.
        const nodes = [{ key: 'r' }, { key: 'a' }, { key: 'b' }];
        const edges = [
            { from: 'r', to: 'a' },
            { from: 'r', to: 'b' },
        ];
        const bare = graphLayeredLayout(nodes, edges);
        const at = graphLayeredLayout(nodes, edges, { positions: { a: { ...bare.b! } } });
        expect(at.a).toEqual(bare.b);
        const apart = Math.abs(at.a!.x - at.b!.x) >= 150 || Math.abs(at.a!.y - at.b!.y) >= 32;
        expect(apart).toBe(true);
    });

    it('ignores a stored position that is not a finite point', () => {
        const kept = graphUsablePositions({
            a: { x: 1, y: 2 },
            b: { x: Number.NaN, y: 0 },
            c: { x: 0, y: Infinity },
        } as never);
        expect(Object.keys(kept)).toEqual(['a']);
        const centres = graphCentres([{ key: 'b' }], [], {
            positions: { b: { x: Number.NaN, y: 0 } },
        });
        expect(Number.isFinite(centres.b!.x)).toBe(true);
    });

    it('keeps every stored position under free, and only the pinned ones under force and layered', () => {
        const nodes = [{ key: 'a' }, { key: 'b' }];
        const positions = { a: { x: 500, y: 500 }, b: { x: 900, y: 500, pinned: true } };
        expect(graphCentres(nodes, [], { positions }).a).toEqual({ x: 500, y: 500 });
        const force = graphCentres(nodes, [], { positions, layout: 'force' });
        expect(force.b).toEqual({ x: 900, y: 500 });
        expect(force.a).not.toEqual({ x: 500, y: 500 });
        const layered = graphCentres(nodes, [], { positions, layout: 'layered' });
        expect(layered.b).toEqual({ x: 900, y: 500 });
        expect(layered.a).not.toEqual({ x: 500, y: 500 });
    });
});

describe('the drawing from centres', () => {
    it('mirrors right to left without laying the graph out again', () => {
        const nodes = parts.nodes;
        const centres = graphCentres(nodes, parts.edges);
        const ltr = graphDraw(nodes, parts.edges, centres);
        const rtl = graphDraw(nodes, parts.edges, centres, { dir: 'rtl' });
        expect(rtl.width).toBe(ltr.width);
        rtl.places.forEach((place, i) => {
            expect(place.cx).toBeCloseTo(ltr.width - ltr.places[i]!.cx);
            expect(place.cy).toBe(ltr.places[i]!.cy);
        });
        expect(graphLayout(nodes, parts.edges, { dir: 'rtl' })).toEqual(rtl);
    });

    it('draws an arrowhead at any size from its tip', () => {
        const tip = { x: 100, y: 50, ux: 1, uy: 0 };
        expect(graphArrowPath(tip, 1.5)).toBe('M100 50L90.5 54.75L90.5 45.25Z');
        expect(graphArrowPath(tip, 1.5, 0.5)).toBe('M100 50L95.25 52.38L95.25 47.63Z');
        const drawn = graphLayout(
            [
                { key: 'a', label: 'A' },
                { key: 'b', label: 'B' },
            ],
            [{ key: 'ab', from: 'a', to: 'b', directed: true }],
            { positions: { a: { x: 0, y: 0 }, b: { x: 400, y: 0 } } },
        );
        const link = drawn.links[0]!;
        expect(link.arrow).toBe(graphArrowPath(link.arrowTip!, link.width));
        // The pills are 150px wide, so the drawn link runs from 75 to 325.
        expect(link.arrowTip!.reach).toBe(250);
    });

    it('caps an arrowhead at two fifths of its link, however far the canvas is zoomed out', () => {
        const tip = { x: 100, y: 50, ux: 1, uy: 0, reach: 20 };
        // At 25% the arrowhead would be 38px long; its link is 20, so it stops at 8.
        expect(graphArrowPath(tip, 1.5, 4)).toBe('M100 50L92 54L92 46Z');
        expect(graphArrowPath(tip, 1.5, 4)).toBe(graphArrowPath(tip, 1.5, 8));
        // A long link keeps the size the zoom asks for.
        expect(graphArrowPath({ ...tip, reach: 400 }, 1.5, 4)).toBe(
            graphArrowPath({ x: 100, y: 50, ux: 1, uy: 0 }, 1.5, 4),
        );
    });
});

describe('walking the graph, once per graph', () => {
    it('builds every neighbour list in one walk, loops and parallel links left out', () => {
        const near = graphAdjacency([
            { from: 'a', to: 'b' },
            { from: 'b', to: 'a' },
            { from: 'a', to: 'a' },
            { from: 'c', to: 'a' },
        ]);
        expect(near.get('a')).toEqual(['b', 'c']);
        expect(near.get('b')).toEqual(['a']);
        expect(near.has('d')).toBe(false);
    });

    it('reads a node a few pixels lower as part of its row', () => {
        const order = graphReadingOrder([
            { key: 'right', x: 400, y: 100 },
            { key: 'left', x: 100, y: 104 },
            { key: 'below', x: 0, y: 200 },
        ]);
        expect(order).toEqual(['left', 'right', 'below']);
    });

    it('shows a node and its neighbours by its key, whatever the query', () => {
        const nodes = [
            { key: 'a', label: 'Alpha' },
            { key: 'b', label: 'Bravo' },
            { key: 'c', label: 'Charlie' },
        ];
        const edges = [{ from: 'a', to: 'b' }];
        const found = graphFilter(nodes, edges, 'charlie', { around: 'a' });
        expect(found.hits).toEqual(['a']);
        expect([...found.shown]).toEqual(['a', 'b']);
        expect([...graphFilter(nodes, edges, 'charlie', { around: 'gone' }).shown]).toEqual(['c']);
    });

    it('keeps the node it shows around while its group is hidden, but not a hidden neighbour', () => {
        const nodes = [
            { key: 'a', label: 'Alpha', group: 'frames' },
            { key: 'b', label: 'Bravo', group: 'wheels' },
            { key: 'c', label: 'Charlie', group: 'frames' },
        ];
        const edges = [
            { from: 'a', to: 'b' },
            { from: 'a', to: 'c' },
        ];
        const found = graphFilter(nodes, edges, '', { around: 'a', hiddenGroups: ['frames'] });
        expect([...found.shown]).toEqual(['a', 'b']);
    });
});
