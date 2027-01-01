import { describe, expect, it } from 'vitest';
import {
    TREE_DIAGRAM_PILL,
    treeDiagramBelow,
    treeDiagramBranch,
    treeDiagramClampZoom,
    treeDiagramDepth,
    treeDiagramDrawn,
    treeDiagramFit,
    treeDiagramInView,
    treeDiagramLayout,
    treeDiagramMarks,
    treeDiagramMatches,
    treeDiagramOpenTo,
    treeDiagramPath,
    treeDiagramPathSet,
    treeDiagramPointerPlace,
    treeDiagramReveal,
    treeDiagramScope,
    treeDiagramZoomAt,
    type TreeDiagramPlace,
} from './treeDiagram';

// The workshop's people, as the approved page draws them.
const PEOPLE = [
    { key: 'w', label: 'The workshop', detail: 'Hannah Voss, owner' },
    { key: 'desk', parentKey: 'w', label: 'Front desk', detail: 'Lea Frank' },
    { key: 'bench', parentKey: 'w', label: 'Repair bench', detail: 'Jonas Weber, lead' },
    { key: 'store', parentKey: 'w', label: 'Parts store', detail: 'Mara Linden' },
    { key: 'hire', parentKey: 'w', label: 'Hire fleet', detail: 'Tom Albers' },
    { key: 'wheels', parentKey: 'bench', label: 'Wheels', detail: 'Ida Roth' },
    { key: 'drive', parentKey: 'bench', label: 'Drivetrain', detail: 'Nils Berg' },
    { key: 'ebike', parentKey: 'bench', label: 'E-bikes', detail: 'Pavel Idris' },
    { key: 'order', parentKey: 'store', label: 'Ordering', detail: 'Nora Albers' },
];

const at = (places: readonly TreeDiagramPlace[], key: string) =>
    places.find((place) => place.key === key)!;

