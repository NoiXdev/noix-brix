import { readdirSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// The whole table of defaults reaches a bundle only through the modules that import it. These
// cases hold the core side of that: no module of core's shipped source but the two that compose
// and re-export the table imports it or the merge over it, and no module under `labels/` reaches
// `labels.ts` at runtime. They read the source text, as the bundler would, never the types.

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

/** Whether a module's source reaches `labels.ts` at runtime, by any import that is not type-only. */
function reachesTable(source: string): boolean {
    const statements = /(?:import|export)\s+(type\s+)?(?:[^'";]*?\sfrom\s*)?['"]\.\.\/labels['"]/g;
    return [...source.matchAll(statements)].some(([, typeOnly]) => !typeOnly);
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
        expect(reachesTable("import type { UiLabels } from '../labels';")).toBe(false);
        expect(reachesTable("import { DEFAULT_UI_LABELS } from '../labels';")).toBe(true);
        expect(reachesTable("import '../labels';")).toBe(true);
    });

    it('is imported, with the merge over it, by no shipped module but labels.ts and index.ts', () => {
        const files = shipped(src);
        expect(files).toContain('cron.ts');

        const offenders = files
            .filter((file) => file !== 'labels.ts' && file !== 'index.ts')
            .flatMap((file) =>
                runtimeNames(readFileSync(resolve(src, file), 'utf8'))
                    .filter(({ name }) => WHOLE.includes(name))
                    .map(({ name }) => `${file}: ${name}`),
            );

        expect(offenders).toEqual([]);
    });

    it('is reached at runtime by no module under labels/', () => {
        const files = shipped(resolve(src, 'labels'));
        expect(files).toContain('labels/common.ts');

        const offenders = files.filter((file) =>
            reachesTable(readFileSync(resolve(src, file), 'utf8')),
        );

        expect(offenders).toEqual([]);
    });
});
