import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import pkg from '../package.json';
import { accentCss, accentRoles } from '../src/accent';
import { accentGrounds } from '../src/accentGrounds';
import { parseColor } from '../src/contrast';
import { normalise, splitTopLevel } from '../src/css';

/**
 * `accentCss` writes the derived accent as exactly two rules: the light set under the selector,
 * and the dark set under both dark preludes. The cascade case is the one that matters: on an
 * element that carries the theme, the mode class and a named accent set at once, the generated
 * values win.
 */

const kingfisher = readFileSync(
    resolve(import.meta.dirname, '../src/themes/kingfisher.css'),
    'utf8',
);
const grounds = accentGrounds('kingfisher')!;
const SELECTOR = '[data-x][data-x][data-x]';
const TWELVE = Object.keys(accentRoles('#5b3fd1', { mode: 'light', ...grounds.light }).roles);

/** The sheet's top-level rules, in order: the selector list and the custom properties. */
function rules(css: string): { selectors: string[]; declarations: [string, string][] }[] {
    const found: { selectors: string[]; declarations: [string, string][] }[] = [];
    const text = normalise(css);
    expect(text).not.toMatch(/@/);
    for (const match of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        const declarations = match[2]!
            .split(';')
            .map((part) => part.trim())
            .filter(Boolean)
            .map((part) => {
                const colon = part.indexOf(':');
                return [part.slice(0, colon).trim(), part.slice(colon + 1).trim()] as [
                    string,
                    string,
                ];
            });
        found.push({ selectors: splitTopLevel(match[1]!.trim()), declarations });
    }
    return found;
}

describe('accentCss', () => {
    it('writes exactly two rules under the three selectors, each with the twelve tokens', () => {
        expect(TWELVE).toHaveLength(12);
        const css = accentCss('#5b3fd1', { selector: SELECTOR, grounds });
        const found = rules(css);
        expect(found).toHaveLength(2);
        expect(found[0]!.selectors).toEqual([SELECTOR]);
        expect(found[1]!.selectors).toEqual([`.dark ${SELECTOR}`, `${SELECTOR}.dark`]);
        const light = accentRoles('#5b3fd1', { mode: 'light', ...grounds.light }).roles;
        const dark = accentRoles('#5b3fd1', { mode: 'dark', ...grounds.dark }).roles;
        for (const [rule, roles] of [
            [found[0]!, light],
            [found[1]!, dark],
        ] as const) {
            expect(rule.declarations.map(([token]) => token).sort()).toEqual([...TWELVE].sort());
            for (const [token, value] of rule.declarations) {
                expect(() => parseColor(value)).not.toThrow();
                expect(value).toBe(roles[token]);
            }
        }
    });

    it('throws on a colour it cannot read, as accentRoles does', () => {
        expect(() => accentCss('not a colour', { selector: SELECTOR, grounds })).toThrow();
    });

    it('refuses a selector list and braces, naming the selector', () => {
        for (const selector of ['[data-a], [data-b]', '[data-a] { color: red }', 'a}b', '', ' ']) {
            expect(() => accentCss('#5b3fd1', { selector, grounds }), selector).toThrow(
                /not one selector/,
            );
        }
        expect(() => accentCss('#5b3fd1', { selector: '[data-a], [data-b]', grounds })).toThrow(
            '[data-a], [data-b]',
        );
        // A comma inside brackets or a function is not a list.
        expect(() =>
            accentCss('#5b3fd1', { selector: ":is([data-a], [data-b]) [data-x='a,b']", grounds }),
        ).not.toThrow();
    });

    it('refuses a selector that would break the stylesheet text', () => {
        for (const selector of [
            '[data-a],',
            ',[data-a]',
            '[data-a],,[data-b]',
            ':is([data-a],)',
            ':is(,[data-a])',
            '[data-a]\\',
            '[data-a] /* note',
            '[data-a] /* note */',
            "[data-x='a",
            '[data-x="a]',
            '[data-a',
            ':is([data-a]',
            '[data-a]]',
            ':is([data-a)]',
        ]) {
            expect(() => accentCss('#5b3fd1', { selector, grounds }), selector).toThrow(
                /not one selector/,
            );
        }
        // Escaped and quoted characters are not structure.
        for (const selector of [
            "[data-x='a]b']",
            '[data-x="/*"]',
            '.a\\,b',
            ":is([data-a], [data-b]) [data-x='a,b']",
        ]) {
            expect(() => accentCss('#5b3fd1', { selector, grounds }), selector).not.toThrow();
        }
    });

    it('is exported as a door of the package', () => {
        expect((pkg.exports as Record<string, string>)['./accent']).toBe('./src/accent.ts');
    });
});

/**
 * A small cascade over the rules of a sheet without at-rules, for one element: the winning
 * declaration of a token is the one with the highest specificity, the later one on a tie. It
 * reads compound selectors of attributes and classes, joined by one descendant combinator, and
 * refuses anything else, so a selector it cannot read never silently loses.
 */
interface Node {
    attributes: Record<string, string>;
    classes: string[];
}

