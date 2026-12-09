import { describe, expect, it } from 'vitest';
import { nextRegionId } from './regionId';

describe('nextRegionId', () => {
    it('hands out a new id on every call, with the prefix', () => {
        const first = nextRegionId('card');
        const second = nextRegionId('section');
        expect(first).toMatch(/^brix-card-\d+$/);
        expect(second).toMatch(/^brix-section-\d+$/);
        expect(Number(second.split('-').at(-1))).toBe(Number(first.split('-').at(-1)) + 1);
    });

    it('keeps its count on globalThis, shared with another copy of the module', () => {
        const key = Symbol.for('noix.brix.region-id');
        const store = globalThis as { [key: symbol]: number | undefined };
        const before = store[key] ?? 0;
        nextRegionId('card');
        expect(store[key]).toBe(before + 1);
    });
});
