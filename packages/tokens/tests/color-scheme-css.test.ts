import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../src/css';

/**
 * The mode is the `dark` class, and the browser's own parts (scrollbars, date inputs, the
 * popup of a native select) follow the CSS `color-scheme`, not our roles. The wiring is the
 * file every consumer of the tokens gets, the one without Tailwind's entry and the page rules
 * included (ADR 0032), so the two rules live there and are pinned on its text.
 */
const wiring = normalise(readFileSync(resolve(import.meta.dirname, '../src/wiring.css'), 'utf8'))
    .replace(/@import [^;]*;/g, '')
    .trim();

const rules = [...wiring.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, prelude, body]) => ({
    selectors: splitTopLevel(prelude!.trim()),
    body: body!.trim(),
}));
const schemeRules = rules.filter((rule) => /color-scheme/.test(rule.body));

describe('color-scheme with the mode', () => {
    it('sets light on the document root and on a shadow host', () => {
        const light = schemeRules.filter((rule) => rule.body === 'color-scheme: light;');
        expect(light).toHaveLength(1);
        expect(light[0]!.selectors).toEqual([':root', ':host']);
    });

    it('sets dark on any element carrying the dark class, not only the root', () => {
        const dark = schemeRules.filter((rule) => rule.body === 'color-scheme: dark;');
        expect(dark).toHaveLength(1);
        expect(dark[0]!.selectors).toEqual(['.dark']);
    });

    it('declares nothing else about the scheme, and the dark rule comes after the light one', () => {
        expect(schemeRules).toHaveLength(2);
        expect(rules.indexOf(schemeRules[0]!)).toBeLessThan(rules.indexOf(schemeRules[1]!));
        expect(schemeRules[0]!.body).toBe('color-scheme: light;');
    });

    it('sits unlayered, so it needs no layer statement a document page lacks', () => {
        const at = wiring.indexOf('color-scheme: light');
        const before = wiring.slice(0, at);
        const opened = (before.match(/@layer[^{;]*\{/g) ?? []).length;
        expect(opened).toBe(0);
    });
});
