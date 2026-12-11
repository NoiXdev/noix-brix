import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import contract from '../src/contract.json';

/**
 * The optional roles reach the applications through `@theme inline` like every role, and each
 * alias carries its fallback, so a utility drawn under a theme that binds no info role draws the
 * primary family instead of nothing. Compiled with the workspace's Tailwind, because `inline`
 * writes the alias's value into the utility and that value is what a page gets.
 */
const wiringCss = readFileSync(resolve(import.meta.dirname, '../src/wiring.css'), 'utf8');

/** The `@theme inline { … }` block of `wiring.css`, braces matched. */
function themeInline(css: string): string {
    const start = css.indexOf('@theme inline');
    expect(start, 'wiring.css has a @theme inline block').toBeGreaterThanOrEqual(0);
    let depth = 0;
    for (let i = css.indexOf('{', start); i < css.length; i++) {
        if (css[i] === '{') depth++;
        if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
    }
    throw new Error('the @theme inline block is not closed');
}

async function build(classes: string[]): Promise<string> {
    const compiler = await compile(`${themeInline(wiringCss)}\n@tailwind utilities;`, {
        base: '/',
    });
    return compiler.build(classes);
}

const optional = (contract as unknown as { optionalRoles: { token: string; fallback: string }[] })
    .optionalRoles;

describe('the info aliases', () => {
    it('compiles bg-info/10 and text-info-on-wash through the fallback', async () => {
        const css = await build(['bg-info/10', 'text-info-on-wash']);
        expect(css).toContain('var(--info, var(--primary))');
        expect(css).toContain('var(--info-on-wash, var(--primary-on-wash))');
    });

    it('aliases every optional role with its own fallback', async () => {
        const css = await build(optional.map((role) => `text-${role.token.slice(2)}`));
        for (const role of optional) {
            expect(css, role.token).toContain(`var(${role.token}, var(${role.fallback}))`);
        }
    });
});
