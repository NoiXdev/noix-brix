import { describe, expect, it } from 'vitest';
import {
    SUNBURST_HOLE,
    SUNBURST_MIDDLE,
    SUNBURST_RADIUS,
    shareKeyAction,
    shareTree,
    shareTreeShown,
    squarify,
    sunburstCentreFit,
    SUNBURST_CENTRE_ROOM,
    sunburstArcs,
    treemapTileWords,
    treemapTiles,
} from './treemapChart';
import type { ShareMark, ShareTreeSource } from './treemapChart';

const STOCK: ShareTreeSource = {
    id: 'stock',
    label: 'Stock',
    children: [
        {
            id: 'drivetrain',
            label: 'Drivetrain',
            children: [
                { id: 'chains', label: 'Chains', value: 620 },
                { id: 'cassettes', label: 'Cassettes', value: 540 },
                { id: 'chainrings', label: 'Chainrings', value: 310 },
            ],
        },
        {
            id: 'brakes',
            label: 'Brakes',
            children: [
                { id: 'pads', label: 'Pads', value: 420 },
                { id: 'rotors', label: 'Rotors', value: 380 },
                { id: 'cables', label: 'Cables', value: 90 },
            ],
        },
        {
            id: 'wheels',
            label: 'Wheels',
            children: [
                { id: 'tyres', label: 'Tyres', value: 560 },
                { id: 'tubes', label: 'Tubes', value: 210 },
                { id: 'rims', label: 'Rims', value: 150 },
            ],
        },
        {
            id: 'electrics',
            label: 'Electrics',
            children: [
                { id: 'batteries', label: 'Batteries', value: 700 },
                { id: 'lights', label: 'Lights', value: 120 },
            ],
        },
        {
            id: 'tools',
            label: 'Tools',
            children: [{ id: 'kit', label: 'Workshop tools', value: 260 }],
        },
        {
            id: 'small',
            label: 'Small parts',
            children: [
                { id: 'bells', label: 'Bells', value: 40 },
                { id: 'cages', label: 'Bottle cages', value: 60 },
            ],
        },
        { id: 'grips', label: 'Grips', value: 70 },
    ],
};

describe('shareTree', () => {
    it('sums the leaves, keeps the order and folds the smallest into Other last', () => {
        const tree = shareTree(STOCK);
        expect(tree.value).toBe(4530);
        expect(tree.children.map((node) => node.key)).toEqual([
            'drivetrain',
            'brakes',
            'wheels',
            'electrics',
            'tools',
            'stock\u0000other',
        ]);
        const other = tree.children.at(-1)!;
        expect(other.source).toBeNull();
        expect(other.value).toBe(170);
        expect(other.holds.map((node) => node.id)).toEqual(['small', 'grips']);
        expect(other.children).toEqual([]);
    });

    it('gives each group a series colour by its place and its children the same', () => {
        const tree = shareTree(STOCK);
        expect(tree.children.map((node) => node.colour)).toEqual([
            '--series-1',
            '--series-2',
            '--series-3',
            '--series-4',
            '--series-5',
            null,
        ]);
        expect(tree.children[1]!.children.map((node) => node.colour)).toEqual([
            '--series-2',
            '--series-2',
            '--series-2',
        ]);
    });

    it('takes a valid role in place of the colour, for the node and under it', () => {
        const tree = shareTree({
            id: 'r',
            label: 'R',
            children: [
                {
                    id: 'a',
                    label: 'A',
                    role: '--warning',
                    children: [{ id: 'a1', label: 'A1', value: 2 }],
                },
                { id: 'b', label: 'B', role: 'red', value: 1 },
            ],
        });
        expect(tree.children[0]!.colour).toBe('--warning');
        expect(tree.children[0]!.children[0]!.colour).toBe('--warning');
        expect(tree.children[1]!.colour).toBe('--series-2');
    });

    it('leaves out a value at 0 or under, or not a number, and a branch with nothing left', () => {
        const tree = shareTree({
            id: 'r',
            label: 'R',
            children: [
                { id: 'a', label: 'A', value: 3 },
                { id: 'b', label: 'B', value: 0 },
                { id: 'c', label: 'C', value: Number.NaN },
                { id: 'd', label: 'D', children: [{ id: 'd1', label: 'D1', value: -1 }] },
                { id: 'e', label: 'E', value: 2 },
            ],
        });
        expect(tree.children.map((node) => node.key)).toEqual(['a', 'e']);
        expect(tree.children.map((node) => node.colour)).toEqual(['--series-1', '--series-2']);
        expect(tree.value).toBe(5);
    });
});

