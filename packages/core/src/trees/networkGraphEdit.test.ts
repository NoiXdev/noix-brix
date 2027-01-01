import { describe, expect, it } from 'vitest';
import { graphCentres, graphDraw, type GraphDocument } from './networkGraph';
import {
    GRAPH_CARRY_STEP,
    GRAPH_HISTORY_LIMIT,
    applyGraphEdit,
    emptyGraphHistory,
    graphCarryStep,
    graphFreeKey,
    graphHistoryRecord,
    graphInverseChange,
    graphLinked,
    graphRedo,
    graphStoredPoint,
    graphUndo,
} from './networkGraphEdit';

const bench: GraphDocument = {
    version: 1,
    shelf: 'kept',
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes', stock: 3 },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'pads', label: 'Disc brake pads', group: 'Brakes' },
    ],
    edges: [
        { key: 'e1', from: 'road', to: 'tube', fitted: true },
        { key: 'e2', from: 'road', to: 'pads' },
    ],
    positions: { road: { x: 100, y: 50, own: 'kept' } as never },
};
const centres = { road: { x: 100, y: 50 }, tube: { x: 300, y: 50 }, pads: { x: 200, y: 150 } };

describe('applyGraphEdit', () => {
    it('moves a node, pins it, writes every other drawn centre and keeps unknown keys', () => {
        const out = applyGraphEdit(bench, { kind: 'move', key: 'road', x: 120, y: 66 }, centres)!;
        expect(out.change).toEqual({ kind: 'move', keys: ['road'] });
        expect(out.doc.positions).toEqual({
            road: { x: 120, y: 66, pinned: true, own: 'kept' },
            tube: { x: 300, y: 50 },
            pads: { x: 200, y: 150 },
        });
        expect(out.doc.shelf).toBe('kept');
        expect(bench.positions!.road).toEqual({ x: 100, y: 50, own: 'kept' });
    });

    it('changes nothing for a move onto where a pinned node stands, or of a missing node', () => {
        const pinned: GraphDocument = {
            ...bench,
            positions: { road: { x: 1, y: 2, pinned: true } },
        };
        expect(applyGraphEdit(pinned, { kind: 'move', key: 'road', x: 1, y: 2 })).toBeNull();
        expect(applyGraphEdit(bench, { kind: 'move', key: 'gone', x: 1, y: 2 })).toBeNull();
        expect(applyGraphEdit(bench, { kind: 'move', key: 'road', x: NaN, y: 2 })).toBeNull();
    });

    it('adds a node at a point, unpinned, and refuses a taken key', () => {
        const node = { key: 'chain', label: '11-speed chain' };
        const out = applyGraphEdit(bench, { kind: 'add', node, at: { x: 40, y: 80 } }, centres)!;
        expect(out.change).toEqual({ kind: 'add', keys: ['chain'] });
        expect(out.doc.nodes.at(-1)).toEqual(node);
        expect(out.doc.positions!.chain).toEqual({ x: 40, y: 80 });
        const taken = {
            kind: 'add',
            node: { key: 'road', label: 'x' },
            at: { x: 0, y: 0 },
        } as const;
        expect(applyGraphEdit(bench, taken)).toBeNull();
    });

    it('removes a node with every link that touches it, its position too', () => {
        const out = applyGraphEdit(bench, { kind: 'remove', key: 'road' }, centres)!;
        expect(out.change).toEqual({ kind: 'remove', keys: ['road', 'e1', 'e2'] });
        expect(out.doc.nodes.map((n) => n.key)).toEqual(['tube', 'pads']);
        expect(out.doc.edges).toEqual([]);
        expect(out.doc.positions!.road).toBeUndefined();
    });

    it('links two nodes under the first free key, never a node to itself or twice', () => {
        const out = applyGraphEdit(bench, { kind: 'link', from: 'tube', to: 'pads' }, centres)!;
        expect(out.change).toEqual({ kind: 'link', keys: ['link-1'] });
        expect(out.doc.edges.at(-1)).toEqual({ key: 'link-1', from: 'tube', to: 'pads' });
        expect(applyGraphEdit(bench, { kind: 'link', from: 'tube', to: 'road' })).toBeNull();
        expect(applyGraphEdit(bench, { kind: 'link', from: 'tube', to: 'tube' })).toBeNull();
        expect(
            applyGraphEdit(bench, { kind: 'link', from: 'tube', to: 'pads', key: 'e1' }),
        ).toBeNull();
    });

    it('unlinks by key, renames and pins, each one change', () => {
        const unlinked = applyGraphEdit(bench, { kind: 'unlink', key: 'e2' })!;
        expect(unlinked.change).toEqual({ kind: 'unlink', keys: ['e2'] });
        expect(unlinked.doc.edges.map((e) => e.key)).toEqual(['e1']);
        expect(applyGraphEdit(bench, { kind: 'unlink', key: 'gone' })).toBeNull();

        const renamed = applyGraphEdit(bench, { kind: 'rename', key: 'tube', label: 'Tube' })!;
        expect(renamed.change).toEqual({ kind: 'rename', keys: ['tube'] });
        expect(renamed.doc.nodes[1]).toEqual({ key: 'tube', label: 'Tube', group: 'Wheels' });
        expect(
            applyGraphEdit(bench, { kind: 'rename', key: 'tube', label: 'Inner tube' }),
        ).toBeNull();

        const pinned = applyGraphEdit(bench, { kind: 'pin', key: 'tube', pinned: true }, centres)!;
        expect(pinned.change).toEqual({ kind: 'pin', keys: ['tube'] });
        expect(pinned.doc.positions!.tube).toEqual({ x: 300, y: 50, pinned: true });
        const back = applyGraphEdit(pinned.doc, { kind: 'pin', key: 'tube', pinned: false })!;
        expect(back.doc.positions!.tube).toEqual({ x: 300, y: 50 });
        expect(applyGraphEdit(back.doc, { kind: 'pin', key: 'tube', pinned: false })).toBeNull();
    });

    it('pins a node at its drawn centre when one is given, as a layered layout draws it', () => {
        const drawnAt = { x: 410, y: 222 };
        const pinned = applyGraphEdit(
            bench,
            { kind: 'pin', key: 'tube', pinned: true, at: drawnAt },
            centres,
        )!;
        expect(pinned.doc.positions!.tube).toEqual({ x: 410, y: 222, pinned: true });
        // The layout keeps a pinned node at its pinned point, so the node stays where it was drawn.
        const layered = graphCentres(pinned.doc.nodes, pinned.doc.edges, {
            positions: pinned.doc.positions,
            layout: 'layered',
        });
        expect(layered.tube).toEqual(drawnAt);
    });
});