describe('treeDiagramLayout', () => {
    it('places a top-down tree: parents centred over their children, siblings 24px apart', () => {
        const { places, width, height } = treeDiagramLayout(PEOPLE);
        expect(places.map((place) => place.key)).toEqual([
            'w',
            'desk',
            'bench',
            'wheels',
            'drive',
            'ebike',
            'store',
            'order',
            'hire',
        ]);
        const unit = 200 + 24;
        // The bench's three children sit side by side a unit apart, one level down.
        expect(at(places, 'drive').x - at(places, 'wheels').x).toBe(unit);
        expect(at(places, 'ebike').x - at(places, 'drive').x).toBe(unit);
        expect(at(places, 'wheels').y).toBe(2 * (64 + 48));
        // Every parent is centred over its children.
        expect(at(places, 'bench').x).toBe(at(places, 'drive').x);
        expect(at(places, 'store').x).toBe(at(places, 'order').x);
        const tops = ['desk', 'bench', 'store', 'hire'].map((key) => at(places, key).x);
        expect(at(places, 'w').x).toBe((tops[0]! + tops[3]!) / 2);
        // No two boxes overlap.
        for (const a of places) {
            for (const b of places) {
                if (a === b || a.y !== b.y) continue;
                expect(Math.abs(a.x - b.x)).toBeGreaterThanOrEqual(unit);
            }
        }
        expect(Math.min(...places.map((place) => place.x))).toBe(0);
        expect(width).toBe(Math.max(...places.map((place) => place.x + 200)));
        expect(height).toBe(3 * 64 + 2 * 48);
    });

    it('draws only what is open, and marks a shut branch', () => {
        const { places } = treeDiagramLayout(PEOPLE, { open: ['w', 'store'] });
        expect(places.map((place) => place.key)).toEqual([
            'w',
            'desk',
            'bench',
            'store',
            'order',
            'hire',
        ]);
        const bench = at(places, 'bench');
        expect(bench).toMatchObject({ hasChildren: true, open: false, level: 2 });
        // The stub runs from the card's foot half a level down.
        expect(bench.stub).toEqual({
            x1: bench.x + 100,
            y1: bench.y + 64,
            x2: bench.x + 100,
            y2: bench.y + 64 + 24,
        });
        expect(at(places, 'order')).toMatchObject({ position: 1, setSize: 1, parent: 'store' });
    });

    it('joins each child to its parent in orthogonal elbows', () => {
        const { places, links } = treeDiagramLayout(PEOPLE);
        const link = links.find((each) => each.key === 'order')!;
        const store = at(places, 'store');
        const order = at(places, 'order');
        const mid = store.y + 64 + 24;
        expect(link).toEqual({
            key: 'order',
            parent: 'store',
            d: `M${store.x + 100} ${store.y + 64} L${store.x + 100} ${mid} L${order.x + 100} ${mid} L${order.x + 100} ${order.y}`,
        });
        expect(links).toHaveLength(PEOPLE.length - 1);
    });

    it('mirrors the depth axis upwards: the root at the foot', () => {
        const down = treeDiagramLayout(PEOPLE);
        const up = treeDiagramLayout(PEOPLE, { orientation: 'up' });
        expect(up.height).toBe(down.height);
        for (const place of up.places) {
            const twin = at(down.places, place.key);
            expect(place.x).toBe(twin.x);
            expect(place.y).toBe(down.height - twin.y - 64);
        }
        expect(at(up.places, 'w').y).toBe(up.height - 64);
    });

    it('runs across in the reading direction, the root at the inline start', () => {
        const across = treeDiagramLayout(PEOPLE, { orientation: 'across' });
        const root = at(across.places, 'w');
        expect(root.x).toBe(0);
        expect(at(across.places, 'bench').x).toBe(200 + 48);
        // Siblings stand in a column, 12px apart.
        expect(at(across.places, 'drive').y - at(across.places, 'wheels').y).toBe(64 + 12);
        const rtl = treeDiagramLayout(PEOPLE, { orientation: 'across', dir: 'rtl' });
        expect(at(rtl.places, 'w').x).toBe(rtl.width - 200);
        const reverse = treeDiagramLayout(PEOPLE, { orientation: 'across-reverse' });
        expect(at(reverse.places, 'w').x).toBe(reverse.width - 200);
        // Right to left mirrors `across-reverse` back to the start.
        const reverseRtl = treeDiagramLayout(PEOPLE, {
            orientation: 'across-reverse',
            dir: 'rtl',
        });
        expect(at(reverseRtl.places, 'w').x).toBe(0);
    });

    it('mirrors the sibling order top-down in a right-to-left page', () => {
        const ltr = treeDiagramLayout(PEOPLE);
        const rtl = treeDiagramLayout(PEOPLE, { dir: 'rtl' });
        expect(at(rtl.places, 'desk').x).toBe(ltr.width - at(ltr.places, 'desk').x - 200);
        expect(at(rtl.places, 'desk').x).toBeGreaterThan(at(rtl.places, 'hire').x);
    });

    it('stacks a team of leaves under its lead with `compact`', () => {
        const { places, links, width } = treeDiagramLayout(PEOPLE, { compact: true });
        const bench = at(places, 'bench');
        const kids = ['wheels', 'drive', 'ebike'].map((key) => at(places, key));
        expect(kids.map((kid) => kid.stacked)).toEqual([true, true, true]);
        expect(kids.map((kid) => kid.x)).toEqual([bench.x + 24, bench.x + 24, bench.x + 24]);
        expect(kids.map((kid) => kid.y - kids[0]!.y)).toEqual([0, 76, 152]);
        expect(kids[0]!.y).toBe(bench.y + 64 + 24);
        // The spine runs down the stack's start side, into each card's start edge.
        expect(links.find((link) => link.key === 'drive')!.d).toBe(
            `M${bench.x + 12} ${bench.y + 64} L${bench.x + 12} ${kids[1]!.y + 32} L${kids[1]!.x} ${kids[1]!.y + 32}`,
        );
        // Four top branches side by side, where the tree without it is six units wide.
        expect(width).toBeLessThan(treeDiagramLayout(PEOPLE).width);
        // Across, `compact` changes nothing.
        expect(treeDiagramLayout(PEOPLE, { compact: true, orientation: 'across' })).toEqual(
            treeDiagramLayout(PEOPLE, { orientation: 'across' }),
        );
    });

    it('takes the pill box and its gaps', () => {
        const { places } = treeDiagramLayout(PEOPLE, {
            size: TREE_DIAGRAM_PILL,
            gap: { sibling: 16, level: 32 },
        });
        expect(at(places, 'drive').x - at(places, 'wheels').x).toBe(150 + 16);
        expect(at(places, 'bench').y).toBe(32 + 32);
        expect(at(places, 'bench')).toMatchObject({ width: 150, height: 32 });
    });

    it('draws the same shape the same wherever it appears', () => {
        const shape = (prefix: string, parentKey: string | null) => [
            { key: `${prefix}`, parentKey },
            { key: `${prefix}1`, parentKey: prefix },
            { key: `${prefix}2`, parentKey: prefix },
            { key: `${prefix}21`, parentKey: `${prefix}2` },
            { key: `${prefix}22`, parentKey: `${prefix}2` },
        ];
        const rows = [
            { key: 'r' },
            ...shape('a', 'r'),
            { key: 'm', parentKey: 'r' },
            ...shape('b', 'r'),
        ];
        const { places } = treeDiagramLayout(rows);
        for (const key of ['1', '2', '21', '22']) {
            expect(at(places, `a${key}`).x - at(places, 'a').x).toBe(
                at(places, `b${key}`).x - at(places, 'b').x,
            );
        }
    });

    it('lays out a forest, and a chain of any depth without recursion', () => {
        const forest = treeDiagramLayout([
            { key: 'a' },
            { key: 'b' },
            { key: 'b1', parentKey: 'b' },
        ]);
        expect(forest.places.map((place) => [place.key, place.x, place.y])).toEqual([
            ['a', 0, 0],
            ['b', 224, 0],
            ['b1', 224, 112],
        ]);
        const chain = Array.from({ length: 5000 }, (_, i) => ({
            key: `n${i}`,
            parentKey: i === 0 ? null : `n${i - 1}`,
        }));
        const deep = treeDiagramLayout(chain);
        expect(deep.places).toHaveLength(5000);
        expect(at(deep.places, 'n4999').y).toBe(4999 * 112);
    });

    it('treats an unloaded node as a parent', () => {
        const rows = [{ key: 'a' }, { key: 'b', parentKey: 'a', unloaded: true }];
        const { places } = treeDiagramLayout(rows, { open: ['a'] });
        expect(at(places, 'b')).toMatchObject({ hasChildren: true, open: false });
        expect(treeDiagramDrawn(rows, ['a', 'b'])[1]).toMatchObject({ open: true });
    });

    it('lays out nothing for no rows', () => {
        expect(treeDiagramLayout([])).toEqual({ places: [], links: [], width: 0, height: 0 });
    });
});

