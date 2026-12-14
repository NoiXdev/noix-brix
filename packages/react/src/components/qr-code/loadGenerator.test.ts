import { describe, expect, it, vi } from 'vitest';
import { loadGenerator } from './loadGenerator';

describe('loadGenerator', () => {
    it('loads the generator, whose encode the family calls', async () => {
        const generator = await loadGenerator();
        expect(typeof generator.encode).toBe('function');
    });

    it('loads it once for every caller after a success', async () => {
        expect(loadGenerator()).toBe(loadGenerator());
        await loadGenerator();
    });
});

describe('loadGenerator, after a failed import', () => {
    it('does not keep the rejection: the next call imports again', async () => {
        vi.resetModules();
        let attempts = 0;
        vi.doMock('uqr', () => {
            attempts++;
            if (attempts === 1) throw new Error('offline');
            return { encode: () => ({ size: 0, data: [] }) };
        });
        const fresh = await import('./loadGenerator');
        await expect(fresh.loadGenerator()).rejects.toThrow();
        const second = await fresh.loadGenerator();
        expect(typeof second.encode).toBe('function');
        expect(attempts).toBe(2);
        vi.doUnmock('uqr');
        vi.resetModules();
    });
});
