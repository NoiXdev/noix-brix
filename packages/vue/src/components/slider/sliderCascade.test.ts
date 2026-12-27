import { flushPromises, mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Slider from './Slider.vue';

/*
 * A thumb's edge, its focus ring, its hover and drag washes and its invalid halo are rules of
 * equal reach on one element, and a test that reads class names passes whichever the browser
 * applies. This suite compiles the class strings the thumb renders with the workspace's
 * Tailwind and resolves each property the way the cascade does (the matching rule of the highest
 * specificity, a later one breaking a tie), as `radio-group/radioCascade.test.ts` does. The
 * invalid look against the focus ring is resolved in both orders, because the thumb restates the
 * ring one variant deeper for it; the hover and drag washes against the ring and the halo are
 * resolved in Tailwind's order, which is the order its variants are emitted in.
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

interface State {
    invalid?: boolean;
    focused?: boolean;
    hovered?: boolean;
    dragging?: boolean;
    dark?: boolean;
}

/** A thumb carrying the rendered classes and `state`. */
function scene(thumb: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('span'));
    el.className = thumb;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    if (state.focused) el.setAttribute('data-fv', '');
    if (state.hovered) el.setAttribute('data-hv', '');
    if (state.dragging) el.setAttribute('data-dragging', '');
    return el;
}

/** Each property in both orders: equal, and the expected value. */
function expectBoth(list: Rule[], el: Element, property: string, expected: RegExp): void {
    const forward = resolve(el, property, list);
    const backward = resolve(el, property, [...list].reverse());
    expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

/** The property in Tailwind's order. */
function expectForward(list: Rule[], el: Element, property: string, expected: RegExp): void {
    expect(resolve(el, property, list), property).toMatch(expected);
}

const ring = (width: number) => new RegExp(`calc\\(${width}px`);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => {
    wrapper?.unmount();
    vi.unstubAllGlobals();
});

async function setup() {
    wrapper = mount(Slider, { props: { modelValue: 40 }, attrs: { 'aria-label': 'Tubes' } });
    await flushPromises();
    const thumb = wrapper.get('[data-slot="slider-thumb"]').classes().join(' ');
    return { thumb, list: await compiled([thumb]) };
}

