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
const wiring = normalise(readFileSync(resolve(import.meta.dirname, '../src/wiring.css'), 'utf8'));

/** Every rule as its selectors (split on top-level commas) and its declarations. */
const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
    prelude: prelude!.trim(),
    // The formatter breaks a long `:is()` over lines; its inner edges are read without the space.
    selectors: splitTopLevel(prelude!.trim()).map((s) =>
        s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')'),
    ),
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
    it('is imported by the tokens wiring, beside the density rules', () => {
        expect(wiring).toContain("@import './density.css';");
        expect(wiring).toContain("@import './control-size.css';");
    });

    it('has rules', () => {
        // Reddens when a rename empties the file, which would make every check below vacuous.
        expect(rules.length).toBeGreaterThan(10);
    });

    /**
     * The tab bar's height is read on the document root by a caller who leaves room under the
     * content for a bar outside a frame, so its touch value is set where the attribute is, and
     * that rule is the one without a descendant step and a slot: it declares that property alone.
     */
    const ROOT = "[data-brix-control-size='touch']";
    const rooted = rules.filter((rule) => rule.selectors.includes(ROOT));
    const stepped = selectors.filter((s) => s !== ROOT);

    it('sets only the tab bar height where the attribute is', () => {
        expect(rooted.map((rule) => [rule.selectors, rule.declarations])).toEqual([
            [[ROOT], [{ property: '--brix-nav-tab-bar-height', value: '4rem' }]],
        ]);
        // The normal height is the wiring's, weightless, so this rule wins on the root.
        expect(wiring).toContain(':where(:root, :host) { --brix-nav-tab-bar-height: 3.5rem; }');
    });

    it('starts every other selector at the touch value and a descendant step', () => {
        const stray = stepped.filter((s) => !s.startsWith("[data-brix-control-size='touch'] "));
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
        const unslotted = stepped.filter((s) => !s.includes('[data-slot='));
        expect(unslotted).toEqual([]);
    });

    /**
     * The notification list's head and its mark-all button carry no slot, and their markup is
     * pinned as it was before the touch size reached them, so they are the one place a selector
     * names a test id: from the panel, and only these two.
     */
    it("names a test id only for the notification list's head and mark-all button", () => {
        const named = selectors.filter((s) => s.includes('data-testid'));
        expect(named).toEqual([
            "[data-brix-control-size='touch'] [data-slot='popover-panel']:has(> [data-testid='notification-status']) > div:first-child",
            "[data-brix-control-size='touch'] [data-slot='popover-panel'] [data-testid='notification-read-all']",
        ]);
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

    it("grows the dashboard grid's edit strip and its controls, and nothing else of it", () => {
        const of = (needle: string) =>
            rules
                .filter((rule) => rule.prelude.includes(needle))
                .map((rule) => ({
                    selectors: rule.selectors,
                    declarations: rule.declarations.map(
                        ({ property, value }) => `${property}: ${value}`,
                    ),
                }));
        const T = "[data-brix-control-size='touch'] ";
        expect(of('dashboard-grid')).toEqual([
            {
                selectors: [
                    `${T}[data-slot='dashboard-grid-item']:has(> [data-slot='dashboard-grid-strip']:not([data-over]))`,
                ],
                declarations: ['grid-template-rows: 3rem minmax(0, 1fr)'],
            },
            {
                selectors: [`${T}[data-slot='dashboard-grid-strip']:not([data-over])`],
                declarations: ['height: 3rem'],
            },
            {
                selectors: [`${T}[data-slot='dashboard-grid-strip']`],
                declarations: ['border-radius: 0.75rem'],
            },
            {
                selectors: [
                    `${T}[data-slot='dashboard-grid-move']`,
                    `${T}[data-slot='dashboard-grid-chrome'] > :is(button, a)`,
                    `${T}[data-slot='dashboard-grid-resize']`,
                ],
                declarations: [
                    'min-width: 2.75rem',
                    'min-height: 2.75rem',
                    'border-radius: 0.625rem',
                ],
            },
            {
                selectors: [`${T}[data-slot='dashboard-grid-resize']`],
                declarations: ['inset-inline-end: 0', 'bottom: 0'],
            },
            {
                selectors: [`${T}[data-slot='dashboard-grid-move'] svg`],
                declarations: ['width: 1.25rem', 'height: 1.25rem'],
            },
            {
                selectors: [`${T}[data-slot='dashboard-grid-chrome'] > :is(button, a) svg`],
                declarations: ['width: 1.125rem', 'height: 1.125rem'],
            },
            {
                selectors: [`${T}[data-slot='dashboard-grid-resize'] svg`],
                declarations: ['width: 1rem', 'height: 1rem'],
            },
        ]);
    });

    it('reaches the sortable list by its row, handle, lock, empty line, slot and indent', () => {
        const T = "[data-brix-control-size='touch'] ";
        expect(
            rules
                .filter((rule) => rule.prelude.includes('sortable-list'))
                .map((rule) => ({
                    selectors: rule.selectors,
                    declarations: rule.declarations.map(
                        ({ property, value }) => `${property}: ${value}`,
                    ),
                })),
        ).toEqual([
            {
                selectors: [
                    `${T}[data-slot='sortable-list-item']`,
                    `${T}[data-slot='sortable-list-copy']`,
                ],
                declarations: ['min-height: 3.5rem', 'font-size: 1.125rem'],
            },
            {
                selectors: [
                    `${T}[data-slot='sortable-list-handle']`,
                    `${T}[data-slot='sortable-list-fixed']`,
                ],
                declarations: ['min-width: 3rem', 'min-height: 3rem'],
            },
            {
                selectors: [
                    `${T}[data-slot='sortable-list-empty']`,
                    `${T}[data-slot='sortable-list-slot']`,
                ],
                declarations: ['min-height: 3.5rem'],
            },
            {
                selectors: [`${T}[data-slot='sortable-list-nested']`],
                declarations: ['padding-inline-start: 3.25rem'],
            },
        ]);
    });

    it('reaches the sortable tree by its row, its buttons and its kebab', () => {
        const T = "[data-brix-control-size='touch'] ";
        expect(
            rules
                .filter((rule) => rule.prelude.includes('sortable-tree'))
                .map((rule) => ({
                    selectors: rule.selectors,
                    declarations: rule.declarations.map(
                        ({ property, value }) => `${property}: ${value}`,
                    ),
                })),
        ).toEqual([
            {
                selectors: [`${T}[data-slot='sortable-tree-row']`],
                declarations: ['min-height: 2.75rem'],
            },
            {
                selectors: [
                    `${T}[data-slot='sortable-tree-action']`,
                    `${T}[data-slot='sortable-tree-more']`,
                ],
                declarations: ['min-width: 2.25rem', 'min-height: 2.25rem'],
            },
        ]);
    });

    it('makes a workflow outline row 52px, after the density rules that it outranks', () => {
        const T = "[data-brix-control-size='touch'] ";
        expect(
            rules
                .filter((rule) => rule.prelude.includes('workflow-'))
                .map((rule) => ({
                    selectors: rule.selectors,
                    declarations: rule.declarations.map(
                        ({ property, value }) => `${property}: ${value}`,
                    ),
                })),
        ).toEqual([
            {
                selectors: [`${T}[data-slot='workflow-row']`],
                declarations: ['min-height: 3.25rem'],
            },
        ]);
        expect(wiring.indexOf("'./density.css'")).toBeLessThan(
            wiring.indexOf("'./control-size.css'"),
        );
    });

    it("resolves a workflow outline row's min-height from both files and the row's own utility", () => {
        // The cascade, by hand, for the selectors these two files write on the row: each is a run
        // of attribute tests on the root and on the row, the row's optionally under
        // `:where(:not(...))`, which weighs nothing. Unlayered rules beat the row's Tailwind
        // utility (`min-h-12`, or `min-h-8` on the add row); among them the heavier wins, then the
        // later one, and control-size.css is imported after density.css.
        const density = normalise(
            readFileSync(resolve(import.meta.dirname, '../src/density.css'), 'utf8'),
        );
        const sheet = [density, css].flatMap((text) =>
            [...text.matchAll(/([^{}]+)\{([^}]*)\}/g)].flatMap(([, prelude, body]) =>
                splitTopLevel(prelude!.trim())
                    .filter((s) => s.includes("[data-slot='workflow-row']"))
                    .map((selector) => ({
                        selector,
                        value: /min-height:\s*([^;]+)/.exec(body!)?.[1]?.trim(),
                    }))
                    .filter((rule) => rule.value !== undefined),
            ),
        );
        const attrs = (text: string) =>
            [...text.matchAll(/\[([\w-]+)='([^']*)'\]/g)].map(([, name, value]) => ({
                name: name!,
                value: value!,
            }));
        const resolveRow = (root: Record<string, string>, type: 'step' | 'add') => {
            const row: Record<string, string> = { 'data-slot': 'workflow-row', 'data-type': type };
            let best = { weight: -1, value: type === 'add' ? '2rem' : '3rem' };
            for (const { selector, value } of sheet) {
                const [rootPart, rowPart] = selector.split(' ');
                const where = /:where\(:not\((.*)\)\)$/.exec(rowPart!);
                const own = rowPart!.replace(/:where\(.*$/, '');
                const ok =
                    attrs(rootPart!).every((a) => root[a.name] === a.value) &&
                    attrs(own).every((a) => row[a.name] === a.value) &&
                    (where === null || !attrs(where[1]!).every((a) => row[a.name] === a.value));
                const weight = attrs(rootPart!).length + attrs(own).length;
                if (ok && weight >= best.weight) best = { weight, value: value! };
            }
            return best.value;
        };
        const touch = { 'data-brix-control-size': 'touch' };
        const table = (d: string) => ({ 'data-brix-table-density': d });
        expect(resolveRow({}, 'step')).toBe('3rem');
        expect(resolveRow(table('comfortable'), 'step')).toBe('3.5rem');
        expect(resolveRow(table('compact'), 'step')).toBe('2.75rem');
        expect(resolveRow(table('dense'), 'step')).toBe('2.25rem');
        for (const d of ['comfortable', 'compact', 'dense']) {
            expect(resolveRow({ ...table(d), ...touch }, 'step'), d).toBe('3.25rem');
            expect(resolveRow(table(d), 'add'), d).toBe('2rem');
            expect(resolveRow({ ...table(d), ...touch }, 'add'), d).toBe('3.25rem');
        }
        expect(resolveRow(touch, 'step')).toBe('3.25rem');
    });

    it('changes one colour only: the resting toggle chip edge, to a field edge role', () => {
        const coloured = rules.flatMap((rule) =>
            rule.declarations
                // `background-clip` says where a ground is drawn, not which one.
                .filter(
                    ({ property }) =>
                        property !== 'background-clip' &&
                        /color|background|fill|stroke|shadow/.test(property),
                )
                .map(({ property, value }) => `${rule.prelude} { ${property}: ${value} }`),
        );
        expect(coloured).toEqual([
            "[data-brix-control-size='touch'] [data-slot='chip'][data-kind='toggle'][aria-pressed='false'] { border-color: var(--muted-foreground) }",
        ]);
    });
});

