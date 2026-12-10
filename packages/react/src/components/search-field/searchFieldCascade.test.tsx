import { cleanup, render } from '@testing-library/react';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import { SearchField } from './SearchField';

/*
 * The invalid edge, the halo and the focus ring are rules of equal reach on the box, and a test
 * that reads class names passes whichever of them the browser applies. This suite compiles the
 * class string the field renders with the workspace's Tailwind and resolves each property the way
 * the cascade does (the matching rule of the highest specificity, a later one breaking a tie),
 * in Tailwind's order and in the reverse order, as `radio-group/radioCascade.test.tsx` does.
 */

afterEach(cleanup);

/** The class string the box renders, invalid or not. */
const BOX = (invalid: boolean): string => {
    const { container } = render(<SearchField aria-invalid={invalid ? 'true' : undefined} />);
    const cls = container.querySelector('[data-slot="search-field"]')!.className;
    cleanup();
    return cls;
};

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

/** The style rules under the utilities layer, a hover query counted as matching. */
function rules(css: string): Rule[] {
    const out: Rule[] = [];
    const walk = (nodes: Block[]): void => {
        for (const node of nodes) {
            if (
                node.prelude.startsWith('@layer utilities') ||
                node.prelude.startsWith('@media (hover')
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

/** States the DOM cannot hold are attributes: a focused, a focus-holding and a hovered element. */
const asAttributes = (selector: string): string =>
    selector
        .replace(/(?<!\\):focus-visible/g, '[data-fv]')
        .replace(/(?<!\\):focus-within/g, '[data-fw]')
        .replace(/(?<!\\):hover/g, '[data-hv]');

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

const THEME = `@custom-variant dark (&:is(.dark *));
@theme {
    --color-primary: #00f; --color-primary-foreground: #fff; --color-destructive: #f00;
    --color-ring: #0aa; --color-border: #ccc; --color-muted-foreground: #888;
    --color-background: #fff; --color-card: #fff; --color-foreground: #000; --color-muted: #eee;
}
@tailwind utilities;`;

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

const RING_2 = /calc\(2px/;
const RING_3 = /calc\(3px/;

/** The box with its rendered classes, in `state`, on a page that may be dark. */
function scene(box: string, state: { invalid?: boolean; focused?: boolean; dark?: boolean }) {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('div'));
    el.className = box;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    if (state.focused) el.setAttribute('data-fw', '');
    return el;
}

/** Each property in both orders: equal, and the expected value. */
function expectBoth(rulesInOrder: Rule[], el: Element, property: string, expected: RegExp): void {
    const forward = resolve(el, property, rulesInOrder);
    const backward = resolve(el, property, [...rulesInOrder].reverse());
    expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

describe('the search field box, compiled', () => {
    it('draws the focus ring at full strength and the destructive edge on an invalid box', async () => {
        const box = BOX(true);
        const list = await compiled([box]);
        for (const dark of [false, true]) {
            const el = scene(box, { invalid: true, focused: true, dark });
            expectBoth(list, el, '--tw-ring-shadow', RING_2);
            expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
            expectBoth(list, el, 'border-color', /var\(--color-destructive\)/);
        }
    });

    it('draws the halo and the destructive edge on an unfocused invalid box', async () => {
        const box = BOX(true);
        const list = await compiled([box]);
        const light = scene(box, { invalid: true });
        expectBoth(list, light, '--tw-ring-shadow', RING_3);
        expectBoth(list, light, '--tw-ring-color', /var\(--color-destructive\) 20%/);
        expectBoth(list, light, 'border-color', /var\(--color-destructive\)/);
        const dark = scene(box, { invalid: true, dark: true });
        expectBoth(list, dark, '--tw-ring-color', /var\(--color-destructive\) 40%/);
    });

    it('draws the ring and the ring edge on a valid box that holds focus', async () => {
        const box = BOX(false);
        const list = await compiled([box]);
        for (const dark of [false, true]) {
            const el = scene(box, { focused: true, dark });
            expectBoth(list, el, '--tw-ring-shadow', RING_2);
            expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
            expectBoth(list, el, 'border-color', /var\(--color-ring\)/);
        }
        expectBoth(list, scene(box, {}), 'border-color', /var\(--color-muted-foreground\)/);
    });
});
