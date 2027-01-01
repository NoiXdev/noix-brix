import { describe, expect, it } from 'vitest';
import { GRAPH_SEPARATE_PASSES, graphSeparate } from './networkGraphSeparate';

const size = { width: 144, height: 36 };

describe('graphSeparate', () => {
    it('compares only the nodes near one another, not every pair', () => {
        // Four hundred parts on a grid whose boxes never touch: one round, and a handful of
        // comparisons each, where every pair would be 79,800.
        const keys = Array.from({ length: 400 }, (_, i) => `p${i}`);
        const at = new Map(
            keys.map((key, i) => [key, { x: (i % 20) * 200, y: Math.floor(i / 20) * 60 }]),
        );
        const work = graphSeparate(keys, at, new Set(), size);
        expect(work.passes).toBe(1);
        expect(work.checks).toBeLessThanOrEqual(keys.length * 4);
    });

    it('parts a staircase of overlapping free nodes until no two boxes touch, within its rounds', () => {
        const keys = Array.from({ length: 12 }, (_, i) => `p${i}`);
        const at = new Map(keys.map((key, i) => [key, { x: i * 30, y: i * 5 }]));
        const work = graphSeparate(keys, at, new Set(['p0']), size);
        expect(work.passes).toBeLessThanOrEqual(GRAPH_SEPARATE_PASSES);
        expect(at.get('p0')).toEqual({ x: 0, y: 0 });
        let overlaps = 0;
        for (let i = 0; i < keys.length; i += 1) {
            for (let j = i + 1; j < keys.length; j += 1) {
                const a = at.get(keys[i]!)!;
                const b = at.get(keys[j]!)!;
                if (Math.abs(a.x - b.x) < size.width && Math.abs(a.y - b.y) < size.height)
                    overlaps += 1;
            }
        }
        expect(overlaps).toBe(0);
    });

    it('leaves two stored nodes that overlap where they are', () => {
        const at = new Map([
            ['a', { x: 0, y: 0 }],
            ['b', { x: 4, y: 4 }],
        ]);
        const work = graphSeparate(['a', 'b'], at, new Set(['a', 'b']), size);
        expect(work).toEqual({ passes: 1, checks: 0 });
        expect(at.get('b')).toEqual({ x: 4, y: 4 });
    });
});
