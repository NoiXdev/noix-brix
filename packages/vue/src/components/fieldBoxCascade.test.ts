import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import ColourPicker from './colour-picker/ColourPicker.vue';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { FormField } from './form-field';
import PinField from './pin-field/PinField.vue';
import IconPicker from './icon-picker/IconPicker.vue';
import MultiSelect from './multi-select/MultiSelect.vue';
import SearchSelect from './search-select/SearchSelect.vue';
import TagInput from './tag-input/TagInput.vue';
import RecipientField from './recipient-field/RecipientField.vue';
import TimePicker from './time-picker/TimePicker.vue';

/*
 * The field box of the multi select (and the tag input, which restates its string) draws its
 * focus edge behind `:has(input:focus-visible)`, which is one class deeper than the invalid edge,
 * so a test that reads class names passes whichever of the two the browser draws. This suite
 * compiles the box's class string with the workspace's Tailwind and resolves each property the way
 * the cascade does, in Tailwind's order and in the reverse order, as `radio-group/radioCascade`
 * does for the radio families: a focused invalid box keeps its full-strength destructive border,
 * and the focus ring takes the halo's place.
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

/**
 * States the DOM cannot hold are attributes: a focus-visible and a hovered element, and a box
 * whose descendant is focused (`focus-within`, which the pickers' boxes draw).
 */