function matchesCompound(compound: string, node: Node | undefined): boolean {
    if (node === undefined) return false;
    const parts = compound.match(/\[[^\]]+\]|\.[\w-]+/g) ?? [];
    expect(parts.join(''), `a selector the test reads: ${compound}`).toBe(compound);
    return parts.every((part) => {
        if (part.startsWith('.')) return node.classes.includes(part.slice(1));
        const attribute = /^\[([\w-]+)(?:='([^']*)')?\]$/.exec(part);
        expect(attribute, `an attribute selector the test reads: ${part}`).not.toBeNull();
        const [, name, value] = attribute!;
        return value === undefined
            ? node.attributes[name!] !== undefined
            : node.attributes[name!] === value;
    });
}

function specificity(selector: string): number {
    return (selector.match(/\[[^\]]+\]|\.[\w-]+/g) ?? []).length;
}

function cascade(css: string, element: Node, ancestors: Node[], token: string): string | undefined {
    let winner: { weight: number; value: string } | undefined;
    for (const rule of rules(css)) {
        const value = rule.declarations.find(([name]) => name === token)?.[1];
        if (value === undefined) continue;
        for (const selector of rule.selectors) {
            if (!matches(selector, element, ancestors)) continue;
            const weight = specificity(selector);
            if (winner === undefined || weight >= winner.weight) winner = { weight, value };
        }
    }
    return winner?.value;
}

/** A descendant chain: the last compound on the element, each earlier one on an ancestor. */
function matches(selector: string, element: Node, ancestors: Node[]): boolean {
    const compounds = selector.split(' ');
    if (!matchesCompound(compounds.pop()!, element)) return false;
    let from = 0;
    for (const compound of compounds.reverse()) {
        let found = false;
        while (from < ancestors.length) {
            if (matchesCompound(compound, ancestors[from++])) {
                found = true;
                break;
            }
        }
        if (!found) return false;
    }
    return true;
}

describe('accentCss in the cascade', () => {
    const attributes = {
        'data-brix-theme': 'kingfisher',
        'data-brix-accent': 'teal',
        'data-x': '',
    };
    for (const colour of ['#5b3fd1', '#e8732a']) {
        it(`wins on an element carrying the theme, the mode and an accent set, for ${colour}`, () => {
            // The generated rules come FIRST, so they can only win by specificity, never by order.
            const css = `${accentCss(colour, { selector: SELECTOR, grounds })}\n${kingfisher}`;
            const light = accentRoles(colour, { mode: 'light', ...grounds.light }).roles;
            const dark = accentRoles(colour, { mode: 'dark', ...grounds.dark }).roles;
            const cases: {
                label: string;
                element: Node;
                ancestors: Node[];
                roles: typeof light;
            }[] = [
                {
                    label: 'light',
                    element: { attributes, classes: [] },
                    ancestors: [{ attributes: {}, classes: [] }],
                    roles: light,
                },
                {
                    label: 'dark above',
                    element: { attributes, classes: [] },
                    ancestors: [{ attributes: {}, classes: ['dark'] }],
                    roles: dark,
                },
                {
                    label: 'dark on the element',
                    element: { attributes, classes: ['dark'] },
                    ancestors: [{ attributes: {}, classes: [] }],
                    roles: dark,
                },
            ];
            for (const { label, element, ancestors, roles } of cases) {
                for (const token of ['--primary', '--primary-on-wash', '--ring', '--accent-base']) {
                    expect(cascade(css, element, ancestors, token), `${token}, ${label}`).toBe(
                        roles[token],
                    );
                }
                // Without the generated attribute the theme's own accent set still wins there,
                // which is what proves the case reads the accent set at all.
                const themeOnly: Record<string, string> = { ...attributes };
                delete themeOnly['data-x'];
                const bare = { ...element, attributes: themeOnly };
                expect(cascade(css, bare, ancestors, '--primary'), label).toBe(
                    label === 'light' ? '#0d4f4f' : '#5eead4',
                );
            }
        });
    }

    it('wins on the element under an ancestor that carries a named set, and not below it', () => {
        const colour = '#5b3fd1';
        const css = `${accentCss(colour, { selector: SELECTOR, grounds })}\n${kingfisher}`;
        const light = accentRoles(colour, { mode: 'light', ...grounds.light }).roles;
        const page: Node = { attributes: { 'data-brix-theme': 'kingfisher' }, classes: [] };
        const section: Node = { attributes: { 'data-brix-accent': 'teal' }, classes: [] };
        // The named set on an ancestor reaches the element only by inheritance, which the
        // element's own declaration beats; here the element declares the generated value.
        const element: Node = { attributes: { 'data-x': '' }, classes: [] };
        expect(cascade(css, element, [section, page], '--primary')).toBe(light['--primary']);
        expect(cascade(css, section, [page], '--primary')).toBe('#0d4f4f');
        // A named set on a descendant is that descendant's own, and wins there.
        const host: Node = {
            attributes: { 'data-brix-theme': 'kingfisher', 'data-x': '' },
            classes: [],
        };
        const inner: Node = { attributes: { 'data-brix-accent': 'amber' }, classes: [] };
        expect(cascade(css, host, [], '--primary')).toBe(light['--primary']);
        const amber = cascade(css, inner, [host], '--primary');
        expect(amber).toBeDefined();
        expect(amber).not.toBe(light['--primary']);
        expect(amber).toBe(cascade(kingfisher, inner, [host], '--primary'));
    });
});
