import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import CheckboxField from './CheckboxField.vue';

/*
 * The invalid edge, the halo, the focus ring and the ticked edge of the field's box are rules of
 * equal reach on one element, and a test that reads class names passes whichever of them the
 * browser applies. This suite compiles the class string the box renders with the workspace's
 * Tailwind, then resolves each property the way the cascade does (the matching rule of the
 * highest specificity, a later one breaking a tie) for every state that matters, in Tailwind's
 * order and in the reverse order, as `radio-group/radioCascade.test.ts` does.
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
    focused?: boolean;
    dark?: boolean;
}

/** The box with its rendered classes, in `state`, on a page that may be dark. */
function scene(classes: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('button'));
    el.className = classes;
    el.setAttribute('data-state', state.checked ? 'checked' : 'unchecked');
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    if (state.focused) el.setAttribute('data-fv', '');
    return el;
}

const RING_2 = /calc\(2px/;
const RING_3 = /calc\(3px/;

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => wrapper?.unmount());

/** Each property in both orders: equal, and the expected value. */
function expectBoth(rulesInOrder: Rule[], el: Element, property: string, expected: RegExp): void {
    const forward = resolve(el, property, rulesInOrder);
    const backward = resolve(el, property, [...rulesInOrder].reverse());
    expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

/** The class string the field's box renders, with an error, a reason, both or neither. */
async function setup(error?: string, disabledReason?: string) {
    wrapper = mount(CheckboxField, {
        props: { label: 'Notify the customer', error, disabledReason },
    });
    const classes = wrapper.get('[data-slot="checkbox"]').classes().join(' ');
    return { classes, list: await compiled([classes]) };
}

describe("the field's box, compiled", () => {
    it('draws the focus ring at full strength over the invalid halo, light and dark', async () => {
        const { classes, list } = await setup('Choose whether to notify the customer.');
        for (const dark of [false, true]) {
            for (const checked of [false, true]) {
                const el = scene(classes, { invalid: true, focused: true, dark, checked });
                expectBoth(list, el, '--tw-ring-shadow', RING_2);
                expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
                expectBoth(list, el, '--tw-ring-offset-width', /2px/);
                expectBoth(list, el, 'border-color', /var\(--color-destructive\)/);
            }
        }
    });

    it('draws the halo and the destructive edge on an unfocused invalid box, ticked or not', async () => {
        const { classes, list } = await setup('Choose whether to notify the customer.');
        for (const checked of [false, true]) {
            const light = scene(classes, { invalid: true, checked });
            expectBoth(list, light, '--tw-ring-shadow', RING_3);
            expectBoth(list, light, '--tw-ring-color', /var\(--color-destructive\) 20%/);
            expectBoth(list, light, 'border-color', /var\(--color-destructive\)/);
            const dark = scene(classes, { invalid: true, checked, dark: true });
            expectBoth(list, dark, '--tw-ring-color', /var\(--color-destructive\) 40%/);
        }
    });

    it('draws the resting, the ticked and the focused box of a valid field', async () => {
        const { classes, list } = await setup();
        expectBoth(list, scene(classes, {}), 'border-color', /muted-foreground/);
        expectBoth(list, scene(classes, { checked: true }), 'border-color', /primary/);
        for (const dark of [false, true]) {
            const focused = scene(classes, { focused: true, dark });
            expectBoth(list, focused, '--tw-ring-shadow', RING_2);
            expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        }
    });

    it('keeps the invalid edge, the halo and the ring whole on a box that also has a reason', async () => {
        const { classes, list } = await setup(
            'Choose whether to notify the customer.',
            'The customer has no address on file.',
        );
        for (const dark of [false, true]) {
            for (const checked of [false, true]) {
                const resting = scene(classes, { invalid: true, dark, checked });
                expectBoth(list, resting, 'border-color', /var\(--color-destructive\)/);
                expectBoth(list, resting, '--tw-ring-shadow', RING_3);
                const share = dark
                    ? /var\(--color-destructive\) 40%/
                    : /var\(--color-destructive\) 20%/;
                expectBoth(list, resting, '--tw-ring-color', share);
                const focused = scene(classes, { invalid: true, focused: true, dark, checked });
                expectBoth(list, focused, 'border-color', /var\(--color-destructive\)/);
                expectBoth(list, focused, '--tw-ring-shadow', RING_2);
                expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
                expectBoth(list, focused, '--tw-ring-offset-width', /2px/);
            }
        }
        const ticked = scene(classes, { invalid: true, checked: true });
        expectBoth(list, ticked, 'background-color', /var\(--color-primary\) 50%/);
    });
});

// At 20px a theme's own `rounded-md` can reach half the side (10px under noix), and the box is then
// a circle, which reads as a radio button. The cap is what keeps it a box in every theme.
it('caps the corner of the box, whatever radius the theme has', () => {
    const field = mount(CheckboxField, { props: { label: 'Bell fitted' } });
    expect(field.find('[data-slot="checkbox"]').classes().join(' ')).toContain(
        'rounded-[min(var(--radius)-2px,6px)]',
    );
});
