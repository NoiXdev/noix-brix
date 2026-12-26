import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../src/css';

/**
 * The density look lives in density.css, keyed on `data-brix-table-density` and
 * `data-brix-page-density` on the document root, and the page rules are scoped to the opt-in
 * `data-brix-page-shape` marker. Several promises hang on the selectors alone, so they are
 * checked on the text:
 *
 * 1. With no density set (normal), nothing here may match: every rule mentioning the
 *    marker starts at `data-brix-page-density='compact'` or `'dense'`, and every table rule
 *    starts at `[data-brix-table-density='comfortable']`, `'compact'` or `'dense'`. The value
 *    `normal` is shut out, and so is the bare `[data-brix-table-density]`: it tests the
 *    attribute's presence, which would reach `comfortable` as well now that it is a written
 *    value. (It used to be checked as `startsWith('[data-density')`, which admitted
 *    `[data-brix-table-density='normal']` and so admitted a rule that styles the default.)
 * 2. Pages without the marker are out of reach: every rule that mentions a page-density
 *    attribute also names `data-brix-page-shape`.
 */
// Comments out, whitespace collapsed: the formatter wraps long selectors over several lines.
const css = normalise(readFileSync(resolve(import.meta.dirname, '../src/density.css'), 'utf8'));

/** Every rule prelude (the text before a `{`), split on top-level commas. */
function selectors(): string[] {
    return [...css.matchAll(/([^{}]+)\{/g)]
        .map((match) => match[1]!.trim())
        .filter((prelude) => !prelude.startsWith('@'))
        .flatMap((prelude) => splitTopLevel(prelude));
}

/** Every `@media` block that opens with `prelude`, each from its prelude to the matching brace. */
function mediaBlocks(prelude: string): string[] {
    const found: string[] = [];
    let from = 0;
    for (let start = css.indexOf(prelude, from); start > -1; start = css.indexOf(prelude, from)) {
        let depth = 0;
        let end = -1;
        for (let i = css.indexOf('{', start); i < css.length; i++) {
            if (css[i] === '{') depth++;
            if (css[i] === '}' && --depth === 0) {
                end = i;
                break;
            }
        }
        expect(end, `${prelude} is closed`).toBeGreaterThan(-1);
        found.push(css.slice(start, end + 1));
        from = end + 1;
    }
    return found;
}

/** The css with every block of that media query cut out. */
function without(prelude: string): string {
    return mediaBlocks(prelude).reduce((rest, block) => rest.replace(block, ''), css);
}

/** The head's wrapper step: a plain div of actions, or a segmented choice, then its buttons. */
const HEAD_WRAPPER =
    "[data-slot='page-head'] > :is(div:not([data-slot]), [data-slot='segmented-choice']) > :is(button, a)";

const shaped = selectors().filter((s) => s.includes('data-brix-page-shape'));
const density = selectors().filter((s) => s.includes('data-brix-page-density'));
const table = selectors().filter((s) => !s.includes('data-brix-page-density'));

describe('density CSS', () => {
    it('has rules for both denser settings', () => {
        expect(shaped.some((s) => s.startsWith("[data-brix-page-density='compact']"))).toBe(true);
        expect(shaped.some((s) => s.startsWith("[data-brix-page-density='dense']"))).toBe(true);
    });

    it('starts every page-shape rule at a density that is not normal', () => {
        // Reddens when a rename leaves density.css with no `data-brix-page-shape` rule at all.
        expect(shaped.length).toBeGreaterThan(0);
        const stray = shaped.filter(
            (s) =>
                !s.startsWith("[data-brix-page-density='compact'] [data-brix-page-shape]") &&
                !s.startsWith("[data-brix-page-density='dense'] [data-brix-page-shape]"),
        );
        expect(stray).toEqual([]);
    });

    it('never matches without the page-shape marker', () => {
        // Reddens when a rename leaves density.css with no `data-brix-page-density` rule at all.
        expect(density.length).toBeGreaterThan(0);
        const unscoped = density.filter((s) => !s.includes('data-brix-page-shape'));
        expect(unscoped).toEqual([]);
    });

    it('keeps every page-shape rule off a bare density selector', () => {
        // `[data-brix-page-shape]` alone (no density) would also restyle the normal pages.
        expect(shaped.length).toBeGreaterThan(0);
        const bare = selectors().filter(
            (s) => s.includes('data-brix-page-shape') && !s.includes('data-brix-page-density'),
        );
        expect(bare).toEqual([]);
    });

    it('keeps the leading row of a page header out of the back link rule', () => {
        // Without a back link the leading row is the identity's first child; the 11px rule meant
        // for the back link must reach neither the disc nor the title inside it.
        const first = shaped.filter((s) => s.includes(':first-child:not(h1)'));
        expect(first).toHaveLength(2);
        for (const s of first) {
            expect(s).toContain(":not([data-slot='page-header-leading-row'])");
        }
    });

    it('puts the leading row of a page header on its own line in dense mode', () => {
        const row = shaped.filter((s) => s.endsWith("> [data-slot='page-header-leading-row']"));
        expect(row).toHaveLength(1);
        expect(row[0]).toMatch(/^\[data-brix-page-density='dense'\] \[data-brix-page-shape\]/);
        expect(css).toMatch(
            /\[data-slot='page-header-leading-row'\]\s*\{\s*flex-basis: 100%;\s*\}/,
        );
    });

    it('starts every table rule at a density that is not normal', () => {
        // Normal writes no attribute at all, so this is what keeps the file inert for an
        // application that never offers the preference. Every rule names one of the three
        // written values, `comfortable`, `compact` or `dense`. The bare form,
        // `[data-brix-table-density]`, tests the attribute's mere PRESENCE: it used to take the
        // row menu's padding out for every written value, which stopped being what it meant
        // when `comfortable`, a roomier value, became one. No rule uses it now, and the pattern
        // refuses it. A rule naming the value `normal` would pass a
        // `startsWith('[data-brix-table-density')` check while styling the default, so the
        // values are spelled out here.
        expect(table.length).toBeGreaterThan(0);
        const stray = table.filter(
            (s) => !/^\[data-brix-table-density='(comfortable|compact|dense)'\]/.test(s),
        );
        expect(stray).toEqual([]);
    });

    /**
     * The four table steps, roomiest first: comfortable, normal, compact, dense. Normal is the
     * components' own classes (`py-1.5` and 12.5px text at line height 1.5 on a cell, `h-8` on a
     * head), so its figures are constants here; the other three are read off the rules. A row is
     * its cell's block padding twice, one line of text and the 1px rule under it; with a row menu
     * in it, the menu's 10px padding (`py-2.5`) on both sides unless a rule takes it out, around
     * the kebab (22px, 15px glyph type under dense: 19px). Computed, not measured.
     */
    describe('the table steps', () => {
        const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
            selectors: splitTopLevel(prelude!.trim()),
            declarations: Object.fromEntries(
                body!
                    .split(';')
                    .map((declaration) => declaration.split(':').map((part) => part.trim()))
                    .filter(([name]) => name!.length > 0),
            ) as Record<string, string>,
        }));
        const declared = (selector: string) =>
            blocks
                .filter((block) => block.selectors.includes(selector))
                .reduce<Record<string, string>>((all, b) => ({ ...all, ...b.declarations }), {});
        const cell = (level: string) =>
            declared(`[data-brix-table-density='${level}'] [data-slot='table-cell']`);
        const head = (level: string) =>
            declared(`[data-brix-table-density='${level}'] [data-slot='table-head']`);
        const MENU = "[data-slot='table-cell'] [data-slot='row-actions']";

        it("draws the Gantt chart's rows and bars at every step", () => {
            const gantt = (level: string) =>
                declared(`[data-brix-table-density='${level}'] [data-slot='gantt-chart']`);
            expect(gantt('comfortable')).toEqual({ '--brix-gantt-row': '2.75rem' });
            expect(gantt('compact')).toEqual({ '--brix-gantt-row': '2rem' });
            // The dense step's 22px bar in its 28px row.
            expect(gantt('dense')).toEqual({
                '--brix-gantt-row': '1.75rem',
                '--brix-gantt-bar': '1.375rem',
            });
        });

        it('draws the approved values', () => {
            expect(cell('comfortable')).toEqual({ 'padding-block': '0.625rem' });
            expect(head('comfortable')).toEqual({ height: '2.25rem' });
            expect(cell('compact')).toEqual({ 'padding-block': '0.21875rem', 'font-size': '12px' });
            expect(head('compact')).toEqual({ height: '1.75rem' });
            expect(cell('dense')).toEqual({
                'padding-block': '0.0625rem',
                'font-size': '11.5px',
                'line-height': '1.25',
            });
            expect(head('dense')).toEqual({ height: '1.5rem' });
        });

        it('takes the row menu padding out at compact and dense only', () => {
            const out = blocks
                .filter((block) => block.declarations['padding-block'] === '0')
                .flatMap((block) => block.selectors)
                .filter((s) => s.endsWith(MENU));
            expect(out).toEqual([
                `[data-brix-table-density='compact'] ${MENU}`,
                `[data-brix-table-density='dense'] ${MENU}`,
            ]);
            expect(selectors().filter((s) => s.startsWith('[data-brix-table-density]'))).toEqual(
                [],
            );
        });

        it('orders the rows roomiest first, with and without a row menu', () => {
            const px = (value: string) =>
                value.endsWith('rem') ? parseFloat(value) * 16 : parseFloat(value);
            const NORMAL = {
                'padding-block': '0.375rem',
                'font-size': '12.5px',
                'line-height': '1.5',
            };
            const menuOut = (level: string) =>
                selectors().includes(`[data-brix-table-density='${level}'] ${MENU}`);
            const row = (level: string) => {
                const d = { ...NORMAL, ...(level === 'normal' ? {} : cell(level)) };
                const text = px(d['font-size']) * parseFloat(d['line-height']);
                const pad = px(d['padding-block']) * 2;
                const kebab = level === 'dense' ? 19 : 22;
                return {
                    text: pad + text + 1,
                    menu: pad + Math.max(text, kebab + (menuOut(level) ? 0 : 20)) + 1,
                };
            };
            const steps = ['comfortable', 'normal', 'compact', 'dense'].map(row);
            expect(steps.map((s) => s.text)).toEqual([39.75, 31.75, 26, 17.375]);
            expect(steps.map((s) => s.menu)).toEqual([63, 55, 30, 22]);
        });
    });

    it("draws the message list's approved values at each step, normal being the classes'", () => {
        const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
            selectors: splitTopLevel(prelude!.trim()),
            declarations: Object.fromEntries(
                body!
                    .split(';')
                    .map((declaration) => declaration.split(':').map((part) => part.trim()))
                    .filter(([name]) => name!.length > 0),
            ) as Record<string, string>,
        }));
        const at = (level: string, rest: string) =>
            blocks
                .filter((block) =>
                    block.selectors.includes(`[data-brix-table-density='${level}'] ${rest}`),
                )
                .reduce<Record<string, string>>((all, b) => ({ ...all, ...b.declarations }), {});
        const ROW = "[data-slot='message-list-row']";
        const BODY = "[data-slot='message-list-row-body']";
        const DATE = "[data-slot='message-list-date']";
        const MARKS = "[data-slot='message-list-markers'] svg";
        const LIST = "[data-slot='message-list'][data-lines='3']";

        expect(at('comfortable', ROW)).toEqual({
            'padding-block': '12px',
            'font-size': '13.5px',
            'line-height': '19px',
        });
        expect(at('comfortable', BODY)).toEqual({ gap: '2px' });
        expect(at('comfortable', DATE)).toEqual({ 'font-size': '12.5px' });
        expect(at('comfortable', MARKS)).toEqual({});
        expect(at('compact', ROW)).toEqual({
            'padding-block': '5px',
            'font-size': '12px',
            'line-height': '16px',
        });
        expect(at('compact', BODY)).toEqual({ gap: '0' });
        expect(at('compact', DATE)).toEqual({ 'font-size': '11px' });
        expect(at('compact', MARKS)).toEqual({ width: '13px', height: '13px' });
        expect(at('dense', ROW)).toEqual({
            'padding-block': '2px',
            'font-size': '11.5px',
            'line-height': '14.5px',
        });
        expect(at('dense', BODY)).toEqual({ gap: '0' });
        expect(at('dense', DATE)).toEqual({ 'font-size': '10.5px' });
        expect(at('dense', MARKS)).toEqual({ width: '13px', height: '13px' });
        // Dense always draws two lines: the third line's preview gives way to the inline one.
        expect(at('dense', `${LIST} [data-slot='message-list-preview']`)).toEqual({
            display: 'none',
        });
        expect(at('dense', `${LIST} [data-slot='message-list-preview-inline']`)).toEqual({
            display: 'inline',
        });
        expect(at('compact', `${LIST} [data-slot='message-list-preview']`)).toEqual({});
        // No message list rule names the default or the bare attribute.
        const listRules = selectors().filter((s) => s.includes("data-slot='message-list"));
        expect(listRules.length).toBe(13);
        for (const s of listRules) {
            expect(s).toMatch(/^\[data-brix-table-density='(comfortable|compact|dense)'\] /);
        }
    });

    it('draws a workflow outline row at 56, 48, 44 and 36px, the summary inline when dense', () => {
        const at = (density: string, slot: string) =>
            [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
                .filter(
                    ([, prelude]) =>
                        prelude!.trim() ===
                        `[data-brix-table-density='${density}'] [data-slot='${slot}']`,
                )
                .map(([, , body]) => body!.trim());
        // The "Add a step" row keeps its own height: the rule leaves it out, and weighs nothing more.
        const row = (density: string) =>
            [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
                .filter(
                    ([, prelude]) =>
                        prelude!.trim() ===
                        `[data-brix-table-density='${density}'] [data-slot='workflow-row']:where(:not([data-type='add']))`,
                )
                .map(([, , body]) => body!.trim());
        expect(row('comfortable')).toEqual(['min-height: 3.5rem;']);
        expect(row('compact')).toEqual(['min-height: 2.75rem;']);
        expect(row('dense')).toEqual(['min-height: 2.25rem;']);
        expect(at('dense', 'workflow-row-text')).toEqual([
            'display: flex; align-items: baseline; gap: 0.5rem;',
        ]);
    });

    it('folds the presence chip in a table cell at compact and dense only', () => {
        // The chip's face form folds to the dot before the name; normal and comfortable keep it.
        const chip = selectors().filter((s) => s.includes("data-slot='presence-chip"));
        expect(chip.length).toBe(10);
        for (const selector of chip) {
            expect(selector).toMatch(
                /^\[data-brix-table-density='(compact|dense)'\] \[data-slot='table-cell'\] /,
            );
        }
        expect(css).toMatch(
            /padding: 1px 0\.5rem;\s*gap: 5px;\s*font-size: 11\.5px;\s*line-height: 16px;/,
        );
    });

    it('puts every form field and control rule inside a form section', () => {
        // Inline sections in a tab panel use the same field component and keep the normal size.
        const control =
            /data-slot='(form-field|input|select-trigger|search-select|date-picker|date-time-picker|date-range-picker)'/;
        const loose = shaped.filter(
            (s) => control.test(s) && !s.includes("[data-slot='form-section'] "),
        );
        expect(loose).toEqual([]);
    });

    it('lays the dense form out in two columns only from 1280px up', () => {
        const [wide, ...more] = mediaBlocks('@media (min-width: 1280px) {');
        expect(more).toEqual([]);
        expect(wide).toContain("[data-slot='form-field']:has(");
        expect(wide).toContain('grid-template-columns: 6.875rem');
        // Outside that block heading and labels stay above their fields.
        const outside = without('@media (min-width: 1280px) {');
        expect(outside).not.toContain("[data-slot='form-field']:has(");
        expect(outside).not.toContain('grid-template-columns: 6.875rem');
        expect(css).not.toContain('@media (min-width: 1024px)');
    });

    it('keeps input text at its own size on phones', () => {
        // Under 768px an input below 16px makes iOS zoom the page on focus.
        expect(mediaBlocks('@media (min-width: 768px) {').join(' ')).toContain('font-size');
        const outside = without('@media (min-width: 768px) {');
        const fontRules = [...outside.matchAll(/([^{}]+)\{[^}]*font-size[^}]*\}/g)].filter((m) =>
            /data-slot='(input|select-trigger|search-select|date-picker)'/.test(m[1]!),
        );
        expect(fontRules.map((m) => m[1]!.trim())).toEqual([]);
    });

    it('puts two label/value pairs in a dense overview row from 640px up', () => {
        const blocks = mediaBlocks('@media (min-width: 640px) {').join(' ');
        expect(blocks).toContain("[data-brix-page-density='dense']");
        expect(blocks).toContain('repeat(2, minmax(0, 1fr))');
    });

    it('lets a wide dense overview entry span the whole row instead of adding a track', () => {
        // A `col-span-2/3` pair would otherwise open a third column in the two-column dense
        // grid and squeeze every value beside it.
        const span = selectors().filter((s) => s.includes("> [class*='col-span-']"));
        expect(span).toEqual([
            "[data-brix-page-density='dense'] [data-brix-page-shape] [data-slot='record-fields']:has(> div) > [class*='col-span-']",
        ]);
        expect(css).toMatch(/> \[class\*='col-span-'\] \{\s*grid-column: 1 \/ -1;/);
    });

    it('tightens the gap between field rows of a form section', () => {
        // Pages lay their fields out in `grid gap-3` blocks under the section heading.
        const levels: Array<[string, string]> = [
            ['compact', '0.5rem'],
            ['dense', '0.375rem'],
        ];
        for (const [level, gap] of levels) {
            const rule = new RegExp(
                `\\[data-brix-page-density='${level}'\\]\\s+\\[data-brix-page-shape\\]\\s+\\[data-slot='form-section'\\]\\s+> :not\\(h2, \\[data-slot='form-field'\\]\\) \\{\\s*row-gap: ${gap.replace('.', '\\.')};`,
            );
            expect(css).toMatch(rule);
        }
    });

    it('shrinks head buttons that sit in a wrapper of the head as well', () => {
        // Some pages group their head actions in a plain div rather than placing them directly.
        for (const level of ['compact', 'dense']) {
            expect(
                selectors().some(
                    (s) =>
                        s.startsWith(`[data-brix-page-density='${level}']`) &&
                        s.endsWith(HEAD_WRAPPER),
                ),
            ).toBe(true);
        }
    });

    it('shrinks the options of a segmented choice that sits directly in the head', () => {
        // The group's root carries a slot of its own, which `div:not([data-slot])` shuts out, so
        // the wrapper step names it beside the plain div. Without it the touch size's slot took
        // the options from 5px to 4px of block padding at compact with that axis off. The `:is()`
        // keeps the step's weight at one class and one element, as `div:not([data-slot])` had.
        for (const [level, padding] of [
            ['compact', '0.3125rem'],
            ['dense', '0.25rem'],
        ] as const) {
            const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, prelude]) =>
                splitTopLevel(prelude!.trim()).some(
                    (s) =>
                        s.startsWith(`[data-brix-page-density='${level}']`) &&
                        s.endsWith(HEAD_WRAPPER),
                ),
            );
            expect(rule, level).toBeDefined();
            expect(rule![2]).toContain(`padding-block: ${padding}`);
        }
    });

    it('wraps long labels in the dense label column', () => {
        const [wide] = mediaBlocks('@media (min-width: 1280px) {');
        expect(wide).toContain('overflow-wrap: anywhere');
    });

    it('declares each dense record-fields label rule once', () => {
        const dt = selectors().filter(
            (s) =>
                s.startsWith("[data-brix-page-density='dense']") && /record-fields.* dt$/.test(s),
        );
        expect(dt).toHaveLength(1);
    });

    /**
     * `[data-slot='search-select'] > button` reaches TWO buttons: the trigger and the clear
     * button, which is a sibling of the trigger rather than inside it, because the trigger is
     * a `button` and may not contain one. For `height` that is harmless and arguably right —
     * the clear button keeps a matching hit area and focus ring as the field shrinks — and it
     * is what the component's shape gives, since the slot element is the one the density
     * contract addresses. For a rule about the field's own box it is not what an author means.
     *
     * So the selector's reach is pinned here rather than left to be rediscovered: every rule
     * on this combinator today sets `height` or `font-size` and nothing else. A rule that sets
     * padding, width or a border fails this and has to say which button it means
     * (`> button:not([aria-label])`) or give the trigger a slot of its own.
     */
    it('keeps the search select combinator to rules both of its buttons can take', () => {
        const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter((match) =>
            /\[data-slot='search-select'\]\s*>\s*button/.test(match[1]!),
        );
        // A filter that matched nothing would make the loop below vacuous.
        expect(rules.length).toBeGreaterThan(0);

        const SAFE_ON_BOTH = /^(height|font-size)$/;
        for (const [, prelude, body] of rules) {
            const properties = body!
                .split(';')
                .map((declaration) => declaration.split(':')[0]!.trim())
                .filter((name) => name.length > 0);
            expect(properties.length, prelude!.trim()).toBeGreaterThan(0);
            for (const property of properties) {
                expect(property, `${prelude!.trim()} sets ${property}`).toMatch(SAFE_ON_BOTH);
            }
        }
    });

    /**
     * The table rules address `<td>` and `<th>` through a DESCENDANT combinator. A child
     * combinator on a table slot is how four page rules once shipped dead (a wrapper sat
     * between the slot and the element), and removing the wrapper is how one of them then
     * reached two elements. So the reach is pinned from both sides: no table slot is followed
     * by `>`, each slot names one element's rule, and each rule sets only what that element
     * takes. `table/Table.test.ts` runs these same selectors over the real components.
     */
    describe('the table slots', () => {
        const rules = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, prelude, body]) => ({
            selectors: splitTopLevel(prelude!.trim()),
            properties: body!
                .split(';')
                .map((declaration) => declaration.split(':')[0]!.trim())
                .filter((name) => name.length > 0),
        }));
        const subject = (selector: string) =>
            /\[data-slot='(table-[a-z-]+)'\]$/.exec(selector)?.[1];

        it('never reaches a table slot through a child combinator', () => {
            const tableSlotThenChild = selectors().filter((s) =>
                /\[data-slot='table-[a-z-]+'\]\s*>/.test(s),
            );
            expect(tableSlotThenChild).toEqual([]);
        });

        it('keeps every table rule on the axis that is not the page shape', () => {
            const marked = selectors().filter(
                (s) => s.includes("data-slot='table-") && s.includes('data-brix-page-shape'),
            );
            expect(marked).toEqual([]);
        });

        it('addresses exactly two table elements: the cell and the head', () => {
            const subjects = new Set(
                selectors()
                    .map(subject)
                    .filter((name) => name !== undefined),
            );
            expect([...subjects].sort()).toEqual(['table-cell', 'table-head']);
        });

        it('sets on each only what that element takes', () => {
            const forSlot = (slot: string) =>
                rules
                    .filter((rule) => rule.selectors.some((s) => subject(s) === slot))
                    .flatMap((rule) => {
                        // A rule that also lists another subject would apply the same
                        // declarations to a second element.
                        expect(rule.selectors.map(subject), slot).toEqual(
                            rule.selectors.map(() => slot),
                        );
                        return rule.properties;
                    });
            const cell = forSlot('table-cell');
            const head = forSlot('table-head');

            expect(cell.length).toBeGreaterThan(0);
            expect(head.length).toBeGreaterThan(0);
            for (const property of cell) {
                expect(property).toMatch(/^(padding-block|font-size|line-height)$/);
            }
            for (const property of head) expect(property).toBe('height');
        });
    });

    it('sets the rhythm of stored text under a page shape only, keeping its first and last block flush', () => {
        // Prose: compact 13px at line height 1.5 with 8px block margins, dense 13px at 1.45
        // with 6px; the first and last block stay against the container's padding.
        const levels: Array<[string, string, string]> = [
            ['compact', '1.5', '0.5rem'],
            ['dense', '1.45', '0.375rem'],
        ];
        for (const [level, leading, margin] of levels) {
            const prose = `[data-brix-page-density='${level}'] [data-brix-page-shape] [data-slot='prose']`;
            const at = (prelude: string, body: string) =>
                expect(css, prelude).toContain(`${prelude} { ${body} }`);
            at(prose, `font-size: 0.8125rem; line-height: ${leading};`);
            // `:where`, so that the cell reset below outranks it: an `:is` list that holds an
            // attribute would weigh as much as the attribute and win over `:is(td, th) > p`.
            at(
                `${prose} :where(p, ul, ol, blockquote, pre, [data-slot='prose-table'])`,
                `margin-block: ${margin};`,
            );
            // A table the editor stored holds a paragraph in every cell, drawn with no margin.
            at(`${prose} :is(td, th) > p`, 'margin-block: 0;');
            at(`${prose} > :first-child`, 'margin-top: 0;');
            at(`${prose} > :last-child`, 'margin-bottom: 0;');
        }
        const unshaped = selectors().filter(
            (s) => s.includes("[data-slot='prose']") && !s.includes('[data-brix-page-shape]'),
        );
        expect(unshaped).toEqual([]);
    });

    it('hits the first child of the collaboration block, whatever it is', () => {
        const sel = selectors().filter((s) => s.includes("[data-slot='collab-block'] >"));
        expect(sel.length).toBeGreaterThan(0);
        for (const s of sel) {
            expect(s.endsWith('> :first-child')).toBe(true);
        }
        expect(css).toMatch(/collab-block'\] \{ border-top-width: 0\.375rem/);
        expect(css).toMatch(/collab-block'\] \{ border-top-width: 0\.25rem/);
    });
});