describe('graphDraw with an anchor', () => {
    it('keeps the anchor where it was while a carried node passes the start and the top', () => {
        const before = graphDraw(bench.nodes, bench.edges, centres);
        const tube = before.places.find((p) => p.key === 'tube')!;
        const carried = { ...centres, road: { x: -200, y: -120 } };
        const free = graphDraw(bench.nodes, bench.edges, carried);
        // Without the anchor the drawing starts at the carried node and the rest move.
        expect(free.places.find((p) => p.key === 'tube')!.cx).not.toBe(tube.cx);
        const kept = graphDraw(bench.nodes, bench.edges, carried, {
            anchor: { key: 'tube', x: tube.cx, y: tube.cy },
        });
        const at = (key: string) => kept.places.find((p) => p.key === key)!;
        expect([at('tube').cx, at('tube').cy]).toEqual([tube.cx, tube.cy]);
        const pads = before.places.find((p) => p.key === 'pads')!;
        expect([at('pads').cx, at('pads').cy]).toEqual([pads.cx, pads.cy]);
        // The carried node moved by exactly what the carry moved it.
        const road = before.places.find((p) => p.key === 'road')!;
        expect(at('road').cx - road.cx).toBe(-300);
        expect(at('road').cy - road.cy).toBe(-170);
    });

    it('keeps the anchor in right to left too', () => {
        const before = graphDraw(bench.nodes, bench.edges, centres, { dir: 'rtl' });
        const tube = before.places.find((p) => p.key === 'tube')!;
        const carried = { ...centres, tube: centres.tube, pads: { x: 900, y: 150 } };
        const kept = graphDraw(bench.nodes, bench.edges, carried, {
            dir: 'rtl',
            anchor: { key: 'tube', x: tube.cx, y: tube.cy },
        });
        expect(kept.places.find((p) => p.key === 'tube')!.cx).toBe(tube.cx);
    });
});