describe('treeDiagramOpenTo and treeDiagramPath', () => {
    it('opens every node with children to a depth', () => {
        expect(treeDiagramOpenTo(PEOPLE, 1)).toEqual(['w']);
        expect(treeDiagramOpenTo(PEOPLE, 2)).toEqual(['w', 'bench', 'store']);
        expect(treeDiagramOpenTo(PEOPLE, 0)).toEqual([]);
    });

    it('reads the path from the top down to a node', () => {
        expect(treeDiagramPath(PEOPLE, 'ebike')).toEqual(['w', 'bench', 'ebike']);
        expect(treeDiagramPath(PEOPLE, 'w')).toEqual(['w']);
        expect(treeDiagramPath(PEOPLE, 'nobody')).toEqual([]);
    });
});

describe('treeDiagramMatches and treeDiagramMarks', () => {
    it('finds by the title and the second line, and opens the way to each hit', () => {
        expect(treeDiagramMatches(PEOPLE, 'albers')).toEqual({
            keys: ['order', 'hire'],
            open: ['w', 'store'],
        });
        expect(treeDiagramMatches(PEOPLE, 'bike', ['label'])).toEqual({
            keys: ['ebike'],
            open: ['w', 'bench'],
        });
        expect(treeDiagramMatches(PEOPLE, '   ')).toEqual({ keys: [], open: [] });
        expect(treeDiagramMatches(PEOPLE, 'zz')).toEqual({ keys: [], open: [] });
    });

    it('cuts a text into its hits, ignoring case', () => {
        expect(treeDiagramMarks('Nora Albers', 'albers')).toEqual([
            { text: 'Nora ', hit: false },
            { text: 'Albers', hit: true },
        ]);
        expect(treeDiagramMarks('Aa aa', 'a')).toEqual([
            { text: 'A', hit: true },
            { text: 'a', hit: true },
            { text: ' ', hit: false },
            { text: 'a', hit: true },
            { text: 'a', hit: true },
        ]);
        expect(treeDiagramMarks('Wheels', '')).toEqual([{ text: 'Wheels', hit: false }]);
        expect(treeDiagramMarks('', 'a')).toEqual([]);
    });
});

