import { cleanup, fireEvent, render } from '@testing-library/react';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import { AvailabilityGrid } from './AvailabilityGrid';

/*
 * A handle is the slider's thumb restated: its edge, its focus ring with the gap, its hover and
 * drag washes and its invalid halo are rules of equal reach on one element, and a test that reads
 * class names passes whichever the browser applies. This suite compiles the class strings a handle
 * renders with the workspace's Tailwind and resolves each property the way the cascade does, as
 * `slider/sliderCascade.test.tsx` does for the thumb: the invalid look against the focus ring in
 * both orders, because the handle restates the ring one variant deeper for it, and the washes in
 * Tailwind's order.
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
    --spacing: 0.25rem;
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

afterEach(() => cleanup());

const at = (time: string) => `2026-12-10T${time}:00+01:00`;

async function setup(invalid = false) {
    const { container } = render(
        <AvailabilityGrid
            rows={[{ id: 'a', name: 'A', blocks: [] }]}
            date="2026-12-10"
            timeZone="Europe/Berlin"
            locale="en-GB"
            layout="full"
            draft={{ start: at('15:00'), end: at('16:00') }}
            onDraftChange={() => {}}
            invalid={invalid}
        />,
    );
    const handle = container.querySelector('[data-slot="availability-grid-draft-time"]')!.className;
    return { handle, list: await compiled([handle]) };
}

describe('the availability grid handle, compiled', () => {
    it('draws its 2px edge inside it, and the focus ring outside it with the gap', async () => {
        const { handle, list } = await setup();
        const resting = scene(handle, {});
        expectBoth(list, resting, '--tw-inset-ring-shadow', /inset 0 0 0 2px/);
        expectBoth(list, resting, '--tw-inset-ring-color', /var\(--color-primary\)/);
        const focused = scene(handle, { focused: true });
        expectBoth(list, focused, '--tw-ring-shadow', ring(2));
        expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        expectBoth(list, focused, '--tw-ring-offset-width', /2px/);
        expectBoth(list, focused, '--tw-ring-offset-color', /var\(--color-background\)/);
    });

    it('draws the hover and the drag washes, and the focus ring over the hover one', async () => {
        const { handle, list } = await setup();
        const hovered = scene(handle, { hovered: true });
        expectForward(list, hovered, '--tw-ring-shadow', ring(4));
        expectForward(list, hovered, '--tw-ring-color', /(var\(--color-primary\)|#00f) 15%/);
        const dragged = scene(handle, { dragging: true });
        expectForward(list, dragged, '--tw-ring-shadow', ring(6));
        expectForward(list, dragged, '--tw-ring-color', /(var\(--color-primary\)|#00f) 20%/);
        const both = scene(handle, { hovered: true, focused: true });
        expectForward(list, both, '--tw-ring-shadow', ring(2));
        expectForward(list, both, '--tw-ring-color', /var\(--color-ring\)/);
    });

    it('draws the focus ring at full strength with its gap over the invalid halo, light and dark', async () => {
        const { handle, list } = await setup(true);
        for (const dark of [false, true]) {
            const el = scene(handle, { invalid: true, focused: true, dark });
            expectBoth(list, el, '--tw-ring-shadow', ring(2));
            expectBoth(list, el, '--tw-ring-color', /var\(--color-ring\)/);
            expectBoth(list, el, '--tw-ring-offset-width', /2px/);
            expectBoth(list, el, '--tw-inset-ring-color', /var\(--color-destructive\)/);
        }
    });

    it('draws the destructive edge and the halo on an invalid handle, at rest and dragged', async () => {
        const { handle, list } = await setup(true);
        const light = scene(handle, { invalid: true });
        expectBoth(list, light, '--tw-inset-ring-color', /var\(--color-destructive\)/);
        expectBoth(list, light, '--tw-ring-shadow', ring(3));
        expectBoth(list, light, '--tw-ring-color', /var\(--color-destructive\) 20%/);
        const dark = scene(handle, { invalid: true, dark: true });
        expectBoth(list, dark, '--tw-ring-color', /var\(--color-destructive\) 40%/);
        for (const [isDark, share] of [
            [false, '20%'],
            [true, '40%'],
        ] as const) {
            const dragged = scene(handle, { invalid: true, dragging: true, dark: isDark });
            expectForward(list, dragged, '--tw-ring-shadow', ring(6));
            expectBoth(list, dragged, '--tw-ring-color', new RegExp(`destructive\\) ${share}`));
        }
    });
});

async function setupBand() {
    const { container } = render(
        <AvailabilityGrid
            rows={[{ id: 'a', name: 'A', blocks: [] }]}
            date="2026-12-10"
            timeZone="Europe/Berlin"
            locale="en-GB"
            layout="full"
            draft={{ start: at('15:00'), end: at('16:00') }}
            onDraftChange={() => {}}
        />,
    );
    return { container };
}

describe('the availability grid band, compiled', () => {
    it('wraps times that do not fit beside the handles onto a line the band clips', async () => {
        const { container } = await setupBand();
        const band = container.querySelector('[data-slot="availability-grid-band"]')!;
        const text = band.firstElementChild!;
        expect(text.textContent).toBe('15:00–16:00');
        const list = await compiled([band.getAttribute('class')!, text.getAttribute('class')!]);
        const el = scene(band.getAttribute('class')!, {});
        expectForward(list, el, 'flex-wrap', /^wrap$/);
        expectForward(list, el, 'overflow', /^hidden$/);
        // The zero-width first item that the times wrap after.
        const before = list.filter((rule) => rule.selectors.some((s) => s.endsWith('::before')));
        expect(before.map((rule) => rule.decls.get('height')).filter(Boolean)).toEqual(['100%']);
        expect(before.map((rule) => rule.decls.get('width')).filter(Boolean)).toEqual(['0px']);
        // Half a thumb of clearance at either end, at every control size.
        const words = scene(text.getAttribute('class')!, {});
        expectForward(
            list,
            words,
            'padding-inline',
            /calc\(var\(--brix-slider-thumb,1rem\) \/ 2\)/,
        );
    });
});

describe('the availability grid block button, compiled', () => {
    it('draws the outset focus ring with its gap beside the overlap ring, which it covers', async () => {
        const { container } = render(
            <AvailabilityGrid
                rows={[
                    {
                        id: 'a',
                        name: 'A',
                        blocks: [{ id: 'job', start: at('15:00'), end: at('15:30') }],
                    },
                ]}
                date="2026-12-10"
                timeZone="Europe/Berlin"
                locale="en-GB"
                layout="full"
                draft={{ start: at('15:00'), end: at('16:00') }}
                onDraftChange={() => {}}
                onBlockPress={() => {}}
            />,
        );
        const block = container.querySelector('[data-slot="availability-grid-block"]')!;
        expect(block.tagName).toBe('BUTTON');
        expect(block.hasAttribute('data-conflict')).toBe(true);
        const classes = block.getAttribute('class')!;
        const list = await compiled([classes]);
        const focused = scene(classes, { focused: true });
        expectBoth(list, focused, '--tw-ring-shadow', ring(2));
        expectBoth(list, focused, '--tw-ring-color', /var\(--color-ring\)/);
        expectBoth(list, focused, '--tw-ring-offset-width', /2px/);
        expectBoth(list, focused, '--tw-ring-offset-color', /var\(--color-background\)/);
        // The overlap ring is the shadow layer, drawn under the ring layers while focused.
        expectBoth(list, focused, '--tw-shadow', /var\(--destructive\)/);
        expectBoth(list, scene(classes, {}), 'cursor', /^pointer$/);
        // Lifted to layer 10 while focused, so a neighbour does not paint over its ring.
        expectBoth(list, focused, 'z-index', /^10$/);
        expect(resolve(scene(classes, {}), 'z-index', list)).toBeUndefined();
        // Inside a cell that isolates it, so the lifted block stays under the sticky names.
        const cell = block.closest('[role="cell"]')!.getAttribute('class')!;
        const cellRules = await compiled([cell]);
        expectBoth(cellRules, scene(cell, {}), 'isolation', /^isolate$/);
    });
});

describe('the availability grid plate, compiled', () => {
    it('draws the plate, its outline in the mark, the focus ring and the overlap ring together', async () => {
        const { container } = render(
            <AvailabilityGrid
                rows={[
                    {
                        id: 'a',
                        name: 'A',
                        blocks: [
                            {
                                id: 'job',
                                start: at('15:00'),
                                end: at('16:00'),
                                title: 'E-bike service',
                                tone: { colour: '#0000ff' },
                            },
                        ],
                    },
                ]}
                date="2026-12-10"
                timeZone="Europe/Berlin"
                locale="en-GB"
                layout="full"
                draft={{ start: at('15:00'), end: at('16:00') }}
                onDraftChange={() => {}}
                onBlockPress={() => {}}
            />,
        );
        const block = container.querySelector('[data-slot="availability-grid-block"]')!;
        const classes = block.getAttribute('class')!;
        const list = await compiled([classes]);
        for (const dark of [false, true]) {
            const el = scene(classes, { focused: true, dark });
            expectBoth(list, el, 'background-color', /var\(--brix-tone-plate\)/);
            expectBoth(list, el, '--tw-inset-ring-shadow', /inset 0 0 0 1\.5px/);
            expectBoth(
                list,
                el,
                '--tw-inset-ring-color',
                dark ? /var\(--brix-tone-mark-dark\)/ : /var\(--brix-tone-mark\)/,
            );
            expectBoth(list, el, 'color', dark ? /--brix-tone-ink-dark/ : /--brix-tone-ink\)/);
            expectBoth(list, el, '--tw-ring-shadow', ring(2));
            expectBoth(list, el, '--tw-ring-offset-width', /2px/);
            expectBoth(list, el, '--tw-shadow', /var\(--destructive\)/);
        }
    });

    it("draws a phone's pressed block ringed outside its gap, lifted to layer 10", async () => {
        const { container } = render(
            <AvailabilityGrid
                rows={[
                    {
                        id: 'a',
                        name: 'A',
                        blocks: [{ id: 'job', start: at('15:00'), end: at('16:00') }],
                    },
                ]}
                date="2026-12-10"
                timeZone="Europe/Berlin"
                locale="en-GB"
                layout="compact"
                onBlockPress={() => {}}
            />,
        );
        const bar = container.querySelector('[data-slot="availability-grid-bar"]')!;
        // jsdom lays nothing out, so the press lands under the finger on the block itself.
        fireEvent.pointerDown(bar.querySelector('[data-slot="availability-grid-block"]')!, {
            button: 0,
        });
        const block = bar.querySelector('[data-slot="availability-grid-block"]')!;
        const classes = block.getAttribute('class')!;
        expect(block.hasAttribute('data-pressed')).toBe(true);
        const list = await compiled([classes, bar.getAttribute('class')!]);
        const el = scene(classes, {});
        expectBoth(list, el, '--tw-shadow', /0 0 0 3px var\(--tw-shadow-color, var\(--primary\)\)/);
        expectBoth(list, el, 'z-index', /^10$/);
        const open = scene(bar.getAttribute('class')!, {});
        expectBoth(list, open, 'overflow', /^visible$/);
        expectBoth(list, open, 'isolation', /^isolate$/);
    });
});
