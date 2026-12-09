import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../src/css';

/**
 * The touch size lives in control-size.css, keyed on `data-brix-control-size` on the document
 * root or a subtree (ADR 0027). The promises that hang on the selectors alone are checked on the
 * text, as density-css.test.ts does for the two density axes:
 *
 * 1. With no size set (normal), nothing here may match: every selector starts at
 *    `[data-brix-control-size='touch']` and a descendant combinator. The bare presence form
 *    `[data-brix-control-size]` is refused although it would match the same documents today,
 *    because a hand-written `="normal"` must stay inert; the value `normal` is never named.
 * 2. Every subject is reached through a `data-slot`, so a rule cannot land on markup that is
 *    not a part of this system.
 * 3. The rules win by being unlayered, never by `!important`.
 */
const raw = readFileSync(resolve(import.meta.dirname, '../src/control-size.css'), 'utf8');
// Comments out, whitespace collapsed: the formatter wraps long selectors over several lines.
const css = normalise(raw);
const index = normalise(readFileSync(resolve(import.meta.dirname, '../src/index.css'), 'utf8'));

/** Every rule as its selectors (split on top-level commas) and its declarations. */
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
    prelude: prelude!.trim(),
    selectors: splitTopLevel(prelude!.trim()),
    declarations: body!
        .split(';')
        .map((declaration) => declaration.trim())
        .filter((declaration) => declaration.length > 0)
        .map((declaration) => {
            const colon = declaration.indexOf(':');
            return {
                property: declaration.slice(0, colon).trim(),
                value: declaration.slice(colon + 1).trim(),
            };
        }),
}));
const selectors = rules.flatMap((rule) => rule.selectors);

describe('control size CSS', () => {
    it('is imported by the tokens entry, beside the density rules', () => {
        expect(index).toContain("@import './density.css';");
        expect(index).toContain("@import './control-size.css';");
    });

    it('has rules', () => {
        // Reddens when a rename empties the file, which would make every check below vacuous.
        expect(rules.length).toBeGreaterThan(10);
    });

    it('starts every selector at the touch value and a descendant step', () => {
        const stray = selectors.filter((s) => !s.startsWith("[data-brix-control-size='touch'] "));
        expect(stray).toEqual([]);
    });

    it('never tests the attribute for presence and never names normal', () => {
        expect(css).not.toMatch(/\[data-brix-control-size\]/);
        expect(css).not.toMatch(/data-brix-control-size='normal'/);
        // The attribute is named once per selector, at its start, and nowhere else.
        for (const s of selectors) {
            expect(s.split('data-brix-control-size').length - 1, s).toBe(1);
        }
    });

    it('reaches every subject through a slot', () => {
        const unslotted = selectors.filter((s) => !s.includes('[data-slot='));
        expect(unslotted).toEqual([]);
    });

    it('wins by being unlayered, never by importance', () => {
        expect(css).not.toMatch(/!important/);
        expect(css).not.toMatch(/@layer/);
        // A media or supports block would hide a rule from the checks above.
        expect(css).not.toMatch(/@media|@supports|@container/);
    });

    it('stays off the page density and the theme', () => {
        expect(css).not.toMatch(/data-brix-(page|table)-density|data-brix-theme|\.dark/);
    });

    /**
     * `[data-slot='search-select'] > button` reaches the trigger and the clear button beside it,
     * as density-css.test.ts records; a rule on that combinator sets only what both take, and
     * the trigger's own box is addressed by its role.
     */
    it('keeps the search select combinator to rules both of its buttons can take', () => {
        const both = rules.filter((rule) =>
            rule.selectors.some((s) => /\[data-slot='search-select'\] > button$/.test(s)),
        );
        expect(both.length).toBe(1);
        for (const { property } of both[0]!.declarations) {
            expect(property).toMatch(/^(min-height|font-size)$/);
        }
    });

    it('changes one colour only: the resting toggle chip edge, to a field edge role', () => {
        const coloured = rules.flatMap((rule) =>
            rule.declarations
                .filter(({ property }) => /color|background|fill|stroke|shadow/.test(property))
                .map(({ property, value }) => `${rule.prelude} { ${property}: ${value} }`),
        );
        expect(coloured).toEqual([
            "[data-brix-control-size='touch'] [data-slot='chip'][data-kind='toggle'][aria-pressed='false'] { border-color: var(--muted-foreground) }",
        ]);
    });
});
