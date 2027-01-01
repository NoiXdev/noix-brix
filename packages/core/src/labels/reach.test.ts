import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The whole table of defaults reaches a bundle only through the modules that import it. These
// cases hold the core side of that: no module of core's shipped source but the two that compose
// and re-export the table imports it or the merge over it, and none but those two reaches
// `labels.ts` at runtime at all (a type-only import is allowed). They read the source text, as the
// bundler would, never the types.

const src = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** The shipped source files below `dir`, by their path relative to `src`. */
function shipped(dir: string): string[] {
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const path = resolve(dir, entry.name);
        if (entry.isDirectory()) return shipped(path);
        return entry.name.endsWith('.ts') && !entry.name.endsWith('.test.ts')
            ? [relative(src, path)]
            : [];
    });
}

/** The names a module imports or re-exports at runtime by name, with each one's specifier. */
function runtimeNames(source: string): { name: string; from: string }[] {
    const named = /(?:import|export)\s+(type\s+)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g;
    return [...source.matchAll(named)].flatMap(([, typeOnly, list, from]) =>
        typeOnly
            ? []
            : list!
                  .split(',')
                  .map((part) => part.trim())
                  .filter((part) => part !== '' && !part.startsWith('type '))
                  .map((part) => ({ name: part.split(/\s+as\s+/)[0]!, from: from! })),
    );
}

/**
 * Whether the module at `file` (relative to `src`) reaches `labels.ts` at runtime: by any import
 * or re-export of it that is not type-only, whatever the relative path it is written with.
 */
function reachesTable(source: string, file: string): boolean {
    const statements =
        /(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s*)?['"](\.{1,2}\/[^'"]*)['"]/g;
    const table = resolve(src, 'labels');
    return [...source.matchAll(statements)].some(
        ([, typeOnly, from]) => !typeOnly && resolve(src, dirname(file), from!) === table,
    );
}

const WHOLE = ['DEFAULT_UI_LABELS', 'mergeUiLabels'];

describe('the reach of the whole table of defaults', () => {
    it('reads an import of the table, and passes over a type-only one', () => {
        expect(runtimeNames("import { DEFAULT_UI_LABELS, formatLabel } from './labels';")).toEqual([
            { name: 'DEFAULT_UI_LABELS', from: './labels' },
            { name: 'formatLabel', from: './labels' },
        ]);
        expect(runtimeNames("import type { UiLabels } from './labels';")).toEqual([]);
        expect(runtimeNames("import { type UiLabels, mergeUiLabels } from './labels';")).toEqual([
            { name: 'mergeUiLabels', from: './labels' },
        ]);
        expect(reachesTable("import type { UiLabels } from '../labels';", 'labels/x.ts')).toBe(
            false,
        );
        expect(reachesTable("import { DEFAULT_UI_LABELS } from '../labels';", 'labels/x.ts')).toBe(
            true,
        );
        expect(reachesTable("import '../labels';", 'labels/x.ts')).toBe(true);
        expect(reachesTable("import { formatLabel } from './labels';", 'x.ts')).toBe(true);
        expect(reachesTable("export * from './labels';", 'x.ts')).toBe(true);
        expect(reachesTable("import { formatLabel } from './labels/format';", 'x.ts')).toBe(false);
        expect(reachesTable("import { formatLabel } from '../labels';", 'dataTable/x.ts')).toBe(
            true,
        );
    });

    it('is imported, with the merge over it, by no shipped module but labels.ts and index.ts', () => {
        const files = shipped(src);
        expect(files).toContain('calendar/cron.ts');

        const offenders = files
            .filter((file) => file !== 'labels.ts' && file !== 'index.ts')
            .flatMap((file) =>
                runtimeNames(readFileSync(resolve(src, file), 'utf8'))
                    .filter(({ name }) => WHOLE.includes(name))
                    .map(({ name }) => `${file}: ${name}`),
            );

        expect(offenders).toEqual([]);
    });

    it('is reached at runtime by no shipped module but labels.ts and index.ts', () => {
        const files = shipped(src);
        expect(files).toContain('labels/common.ts');
        expect(files).toContain('fields/uploadLimit.ts');

        const offenders = files
            .filter((file) => file !== 'labels.ts' && file !== 'index.ts')
            .filter((file) => reachesTable(readFileSync(resolve(src, file), 'utf8'), file));

        expect(offenders).toEqual([]);
        expect(reachesTable(readFileSync(resolve(src, 'index.ts'), 'utf8'), 'index.ts')).toBe(true);
    });
});