describe('the view', () => {
    const { places } = treeDiagramLayout(PEOPLE);

    it('lists the places that touch a view grown by a margin', () => {
        const view = { x: 0, y: 112, width: 100, height: 50 };
        expect(treeDiagramInView(places, view)).toEqual(['desk']);
        expect(treeDiagramInView(places, view, 200).length).toBeGreaterThan(1);
    });

    it('fits the whole tree, never above 1, and fits a branch', () => {
        const whole = treeDiagramFit(places, { width: 800, height: 400 });
        expect(whole.zoom).toBeLessThanOrEqual(1);
        expect(whole.zoom).toBeGreaterThanOrEqual(0.25);
        const branch = treeDiagramFit(places, { width: 2000, height: 1000 }, 'order');
        expect(branch.zoom).toBe(2);
        expect(treeDiagramFit([], { width: 800, height: 400 })).toEqual({ zoom: 1, x: 0, y: 0 });
    });

    it('holds the zoom between its bounds', () => {
        expect(treeDiagramClampZoom(5)).toBe(2);
        expect(treeDiagramClampZoom(0.1)).toBe(0.25);
        expect(treeDiagramClampZoom(Number.NaN)).toBe(1);
        expect(treeDiagramClampZoom(1.234)).toBe(1.23);
    });

    it('keeps the point under the pointer while zooming', () => {
        expect(treeDiagramZoomAt({ x: 100, y: 50 }, { x: 200, y: 100 }, 1, 2)).toEqual({
            x: 400,
            y: 200,
        });
        expect(treeDiagramZoomAt({ x: 0, y: 0 }, { x: 10, y: 10 }, 1, 0.5)).toEqual({ x: 0, y: 0 });
    });

    it('scrolls a node into the box with room to spare, at any zoom', () => {
        const place = { x: 1000, y: 100, width: 200, height: 64 };
        expect(treeDiagramReveal(place, { x: 0, y: 0 }, { width: 600, height: 400 }, 1)).toEqual({
            x: 1224 - 600,
            y: 0,
        });
        expect(treeDiagramReveal(place, { x: 0, y: 0 }, { width: 600, height: 400 }, 0.5)).toEqual({
            x: 24,
            y: 0,
        });
        expect(treeDiagramReveal(place, { x: 2000, y: 0 }, { width: 600, height: 400 }, 1)).toEqual(
            {
                x: 976,
                y: 0,
            },
        );
    });
});

describe('treeDiagramPointerPlace', () => {
    const layout = treeDiagramLayout(PEOPLE);
    const bench = at(layout.places, 'bench');
    const centre = { x: bench.x + 100, y: bench.y + 32 };

    it('takes a node into the middle half of a card, the last of its children', () => {
        expect(treeDiagramPointerPlace(PEOPLE, layout, centre, 'order')).toEqual({
            place: { parentKey: 'bench', after: 'ebike', before: null, slot: 3 },
            into: 'bench',
            line: null,
        });
    });

    it('places it beside a card at its ends, with a line in the gap', () => {
        const target = treeDiagramPointerPlace(
            PEOPLE,
            layout,
            { x: bench.x + 10, y: bench.y + 32 },
            'order',
        );
        expect(target).toEqual({
            place: { parentKey: 'w', after: 'desk', before: 'bench', slot: 1 },
            into: null,
            line: { x: bench.x - 13, y: bench.y, width: 2, height: 64 },
        });
        const after = treeDiagramPointerPlace(
            PEOPLE,
            layout,
            { x: bench.x + 205, y: bench.y + 32 },
            'order',
        );
        expect(after?.place).toEqual({ parentKey: 'w', after: 'bench', before: 'store', slot: 2 });
    });

    it('reads the order of siblings right to left', () => {
        const rtl = treeDiagramLayout(PEOPLE, { dir: 'rtl' });
        const mirrored = at(rtl.places, 'bench');
        const target = treeDiagramPointerPlace(
            PEOPLE,
            rtl,
            { x: mirrored.x + 190, y: mirrored.y + 32 },
            'order',
            { dir: 'rtl' },
        );
        expect(target?.place).toMatchObject({ parentKey: 'w', before: 'bench' });
        expect(target?.line?.x).toBe(mirrored.x + 200 + 12 - 1);
    });

    it('refuses the dragged branch and nothing, and takes nothing into a refused node', () => {
        expect(treeDiagramPointerPlace(PEOPLE, layout, centre, 'bench')).toBeNull();
        expect(treeDiagramPointerPlace(PEOPLE, layout, centre, 'w')).toBeNull();
        expect(treeDiagramPointerPlace(PEOPLE, layout, { x: -500, y: -500 }, 'order')).toBeNull();
        const refused = treeDiagramPointerPlace(PEOPLE, layout, centre, 'order', {
            refuse: new Set(['bench']),
        });
        expect(refused?.into).toBeNull();
        expect(refused?.place).toMatchObject({ parentKey: 'w', after: 'bench' });
    });
});

