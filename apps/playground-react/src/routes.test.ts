import { describe, expect, test } from 'vitest';
import { portedCount } from './catalogue';
import facts from './facts.generated.json';
import { portedFamilyCount, portedPages } from './portedPaths';
import { routes } from './routes';

/**
 * The route table against the React facts file, both ways. A family with facts and no route is
 * a ported family nobody can open; a route naming a family with no facts is a page whose
 * `FamilyPage` throws the moment it is opened (`No generated facts for …`).
 */
describe('the route table', () => {
    test('gives every family in the React facts file exactly one route', () => {
        for (const family of Object.keys(facts)) {
            expect(
                routes.filter((route) => route.family === family),
                `${family} has no single route`,
            ).toHaveLength(1);
        }
    });

    test('names no family that is not in the React facts file', () => {
        const known = new Set(Object.keys(facts));
        expect(
            routes
                .map((route) => route.family)
                .filter((family) => family !== undefined && !known.has(family)),
        ).toEqual([]);
    });

    test('lets a page with no family be a bleed page, and nothing else', () => {
        // A route without a family is a page of the Vue catalogue's `pages` groups. The three
        // frame pages are the only ones here, and both are full-bleed like their Vue routes.
        expect(
            routes.filter((route) => route.family === undefined).map((route) => route.path),
        ).toEqual(['/frame-centred', '/frame-sidebar', '/frame-list-detail']);
        for (const route of routes.filter((entry) => entry.family === undefined)) {
            expect(route.bleed, route.path).toBe(true);
        }
        expect(routes.filter((route) => route.family !== undefined && route.bleed)).toEqual([]);
    });

    test('holds no two routes on one path, and none on the start page', () => {
        const paths = routes.map((route) => route.path);
        expect(new Set(paths).size).toBe(paths.length);
        // `/` is the shell's own start page, drawn when no route matches.
        expect(paths).not.toContain('/');
        for (const path of paths) expect(path).toMatch(/^\/[a-z0-9-]+$/);
    });

    test("is restated, path and family, by the Vue shell's list of ported pages", () => {
        // `portedPaths.ts` repeats this table without the views, because the Vue playground
        // compiles it and cannot import JSX. Fails if a route is added, moved or renamed on one
        // side only.
        expect(portedPages).toEqual(
            routes.map(({ path, family }) => (family === undefined ? { path } : { path, family })),
        );
    });

    test('counts the same families in the ported pages list as the catalogue does', () => {
        // Fails if `portedPaths.ts` and `routes.ts` disagree on which routes are families. It
        // stands here, and not in the catalogue's suite, because it needs the real route table,
        // which imports every view: loaded at the top of a file it is collected before any case,
        // where the catalogue's suite, which mocks the table, loaded it inside the case (3.8 s
        // unloaded, against the 5 s a case has).
        expect(portedFamilyCount).toBe(portedCount);
        expect(portedFamilyCount).toBeGreaterThan(0);
    });
});
