import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { h } from 'vue';
import { afterEach, describe, expect, it } from 'vitest';
import Callout from './Callout.vue';

/*
 * The body's paragraph gap is a rule the callout writes on paragraphs it does not own, so it has
 * to lose to anything the consumer writes on them and reach no paragraph but the body's own. A
 * test that reads class names cannot see either, so this suite compiles the body's classes with
 * the workspace's Tailwind and resolves `margin-top` the way the cascade does, in Tailwind's
 * order and reversed, as `fieldBoxCascade` does for the field boxes.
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
 * Whether `el` matches `selector`. jsdom's selector engine misreads some of Tailwind's escapes
 * (`\&`, `\+`), so each class in the selector is matched through a plain alias of its name,
 * which the elements that carry the class are given first. Specificity is read from the
 * selector as written.
 */
function matches(el: Element, selector: string): boolean {
    const local = selector.replace(/\.((?:\\.|[^\s.#[:>+~),\\])+)/g, (_, raw: string) => {
        const name = raw.replace(/\\(.)/g, '$1');
        const alias = `c${[...name].map((ch) => ch.charCodeAt(0).toString(16)).join('')}`;
        for (const node of el.ownerDocument.getElementsByClassName(name)) {
            node.classList.add(alias);
        }
        return `.${alias}`;
    });
    return el.matches(local);
}

/** The value the cascade gives `property` on `el`, with the rules in the given order. */
function resolve(el: Element, property: string, list: Rule[]): string | undefined {
    let best: { score: number; value: string } | undefined;
    for (const rule of list) {
        const value = rule.decls.get(property);
        if (value === undefined) continue;
        const scores = rule.selectors.filter((selector) => matches(el, selector)).map(specificity);
        if (scores.length === 0) continue;
        const score = Math.max(...scores);
        if (!best || score >= best.score) best = { score, value };
    }
    return best?.value;
}

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile('@theme { --spacing: 0.25rem; }\n@tailwind utilities;', {
        base: '/',
    });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

/** `margin-top` in both orders: equal, and the expected value. */
async function marginTop(el: Element, extra: string[] = []): Promise<string | undefined> {
    const body = el.closest('[data-slot="callout-body"]')!;
    const list = await compiled([body.className, ...extra]);
    const forward = resolve(el, 'margin-top', list);
    expect(resolve(el, 'margin-top', [...list].reverse()), 'with the order reversed').toBe(forward);
    return forward;
}

const GAP = (step: number) => `calc(var(--spacing) * ${step})`;

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => wrapper?.unmount());

/** A body of two bare paragraphs, one the consumer spaced, and two inside a block of its own. */
function body(size?: 'md' | 'lg' | 'display', own = 'mt-3') {
    wrapper = mount(Callout, {
        props: size ? { size } : {},
        slots: {
            default: () => [
                h('p', { 'data-testid': 'first' }, 'The bench is booked.'),
                h('p', { 'data-testid': 'second' }, 'Bring the wheel in.'),
                h('p', { 'data-testid': 'own', class: own }, 'Ask at the counter.'),
                h('div', [h('p', 'Front hub.'), h('p', { 'data-testid': 'nested' }, 'Rear hub.')]),
            ],
        },
        attachTo: document.body,
    });
    return (id: string) => wrapper!.get(`[data-testid="${id}"]`).element;
}

describe('the callout paragraph gap, compiled', () => {
    for (const [size, step] of [
        [undefined, 1.5],
        ['lg', 2],
        ['display', 3],
    ] as const) {
        describe(`at ${size ?? 'the default size'}`, () => {
            // Fails if: two bare paragraphs of the body are drawn touching.
            it('spaces two bare paragraphs', async () => {
                const get = body(size);
                expect(await marginTop(get('second'))).toBe(GAP(step));
                expect(await marginTop(get('first'))).toBeUndefined();
            });

            // Fails if: the callout's rule outranks a margin the consumer put on a paragraph.
            it("loses to the consumer's own margin", async () => {
                // At `display` the gap is `mt-3` itself, so the consumer's margin is another.
                const own = step === 3 ? 5 : 3;
                const get = body(size, `mt-${own}`);
                expect(await marginTop(get('own'), [`mt-${own}`])).toBe(GAP(own));
            });

            // Fails if: the rule reaches a paragraph inside a block the consumer drew.
            it('does not reach a paragraph nested deeper', async () => {
                const get = body(size);
                expect(await marginTop(get('nested'))).toBeUndefined();
            });
        });
    }
});