describe('the layout never overlaps two nodes', () => {
    /** A small seeded generator, so a failure names the tree it found. */
    function random(seed: number): () => number {
        let state = seed >>> 0;
        return () => {
            state = (state * 1664525 + 1013904223) >>> 0;
            return state / 2 ** 32;
        };
    }
    function tree(seed: number): { key: string; parentKey: string | null }[] {
        const next = random(seed);
        const count = 2 + Math.floor(next() * 40);
        const rows = [{ key: 'n0', parentKey: null as string | null }];
        for (let i = 1; i < count; i += 1) {
            // Mostly under a recent node, so deep branches and wide teams of leaves both happen.
            const back = Math.floor(next() * Math.min(i, 6));
            rows.push({ key: `n${i}`, parentKey: next() < 0.1 ? null : `n${i - 1 - back}` });
        }
        return rows;
    }
    const overlaps = (a: TreeDiagramPlace, b: TreeDiagramPlace) =>
        a.x < b.x + b.width - 0.01 &&
        b.x < a.x + a.width - 0.01 &&
        a.y < b.y + b.height - 0.01 &&
        b.y < a.y + a.height - 0.01;

    const orientations = ['down', 'up', 'across', 'across-reverse'] as const;
    for (const orientation of orientations)
        for (const dir of ['ltr', 'rtl'] as const)
            for (const pill of [false, true])
                for (const compact of [false, true])
                    it(`${orientation}, ${dir}, ${pill ? 'pill' : 'card'}, compact ${compact}`, () => {
                        for (let seed = 1; seed <= 60; seed += 1) {
                            const { places } = treeDiagramLayout(tree(seed), {
                                orientation,
                                dir,
                                compact,
                                size: pill ? TREE_DIAGRAM_PILL : undefined,
                            });
                            for (let i = 0; i < places.length; i += 1)
                                for (let j = i + 1; j < places.length; j += 1)
                                    if (overlaps(places[i]!, places[j]!))
                                        throw new Error(
                                            `seed ${seed}: ${places[i]!.key} overlaps ${places[j]!.key}`,
                                        );
                        }
                    });

    it('keeps a stack clear of the subtree beside it', () => {
        // `a` stacks three leaves; `b` beside it has children two levels deep.
        const rows = [
            { key: 'r' },
            { key: 'a', parentKey: 'r' },
            { key: 'a1', parentKey: 'a' },
            { key: 'a2', parentKey: 'a' },
            { key: 'a3', parentKey: 'a' },
            { key: 'b', parentKey: 'r' },
            { key: 'b1', parentKey: 'b' },
            { key: 'b2', parentKey: 'b' },
            { key: 'b11', parentKey: 'b1' },
            { key: 'b12', parentKey: 'b1' },
        ];
        const { places } = treeDiagramLayout(rows, { compact: true });
        const stackEnd = Math.max(...['a1', 'a2', 'a3'].map((k) => at(places, k).x + 200));
        for (const key of ['b1', 'b2', 'b11', 'b12'])
            expect(at(places, key).x).toBeGreaterThanOrEqual(stackEnd + 24);
    });
});