const asAttributes = (selector: string): string =>
    selector
        .replace(/(?<!\\):focus-visible/g, '[data-fv]')
        .replace(/(?<!\\):focus-within/g, ':has([data-fv])')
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
    --color-destructive: #f00; --color-ring: #0aa; --color-muted-foreground: #888;
    --color-input: #ddd; --color-background: #fff;
}
@tailwind utilities;`;

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

const RING_2 = /calc\(2px/;
const RING_3 = /calc\(3px/;

interface State {
    invalid?: boolean;
    focused?: boolean;
    dark?: boolean;
}

/**
 * A box carrying the rendered classes, with its control (an input unless named), in `state`. An
 * invalid scene marks the control as well as the box, as a field-wired picker does.
 */
function sceneOf(box: string, state: State, control = 'input'): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('div'));
    el.className = box;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    const input = el.appendChild(document.createElement(control));
    if (state.invalid) input.setAttribute('aria-invalid', 'true');
    if (state.focused) input.setAttribute('data-fv', '');
    return el;
}

/** The states every field box is held to, light and dark. */
function holdsTheRecipe(
    box: string,
    list: Rule[],
    control = 'input',
    scene: (classes: string, state: State) => Element = (classes, state) =>
        sceneOf(classes, state, control),
): void {
    for (const dark of [false, true]) {
        const focusedInvalid = scene(box, { invalid: true, focused: true, dark });
        expectBoth(list, focusedInvalid, 'border-color', /var\(--color-destructive\)/);
        expectBoth(list, focusedInvalid, '--tw-ring-shadow', RING_2);
        expectBoth(list, focusedInvalid, '--tw-ring-color', /var\(--color-ring\)/);

        const invalid = scene(box, { invalid: true, dark });
        expectBoth(list, invalid, 'border-color', /var\(--color-destructive\)/);
        expectBoth(list, invalid, '--tw-ring-shadow', RING_3);
        expectBoth(
            list,
            invalid,
            '--tw-ring-color',
            dark ? /var\(--color-destructive\) 40%/ : /var\(--color-destructive\) 20%/,
        );

        const focused = scene(box, { focused: true, dark });
        expectBoth(list, focused, 'border-color', /var\(--color-ring\)/);
        expectBoth(list, focused, '--tw-ring-shadow', RING_2);

        expectBoth(list, scene(box, { dark }), 'border-color', /var\(--color-muted-foreground\)/);
    }
}

/** A PIN box that is its own control: the input carries the classes and the state. */
function selfScene(classes: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('input'));
    el.className = classes;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    if (state.focused) el.setAttribute('data-fv', '');
    return el;
}

/** A drawn PIN box after the one input lying over the row, which is the peer that takes focus. */
function peerScene(classes: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const input = page.appendChild(document.createElement('input'));
    input.className = 'peer';
    if (state.focused) input.setAttribute('data-fv', '');
    const el = page.appendChild(document.createElement('span'));
    el.className = classes;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    return el;
}

/** Each property in both orders: equal, and the expected value. */
function expectBoth(rulesInOrder: Rule[], el: Element, property: string, expected: RegExp): void {
    const forward = resolve(el, property, rulesInOrder);
    const backward = resolve(el, property, [...rulesInOrder].reverse());
    expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => wrapper?.unmount());

describe('the multi select box, compiled', () => {
    it('keeps the destructive edge under focus and draws the focus ring for the halo', async () => {
        wrapper = mount(MultiSelect, {
            props: { modelValue: [], options: [] },
            attrs: { 'aria-invalid': 'true' },
        });
        const box = wrapper.get('[data-slot="multi-select-box"]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]));
    });
});

describe('the tag input box, compiled', () => {
    it('keeps the destructive edge under focus and draws the focus ring for the halo', async () => {
        wrapper = mount(TagInput, {
            props: { modelValue: [] },
            attrs: { 'aria-invalid': 'true' },
        });
        const box = wrapper.get('[data-slot="tag-input-box"]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]));
    });
});

describe('the recipient field box, compiled', () => {
    it('keeps the destructive edge under focus and draws the focus ring for the halo', async () => {
        wrapper = mount(RecipientField, {
            props: { modelValue: [] },
            attrs: { 'aria-invalid': 'true' },
        });
        const box = wrapper.get('[data-slot="recipient-field-box"]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]));
    });
});

/** A trigger that takes focus itself, in `state`. */
function triggerScene(classes: string, state: State): Element {
    const page = document.createElement('div');
    if (state.dark) page.className = 'dark';
    const el = page.appendChild(document.createElement('button'));
    el.className = classes;
    if (state.invalid) el.setAttribute('aria-invalid', 'true');
    if (state.focused) el.setAttribute('data-fv', '');
    return el;
}

describe('the search select trigger, compiled', () => {
    it('draws the focus ring over the invalid halo under focus, and keeps the destructive edge', async () => {
        wrapper = mount(SearchSelect, {
            props: { modelValue: null, options: [] },
            attrs: { 'aria-invalid': 'true' },
        });
        const trigger = wrapper.get('[data-testid="search-select-trigger"]').classes().join(' ');
        const list = await compiled([trigger]);
        for (const dark of [false, true]) {
            const focusedInvalid = triggerScene(trigger, { invalid: true, focused: true, dark });
            expectBoth(list, focusedInvalid, 'border-color', /var\(--color-destructive\)/);
            expectBoth(list, focusedInvalid, '--tw-ring-shadow', RING_2);
            expectBoth(list, focusedInvalid, '--tw-ring-color', /var\(--color-ring\)/);

            const invalid = triggerScene(trigger, { invalid: true, dark });
            expectBoth(list, invalid, 'border-color', /var\(--color-destructive\)/);
            expectBoth(list, invalid, '--tw-ring-shadow', RING_3);
            expectBoth(
                list,
                invalid,
                '--tw-ring-color',
                dark ? /var\(--color-destructive\) 40%/ : /var\(--color-destructive\) 20%/,
            );

            const focused = triggerScene(trigger, { focused: true, dark });
            expectBoth(list, focused, 'border-color', /var\(--color-muted-foreground\)/);
            expectBoth(list, focused, '--tw-ring-shadow', RING_2);
            expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        }
    });
});

describe('the time picker box inside a form field, compiled', () => {
    it('keeps the destructive edge under focus and draws the focus ring for the halo', async () => {
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(FormField, { label: 'Pick-up time', error: 'Choose a time' }, () =>
                        h(TimePicker),
                    ),
            }),
        );
        const box = wrapper.get('[data-slot="input"]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]));
    });
});

describe('the colour picker box inside a form field, compiled', () => {
    it('keeps the destructive edge under focus and draws the focus ring for the halo', async () => {
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(FormField, { label: 'Frame colour', error: 'Choose a colour' }, () =>
                        h(ColourPicker),
                    ),
            }),
        );
        const box = wrapper.get('[data-slot="input"]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]), 'button');
    });
});

describe('the icon picker box inside a form field, compiled', () => {
    it('keeps the destructive edge under focus and draws the focus ring for the halo', async () => {
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(FormField, { label: 'Mechanic symbol', error: 'Choose a symbol' }, () =>
                        h(IconPicker),
                    ),
            }),
        );
        const box = wrapper.get('[data-slot="input"]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]), 'button');
    });
});

describe('the PIN boxes inside a form field, compiled', () => {
    it('keeps the destructive edge under focus on every box', async () => {
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(FormField, { label: 'Workshop PIN', error: 'Enter the PIN' }, () =>
                        h(PinField, { length: 4 }),
                    ),
            }),
        );
        const box = wrapper.findAll('input')[1]!.classes().join(' ');
        holdsTheRecipe(box, await compiled([box]), 'input', selfScene);
    });

    it('keeps it on the box the one input lights', async () => {
        wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(FormField, { label: 'Workshop PIN', error: 'Enter the PIN' }, () =>
                        h(PinField, { length: 4, variant: 'single' }),
                    ),
            }),
        );
        const box = wrapper.get('[data-pin-box]').classes().join(' ');
        holdsTheRecipe(box, await compiled([box]), 'input', peerScene);
    });
});
