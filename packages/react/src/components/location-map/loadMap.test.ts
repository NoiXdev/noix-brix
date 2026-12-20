import { describe, expect, it, vi } from 'vitest';
import { loadMap } from './loadMap';

describe('loadMap', () => {
    it('loads the library, whose map and tile layer the family calls', async () => {
        const library = await loadMap();
        expect(typeof library.map).toBe('function');
        expect(typeof library.tileLayer).toBe('function');
    });

    it('loads it once for every caller after a success', async () => {
        expect(loadMap()).toBe(loadMap());
        await loadMap();
    });
});

describe('loadMap, with the library under another shape', () => {
    it('reads the library from the namespace when it has no default', async () => {
        vi.resetModules();
        vi.doMock('leaflet', () => ({ map: () => null, tileLayer: () => null }));
        const fresh = await import('./loadMap');
        const library = await fresh.loadMap();
        expect(typeof library.map).toBe('function');
        vi.doUnmock('leaflet');
        vi.resetModules();
    });

    it('refuses a module that is not the library', async () => {
        vi.resetModules();
        vi.doMock('leaflet', () => ({ other: 1, default: { other: 2 } }));
        const fresh = await import('./loadMap');
        await expect(fresh.loadMap()).rejects.toThrow(TypeError);
        vi.doUnmock('leaflet');
        vi.resetModules();
    });
});

describe('loadMap, after a failed import', () => {
    it('does not keep the rejection: the next call imports again', async () => {
        vi.resetModules();
        let attempts = 0;
        vi.doMock('leaflet', () => {
            attempts++;
            if (attempts === 1) throw new Error('offline');
            return { map: () => null, tileLayer: () => null };
        });
        const fresh = await import('./loadMap');
        await expect(fresh.loadMap()).rejects.toThrow();
        const second = await fresh.loadMap();
        expect(typeof second.map).toBe('function');
        expect(attempts).toBe(2);
        vi.doUnmock('leaflet');
        vi.resetModules();
    });
});