describe('treeDiagramPointerPlace in a compact stack', () => {
    const rows = [
        { key: 'r' },
        { key: 'a', parentKey: 'r' },
        { key: 'a1', parentKey: 'a' },
        { key: 'a2', parentKey: 'a' },
        { key: 'b', parentKey: 'r' },
    ];
    for (const orientation of ['down', 'up'] as const)
        it(`draws a line across between two stacked siblings, ${orientation}`, () => {
            const layout = treeDiagramLayout(rows, { compact: true, orientation });
            const a2 = at(layout.places, 'a2');
            const a1 = at(layout.places, 'a1');
            // The edge of a2 that faces a1.
            const facing = orientation === 'down' ? a2.y + 4 : a2.y + a2.height - 4;
            const target = treeDiagramPointerPlace(
                rows,
                layout,
                { x: a2.x + 100, y: facing },
                'b',
                { orientation },
            );
            expect(target?.place).toEqual({ parentKey: 'a', after: 'a1', before: 'a2', slot: 1 });
            expect(target?.line).toMatchObject({ x: a2.x, width: 200, height: 2 });
            const middle = orientation === 'down' ? (a1.y + 64 + a2.y) / 2 : (a2.y + 64 + a1.y) / 2;
            expect(target!.line!.y).toBe(middle - 1);
        });
});

describe('ten thousand nodes', () => {
    it('lays out, finds a path and opens to a level well inside a second', () => {
        const rows: { key: string; parentKey: string | null }[] = [{ key: 'k0', parentKey: null }];
        for (let i = 1; i < 10_000; i += 1)
            rows.push({ key: `k${i}`, parentKey: `k${Math.floor((i - 1) / 4)}` });
        const started = performance.now();
        treeDiagramLayout(rows, { compact: true });
        treeDiagramPath(rows, 'k9999');
        treeDiagramOpenTo(rows, 3);
        treeDiagramMatches(
            rows.map((row) => ({ ...row, label: row.key })),
            'k99',
        );
        const scope = treeDiagramScope(rows, 'k1');
        treeDiagramPathSet(
            rows,
            rows.filter((_, i) => i % 3 === 0).map((row) => row.key),
        );
        treeDiagramDepth(scope);
        treeDiagramBelow(rows);
        for (let i = 0; i < 200; i += 1) treeDiagramBranch(rows, 'k1');
        expect(performance.now() - started).toBeLessThan(3000);
    });
});

describe('the scope, the paths, the depth and the counts', () => {
    it('keeps a branch, its root drawn as a top node', () => {
        const scope = treeDiagramScope(PEOPLE, 'bench');
        expect(scope.map((row) => row.key)).toEqual(['bench', 'wheels', 'drive', 'ebike']);
        expect(scope[0]!.parentKey).toBeNull();
        expect(treeDiagramScope(PEOPLE, null)).toEqual(PEOPLE);
        expect(treeDiagramScope(PEOPLE, 'nobody')).toEqual(PEOPLE);
        // Children listed before their parent are kept too.
        const late = [{ key: 'c', parentKey: 'b' }, { key: 'b', parentKey: 'a' }, { key: 'a' }];
        expect(treeDiagramScope(late, 'a').map((row) => row.key)).toEqual(['c', 'b', 'a']);
    });

    it('takes every key on the paths to the root, once', () => {
        expect([...treeDiagramPathSet(PEOPLE, ['drive', 'order'])].sort()).toEqual(
            ['bench', 'drive', 'order', 'store', 'w'].sort(),
        );
        expect(treeDiagramPathSet(PEOPLE, ['nobody']).size).toBe(0);
        const loop = [
            { key: 'a', parentKey: 'b' },
            { key: 'b', parentKey: 'a' },
        ];
        expect([...treeDiagramPathSet(loop, ['a'])].sort()).toEqual(['a', 'b']);
    });

    it('measures the depth, the branch and the count under each node', () => {
        expect(treeDiagramDepth(PEOPLE)).toBe(3);
        expect(treeDiagramDepth([])).toBe(0);
        expect(treeDiagramBranch(PEOPLE, 'bench')).toEqual(['bench', 'wheels', 'drive', 'ebike']);
        expect(treeDiagramBranch(PEOPLE, 'nobody')).toEqual([]);
        const below = treeDiagramBelow(PEOPLE);
        expect(below.get('w')).toBe(8);
        expect(below.get('bench')).toBe(3);
        expect(below.get('desk')).toBe(0);
        // A chain deeper than any call stack.
        const chain = [{ key: 'c0', parentKey: null as string | null }];
        for (let i = 1; i < 50_000; i += 1) chain.push({ key: `c${i}`, parentKey: `c${i - 1}` });
        expect(treeDiagramBelow(chain).get('c0')).toBe(49_999);
    });
});
