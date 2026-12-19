import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import {
    STICKY_HEAD_CARD_EDGE,
    STICKY_HEAD_CARD_LIFT,
    STICKY_HEAD_PAGE_EDGE,
    STICKY_HEAD_PAGE_LIFT,
} from './virtualClasses';

/*
 * The React twin of the Vue suite. A stuck head cell carries two shadows on one property: the resting rule and cover, and, under a
 * header row with `data-stuck`, the same value with the lift. A test that reads class names passes
 * whichever the browser applies, so this suite compiles the strings with the workspace's Tailwind
 * and reads the selectors: the lift's rule must select the cell under `[data-stuck]` without a
 * zero-specificity wrapper, so it outranks the resting rule in either rule order.
 */

/** The selectors of the rules that set `--tw-shadow`, by the shadow value they set. */
async function shadowRules(classes: string[]): Promise<Map<string, string>> {
    const compiler = await compile('@tailwind utilities;', { base: '/' });
    const css = compiler.build(classes);
    const out = new Map<string, string>();
    // A rule starts at the line's start; its first `--tw-shadow` is the value (a second one, behind
    // `@supports`, restates it with `color-mix`).
    for (const match of css.matchAll(/^([^\s@][^{\n]*) \{\n\s*--tw-shadow:\s*([^;]+);/gm)) {
        out.set(match[2]!.trim(), match[1]!.trim());
    }
    return out;
}

/** Specificity as (ids, classes and attributes, types), folded into one number, `:where` as 0. */
function specificity(selector: string): number {
    const bare = selector
        .replace(/:where\([^)]*\)/g, '')
        .replace(/\\./g, 'x')
        .replace(/\[[^\]]*\]/g, ' .attr ');
    return (bare.match(/\./g) ?? []).length * 1000 + (bare.match(/#/g) ?? []).length * 1_000_000;
}

describe('the stuck head shadows', () => {
    for (const [surface, edge, lift] of [
        ['page', STICKY_HEAD_PAGE_EDGE, STICKY_HEAD_PAGE_LIFT],
        ['card', STICKY_HEAD_CARD_EDGE, STICKY_HEAD_CARD_LIFT],
    ] as const) {
        it(`the lift outranks the resting shadow on the ${surface}`, async () => {
            const rules = await shadowRules([edge, lift]);
            const entries = [...rules.entries()];
            expect(entries).toHaveLength(2);
            const lifted = entries.find(([value]) => value.includes('6px 14px'));
            const resting = entries.find(([value]) => !value.includes('6px 14px'));
            expect(lifted).toBeDefined();
            expect(resting).toBeDefined();
            expect(lifted![1]).toMatch(/^\[data-stuck\] /);
            expect(specificity(lifted![1])).toBeGreaterThan(specificity(resting![1]));
            // Both carry the rule and the cover in the surface's colour.
            const ground = surface === 'card' ? 'var(--card)' : 'var(--background)';
            for (const [value] of entries) {
                expect(value).toContain('inset 0 -1px 0 var(--tw-shadow-color, var(--border))');
                expect(value).toContain(`0 -4px 0 var(--tw-shadow-color, ${ground})`);
            }
        });
    }
});
