import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import ChoiceCards from './ChoiceCards.vue';
import RadioGroup from './RadioGroup.vue';

/*
 * The invalid edge, the halo, the focus ring and the hover edge of the two families are rules of
 * equal reach on one element, and a test that reads class names passes whichever of them the
 * browser applies. This suite compiles the class strings the components render with the
 * workspace's Tailwind, then resolves each property the way the cascade does (the matching rule
 * of the highest specificity, a later one breaking a tie) for every state that matters. It
 * resolves each twice, in Tailwind's order and in the reverse order: a winner that changes with
 * the order won by where Tailwind happened to emit it, and fails here.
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
    --color-ring: #0aa; --color-border: #ccc; --color-muted-foreground: #888;
    --color-background: #fff; --color-card: #fff; --color-foreground: #000; --color-muted: #eee;
}
@tailwind utilities;`;

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

interface State {
    invalid?: boolean;
    checked?: boolean;
    disabled?: boolean;
    focused?: boolean;
    hovered?: boolean;
    dark?: boolean;
}

/** A group, an option and (for the list) the circle, carrying the rendered classes and `state`. */
function scene(group: string, option: string, inner: string | null, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const root = page.appendChild(document.createElement('div'));
    root.className = group;
    if (state.invalid) root.setAttribute('aria-invalid', 'true');
    const el = root.appendChild(document.createElement('button'));
    el.className = option;
    el.setAttribute('aria-checked', state.checked ? 'true' : 'false');
    if (state.disabled) el.setAttribute('aria-disabled', 'true');
    if (state.focused) el.setAttribute('data-fv', '');
    if (state.hovered) el.setAttribute('data-hv', '');
    if (inner === null) return el;
    const span = el.appendChild(document.createElement('span'));
    span.className = inner;
    return span;
}

