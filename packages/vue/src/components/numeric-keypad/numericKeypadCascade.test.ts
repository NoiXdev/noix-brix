import { mount, type VueWrapper } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import NumericKeypad from './NumericKeypad.vue';

/*
 * A pressed key's fill, edge and ink are rules of equal or higher reach than the outline
 * variant's dark fill and edge, its hover fill and ink and its dark hover fill, all on one
 * element, and a test that reads class names passes whichever of them the browser applies. This
 * suite compiles the class strings the keys render with the workspace's Tailwind, then resolves
 * each property the way the cascade does (the matching rule of the highest specificity, a later
 * one breaking a tie), as `radio-group/radioCascade.test.ts` does, for a digit and for OK at rest,
 * under the pointer, pressed and pressed under the pointer, in light and in dark. It resolves each
 * twice, in Tailwind's order and in the reverse order: a winner that changes with the order won by
 * where Tailwind happened to emit it, and fails here.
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

const THEME = `@custom-variant dark (&:is(.dark *));
@theme {
    --color-primary: #00f; --color-primary-foreground: #fff; --color-destructive: #f00;
    --color-ring: #0aa; --color-border: #ccc; --color-input: #ddd; --color-muted: #eee;
    --color-background: #fff; --color-foreground: #000;
}
@tailwind utilities;`;

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

interface State {
    dark?: boolean;
    hovered?: boolean;
    pressed?: boolean;
}

/** A key carrying the rendered classes and `state`, inside a page that is dark or not. */
function scene(classes: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('button'));
    el.className = classes;
    if (state.hovered) el.setAttribute('data-hv', '');
    if (state.pressed) el.setAttribute('data-pressed', '');
    return el;
}

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
});

/** Each property in both orders: equal, and the expected value. */
function expectBoth(rulesInOrder: Rule[], el: Element, property: string, expected: RegExp): void {
    const forward = resolve(el, property, rulesInOrder);
    const backward = resolve(el, property, [...rulesInOrder].reverse());
    expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

const FOREGROUND = /^var\(--color-foreground\)$/;
const BACKGROUND = /^var\(--color-background\)$/;

async function keys(props: Record<string, unknown>) {
    wrapper = mount(NumericKeypad, { props, attachTo: document.body });
    const digit = wrapper.get('[data-key="7"]');
    const ok = wrapper.get('[data-key="submit"]');
    const digitClass = digit.classes().join(' ');
    const okClass = ok.classes().join(' ');
    return { digit, ok, digitClass, okClass, list: await compiled([digitClass, okClass]) };
}

describe('a pressed key, compiled', () => {
    it('inverts a digit and OK in both modes, under the pointer or not, in either order', async () => {
        const { digitClass, okClass, list } = await keys({ modelValue: '1' });
        for (const classes of [digitClass, okClass]) {
            for (const dark of [false, true]) {
                for (const hovered of [false, true]) {
                    const el = scene(classes, { dark, hovered, pressed: true });
                    expectBoth(list, el, 'background-color', FOREGROUND);
                    expectBoth(list, el, 'border-color', FOREGROUND);
                    expectBoth(list, el, 'color', BACKGROUND);
                }
            }
        }
    });

    it('outranks the dark hover wash on its own, not by a tie the order breaks', async () => {
        // Pressed under the pointer in dark, three rules of one specificity would meet without the
        // dark hover restatement: the wash and the two one-variant restatements. Two of them
        // agree, so reversing the order cannot see the tie; taking those two away shows that the
        // pressed fill outranks the wash by itself.
        const { digitClass, list } = await keys({ modelValue: '1' });
        const alone = list.filter(
            (rule) =>
                !rule.selectors.some((selector) =>
                    /^\.(dark\\:data-pressed|hover\\:data-pressed)\\:bg-foreground/.test(selector),
                ),
        );
        expect(alone.length).toBe(list.length - 2);
        const el = scene(digitClass, { dark: true, hovered: true, pressed: true });
        expectBoth(alone, el, 'background-color', FOREGROUND);
    });

    it("leaves a digit at rest and under the pointer as the outline variant's own", async () => {
        const { digitClass, list } = await keys({ modelValue: '1' });
        expectBoth(list, scene(digitClass, {}), 'background-color', BACKGROUND);
        expectBoth(list, scene(digitClass, {}), 'border-color', /var\(--color-border\)/);
        const dark = scene(digitClass, { dark: true });
        expectBoth(list, dark, 'background-color', /var\(--color-input\) 30%/);
        expectBoth(list, dark, 'border-color', /var\(--color-input\)/);
        const hovered = scene(digitClass, { hovered: true });
        expectBoth(list, hovered, 'background-color', /var\(--color-muted\)/);
        expectBoth(list, hovered, 'color', FOREGROUND);
        const darkHovered = scene(digitClass, { dark: true, hovered: true });
        // Under the hover query the colour-mix fallback is what this reader keeps; either names the
        // 50% input wash.
        expectBoth(list, darkHovered, 'background-color', /(var\(--color-input\)|#ddd) 50%/);
    });

    it("leaves OK at rest and under the pointer as the default variant's own", async () => {
        const { okClass, list } = await keys({ modelValue: '1' });
        for (const dark of [false, true]) {
            for (const hovered of [false, true]) {
                const el = scene(okClass, { dark, hovered });
                expectBoth(list, el, 'background-color', /^var\(--color-primary\)$/);
                expectBoth(list, el, 'color', /^var\(--color-primary-foreground\)$/);
            }
        }
    });

    it('draws OK below the minimum at half strength, and a press never inverts it', async () => {
        const { ok, okClass, list } = await keys({ modelValue: '', minLength: 4 });
        await ok.trigger('pointerdown', { button: 0 });
        expect(ok.attributes('data-pressed')).toBeUndefined();
        for (const dark of [false, true]) {
            for (const hovered of [false, true]) {
                const el = scene(okClass, { dark, hovered });
                expectBoth(list, el, 'background-color', /var\(--color-primary\) 50%/);
                expectBoth(list, el, 'color', /var\(--color-primary-foreground\) 50%/);
            }
        }
    });
});