describe('shareTreeShown', () => {
    it('follows the path as far as branches go', () => {
        const tree = shareTree(STOCK);
        expect(shareTreeShown(tree, ['brakes']).path).toEqual(['brakes']);
        expect(shareTreeShown(tree, ['brakes']).chain.map((node) => node.key)).toEqual([
            'stock',
            'brakes',
        ]);
        expect(shareTreeShown(tree, ['brakes', 'pads']).path).toEqual(['brakes']);
        expect(shareTreeShown(tree, ['nothing', 'brakes']).path).toEqual([]);
        expect(shareTreeShown(tree, ['stock\u0000other']).path).toEqual([]);
        expect(shareTreeShown(tree, undefined).chain).toHaveLength(1);
    });
});

describe('squarify', () => {
    it('fills the rectangle, each area in proportion', () => {
        const rects = squarify([6, 6, 4, 3, 2, 2, 1], 600, 400);
        const area = rects.reduce((sum, rect) => sum + rect.width * rect.height, 0);
        expect(area).toBeCloseTo(240000, -1);
        rects.forEach((rect, index) => {
            const share = [6, 6, 4, 3, 2, 2, 1][index]! / 24;
            expect((rect.width * rect.height) / 240000).toBeCloseTo(share, 2);
        });
        expect(rects[0]).toEqual({ x: 0, y: 0, width: 300, height: 200 });
        expect(rects[1]).toEqual({ x: 0, y: 200, width: 300, height: 200 });
        // Squarified, not sliced: no rect is longer than three times its width.
        const worst = Math.max(
            ...rects.map((rect) => Math.max(rect.width / rect.height, rect.height / rect.width)),
        );
        expect(worst).toBeLessThanOrEqual(3);
    });

    it('gives no room to nothing', () => {
        expect(squarify([0, 2], 10, 10)[0]).toEqual({ x: 0, y: 0, width: 0, height: 0 });
        expect(squarify([], 10, 10)).toEqual([]);
        expect(squarify([1], 0, 10)).toEqual([{ x: 0, y: 0, width: 0, height: 0 }]);
    });
});

describe('treemapTiles', () => {
    it('lays the level out largest first, Other last, 2 apart, with shares of 1 000', () => {
        const tiles = treemapTiles(shareTree(STOCK), 480, 270);
        expect(tiles.map((tile) => tile.node.key)).toEqual([
            'drivetrain',
            'wheels',
            'brakes',
            'electrics',
            'tools',
            'stock\u0000other',
        ]);
        expect(tiles.reduce((sum, tile) => sum + tile.share, 0)).toBe(1000);
        expect(tiles[0]).toMatchObject({ x: 1, y: 1 });
        for (const tile of tiles) {
            expect(tile.x + tile.width).toBeLessThanOrEqual(479.01);
            expect(tile.y + tile.height).toBeLessThanOrEqual(269.01);
        }
    });

    it('folds a tile under 6 on a side into Other, and makes one when there is none', () => {
        const tree = shareTree(
            {
                id: 'r',
                label: 'R',
                children: [
                    { id: 'a', label: 'A', value: 1000 },
                    { id: 'b', label: 'B', value: 1 },
                ],
            },
            6,
        );
        const tiles = treemapTiles(tree, 200, 100);
        expect(tiles.map((tile) => tile.node.key)).toEqual(['a', 'r\u0000other']);
        expect(tiles[1]!.node.holds.map((node) => node.id)).toEqual(['b']);
        expect(tiles[1]!.width).toBeGreaterThanOrEqual(6);
        expect(tiles[1]!.height).toBeGreaterThanOrEqual(6);
        expect(tiles[1]!.share).toBe(1);
    });

    it('gives an Other under 6 on a side room enough to be a target', () => {
        const tree = shareTree(
            {
                id: 'r',
                label: 'R',
                children: [
                    ...['a', 'b', 'c', 'd', 'e'].map((id) => ({ id, label: id, value: 2000 })),
                    { id: 'f', label: 'F', value: 1 },
                    { id: 'g', label: 'G', value: 1 },
                ],
            },
            6,
        );
        const tiles = treemapTiles(tree, 480, 270);
        const other = tiles.at(-1)!;
        expect(other.node.source).toBeNull();
        expect(Math.min(other.width, other.height)).toBeGreaterThanOrEqual(6);
        expect(tiles).toHaveLength(6);
    });

    it('draws a drilled level in its group colour', () => {
        const tree = shareTree(STOCK);
        const tiles = treemapTiles(shareTreeShown(tree, ['drivetrain']).chain.at(-1)!, 480, 200);
        expect(tiles.map((tile) => tile.node.key)).toEqual(['chains', 'cassettes', 'chainrings']);
        expect(new Set(tiles.map((tile) => tile.node.colour))).toEqual(new Set(['--series-1']));
    });
});

