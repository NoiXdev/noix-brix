import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

/**
 * What the suites need to compile an entry that imports stylesheets: Tailwind's `compile` reads
 * none of them itself, so it is handed a loader. This one resolves `tailwindcss` and its
 * `tailwindcss/<part>` stylesheets from the installed package, `tw-animate-css` by its path
 * in this package's dependencies, and a relative path against the importing file's directory.
 */
const require = createRequire(import.meta.url);

/** The installed Tailwind's own directory, where its stylesheets and `dist/lib.mjs` live. */
export const tailwindDir = dirname(require.resolve('tailwindcss/package.json'));

/** The tokens package's own `src`, which a relative import in an entry is resolved from. */
export const srcDir = resolve(import.meta.dirname, '../src');

// `tw-animate-css` exports no `./package.json`, only a `style` condition, so its stylesheet is
// found by path in the package's own dependencies.
const animateCss = resolve(srcDir, '../node_modules/tw-animate-css/dist/tw-animate.css');

function pathOf(id: string, base: string): string {
    if (id.startsWith('.')) return resolve(base, id);
    if (id === 'tailwindcss') return resolve(tailwindDir, 'index.css');
    if (id.startsWith('tailwindcss/')) {
        const part = id.slice('tailwindcss/'.length);
        return resolve(tailwindDir, part.endsWith('.css') ? part : `${part}.css`);
    }
    if (id === 'tw-animate-css') return animateCss;
    throw new Error(`the test loader cannot resolve the stylesheet "${id}"`);
}

export async function loadStylesheet(
    id: string,
    base: string,
): Promise<{ path: string; base: string; content: string }> {
    const path = pathOf(id, base);
    return { path, base: dirname(path), content: readFileSync(path, 'utf8') };
}

/**
 * An entry that leaves Tailwind's Preflight out: its theme and its utilities in their layers,
 * and the wiring after them. Compiled with `base: srcDir`, so its relative import is the
 * package's own file.
 */
export const NO_PREFLIGHT_ENTRY = `@layer theme, base, components, utilities;
@import 'tailwindcss/theme' layer(theme);
@import 'tailwindcss/utilities' layer(utilities);
@import './wiring.css';
`;
