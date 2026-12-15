import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { loadStylesheet, NO_PREFLIGHT_ENTRY, srcDir } from './tailwind';

/**
 * The package's entry is three imports: Tailwind's own entry, the wiring and the base rules. An
 * application that imports the entry gets what it always got, and so does a shadow root, whose
 * entry adds `shadow.css`. One that cannot take Tailwind's Preflight (a page it does not own)
 * imports Tailwind's theme and utilities itself and then the wiring alone, which must therefore
 * carry nothing of a page reset. The one thing it sets on a page is the mode's `color-scheme`.
 */
const read = (file: string): string => readFileSync(resolve(srcDir, file), 'utf8');
const withoutComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('the entry', () => {
    it('is exactly the three imports, in order', () => {
        const lines = withoutComments(read('index.css'))
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line.length > 0);
        expect(lines).toEqual([
            "@import 'tailwindcss';",
            "@import './wiring.css';",
            "@import './base.css';",
        ]);
    });
});

describe('the wiring', () => {
    const wiring = withoutComments(read('wiring.css'));

    it('imports no Tailwind entry, holds no base layer and styles no body', () => {
        expect(wiring).not.toMatch(/@import\s+['"]tailwindcss['"]/);
        expect(wiring).not.toMatch(/@layer\s+base/);
        expect(wiring).not.toMatch(/(^|[\s,}])body\b/);
    });

    it('is an export, and the base rules are not', () => {
        const exports = pkg.exports as Record<string, string>;
        expect(exports['./wiring.css']).toBe('./src/wiring.css');
        expect(
            Object.entries(exports).filter(([key, value]) => /base\.css/.test(key + value)),
        ).toEqual([]);
    });

    it('compiles without Preflight into the role utilities and nothing of a page reset', async () => {
        const compiler = await compile(NO_PREFLIGHT_ENTRY, { base: srcDir, loadStylesheet });
        const css = compiler.build([
            'bg-primary',
            'text-info-on-wash',
            'dark:bg-card',
            'font-heading',
            'data-open:flex',
        ]);
        expect(css).toContain('var(--primary)');
        expect(css).toContain('var(--info-on-wash, var(--primary-on-wash))');
        expect(css).toMatch(/\.dark\b/);
        expect(css).toContain('var(--font-heading)');
        // The variant `variants.css` defines: Tailwind's built-in `data-open` compiles to a bare
        // `[data-open]` instead, so this reddens when the wiring stops importing the variants.
        expect(css).toContain(":where([data-open]:not([data-open='false']))");
        expect(css).not.toContain('box-sizing: border-box');
        expect(css).not.toContain('-webkit-text-size-adjust');
        expect(css).not.toMatch(/(^|[\s,}])body\b/);
    });
});