describe('sunburstCentreFit', () => {
    it('keeps words that fit the hole and cuts the rest with an ellipsis', () => {
        expect(SUNBURST_CENTRE_ROOM).toBe(84);
        expect(sunburstCentreFit('Stock', 13)).toBe('Stock');
        expect(sunburstCentreFit('Workshop tools', 13)).toBe('Workshop\u2026');
        expect(sunburstCentreFit('620 · 28%', 12)).toBe('620 · 28%');
        expect(
            Array.from(sunburstCentreFit('Workshop tools', 13)).length * 13 * 0.6,
        ).toBeLessThanOrEqual(84);
    });
});

describe('treemapTileWords', () => {
    it('draws words on a tile of 56 by 34 or more whose words fit', () => {
        expect(treemapTileWords(56, 34, 'Tub', '1')).toBe(true);
        expect(treemapTileWords(55, 34, 'Tub', '1')).toBe(false);
        expect(treemapTileWords(56, 33, 'Tub', '1')).toBe(false);
        expect(treemapTileWords(80, 40, 'Workshop tools', '1')).toBe(false);
        expect(treemapTileWords(160, 40, 'Workshop tools', 'EUR 260')).toBe(true);
    });
});

describe('sunburstArcs', () => {
    it('draws two rings, depth first, each child inside its parent', () => {
        const arcs = sunburstArcs(shareTree(STOCK));
        expect(arcs.slice(0, 4).map((arc) => [arc.node.key, arc.depth, arc.parent])).toEqual([
            ['drivetrain', 1, -1],
            ['chains', 2, 0],
            ['cassettes', 2, 0],
            ['chainrings', 2, 0],
        ]);
        expect(arcs[0]!.child).toBe(1);
        expect(arcs[0]).toMatchObject({ inner: SUNBURST_HOLE, outer: SUNBURST_MIDDLE, start: 0 });
        expect(arcs[1]).toMatchObject({ inner: SUNBURST_MIDDLE, outer: SUNBURST_RADIUS, start: 0 });
        expect(arcs[3]!.end).toBe(arcs[0]!.end);
        expect(arcs[0]!.end).toBeCloseTo((1470 / 4530) * Math.PI * 2, 10);
        const other = arcs.at(-1)!;
        expect(other.node.source).toBeNull();
        expect(other.child).toBe(-1);
        expect(other.end).toBe(Math.PI * 2);
    });

    it('shares each ring in tenths of the whole', () => {
        const arcs = sunburstArcs(shareTree(STOCK));
        const first = arcs.filter((arc) => arc.depth === 1);
        expect(first.reduce((sum, arc) => sum + arc.share, 0)).toBe(1000);
        expect(arcs.find((arc) => arc.node.key === 'pads')!.share).toBe(93);
    });

    it('draws nothing for nothing', () => {
        expect(sunburstArcs(shareTree({ id: 'r', label: 'R', children: [] }))).toEqual([]);
    });
});

