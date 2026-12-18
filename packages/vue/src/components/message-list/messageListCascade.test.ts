import { mount } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import type { MessageListItem } from '@noix-dev/brix-core';
import MessageList from './MessageList.vue';

/*
 * The active row's fill against the row wash under the pointer, and the inset focus ring that only
 * the active row draws while the listbox holds keyboard focus, are rules of equal reach on one
 * element, and a test that reads class names passes whichever the browser applies. This suite
 * compiles the class strings the rows render with the workspace's Tailwind and resolves each
 * property the way the cascade does (the matching rule of the highest specificity, a later one
 * breaking a tie), as `radio-group/radioCascade.test.ts` does, in both orders. The narrow rules
 * are read from the container query Tailwind writes for them.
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
    --color-muted: #eee; --color-warning: #fa0;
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

const MESSAGES: MessageListItem[] = [
    {
        key: 'm1',
        sender: 'Mara Linden',
        subject: 'Gravel bike: chain still skipping',
        preview: 'On the first climb the chain jumped twice.',
        date: '2026-12-18T08:42:00Z',
    },
    {
        key: 'm2',
        sender: 'Tomás Oyelaran',
        subject: 'Rear derailleur on back order',
        preview: 'Thursday works for me.',
        date: '2026-12-17T08:42:00Z',
    },
];

let wrapper: ReturnType<typeof mount> | undefined;
afterEach(() => wrapper?.unmount());

/** The classes the list renders for an active row, a checked row and the listbox. */
function rendered(lines: 2 | 3 = 3) {
    wrapper = mount(MessageList, {
        props: {
            label: 'Workshop',
            messages: MESSAGES,
            active: 'm1',
            selected: ['m2'],
            lines,
            now: Date.parse('2026-12-18T10:00:00Z'),
        },
    });
    const of = (selector: string) => wrapper!.get(selector).classes().join(' ');
    const rows = wrapper.findAll('[data-slot="message-list-row"]');
    return {
        box: of('[role="listbox"]'),
        active: rows[0]!.classes().join(' '),
        checked: rows[1]!.classes().join(' '),
        preview: of('[data-slot="message-list-preview"]'),
        inline: of('[data-slot="message-list-preview-inline"]'),
    };
}

/** A listbox holding one row, carrying the rendered classes and the state. */
function scene(
    box: string,
    row: string,
    state: { active?: boolean; hovered?: boolean; focused?: boolean },
) {
    const list = document.createElement('div');
    list.className = box;
    if (state.focused) list.setAttribute('data-fv', '');
    const el = list.appendChild(document.createElement('div'));
    el.className = row;
    if (state.active) el.setAttribute('data-active', '');
    if (state.hovered) el.setAttribute('data-hv', '');
    return el;
}

describe('the message list rows, compiled', () => {
    it('keeps the active row on opaque --muted under the pointer', async () => {
        const { box, active, checked } = rendered();
        const list = rules(await compiledCss([box, active, checked]));
        for (const hovered of [false, true]) {
            const el = scene(box, active, { active: true, hovered });
            expectBoth(list, el, 'background-color', /^var\(--color-muted\)$/);
        }
        const wash = scene(box, checked, { hovered: true });
        expectBoth(list, wash, 'background-color', /--color-muted\) 50%/);
    });

    it('draws the inset ring only on the active row, only while the listbox shows focus', async () => {
        const { box, active, checked } = rendered();
        const list = rules(await compiledCss([box, active, checked]));
        const ringed = scene(box, active, { active: true, focused: true });
        expectBoth(list, ringed, '--tw-ring-shadow', /calc\(2px/);
        expectBoth(list, ringed, '--tw-ring-inset', /inset/);
        expectBoth(list, ringed, '--tw-ring-color', /var\(--color-ring\)/);
        expectBoth(list, scene(box, active, { active: true }), '--tw-ring-shadow', undefined);
        expectBoth(list, scene(box, checked, { focused: true }), '--tw-ring-shadow', undefined);
    });

    it('rings the listbox itself while it shows focus and no row is active', async () => {
        const { box, active, checked } = rendered();
        const list = rules(await compiledCss([box, active, checked]));
        const bare = scene(box, checked, { focused: true }).parentElement!;
        expectBoth(list, bare, '--tw-ring-shadow', /calc\(2px/);
        expectBoth(list, bare, '--tw-ring-inset', /inset/);
        expectBoth(list, bare, '--tw-ring-color', /var\(--color-ring\)/);
        const held = scene(box, active, { active: true, focused: true }).parentElement!;
        expectBoth(list, held, '--tw-ring-shadow', undefined);
        const resting = scene(box, checked, {}).parentElement!;
        expectBoth(list, resting, '--tw-ring-shadow', undefined);
    });

    it('writes the narrow rules inside the list container under 400px', async () => {
        for (const lines of [2, 3] as const) {
            const { preview, inline } = rendered(lines);
            wrapper!.unmount();
            const css = await compiledCss([preview, inline]);
            const narrow = parse(css)
                .flatMap((node) => (node.prelude.startsWith('@layer') ? node.children : [node]))
                .flatMap((node) => [node, ...node.children])
                .filter((node) => /^@container message-list \(width < 400px\)$/.test(node.prelude));
            const inside = narrow.flatMap((node) => [
                ...node.decls.entries(),
                ...node.children.flatMap((c) => [...c.decls.entries()]),
            ]);
            expect(inside.length, `lines ${lines}`).toBeGreaterThan(0);
            expect(inside).toContainEqual(['-webkit-line-clamp', '2']);
            expect(inside).toContainEqual(['white-space', 'normal']);
            if (lines === 2) {
                expect(inside).toContainEqual(['display', 'none']);
                expect(inside).toContainEqual(['display', 'block']);
            }
            wrapper = undefined;
        }
    });
});
