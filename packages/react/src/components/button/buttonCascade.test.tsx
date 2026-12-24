import { cleanup, render } from '@testing-library/react';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import { Button } from './Button';
import type { ButtonVariants } from './index';

/*
 * A variant's resting fill, its `dark:` restatement and its hover are rules of equal reach on one
 * element, and a test that reads class names passes whichever the browser applies: a bare
 * `hover:` fill loses to a `dark:` resting fill in dark, because the two tie on specificity and
 * the `dark:` rule is emitted later. This suite compiles the class strings a button renders with
 * the workspace's Tailwind and resolves each property the way the cascade does (the matching rule
 * of the highest specificity, a later one breaking a tie), as `slider/sliderCascade.test.tsx`
 * does, in Tailwind's order, which is the order its variants are emitted in.
 */

interface Rule {
    selectors: string[];
    decls: Map<string, string>;
}

interface Block {
    prelude: string;
    decls: Map<string, string>;
    children: Block[];
}

function parse(css: string): Block[] {
    let i = 0;
    const block = (): [Block[], Map<string, string>] => {
        const nodes: Block[] = [];
        const decls = new Map<string, string>();
        let buf = '';
        const flush = (): void => {
            const at = buf.indexOf(':');
            if (at > 0) decls.set(buf.slice(0, at).trim(), buf.slice(at + 1).trim());
            buf = '';
        };
        while (i < css.length) {
            const ch = css[i++];
            if (ch === '\\') {
                buf += ch + css[i++];
            } else if (ch === '{') {
                const prelude = buf.trim();
                buf = '';
                const [children, inner] = block();
                nodes.push({ prelude, decls: inner, children });
            } else if (ch === '}') {
                flush();
                return [nodes, decls];
            } else if (ch === ';') {
                flush();
            } else {
                buf += ch;
            }
        }
        return [nodes, decls];
    };
    return block()[0];
}

/** Splits at the commas that are not inside brackets or parentheses. */
function splitTop(list: string): string[] {
    const out: string[] = [];
    let depth = 0;
    let part = '';
    for (let i = 0; i < list.length; i += 1) {
        const ch = list[i]!;
        if (ch === '\\') {
            part += ch + list[(i += 1)];
            continue;
        }
        if (ch === '(' || ch === '[') depth += 1;
        if (ch === ')' || ch === ']') depth -= 1;
        if (ch === ',' && depth === 0) {
            out.push(part.trim());
            part = '';
        } else {
            part += ch;
        }
    }
    if (part.trim()) out.push(part.trim());
    return out;
}

/**
 * The style rules under the utilities layer, a hover query and a colour-support query counted as
 * matching: an arbitrary `color-mix()` fill is emitted twice, a fallback of its first colour and
 * the mix itself behind `@supports`, and a browser that reads `color-mix()` draws the second.
 */
function rules(css: string): Rule[] {
    const out: Rule[] = [];
    const walk = (nodes: Block[]): void => {
        for (const node of nodes) {
            if (
                node.prelude.startsWith('@layer utilities') ||
                node.prelude.startsWith('@media (hover') ||
                node.prelude.startsWith('@supports (color')
            ) {
                walk(node.children);
            } else if (!node.prelude.startsWith('@')) {
                const decls = new Map(node.decls);
                // A colour written twice, the second time behind `@supports`, is the second.
                for (const child of node.children) child.decls.forEach((v, k) => decls.set(k, v));
                out.push({ selectors: splitTop(node.prelude), decls });
            }
        }
    };
    walk(parse(css));
    return out;
}