describe('the slider thumb, compiled', () => {
    it('draws its 2px edge inside it, and the focus ring outside it with the gap', async () => {
        const { thumb, list } = await setup();
        const resting = scene(thumb, {});
        expectBoth(list, resting, '--tw-inset-ring-shadow', /inset 0 0 0 2px/);
        expectBoth(list, resting, '--tw-inset-ring-color', /var\(--color-primary\)/);
        const focused = scene(thumb, { focused: true });
        expectBoth(list, focused, '--tw-ring-shadow', ring(2));
        expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        expectBoth(list, focused, '--tw-ring-offset-width', /2px/);
        expectBoth(list, focused, '--tw-ring-offset-color', /var\(--color-background\)/);
    });

    it('draws the hover and the drag washes, and the focus ring over the hover one', async () => {
        const { thumb, list } = await setup();
        const hovered = scene(thumb, { hovered: true });
        expectForward(list, hovered, '--tw-ring-shadow', ring(4));
        expectForward(list, hovered, '--tw-ring-color', /(var\(--color-primary\)|#00f) 15%/);
        const dragged = scene(thumb, { dragging: true });
        expectForward(list, dragged, '--tw-ring-shadow', ring(6));
        expectForward(list, dragged, '--tw-ring-color', /(var\(--color-primary\)|#00f) 20%/);
        const both = scene(thumb, { hovered: true, focused: true });
        expectForward(list, both, '--tw-ring-shadow', ring(2));
        expectForward(list, both, '--tw-ring-color', /var\(--color-ring\)/);
    });

    it('draws the focus ring at full strength with its gap over the invalid halo, light and dark', async () => {
        const { thumb, list } = await setup();
        for (const dark of [false, true]) {
            const el = scene(thumb, { invalid: true, focused: true, dark });
            expectBoth(list, el, '--tw-ring-shadow', ring(2));
            expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
            expectBoth(list, el, '--tw-ring-offset-width', /2px/);
            expectBoth(list, el, '--tw-inset-ring-color', /var\(--color-destructive\)/);
        }
    });

    it('draws the destructive edge and the halo on an invalid thumb, at rest and dragged', async () => {
        const { thumb, list } = await setup();
        const light = scene(thumb, { invalid: true });
        expectBoth(list, light, '--tw-inset-ring-color', /var\(--color-destructive\)/);
        expectBoth(list, light, '--tw-ring-shadow', ring(3));
        expectBoth(list, light, '--tw-ring-color', /var\(--color-destructive\) 20%/);
        const dark = scene(thumb, { invalid: true, dark: true });
        expectBoth(list, dark, '--tw-ring-color', /var\(--color-destructive\) 40%/);
        for (const [isDark, share] of [
            [false, '20%'],
            [true, '40%'],
        ] as const) {
            const dragged = scene(thumb, { invalid: true, dragging: true, dark: isDark });
            expectForward(list, dragged, '--tw-ring-shadow', ring(6));
            expectBoth(list, dragged, '--tw-ring-color', new RegExp(`destructive\\) ${share}`));
        }
        const hovered = scene(thumb, { invalid: true, hovered: true });
        expectForward(list, hovered, '--tw-ring-shadow', ring(3));
        expectForward(list, hovered, '--tw-ring-color', /var\(--color-destructive\) 20%/);
    });
});

/** The number field's box, as an editable slider renders it, valid and invalid. */
async function fieldSetup() {
    wrapper = mount(Slider, {
        props: { modelValue: 40, editable: true },
        attrs: { 'aria-label': 'Tubes' },
    });
    await flushPromises();
    const valid = wrapper.get('[data-slot="slider-field"]').classes().join(' ');
    await wrapper.setProps({ 'aria-invalid': 'true' } as never);
    await flushPromises();
    const invalid = wrapper.get('[data-slot="slider-field"]').classes().join(' ');
    return { valid, invalid, list: await compiled([valid, invalid]) };
}

/** A field box carrying the rendered classes and `state`; `focused` is a focus inside it. */
function fieldScene(box: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('span'));
    el.className = box;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    if (state.focused) el.setAttribute('data-fw', '');
    return el;
}

describe("the slider's number field, compiled", () => {
    it('draws the focus ring with its gap and recolours the edge', async () => {
        const { valid, list } = await fieldSetup();
        const resting = fieldScene(valid, {});
        expectBoth(list, resting, 'border-color', /var\(--color-muted-foreground\)/);
        const focused = fieldScene(valid, { focused: true });
        expectBoth(list, focused, '--tw-ring-shadow', ring(2));
        expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        expectBoth(list, focused, '--tw-ring-offset-width', /2px/);
        expectBoth(list, focused, '--tw-ring-offset-color', /var\(--color-background\)/);
        expectBoth(list, focused, 'border-color', /var\(--color-ring\)/);
    });

    it('draws the destructive edge and the halo while invalid, light and dark', async () => {
        const { invalid, list } = await fieldSetup();
        expect(invalid).not.toContain('focus-within:border-ring');
        const light = fieldScene(invalid, { invalid: true });
        expectBoth(list, light, 'border-color', /var\(--color-destructive\)/);
        expectBoth(list, light, '--tw-ring-shadow', ring(3));
        expectBoth(list, light, '--tw-ring-color', /var\(--color-destructive\) 20%/);
        const dark = fieldScene(invalid, { invalid: true, dark: true });
        expectBoth(list, dark, '--tw-ring-color', /var\(--color-destructive\) 40%/);
    });

    it('draws the focus ring over the halo of an invalid field, and keeps its edge', async () => {
        const { invalid, list } = await fieldSetup();
        for (const dark of [false, true]) {
            const el = fieldScene(invalid, { invalid: true, focused: true, dark });
            expectBoth(list, el, '--tw-ring-shadow', ring(2));
            expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
            expectBoth(list, el, '--tw-ring-offset-width', /2px/);
            expectBoth(list, el, '--tw-ring-offset-color', /var\(--color-background\)/);
            expectBoth(list, el, 'border-color', /var\(--color-destructive\)/);
        }
    });
});