describe('shareKeyAction', () => {
    // A first-ring branch (0) with two drawn children (1, 2), a leaf (3) and a branch with none
    // drawn (4).
    const MARKS: ShareMark[] = [
        { parent: -1, child: 1, branch: true },
        { parent: 0, child: -1, branch: false },
        { parent: 0, child: -1, branch: true },
        { parent: -1, child: -1, branch: false },
        { parent: -1, child: -1, branch: true },
    ];
    const key = (k: string, extra: object = {}) => ({ key: k, ...extra });

    it('walks the marks up and down, clamping, and Home and End', () => {
        expect(shareKeyAction(key('ArrowDown'), 0, MARKS)).toEqual({ kind: 'move', index: 1 });
        expect(shareKeyAction(key('ArrowDown'), 4, MARKS)).toEqual({ kind: 'move', index: 4 });
        expect(shareKeyAction(key('ArrowUp'), 0, MARKS)).toEqual({ kind: 'move', index: 0 });
        expect(shareKeyAction(key('ArrowUp'), -1, MARKS)).toEqual({ kind: 'move', index: 4 });
        expect(shareKeyAction(key('Home'), 3, MARKS)).toEqual({ kind: 'move', index: 0 });
        expect(shareKeyAction(key('End'), 0, MARKS)).toEqual({ kind: 'move', index: 4 });
    });

    it('enters a drawn child, goes into a branch, and does nothing at a leaf', () => {
        expect(shareKeyAction(key('ArrowRight'), 0, MARKS)).toEqual({ kind: 'move', index: 1 });
        expect(shareKeyAction(key('ArrowRight'), 2, MARKS)).toEqual({ kind: 'into', index: 2 });
        expect(shareKeyAction(key('ArrowRight'), 4, MARKS)).toEqual({ kind: 'into', index: 4 });
        expect(shareKeyAction(key('ArrowRight'), 3, MARKS)).toEqual({ kind: 'held' });
        expect(shareKeyAction(key('ArrowLeft'), 4, MARKS, true)).toEqual({
            kind: 'into',
            index: 4,
        });
    });

    it('climbs to the parent, goes up a level from the top, and does nothing at the root', () => {
        expect(shareKeyAction(key('ArrowLeft'), 2, MARKS)).toEqual({ kind: 'move', index: 0 });
        expect(shareKeyAction(key('ArrowLeft'), 3, MARKS, false, true)).toEqual({ kind: 'up' });
        expect(shareKeyAction(key('ArrowLeft'), 3, MARKS)).toEqual({ kind: 'held' });
        expect(shareKeyAction(key('ArrowRight'), 3, MARKS, true, true)).toEqual({ kind: 'up' });
    });

    it('never goes into or up a level on a held key, and presses once', () => {
        expect(shareKeyAction(key('ArrowRight', { repeat: true }), 4, MARKS)).toEqual({
            kind: 'held',
        });
        expect(shareKeyAction(key('ArrowLeft', { repeat: true }), 3, MARKS, false, true)).toEqual({
            kind: 'held',
        });
        expect(shareKeyAction(key('ArrowRight', { repeat: true }), 0, MARKS)).toEqual({
            kind: 'move',
            index: 1,
        });
        expect(shareKeyAction(key('Enter'), 3, MARKS)).toEqual({ kind: 'press' });
        expect(shareKeyAction(key(' '), 4, MARKS)).toEqual({ kind: 'into', index: 4 });
        expect(shareKeyAction(key('Enter', { repeat: true }), 3, MARKS)).toEqual({ kind: 'held' });
    });

    it('lets go with Escape, and leaves modified keys and empty charts to the browser', () => {
        expect(shareKeyAction(key('Escape'), 1, MARKS)).toEqual({ kind: 'release' });
        expect(shareKeyAction(key('Escape'), -1, MARKS)).toBeNull();
        expect(shareKeyAction(key('ArrowDown', { altKey: true }), 0, MARKS)).toBeNull();
        expect(shareKeyAction(key('Home', { ctrlKey: true }), 0, MARKS)).toBeNull();
        expect(shareKeyAction(key('ArrowDown'), 0, [])).toBeNull();
        expect(shareKeyAction(key('Enter'), -1, MARKS)).toBeNull();
        expect(shareKeyAction(key('a'), 0, MARKS)).toBeNull();
    });
});
