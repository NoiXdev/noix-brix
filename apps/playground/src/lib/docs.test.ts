import { afterEach, describe, expect, it, vi } from 'vitest';
import { docsUrl, hasDocs } from './docs';

afterEach(() => {
    vi.unstubAllEnvs();
});

describe('the docs address', () => {
    it('points at the published reference by default, with the Vue tab preselected', () => {
        expect(docsUrl('button')).toBe('https://docs.noix.dev/brix/components/button/#vue');
    });

    it('takes the address from VITE_DOCS_URL when it is set', () => {
        vi.stubEnv('VITE_DOCS_URL', 'https://docs.example.test');
        expect(docsUrl('data-table')).toBe(
            'https://docs.example.test/brix/components/data-table/#vue',
        );
    });

    it('does not double a trailing slash on the setting', () => {
        vi.stubEnv('VITE_DOCS_URL', 'https://docs.example.test//');
        expect(docsUrl('card')).toBe('https://docs.example.test/brix/components/card/#vue');
    });

    it('treats an empty setting as unset', () => {
        vi.stubEnv('VITE_DOCS_URL', '');
        expect(docsUrl('card')).toBe('https://docs.noix.dev/brix/components/card/#vue');
    });
});

describe('which families have a docs page', () => {
    it('knows a family that has an API file and one that has none', () => {
        expect(hasDocs('button')).toBe(true);
        expect(hasDocs('filter-check-menu')).toBe(true);
        expect(hasDocs('no-such-family')).toBe(false);
    });
});