/** Specificity as (ids, classes, types), folded into one number. */
function specificity(selector: string): number {
    let score = 0;
    let i = 0;
    while (i < selector.length) {
        const ch = selector[i]!;
        if (ch === '\\') {
            i += 2;
        } else if (ch === '.' || ch === '[') {
            score += 1000;
            if (ch === '[') i = selector.indexOf(']', i);
            else
                while (i + 1 < selector.length && /[^\s.#[:>+~),]/.test(selector[i + 1]!)) {
                    i += selector[i + 1] === '\\' ? 2 : 1;
                }
            i += 1;
        } else if (ch === '#') {
            score += 1_000_000;
            i += 1;
        } else if (ch === ':') {
            const name = /^:+([a-z-]+)/.exec(selector.slice(i))![1]!;
            i += name.length + 1;
            if (selector[i] === '(') {
                let depth = 1;
                const start = i + 1;
                while (depth > 0) {
                    i += 1;
                    if (selector[i] === '\\') i += 1;
                    else if (selector[i] === '(') depth += 1;
                    else if (selector[i] === ')') depth -= 1;
                }
                const args = selector.slice(start, i);
                i += 1;
                if (name === 'is' || name === 'not' || name === 'has') {
                    score += Math.max(...splitTop(args).map(specificity));
                } else if (name !== 'where') {
                    score += 1000;
                }
            } else {
                score += 1000;
            }
        } else if (/[a-z*]/i.test(ch) && (i === 0 || /[\s>+~(]/.test(selector[i - 1]!))) {
            if (ch !== '*') score += 1;
            while (i < selector.length && /[a-z0-9-]/i.test(selector[i]!)) i += 1;
            if (ch === '*') i += 1;
        } else {
            i += 1;
        }
    }
    return score;
}

/** States the DOM cannot hold are attributes: a focus-visible and a hovered element. */
const asAttributes = (selector: string): string =>
    selector.replace(/(?<!\\):focus-visible/g, '[data-fv]').replace(/(?<!\\):hover/g, '[data-hv]');

/** The value the cascade gives `property` on `el`, with the rules in the given order. */
function resolve(el: Element, property: string, list: Rule[]): string | undefined {
    let best: { score: number; value: string } | undefined;
    for (const rule of list) {
        const value = rule.decls.get(property);
        if (value === undefined) continue;
        const scores = rule.selectors
            .filter((selector) => el.matches(asAttributes(selector)))
            .map(specificity);
        if (scores.length === 0) continue;
        const score = Math.max(...scores);
        if (!best || score >= best.score) best = { score, value };
    }
    return best?.value;
}

afterEach(cleanup);

/** The classes `Button` renders with `variant`. */
const classesOf = (variant: Variant): string =>
    render(<Button variant={variant} />).container.querySelector('button')!.className;

const THEME = `@custom-variant dark (&:is(.dark *));
@theme {
    --color-background: #fff; --color-foreground: #000; --color-destructive: #f00;
    --color-destructive-foreground: #fff;
    --color-destructive-on-wash: #d00; --color-warning: #fa0; --color-warning-foreground: #210;
    --color-warning-on-wash: #640; --color-ring: #0aa;
}
@tailwind utilities;`;

async function compiled(classes: string): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.split(/\s+/).filter(Boolean)));
}

/** A button carrying the rendered classes, hovered or not, on a page in light or in dark. */
function scene(classes: string, state: { hovered?: boolean; dark?: boolean }): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('button'));
    el.className = classes;
    if (state.hovered) el.setAttribute('data-hv', '');
    return el;
}

type Variant = NonNullable<ButtonVariants['variant']>;

/** The background and the ink the cascade gives a button of `variant` in each state. */
async function drawn(variant: Variant) {
    const classes = classesOf(variant);
    const list = await compiled(classes);
    const read = (state: { hovered?: boolean; dark?: boolean }) => {
        const el = scene(classes, state);
        return {
            fill: resolve(el, 'background-color', list),
            ink: resolve(el, 'color', list),
        };
    };
    return {
        light: read({}),
        lightHover: read({ hovered: true }),
        dark: read({ dark: true }),
        darkHover: read({ dark: true, hovered: true }),
    };
}

// A wash is compiled twice, a fallback with the colour written out and an `@supports` value naming
// the token, so a reading names either.
const SOLID = /^var\(--color-destructive\)$/;
const WASH_10 = /(#f00|var\(--color-destructive\)) 10%/;
const MIX = 'color-mix(in srgb,var(--destructive) 90%,var(--foreground))';

describe('the button variants, compiled', () => {
    it('draws the solid destructive variant as a full fill under its own ink, in both modes', async () => {
        const solid = await drawn('destructive-solid');
        for (const mode of [solid.light, solid.dark]) {
            expect(mode.fill).toMatch(SOLID);
            expect(mode.ink).toMatch(/var\(--color-destructive-foreground\)/);
        }
    });

    it('mixes 10% of the foreground into the solid fill under the pointer, in both modes', async () => {
        const solid = await drawn('destructive-solid');
        for (const mode of [solid.lightHover, solid.darkHover]) {
            expect(mode.fill?.replace(/\s+/g, '')).toBe(MIX.replace(/\s+/g, ''));
            expect(mode.ink).toMatch(/var\(--color-destructive-foreground\)/);
        }
    });

    it('turns the wash variant into the solid rest under the pointer, in light and in dark', async () => {
        const wash = await drawn('destructive');
        expect(wash.light.fill).toMatch(WASH_10);
        expect(wash.dark.fill).toMatch(WASH_10);
        expect(wash.light.ink).toMatch(/var\(--color-destructive-on-wash\)/);
        for (const mode of [wash.lightHover, wash.darkHover]) {
            expect(mode.fill).toMatch(SOLID);
            expect(mode.ink).toMatch(/var\(--color-destructive-foreground\)/);
        }
    });

    it('turns the warning variant into a solid warning fill under the pointer, in both modes', async () => {
        const warning = await drawn('warning');
        expect(warning.light.fill).toMatch(/(#fa0|var\(--color-warning\)) 10%/);
        expect(warning.dark.fill).toMatch(/(#fa0|var\(--color-warning\)) 10%/);
        for (const mode of [warning.lightHover, warning.darkHover]) {
            expect(mode.fill).toMatch(/^var\(--color-warning\)$/);
            expect(mode.ink).toMatch(/var\(--color-warning-foreground\)/);
        }
    });
});