/**
 * Touch wins the size (ADR 0027). Under the touch size no control's height, type or hit area is
 * reduced by a page density; density keeps only what it does to the spacing between things.
 * Heights need no rule of their own: every touch target is a `min-height`, which outranks any
 * `height` a density rule sets, whatever the cascade. Type does need one, because both files set
 * `font-size` on the same parts, so each part below has a touch twin inside a page shape whose
 * specificity is strictly above every density rule that sets the same property on it. Media
 * blocks do not count for specificity, and the touch file has none, so the twin holds at every
 * width, below 768px included, where density's type rule does not apply at all.
 */
describe('control size CSS beside a page density', () => {
    const density = normalise(
        readFileSync(resolve(import.meta.dirname, '../src/density.css'), 'utf8'),
    ).replace(/@media[^{]*\{/g, '');
    const densityRules = [...density.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, p, body]) => ({
        selectors: splitTopLevel(p!.trim()),
        properties: body!
            .split(';')
            .map((d) => d.split(':')[0]!.trim())
            .filter((d) => d.length > 0),
    }));

    /** CSS specificity as [ids, classes/attributes/pseudo-classes, types], for these shapes. */
    function specificity(selector: string): [number, number, number] {
        const score: [number, number, number] = [0, 0, 0];
        for (let i = 0; i < selector.length; i++) {
            const char = selector[i]!;
            if (char === '[') {
                score[1]++;
                i = selector.indexOf(']', i);
            } else if (char === '#') {
                score[0]++;
                while (i + 1 < selector.length && /[\w-]/.test(selector[i + 1]!)) i++;
            } else if (char === '.') {
                score[1]++;
                while (i + 1 < selector.length && /[\w-]/.test(selector[i + 1]!)) i++;
            } else if (char === ':') {
                const name = /^:+([\w-]+)/.exec(selector.slice(i))!;
                i += name[0].length - 1;
                if (selector[i + 1] === '(') {
                    let depth = 0;
                    let end = i + 1;
                    for (; end < selector.length; end++) {
                        if (selector[end] === '(') depth++;
                        if (selector[end] === ')' && --depth === 0) break;
                    }
                    const inner = selector.slice(i + 2, end);
                    i = end;
                    if (name[1] === 'where') continue;
                    if (['is', 'not', 'has'].includes(name[1]!)) {
                        const best = splitTopLevel(inner)
                            .map((s) => specificity(s.replace(/^[>+~]\s*/, '')))
                            .sort((a, b) => b[0] - a[0] || b[1] - a[1] || b[2] - a[2])[0]!;
                        for (const k of [0, 1, 2] as const) score[k] += best[k];
                        continue;
                    }
                }
                score[name[0].startsWith('::') ? 2 : 1]++;
            } else if (/[a-z*]/i.test(char) && (i === 0 || /[\s>+~(]/.test(selector[i - 1]!))) {
                const word = /^[\w-]+|^\*/.exec(selector.slice(i))![0];
                if (word !== '*') score[2]++;
                i += word.length - 1;
            }
        }
        return score;
    }
    const above = (a: number[], b: number[]) => a[0]! - b[0]! || a[1]! - b[1]! || a[2]! - b[2]!;

    it('counts specificity the way the cascade does', () => {
        expect(specificity("[a='x'] [b] > div")).toEqual([0, 2, 1]);
        expect(specificity(':is([a], [b] [c]) > input:not(.x)')).toEqual([0, 3, 1]);
        expect(specificity('[a]:has(> :is([b], [c]))')).toEqual([0, 2, 0]);
    });

    const SHAPE = "[data-brix-control-size='touch'] [data-brix-page-shape]";
    const FIELD = `${SHAPE} [data-slot='form-section'] [data-slot='form-field']`;
    const DATES =
        ":is([data-slot='date-picker'], [data-slot='date-time-picker'], [data-slot='date-range-picker'])";
    /** The part, the density selectors that set its type (by their end), and its touch twin. */
    const CASES: { part: string; density: RegExp; twin: string; property: string }[] = [
        {
            part: 'a field',
            density: /\[data-slot='form-field'\] \[data-slot='input'\]$/,
            twin: `${FIELD} [data-slot='input'][data-slot]`,
            property: 'font-size',
        },
        {
            part: "a select's trigger",
            density: /\[data-slot='form-field'\] \[data-slot='select-trigger'\]$/,
            twin: `${FIELD} [data-slot='select-trigger'][data-slot]`,
            property: 'font-size',
        },
        {
            part: "a search select's trigger",
            density: /\[data-slot='search-select'\] > button$/,
            twin: `${FIELD} [data-slot='search-select'][data-slot] > button`,
            property: 'font-size',
        },
        {
            part: "a date field's box",
            density: /\[data-slot='date-range-picker'\] ?\) > div$/,
            twin: `${FIELD} ${DATES}[data-slot] > div`,
            property: 'font-size',
        },
        {
            part: "a field's label",
            density: /\[data-slot='form-field'\] \[data-slot='label'\]$/,
            twin: `${FIELD} [data-slot='label'][data-slot]`,
            property: 'font-size',
        },
        {
            part: "a PinField's interactive box (density's field rule reaches it)",
            density: /\[data-slot='form-field'\] \[data-slot='input'\]$/,
            twin: `${FIELD} > [role='group'] > [data-slot='input'][data-slot]`,
            property: 'font-size',
        },
        {
            part: "a PinField's readout box",
            density: /\[data-slot='form-field'\] \[data-slot='input'\]$/,
            twin: `${FIELD} [data-slot='input'][data-pin-box][data-slot]`,
            property: 'font-size',
        },
        {
            part: "a PinField's second-row box (density's field rule reaches it)",
            density: /\[data-slot='form-field'\] \[data-slot='input'\]$/,
            twin: `${FIELD} [data-slot='pin-field-repeat'] > [role='group'] > [data-slot='input'][data-slot]`,
            property: 'font-size',
        },
        {
            part: 'a tab, in both looks (dense sets its type)',
            density:
                /\[data-slot='tabs-list'\]\[data-variant='(underline|pill)'\] \[data-slot='tabs-trigger'\]$/,
            twin: `${SHAPE} [data-slot='tabs-list'][data-variant] [data-slot='tabs-trigger'][data-slot]`,
            property: 'font-size',
        },
    ];

    for (const { part, density: tail, twin, property } of CASES) {
        it(`keeps the touch ${property} of ${part} at compact and dense`, () => {
            const rivals = densityRules.flatMap((rule) =>
                rule.properties.includes(property)
                    ? rule.selectors.filter((s) => tail.test(s))
                    : [],
            );
            const twinRule = rules.find((rule) => rule.selectors.includes(twin));
            expect(twinRule, twin).toBeDefined();
            expect(twinRule!.declarations.map((d) => d.property)).toContain(property);
            for (const rival of rivals.length > 0 ? rivals : ['(none)']) {
                if (rival === '(none)') continue;
                expect(above(specificity(twin), specificity(rival)), rival).toBeGreaterThan(0);
            }
            // Both settings set the type on these parts, or the case is no longer the case.
            if (!part.startsWith('a tab')) {
                expect(rivals.some((s) => s.startsWith("[data-brix-page-density='compact']"))).toBe(
                    true,
                );
            }
            expect(rivals.some((s) => s.startsWith("[data-brix-page-density='dense']"))).toBe(true);
        });
    }

    it('needs no twin for the calendar and the until picker, on which density sets nothing', () => {
        // The calendar's parts and the until picker's own parts are named by no density rule. Its
        // date box is the date fields' box, whose type has its twin above; density sets no radius
        // on it, so the square join holds beside either density.
        for (const slot of [
            'calendar-day',
            'calendar-nav',
            'calendar-select',
            'calendar-footer-button',
            'calendar-panel',
            'calendar-nav-spacer',
            'until-date-picker',
            'until-date-picker-toggle',
            'until-date-picker-label',
        ]) {
            const naming = densityRules.flatMap((rule) =>
                rule.selectors.filter((s) => s.includes(`[data-slot='${slot}']`)),
            );
            expect(naming, slot).toEqual([]);
        }
        const radius = densityRules.filter((rule) =>
            rule.properties.some((p) => p.startsWith('border') && p.endsWith('radius')),
        );
        expect(radius.flatMap((rule) => rule.selectors).filter((s) => s.endsWith('> div'))).toEqual(
            [],
        );
        // The join beats the date fields' radius by specificity, so it squares the box it rounds.
        const join =
            "[data-brix-control-size='touch'] [data-slot='until-date-picker'] > [data-slot='date-picker'] > div";
        expect(rules.some((rule) => rule.selectors.includes(join))).toBe(true);
        expect(
            above(
                specificity(join),
                specificity(`[data-brix-control-size='touch'] ${DATES} > div`),
            ),
        ).toBeGreaterThan(0);
    });

    it("needs no twin for the time picker's rows, footer, clock and text, on which density sets nothing", () => {
        // The rows, the footer and the clock are named by no density rule. The field box is the `input` slot,
        // whose type has its twin above; density sets no padding on the input inside it, so the
        // text's 16px start and its end clear of the clock hold beside either density.
        for (const slot of [
            'time-picker-option',
            'time-picker-trigger',
            'time-picker-footer',
            'time-picker-footer-button',
        ]) {
            const naming = densityRules.flatMap((rule) =>
                rule.selectors.filter((s) => s.includes(`[data-slot='${slot}']`)),
            );
            expect(naming, slot).toEqual([]);
        }
        const padded = densityRules.filter((rule) =>
            rule.properties.some((p) => p.startsWith('padding')),
        );
        expect(
            padded.flatMap((rule) => rule.selectors).filter((s) => /input\b[^\]]*$/.test(s)),
        ).toEqual([]);
    });

    it('needs no twin for the list fields, the location field, the search field and the fold, on which density sets nothing', () => {
        // None of these parts is named by a density rule, nor reached by one through another slot:
        // density's field rules name the `input`, `select-trigger`, `search-select` and date
        // slots, and its page-head rules only a head's own children.
        for (const slot of [
            'multi-select',
            'multi-select-box',
            'multi-select-option',
            'tag-input',
            'tag-input-box',
            'tag-input-suggestion',
            'recipient-field',
            'recipient-field-box',
            'recipient-field-chip',
            'recipient-field-remove',
            'recipient-field-expand',
            'recipient-field-suggestion',
            'location-field',
            'location-field-box',
            'location-field-input',
            'location-map',
            'location-map-zoom',
            'point-map',
            'point-map-zoom',
            'point-map-fit',
            'search-field',
            'search-field-clear',
            'filter-bar',
            'filter-bar-fold',
            'pin-field-repeat',
        ]) {
            const naming = densityRules.flatMap((rule) =>
                rule.selectors.filter((s) => s.includes(`[data-slot='${slot}']`)),
            );
            expect(naming, slot).toEqual([]);
        }
        // A second-row PinField box is an `input` slot in a field, so density's type rule does reach
        // it; its twin (the case above) also outranks the touch field twin, so the box keeps 28px.
        expect(
            above(
                specificity(
                    `${FIELD} [data-slot='pin-field-repeat'] > [role='group'] > [data-slot='input'][data-slot]`,
                ),
                specificity(`${FIELD} [data-slot='input'][data-slot]`),
            ),
        ).toBeGreaterThan(0);
    });

    /** The density selectors that name any of `slots`, or test any of `attributes`. */
    const naming = (slots: string[], attributes: string[] = []) =>
        densityRules.flatMap((rule) =>
            rule.selectors.filter(
                (s) =>
                    slots.some((slot) => s.includes(`[data-slot='${slot}']`)) ||
                    attributes.some((name) => s.includes(`[${name}`)),
            ),
        );

    it('needs no twin for the navigation and the user menu, on which density sets nothing', () => {
        // No density rule names a navigation part or the user menu's trigger, nor the two
        // attributes the touch rules tell the rail and the two triggers apart by. Density's avatar
        // rules shrink a `record-avatar` inside a page shape; the touch size sets nothing on the
        // avatar, so the avatar trigger's 48 x 48 holds around whatever avatar density draws.
        expect(
            naming(
                [
                    'nav-sidebar',
                    'nav-sidebar-column',
                    'nav-item',
                    'nav-group',
                    'nav-group-trigger',
                    'nav-group-kids',
                    'nav-group-chevron',
                    'nav-icon',
                    'nav-section',
                    'nav-section-header',
                    'nav-section-title',
                    'nav-flyout',
                    'tree-nav',
                    'tree-nav-row',
                    'tree-nav-group',
                    'tree-nav-icon',
                    'tree-nav-toggle',
                    'tree-nav-toggle-spacer',
                    'tree-nav-section-head',
                    'tree-nav-section-title',
                    'user-menu-trigger',
                ],
                ['data-rail', 'data-trigger'],
            ),
        ).toEqual([]);
        // The one touch rule that names the avatar is the recipient chip's face (and a recipient
        // suggestion row's), the case below.
        expect(
            selectors.filter(
                (s) =>
                    s.includes("[data-slot='record-avatar']") &&
                    !s.includes("[data-slot='recipient-field-"),
            ),
        ).toEqual([]);
    });

    it("outranks density's avatar rules on a recipient chip's face and a row's face", () => {
        // Density's compact and dense rules size every `record-avatar` inside a page shape. The
        // touch rules for a recipient chip's face and a suggestion row's face step through the
        // field's own slot, so they are more specific and win at the touch size whatever order the
        // two files come in; under a page density alone density's rule reaches the face
        // (docs/residuals.md).
        const density = `[data-brix-page-density='compact'] [data-brix-page-shape] [data-slot='record-avatar']`;
        for (const touch of [
            `[data-brix-control-size='touch'] [data-slot='recipient-field-box'] [data-slot='recipient-field-chip'] > [data-slot='record-avatar']`,
            `[data-brix-control-size='touch'] [data-slot='recipient-field'] [data-slot='recipient-field-suggestion'] > :is([data-slot='record-avatar'], [data-slot='recipient-field-row-group'])`,
        ]) {
            expect(above(specificity(touch), specificity(density)), touch).toBeGreaterThan(0);
        }
    });

    it("pins the recipient chip's touch rules", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='recipient-field-chip']`)).toEqual({
            'max-width': 'min(100%, 20rem)',
        });
        expect(
            declared(
                `${T}[data-slot='recipient-field-box'] [data-slot='recipient-field-chip'] > [data-slot='record-avatar']`,
            ),
        ).toEqual({
            width: '1.75rem',
            height: '1.75rem',
            'font-size': '0.6875rem',
            'margin-inline-start': '-0.75rem',
        });
        expect(declared(`${T}[data-slot='recipient-field-group-glyph']`)).toEqual({
            width: '1.125rem',
            height: '1.125rem',
            'margin-inline-start': '-0.375rem',
        });
        expect(declared(`${T}[data-slot='recipient-field-group-glyph'] svg`)).toEqual({
            width: '1.125rem',
            height: '1.125rem',
        });
        expect(
            declared(
                `${T}[data-slot='recipient-field'] [data-slot='recipient-field-suggestion'] > :is([data-slot='record-avatar'], [data-slot='recipient-field-row-group'])`,
            ),
        ).toEqual({ width: '2.125rem', height: '2.125rem', 'font-size': '0.75rem' });
    });

    it('needs no twin for the calendar view, on which density sets nothing', () => {
        // Density names no part of the calendar view, and nothing it names is drawn inside one.
        expect(
            naming([
                'calendar-view',
                'calendar-view-grid',
                'calendar-view-day',
                'calendar-view-week',
                'calendar-view-event',
                'calendar-view-more',
                'calendar-view-run-on',
                'calendar-view-strip',
                'calendar-view-strip-day',
                'calendar-view-day-list',
                'calendar-view-grip',
            ]),
        ).toEqual([]);
    });

    it("hides an inactive event's grip and grows the active one's zone to 24px", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(
            declared(
                `${T}[data-slot='calendar-view-event']:not([data-active]) [data-slot='calendar-view-grip']`,
            ),
        ).toEqual({ display: 'none' });
        expect(declared(`${T}[data-slot='calendar-view-grip']`)).toEqual({
            bottom: '-0.75rem',
            height: '1.5rem',
            'align-items': 'start',
            'padding-top': '0.375rem',
        });
        expect(declared(`${T}[data-slot='calendar-view-grip'] > span`)).toEqual({
            width: '1.25rem',
            height: '0.25rem',
        });
    });

    it('needs no twin for the month navigator, on which density sets nothing', () => {
        // A navigator is a control, not a table or a page (stage 10, M5): no density rule names
        // one of its parts.
        expect(
            naming([
                'month-navigator',
                'month-navigator-day',
                'month-navigator-nav',
                'month-navigator-week',
                'month-navigator-week-col',
                'month-navigator-mark',
            ]),
        ).toEqual([]);
    });

    it('needs no twin for the numeric keypad, on which density sets nothing', () => {
        // A keypad is a control, not a table or a page (stage 12): no density rule names one of
        // its parts.
        expect(naming(['numeric-keypad', 'numeric-keypad-key', 'numeric-keypad-action'])).toEqual(
            [],
        );
    });

    it("pins the numeric keypad's touch rules", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='numeric-keypad']`)).toEqual({
            'grid-template-columns': 'repeat(3, minmax(4.5rem, 1fr))',
            gap: '1rem',
        });
        expect(declared(`${T}[data-slot='numeric-keypad-key']`)).toEqual({
            'min-width': '4.5rem',
            'min-height': '4.5rem',
            'border-radius': '0.75rem',
            'font-size': '1.75rem',
        });
        const word = { 'min-height': '4.5rem', 'font-size': '1.25rem' };
        expect(declared(`${T}[data-slot='numeric-keypad-key'][data-key='submit']`)).toEqual(word);
        expect(
            declared(`${T}[data-slot='numeric-keypad'] > [data-slot='numeric-keypad-action'] > *`),
        ).toEqual(word);
        expect(
            declared(`${T}[data-slot='numeric-keypad-key'][data-key='backspace'] > svg`),
        ).toEqual({ width: '1.875rem', height: '1.875rem' });
    });

    it('needs no twin for the timer chip, on which density sets nothing', () => {
        expect(
            naming([
                'timer-chip',
                'timer-chip-start',
                'timer-chip-pause',
                'timer-chip-resume',
                'timer-chip-stop',
                'timer-chip-dot',
            ]),
        ).toEqual([]);
    });

    it("pins the timer chip's touch rules: a 48px chip, 48 x 46 controls, 18px type", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        const CONTROLS =
            ":is([data-slot='timer-chip-pause'], [data-slot='timer-chip-resume'], [data-slot='timer-chip-stop'])";
        const box = {
            height: 'auto',
            'min-height': '3rem',
            gap: '0.625rem',
            'padding-inline': '0.875rem',
            'border-radius': '0.75rem',
            'font-size': '1.125rem',
            'line-height': '1.5rem',
        };
        expect(declared(`${T}[data-slot='timer-chip'] > [role='timer']`)).toEqual(box);
        expect(declared(`${T}[data-slot='timer-chip-start']`)).toEqual(box);
        expect(
            declared(
                `${T}[data-slot='timer-chip'] > [role='timer']:has(> [data-slot='timer-chip-controls'])`,
            ),
        ).toEqual({ 'padding-inline-end': '0' });
        expect(declared(`${T}${CONTROLS}`)).toEqual({
            'min-width': '3rem',
            'min-height': '2.875rem',
            'border-radius': '0.6875rem',
        });
        const glyph = { width: '1.25rem', height: '1.25rem' };
        expect(declared(`${T}[data-slot='timer-chip'] > [role='timer'] > svg`)).toEqual(glyph);
        expect(declared(`${T}[data-slot='timer-chip-start'] > svg`)).toEqual(glyph);
        expect(declared(`${T}${CONTROLS} > svg`)).toEqual(glyph);
        expect(declared(`${T}[data-slot='timer-chip-dot']`)).toEqual({
            width: '0.625rem',
            height: '0.625rem',
        });
    });

    it('needs no twin for the repeatable rows, on which density sets nothing', () => {
        // The rows are a field, not a table or a page: no density rule names one of their parts.
        expect(
            naming([
                'repeatable-rows',
                'repeatable-rows-move',
                'repeatable-rows-row',
                'repeatable-rows-handle',
                'repeatable-rows-remove',
            ]),
        ).toEqual([]);
    });

    it("pins the repeatable rows' touch rules", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='repeatable-rows']`)).toEqual({
            '--brix-rows-handle': '3rem',
            '--brix-rows-move': '6.125rem',
            '--brix-rows-remove': '3rem',
            '--brix-rows-number': '1rem',
            '--brix-rows-cell-label': '1rem',
            '--brix-rows-message': '1rem',
        });
        expect(declared(`${T}[data-slot='repeatable-rows-move']`)).toEqual({
            'min-height': '3rem',
        });
    });

    it("pins the search trigger's touch rules, its square's side a property its strings read", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='result-window-trigger']`)).toEqual({
            '--brix-result-window-square': '3rem',
            'min-height': '3rem',
            'border-radius': '0.75rem',
            'font-size': '1.125rem',
        });
        expect(declared(`${T}[data-slot='result-window-trigger'] > svg`)).toEqual({
            width: '1.25rem',
            height: '1.25rem',
        });
        expect(declared(`${T}[data-slot='result-window-trigger-keys']`)).toEqual({
            display: 'none',
        });
        // No density rule names a part of it, so none needs a twin here.
        expect(naming(['result-window-trigger', 'result-window-trigger-keys'])).toEqual([]);
    });

    it("pins the heatmaps' drawing scale, which their lengths and focus ring read", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        // A calendar's 12px days at 24px, and a matrix's 34 by 26px cells at 47 by 36px.
        expect(declared(`${T}[data-slot='calendar-heatmap']`)).toEqual({
            '--brix-heatmap-scale': '2',
        });
        expect(declared(`${T}[data-slot='matrix-heatmap']`)).toEqual({
            '--brix-heatmap-scale': '1.3847',
        });
        expect(Math.round(26 * 1.3847)).toBeGreaterThanOrEqual(36);
        expect(Math.round(34 * 1.3847)).toBeGreaterThanOrEqual(44);
    });

    it("pins the funnel's touch row, a rule on the row that no script reads", () => {
        const declared = rules
            .filter((rule) =>
                rule.selectors.includes(
                    "[data-brix-control-size='touch'] [data-slot='funnel-chart-step']",
                ),
            )
            .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value]));
        expect(Object.fromEntries(declared)).toEqual({ 'min-height': '2.75rem' });
        expect(css).not.toContain('--brix-funnel-row');
    });

    it("pins the message list box's touch rules, a part density never sets", () => {
        // Density sets a message row's padding, type, line gap, date and marker glyphs; the touch
        // rules set the row's box, its size and its tick. Neither names a part the other sets.
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='message-list-check']`)).toEqual({
            'min-width': '1.75rem',
            'min-height': '1.75rem',
            'border-radius': '0.5rem',
        });
        expect(declared(`${T}[data-slot='message-list-check'] svg`)).toEqual({
            width: '1.125rem',
            height: '1.125rem',
        });
        expect(naming(['message-list-check'])).toEqual([]);
        expect(css.includes("[data-slot='message-list-row']")).toBe(false);
    });

    it("draws 36px of a tile's 48px plate, and sets its lines at 16px and 14px", () => {
        const declared = (part: string) =>
            rules
                .filter((rule) =>
                    rule.selectors.includes(
                        `[data-brix-control-size='touch'] [data-slot='tile-grid-${part}']`,
                    ),
                )
                .flatMap((rule) => rule.declarations.map((d) => `${d.property}: ${d.value}`));
        expect(declared('plate')).toEqual(
            expect.arrayContaining([
                'min-width: 3rem',
                'min-height: 3rem',
                'padding: 0.375rem',
                'background-clip: content-box',
            ]),
        );
        expect(declared('menu')).toEqual(
            expect.arrayContaining(['min-width: 3rem', 'min-height: 3rem']),
        );
        expect(declared('title')).toEqual(['font-size: 1rem']);
        expect(declared('secondary')).toEqual(['font-size: 0.875rem']);
    });

    it("keeps the selection bar's place at its buttons' 48px, and sets its count at 16px", () => {
        const declared = (selector: string) =>
            rules
                .filter((rule) => rule.selectors.includes(selector))
                .flatMap((rule) => rule.declarations.map((d) => `${d.property}: ${d.value}`));
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='selection-bar-toolbar']`)).toEqual(['min-height: 3rem']);
        expect(declared(`${T}[data-slot='selection-bar-selection-count']`)).toEqual([
            'font-size: 1rem',
        ]);
    });

    it('draws a panel stack with 58px bars, and says to its script what it folds by', () => {
        const declared = (part: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) =>
                        rule.selectors.includes(
                            `[data-brix-control-size='touch'] [data-slot='panel-stack${part}']`,
                        ),
                    )
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        expect(declared('')).toEqual({
            '--brix-panel-stack-bar-min': '200px',
            '--brix-panel-stack-more': '64px',
        });
        expect(declared('-head')).toEqual({ 'padding-block': '0.25rem' });
        expect(declared('-title')).toEqual({ 'font-size': '1.125rem' });
        expect(declared('-bar')).toEqual({ height: '3.625rem', width: '16.25rem' });
        expect(declared('-bar-name')).toEqual({ 'min-height': '3rem', 'font-size': '1.125rem' });
        expect(declared('-more')).toEqual({
            'min-width': '4rem',
            'min-height': '3.625rem',
            'font-size': '1.125rem',
        });
    });

    it("gives the message header's recipient toggle a 48px hit area", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        expect(
            declared("[data-brix-control-size='touch'] [data-slot='message-header-more']"),
        ).toEqual({ display: 'inline-flex', 'align-items': 'center', 'min-height': '3rem' });
    });

    it("pins the chat family's touch rules: a 64px row, 36px reaction chips, 18px composer text", () => {
        // Density names neither part, so neither needs a twin; the message list's row strings the
        // conversation list shares carry no density rule under its own slot.
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        const T = "[data-brix-control-size='touch'] ";
        expect(declared(`${T}[data-slot='conversation-list-row']`)).toEqual({
            'min-height': '4rem',
        });
        expect(declared(`${T}[data-slot='chat-reactions'] [data-slot='chip'][data-kind]`)).toEqual({
            'min-height': '2.25rem',
            'font-size': '0.875rem',
            'line-height': '1.25rem',
        });
        expect(declared(`${T}[data-slot='chat-composer'] [contenteditable]`)).toEqual({
            'font-size': '1.125rem',
            'line-height': '1.5rem',
        });
        expect(naming(['conversation-list-row', 'chat-reactions', 'chat-composer'])).toEqual([]);
    });

    it("needs no twin for a data table's card parts, on which density sets only spacing", () => {
        // Density names the card and its fields, for padding and gaps (stage 10, C6); the touch
        // rules name the card's box, head line, caret, select-all row and compact column menu
        // trigger, for sizes. Neither names a part the other sets.
        expect(
            naming([
                'data-table-card-select',
                'data-table-card-head',
                'data-table-card-caret',
                'data-table-card-leaf',
                'data-table-select-all',
                'column-menu-trigger',
            ]),
        ).toEqual([]);
        expect(css.includes("[data-slot='data-table-card']")).toBe(false);
        expect(css.includes("[data-slot='data-table-card-fields']")).toBe(false);
    });

    it("pins a long data table's pill at the touch size, which no density names", () => {
        const declared = (selector: string) =>
            Object.fromEntries(
                rules
                    .filter((rule) => rule.selectors.includes(selector))
                    .flatMap((rule) => rule.declarations.map((d) => [d.property, d.value])),
            );
        expect(
            declared("[data-brix-control-size='touch'] [data-slot='data-table-back-to-top']"),
        ).toEqual({ 'min-height': '3rem', 'padding-inline': '1.25rem', 'font-size': '1rem' });
        expect(naming(['data-table-back-to-top'])).toEqual([]);
    });

    it("keeps the row kebab's glyph and its cell's padding beside a table density", () => {
        // Density sets the cell's block padding and, when dense, the kebab's type; touch drops the
        // actions cell's padding to 0 and keeps the kebab's 18px glyph, each a rule that outranks
        // density's at both settings. The sort head's button is a minimum height in a head whose
        // density height is a table cell's, which grows to its content: no twin is needed.
        const twins = [
            {
                twin: "[data-brix-control-size='touch'] [data-slot='table-cell'][data-actions-cell]",
                property: 'padding-block',
                tail: /\[data-slot='table-cell'\]$/,
            },
            {
                twin: "[data-brix-control-size='touch'] [data-slot='table-cell'] [data-slot='row-actions'] > [data-slot='row-actions-trigger']",
                property: 'font-size',
                tail: /\[data-slot='row-actions'\] > button$/,
            },
        ];
        for (const { twin, property, tail } of twins) {
            const rivals = densityRules.flatMap((rule) =>
                rule.properties.includes(property)
                    ? rule.selectors.filter((s) => tail.test(s))
                    : [],
            );
            expect(rivals.length, twin).toBeGreaterThan(0);
            const twinRule = rules.find((rule) => rule.selectors.includes(twin));
            expect(twinRule, twin).toBeDefined();
            expect(twinRule!.declarations.map((d) => d.property)).toContain(property);
            for (const rival of rivals)
                expect(above(specificity(twin), specificity(rival)), rival).toBeGreaterThan(0);
        }
        expect(
            densityRules.flatMap((rule) =>
                rule.properties.includes('padding-block')
                    ? rule.selectors.filter((s) => /\[data-slot='table-cell'\]$/.test(s))
                    : [],
            ),
        ).toEqual([
            "[data-brix-table-density='comfortable'] [data-slot='table-cell']",
            "[data-brix-table-density='compact'] [data-slot='table-cell']",
            "[data-brix-table-density='dense'] [data-slot='table-cell']",
        ]);
        // Density names neither new slot.
        expect(naming(['row-actions-trigger', 'data-table-sort'])).toEqual([]);
    });

    it("keeps the search select's clear button the trigger's height beside a page density", () => {
        // Density's field height lands on both of the search select's buttons. The clear button's
        // box runs from 1px under the trigger's top to 1px over its foot, which a height would
        // override; its twin resets the height and outranks density's at both settings.
        const twin = `${FIELD} [data-slot='search-select'][data-slot] > [data-slot='search-select-clear']`;
        const rivals = densityRules.flatMap((rule) =>
            rule.properties.includes('height')
                ? rule.selectors.filter((s) => /\[data-slot='search-select'\] > button$/.test(s))
                : [],
        );
        expect(rivals.some((s) => s.startsWith("[data-brix-page-density='compact']"))).toBe(true);
        expect(rivals.some((s) => s.startsWith("[data-brix-page-density='dense']"))).toBe(true);
        const twinRule = rules.find((rule) => rule.selectors.includes(twin));
        expect(twinRule, twin).toBeDefined();
        expect(twinRule!.declarations).toEqual([{ property: 'height', value: 'auto' }]);
        for (const rival of rivals)
            expect(above(specificity(twin), specificity(rival)), rival).toBeGreaterThan(0);
        expect(naming(['search-select-clear'])).toEqual([]);
    });

    it('needs no twin for the legend, Reset, the mix well and the presets, on which density sets nothing', () => {
        expect(
            naming([
                'line-chart',
                'line-chart-series',
                'filter-bar',
                'filter-bar-reset',
                'filter-bar-status',
                'filter-bar-summary',
                'filter-bar-active',
                'colour-picker',
                'colour-picker-well',
                'popover-panel',
                'date-range-picker-preset',
            ]),
        ).toEqual([]);
    });

    it('lets no density height shrink a target, because every target is a minimum', () => {
        // A `height` under a `min-height` loses in layout whatever the cascade, so density can
        // shrink a touch target only through a `min-height` of its own, which it sets in one place
        // alone: the workflow outline's row, whose own `min-h-12` a `height` could never shrink.
        // There the touch rule weighs the same and comes later, which the case above resolves.
        // That every touch target is a minimum is control-size-targets.test.ts's to hold.
        expect(densityRules.some((rule) => rule.properties.includes('height'))).toBe(true);
        expect(
            densityRules
                .filter((rule) => rule.properties.includes('min-height'))
                .flatMap((rule) => rule.selectors),
        ).toEqual(
            ['comfortable', 'compact', 'dense'].map(
                (d) =>
                    `[data-brix-table-density='${d}'] [data-slot='workflow-row']:where(:not([data-type='add']))`,
            ),
        );
    });
});
