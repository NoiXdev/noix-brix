import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test, vi } from 'vitest';

/**
 * The navigation is the Vue catalogue's groups and names, filtered to the families this
 * application has a route for. Driven by a fixture route table, because the real one is empty
 * until the first family is ported and a derivation over nothing proves nothing.
 */
const View = () => null;
const fixture = vi.hoisted(() => ({
    routes: [] as { path: string; family?: string; view: () => null }[],
}));
vi.mock('./routes', () => fixture);

async function load() {
    vi.resetModules();
    return import('./catalogue');
}

describe('the catalogue', () => {
    test('is empty while no family is ported', async () => {
        fixture.routes = [];
        const { catalogue, portedCount } = await load();
        expect(catalogue).toEqual([]);
        expect(portedCount).toBe(0);
    });

    test('takes each ported family to its Vue group and name, in the Vue order', async () => {
        fixture.routes = [
            { path: '/card', family: 'card', view: View },
            { path: '/badge', family: 'badge', view: View },
            { path: '/input', family: 'input', view: View },
        ];
        const { catalogue } = await load();
        expect(catalogue).toEqual([
            { title: 'Controls', entries: [{ name: 'Input', path: '/input' }] },
            {
                title: 'Display',
                entries: [
                    { name: 'Badge', path: '/badge' },
                    { name: 'Card', path: '/card' },
                ],
            },
        ]);
    });

    test('finds a family whose Vue route is named after it rather than its path', async () => {
        // The Vue playground serves this family at `/filter-menu` under the route name
        // `filter-check-menu`, and the appearance picker at `/appearance`: one matches by
        // family and the other by path, and both have to land.
        fixture.routes = [
            { path: '/filter-menu', family: 'filter-check-menu', view: View },
            { path: '/appearance', family: 'appearance-picker', view: View },
        ];
        const { catalogue } = await load();
        expect(catalogue.flatMap((group) => group.entries.map((entry) => entry.name))).toEqual([
            'Filter menu',
            'Appearance picker',
        ]);
    });

    test('lists a page with no family under the Vue group of pages, and does not count it', async () => {
        // The two frame pages sit in the Vue catalogue's `Patterns` group, which holds pages
        // rather than families: they are navigable, and "ported" counts families only.
        fixture.routes = [
            { path: '/frames', family: 'frames', view: View },
            { path: '/frame-sidebar', view: View },
            { path: '/frame-centred', view: View },
        ];
        const { catalogue, portedCount } = await load();
        expect(catalogue).toEqual([
            { title: 'Structure & overlays', entries: [{ name: 'Frames', path: '/frames' }] },
            {
                title: 'Patterns',
                pages: true,
                entries: [
                    { name: 'Frame sidebar', path: '/frame-sidebar' },
                    { name: 'Frame centred', path: '/frame-centred' },
                ],
            },
        ]);
        expect(portedCount).toBe(1);
    });

    test('does not hand a page with no family to a Vue entry that names no route', async () => {
        // An entry still to port carries no route; a page route has no family, and the two
        // must not meet on `undefined`.
        fixture.routes = [{ path: '/frame-sidebar', view: View }];
        const { catalogue } = await load();
        expect(catalogue.flatMap((group) => group.entries.map((entry) => entry.name))).toEqual([
            'Frame sidebar',
        ]);
    });

    test('refuses a route the Vue catalogue cannot name, instead of dropping it', async () => {
        fixture.routes = [{ path: '/nowhere', family: 'nowhere', view: View }];
        await expect(load()).rejects.toThrow(/nowhere/);
    });

    test('counts the ported families against every family the Vue catalogue holds', async () => {
        fixture.routes = [{ path: '/badge', family: 'badge', view: View }];
        const { familyCount, portedCount } = await load();
        expect(portedCount).toBe(1);
        expect(familyCount).toBe(58);
    });
});

describe('the ported pages list', () => {
    test('counts the same families as the catalogue does', async () => {
        // Fails if `portedPaths.ts` and `routes.ts` disagree on which routes are families.
        // The real route table is loaded here, so the fixture above is put aside.
        vi.doUnmock('./routes');
        vi.resetModules();
        const { portedFamilyCount } = await import('./portedPaths');
        const { portedCount } = await import('./catalogue');
        expect(portedFamilyCount).toBe(portedCount);
        expect(portedFamilyCount).toBeGreaterThan(0);
    });

    test('imports nothing, so the Vue playground can compile it', () => {
        // A view import, a re-export or a dynamic import would pull JSX into the Vue application's build.
        const source = readFileSync(resolve(__dirname, 'portedPaths.ts'), 'utf8');
        expect(source).not.toMatch(/^\s*(import\s|export\b[^;]*\bfrom\s)|\bimport\(/m);
    });
});
