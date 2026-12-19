import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import CalendarView from './CalendarView.vue';

/** The ring's inset variable, spelled in two halves so the count of its utility stays its own. */
const INSET = ['--tw-ring', 'inset'].join('-');

/*
 * A block the keyboard carries holds the focus, so the lift's 2px `--primary` ring and the block's
 * inset `--ring` focus ring are rules on one element, and both write Tailwind's ring variables: one
 * ring shows. A test that reads class names passes whichever the browser applies, so this suite
 * compiles the class strings the lifted block renders with the workspace's Tailwind and resolves
 * each property the way the cascade does (the matching rule of the highest specificity, a later
 * one breaking a tie), in both orders, as `message-list/messageListCascade.test.ts` does.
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

const THEME = `@theme {
    --color-primary: #00f; --color-ring: #0aa; --color-border: #ccc;
    --color-muted-foreground: #888; --color-background: #fff; --color-foreground: #000;
    --color-muted: #eee; --color-card: #fff;
}
@tailwind utilities;`;

async function compiledCss(classes: string[]): Promise<string> {
    const compiler = await compile(THEME, { base: '/' });
    return compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean));
}

/** Each property in both orders: equal, and the expected value (or none at all). */
function expectBoth(list: Rule[], el: Element, property: string, expected: RegExp | undefined) {
    const forward = resolve(el, property, list);
    const backward = resolve(el, property, [...list].reverse());
    if (expected === undefined) expect(forward, `${property} in Tailwind's order`).toBeUndefined();
    else expect(forward, `${property} in Tailwind's order`).toMatch(expected);
    expect(backward, `${property} with the order reversed`).toBe(forward);
}

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

/** The classes of a block the keyboard has lifted. */
async function liftedClasses(): Promise<string> {
    wrapper = mount(CalendarView, {
        props: {
            events: [
                {
                    id: 'fit',
                    title: 'Fitting, Ida Roth',
                    start: '2026-12-09T09:00:00Z',
                    end: '2026-12-09T10:00:00Z',
                },
            ],
            now: '2026-12-09T07:00:00Z',
            timeZone: 'UTC',
            locale: 'en-GB',
            date: '2026-12-09',
            view: 'week',
            editable: true,
        },
        attachTo: document.body,
    });
    const block = document.querySelector<HTMLElement>('[data-kind="block"][data-event="fit"]')!;
    block.focus();
    block.dispatchEvent(
        new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }),
    );
    await flushPromises();
    expect(block.hasAttribute('data-lifted')).toBe(true);
    return block.className;
}

function scene(classes: string, focused: boolean): Element {
    const el = document.createElement('button');
    el.className = classes;
    if (focused) el.setAttribute('data-fv', '');
    return el;
}

describe('the lifted block, compiled', () => {
    it('the focused lifted block shows the inset focus ring in both rule orders', async () => {
        const classes = await liftedClasses();
        const list = rules(await compiledCss([classes]));
        const focused = scene(classes, true);
        expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        expectBoth(list, focused, INSET, /inset/);
        expectBoth(list, focused, '--tw-ring-shadow', /calc\(2px/);
        // The lift keeps its shadow under the focus ring.
        expectBoth(list, focused, '--tw-shadow', /0 8px 20px/);
    });

    it('draws the outset lift ring while the block does not show focus', async () => {
        const classes = await liftedClasses();
        const list = rules(await compiledCss([classes]));
        const resting = scene(classes, false);
        expectBoth(list, resting, '--tw-ring-color', /var\(--color-primary\)/);
        expectBoth(list, resting, INSET, undefined);
        expectBoth(list, resting, '--tw-ring-shadow', /calc\(2px/);
        expectBoth(list, resting, '--tw-shadow', /0 8px 20px/);
    });
});