describe('the history', () => {
    it('remembers 50 changes, and undo says the change that takes one back', () => {
        let history = emptyGraphHistory();
        for (let i = 0; i < GRAPH_HISTORY_LIMIT + 5; i += 1) {
            history = graphHistoryRecord(history, bench, { kind: 'move', keys: ['road'] });
        }
        expect(history.past).toHaveLength(50);
        const added = applyGraphEdit(bench, {
            kind: 'add',
            node: { key: 'chain', label: 'Chain' },
            at: { x: 0, y: 0 },
        })!;
        history = graphHistoryRecord(emptyGraphHistory(), bench, added.change);
        const undone = graphUndo(history, {
            ...added.doc,
            view: { layout: 'free', zoom: 2, x: 0, y: 0 },
        })!;
        expect(undone.doc.nodes).toBe(bench.nodes);
        expect(undone.doc.view).toEqual({ layout: 'free', zoom: 2, x: 0, y: 0 });
        expect(undone.change).toEqual({ kind: 'remove', keys: ['chain'] });
        const redone = graphRedo(undone.history, undone.doc)!;
        expect(redone.doc.nodes).toBe(added.doc.nodes);
        expect(redone.change).toEqual({ kind: 'add', keys: ['chain'] });
        expect(graphUndo(emptyGraphHistory(), bench)).toBeNull();
        expect(graphRedo(emptyGraphHistory(), bench)).toBeNull();
    });

    it('inverts each kind and skips the view and a layout', () => {
        expect(graphInverseChange({ kind: 'link', keys: ['a'] })).toEqual({
            kind: 'unlink',
            keys: ['a'],
        });
        expect(graphInverseChange({ kind: 'unlink', keys: ['a'] })).toEqual({
            kind: 'link',
            keys: ['a'],
        });
        expect(graphInverseChange({ kind: 'remove', keys: ['a', 'b'] })).toEqual({
            kind: 'add',
            keys: ['a', 'b'],
        });
        expect(graphInverseChange({ kind: 'rename', keys: ['a'] })).toEqual({
            kind: 'rename',
            keys: ['a'],
        });
        const history = emptyGraphHistory();
        expect(graphHistoryRecord(history, bench, { kind: 'view', keys: [] })).toBe(history);
        expect(graphHistoryRecord(history, bench, { kind: 'layout', keys: [] })).toBe(history);
    });
});

describe('the helpers', () => {
    it('finds a free key, and whether two nodes are linked either way', () => {
        expect(graphFreeKey(['link-1', 'link-3'], 'link')).toBe('link-2');
        expect(graphFreeKey([], 'node')).toBe('node-1');
        expect(graphLinked(bench.edges, 'tube', 'road')).toBe(true);
        expect(graphLinked(bench.edges, 'tube', 'pads')).toBe(false);
    });

    it('steps a carry 16px, 4px with Shift, in the reading direction', () => {
        expect(GRAPH_CARRY_STEP).toEqual({ step: 16, fine: 4 });
        expect(graphCarryStep({ x: 10, y: 10 }, 'end')).toEqual({ x: 26, y: 10 });
        expect(graphCarryStep({ x: 10, y: 10 }, 'start', true)).toEqual({ x: 6, y: 10 });
        expect(graphCarryStep({ x: 10, y: 10 }, 'up')).toEqual({ x: 10, y: -6 });
        expect(graphCarryStep({ x: 10, y: 10 }, 'down', true)).toEqual({ x: 10, y: 14 });
    });

    it('reads the stored point under a canvas point, mirrored for right to left', () => {
        for (const dir of ['ltr', 'rtl'] as const) {
            const at = graphCentres(bench.nodes, bench.edges, { positions: centres });
            const drawing = graphDraw(bench.nodes, bench.edges, at, { dir });
            const tube = drawing.places.find((p) => p.key === 'tube')!;
            expect(graphStoredPoint(drawing, at, { x: tube.cx, y: tube.cy }, dir)).toEqual({
                x: 300,
                y: 50,
            });
            const shifted = dir === 'rtl' ? tube.cx - 10 : tube.cx + 10;
            expect(graphStoredPoint(drawing, at, { x: shifted, y: tube.cy + 5 }, dir)).toEqual({
                x: 310,
                y: 55,
            });
        }
    });
});