const RING_2 = /calc\(2px/;
const RING_3 = /calc\(3px/;
const OPTIONS = [
    { value: 'shop', label: 'In the shop' },
    { value: 'home', label: 'At home' },
];

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => wrapper?.unmount());

/** Each property in both orders: equal, and the expected value. */
function expectBoth(rulesInOrder: Rule[], el: Element, property: string, expected: RegExp): void {
    const forward = resolve(el, property, rulesInOrder);
    const backward = resolve(el, property, [...rulesInOrder].reverse());
    expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

describe('the cascade this suite resolves', () => {
    it('counts specificity as a browser does for the selectors Tailwind writes', () => {
        expect(specificity('.a')).toBe(1000);
        expect(specificity('.a:focus-visible')).toBe(2000);
        expect(specificity(':where(.a) .b')).toBe(1000);
        expect(specificity('.a\\:b:is(.dark *):is(:where(.g\\/rg)[aria-invalid="true"] *)')).toBe(
            3000,
        );
        expect(specificity('.a:not([x]):not([y]):hover')).toBe(4000);
        expect(specificity('button.a')).toBe(1001);
    });

    it('lets the later of two equal rules win and the stronger of two unequal ones', () => {
        const el = document.createElement('i');
        el.className = 'a b';
        const weak = { selectors: ['.a'], decls: new Map([['color', 'weak']]) };
        const equal = { selectors: ['.b'], decls: new Map([['color', 'equal']]) };
        const strong = { selectors: ['.a.b'], decls: new Map([['color', 'strong']]) };
        expect(resolve(el, 'color', [weak, equal])).toBe('equal');
        expect(resolve(el, 'color', [equal, weak])).toBe('weak');
        expect(resolve(el, 'color', [strong, weak, equal])).toBe('strong');
    });
});

describe('the radio list, compiled', () => {
    async function setup() {
        wrapper = mount(RadioGroup, {
            props: { options: OPTIONS, groupLabel: 'Where', modelValue: 'shop' },
            attrs: { 'aria-invalid': 'true' },
        });
        const group = wrapper.get('[data-slot="radio-group"]').classes().join(' ');
        const option = wrapper.get('[data-slot="radio-option"]').classes().join(' ');
        const circle = wrapper.get('[data-slot="radio-indicator"]').classes().join(' ');
        return { group, option, circle, list: await compiled([group, option, circle]) };
    }

    it('draws the focus ring at full strength over the invalid halo, light and dark', async () => {
        const { group, option, circle, list } = await setup();
        for (const dark of [false, true]) {
            for (const checked of [false, true]) {
                const el = scene(group, option, circle, {
                    invalid: true,
                    focused: true,
                    dark,
                    checked,
                });
                expectBoth(list, el, '--tw-ring-shadow', RING_2);
                expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
                expectBoth(list, el, 'border-color', /var\(--color-destructive\)/);
            }
        }
    });

    it('draws the halo and the destructive edge on an unfocused invalid circle', async () => {
        const { group, option, circle, list } = await setup();
        for (const checked of [false, true]) {
            const light = scene(group, option, circle, { invalid: true, checked });
            expectBoth(list, light, '--tw-ring-shadow', RING_3);
            expectBoth(list, light, '--tw-ring-color', /var\(--color-destructive\) 20%/);
            expectBoth(list, light, 'border-color', /var\(--color-destructive\)/);
            const dark = scene(group, option, circle, { invalid: true, checked, dark: true });
            expectBoth(list, dark, '--tw-ring-color', /var\(--color-destructive\) 40%/);
        }
    });

    it('draws the chosen and the resting edge in a valid group', async () => {
        const { group, option, circle, list } = await setup();
        expectBoth(
            list,
            scene(group, option, circle, { checked: true }),
            'border-color',
            /primary/,
        );
        expectBoth(list, scene(group, option, circle, {}), 'border-color', /muted-foreground/);
        const focused = scene(group, option, circle, { focused: true });
        expectBoth(list, focused, '--tw-ring-shadow', RING_2);
        expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
    });
});

describe('the cards, compiled', () => {
    async function setup() {
        wrapper = mount(ChoiceCards, {
            props: { options: OPTIONS, groupLabel: 'Where', modelValue: 'shop' },
            attrs: { 'aria-invalid': 'true' },
        });
        const group = wrapper.get('[data-slot="choice-cards"]').classes().join(' ');
        const card = wrapper.get('[data-slot="choice-card"]').classes().join(' ');
        return { group, card, list: await compiled([group, card]) };
    }

    it('keeps the destructive edge on a chosen and a hovered invalid card', async () => {
        const { group, card, list } = await setup();
        for (const state of [
            { checked: true },
            { hovered: true },
            { checked: true, hovered: true },
            { disabled: true },
            {},
        ]) {
            const el = scene(group, card, null, { invalid: true, ...state });
            expectBoth(list, el, 'border-color', /var\(--color-destructive\)/);
        }
        const chosen = scene(group, card, null, { invalid: true, checked: true });
        expectBoth(list, chosen, '--tw-inset-ring-color', /var\(--color-destructive\)/);
    });

    it('draws the focus ring at full strength over the invalid halo, light and dark', async () => {
        const { group, card, list } = await setup();
        for (const dark of [false, true]) {
            const el = scene(group, card, null, { invalid: true, focused: true, dark });
            expectBoth(list, el, '--tw-ring-shadow', RING_2);
            expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
        }
        const resting = scene(group, card, null, { invalid: true });
        expectBoth(list, resting, '--tw-ring-shadow', RING_3);
    });

    it('takes no hover edge on a disabled card and keeps a chosen one primary', async () => {
        const { group, card, list } = await setup();
        expectBoth(
            list,
            scene(group, card, null, { hovered: true }),
            'border-color',
            /muted-foreground/,
        );
        expectBoth(
            list,
            scene(group, card, null, { hovered: true, disabled: true }),
            'border-color',
            /var\(--color-border\)/,
        );
        for (const hovered of [false, true]) {
            const chosen = scene(group, card, null, { checked: true, hovered });
            expectBoth(list, chosen, 'border-color', /primary/);
            expectBoth(list, chosen, '--tw-inset-ring-color', /primary/);
        }
    });
});
