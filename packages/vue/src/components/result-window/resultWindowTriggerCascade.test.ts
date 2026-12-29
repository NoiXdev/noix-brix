import { readFileSync } from 'node:fs';
import { resolve as path } from 'node:path';
import { mount, type VueWrapper } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, describe, expect, it } from 'vitest';
import { normalise, splitTopLevel } from '../../../../tokens/src/css';
import ResultWindowTrigger from './ResultWindowTrigger.vue';
import type { ResultWindowTriggerProps } from './props';

/*
 * Which form the search trigger draws is decided by the stylesheet, so a test that reads class
 * names proves little. This suite compiles the class strings the trigger renders with the
 * workspace's Tailwind, adds `control-size.css` (unlayered, so it outranks every utility), and
 * resolves each property as the cascade does for a window's width, a pointer and a touch size: the
 * matching rule of the highest specificity, a later one breaking a tie, in Tailwind's order and,
 * the keycaps aside, in the reverse order.
 */
interface Rule {
    selector: string;
    media: string | null;
    unlayered: boolean;
    decls: Map<string, string>;
}
interface Scene {
    /** The window's width in CSS pixels. */
    width: number;
    coarse?: boolean;
    hovered?: boolean;
}

const THEME = `@theme {
    --spacing: 0.25rem;
    --breakpoint-sm: 40rem; --breakpoint-md: 48rem; --breakpoint-lg: 64rem;
    --breakpoint-xl: 80rem; --breakpoint-2xl: 96rem;
}
@theme inline {
    --color-background: var(--background); --color-border: var(--border);
    --color-muted: var(--muted); --color-muted-foreground: var(--muted-foreground);
    --color-foreground: var(--foreground); --color-ring: var(--ring);
}
@tailwind utilities;`;

/** The style rules of a flat sheet, each with the media query it stands in. */
function rulesOf(sheet: string, unlayered: boolean): Rule[] {
    const out: Rule[] = [];
    const walk = (css: string, media: string | null): void => {
        let i = 0;
        while (i < css.length) {
            const start = css.indexOf('{', i);
            if (start < 0) return;
            const prelude = css.slice(i, start).trim();
            let depth = 1;
            let end = start + 1;
            while (depth > 0) {
                if (css[end] === '{') depth += 1;
                if (css[end] === '}') depth -= 1;
                end += 1;
            }
            const body = css.slice(start + 1, end - 1);
            i = end;
            if (prelude.startsWith('@media')) walk(body, prelude.slice(6).trim());
            if (prelude.startsWith('@')) continue;
            const decls = new Map(
                body
                    .split(';')
                    .map((decl) => decl.trim())
                    .filter(Boolean)
                    .map((decl) => {
                        const at = decl.indexOf(':');
                        return [decl.slice(0, at).trim(), decl.slice(at + 1).trim()] as const;
                    }),
            );
            for (const selector of splitTopLevel(prelude))
                out.push({ selector: selector.trim(), media, unlayered, decls });
        }
    };
    walk(normalise(sheet), null);
    return out;
}

const touchRules = rulesOf(
    readFileSync(path(import.meta.dirname, '../../../../tokens/src/control-size.css'), 'utf8'),
    true,
);

/** The rules of every class drawn in `root`, and the touch size's. */
async function sheetFor(root: Element): Promise<Rule[]> {
    const classes = [root, ...root.querySelectorAll('*')].flatMap((el) => [...el.classList]);
    const compiler = await compile(THEME, { base: '/' });
    const utilities = rulesOf(compiler.build(classes), false);
    // The pointer's rules and the breakpoint's compiled to something, or the answers are vacuous.
    const queries = utilities.map((rule) => rule.media ?? '');
    expect(queries.some((query) => query.includes('coarse'))).toBe(true);
    expect(queries.some((query) => query.includes('width <'))).toBe(
        root.hasAttribute('data-compact-below'),
    );
    return [...utilities, ...touchRules];
}

function applies(media: string | null, scene: Scene): boolean {
    if (media === null) return true;
    if (media === '(hover: hover)') return !scene.coarse;
    if (/^\(hover: ?none\) and \(pointer: ?coarse\)$/.test(media)) return Boolean(scene.coarse);
    const below = /^\(width < (\d+)rem\)$/.exec(media);
    if (!below) throw new Error(`the suite cannot read the query ${media}`);
    return scene.width < Number(below[1]) * 16;
}

/** Classes, attributes and pseudo-classes of one selector, an escaped character aside. */
const weight = (selector: string): number =>
    (selector.replace(/\\./g, '').match(/\.|\[|(?<!:):(?!:)/g) ?? []).length;

function resolveIn(rules: Rule[], el: Element, property: string, scene: Scene): string | undefined {
    let best: { score: number; value: string } | undefined;
    for (const rule of rules) {
        const value = rule.decls.get(property);
        if (value === undefined || !applies(rule.media, scene)) continue;
        const hover = /(?<!\\):hover$/.test(rule.selector);
        if (hover && !scene.hovered) continue;
        if (!el.matches(hover ? rule.selector.slice(0, -':hover'.length) : rule.selector)) continue;
        const score = (rule.unlayered ? 1000 : 0) + weight(rule.selector);
        if (!best || score >= best.score) best = { score, value };
    }
    return best?.value;
}

const mounted: VueWrapper[] = [];
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    document.body.innerHTML = '';
});

/** The trigger drawn with two keycaps, on a page of the given control size. */
function draw(props: Partial<ResultWindowTriggerProps>, size?: 'touch'): Element {
    const host = document.body.appendChild(document.createElement('div'));
    if (size) host.setAttribute('data-brix-control-size', size);
    mounted.push(
        mount(ResultWindowTrigger, {
            props: { label: 'Search', keys: ['Ctrl', 'K'], ...props },
            attachTo: host,
        }) as unknown as VueWrapper,
    );
    return host;
}

/**
 * What the cascade gives, in Tailwind's order and in the reverse one, which have to agree for
 * everything but the keycaps.
 */
async function look(host: Element, scene: Scene) {
    const button = host.querySelector('button')!;
    const rules = await sheetFor(button);
    const read = (el: Element, property: string): string | undefined => {
        const value = resolveIn(rules, el, property, scene);
        expect(resolveIn([...rules].reverse(), el, property, scene), property).toBe(value);
        return value;
    };
    const label = button.querySelector('[data-slot="result-window-trigger-label"]')!;
    return {
        width: read(button, 'width'),
        floor: read(button, 'min-width'),
        minHeight: read(button, 'min-height'),
        side: read(button, '--brix-result-window-square'),
        height: read(button, 'height'),
        flex: read(button, 'flex'),
        padding: read(button, 'padding'),
        opacity: read(button, 'opacity'),
        pointer: read(button, 'pointer-events'),
        fill: read(button, 'background-color'),
        ink: read(button, 'color'),
        position: read(button, 'position'),
        label: read(label, 'position'),
        glyph: read(button.querySelector('svg')!, 'width'),
        // The one answer that hangs on Tailwind's order: a cap's own `inline-flex` weighs as much
        // as the utility that hides it, which Tailwind writes after it.
        caps: [...button.querySelectorAll('[data-slot="keycap"]')].map(
            (cap) => resolveIn(rules, cap, 'display', scene) !== 'none',
        ),
    };
}

const SQUARE = 'var(--brix-result-window-square,2rem)';
const FULL = {
    width: 'calc(var(--spacing) * 60)',
    floor: 'calc(var(--spacing) * 40)',
    padding: undefined,
    label: undefined,
    caps: [true, true],
};
const COMPACT = {
    width: SQUARE,
    height: SQUARE,
    floor: SQUARE,
    minHeight: SQUARE,
    flex: 'none',
    padding: '0px',
    label: 'absolute',
    position: 'relative',
    caps: [false, false],
};
const EDGES = [
    ['sm', 640],
    ['md', 768],
    ['lg', 1024],
    ['xl', 1280],
    ['2xl', 1536],
] as const;

describe("the search trigger's two forms, compiled", () => {
    it('is the full form at every width without the props, and never compact', async () => {
        const host = draw({});
        for (const width of [320, 700, 1920])
            expect(await look(host, { width })).toMatchObject({ ...FULL, position: undefined });
    });

    for (const [name, edge] of EDGES) {
        it(`compactBelow="${name}" is the square under ${edge}px and the full form from there`, async () => {
            const host = draw({ compactBelow: name });
            expect(await look(host, { width: edge - 1 })).toMatchObject(COMPACT);
            expect(await look(host, { width: edge })).toMatchObject(FULL);
        });
    }

    it('compact={false} leaves the breakpoint in charge', async () => {
        const host = draw({ compact: false, compactBelow: 'lg' });
        expect(await look(host, { width: 1023 })).toMatchObject(COMPACT);
        expect(await look(host, { width: 1024 })).toMatchObject(FULL);
    });

    it('compact is the square at every width, and wins over compactBelow', async () => {
        for (const props of [{ compact: true }, { compact: true, compactBelow: 'sm' as const }])
            for (const width of [320, 1920])
                expect(await look(draw(props), { width })).toMatchObject(COMPACT);
        expect(await look(draw({ compact: false }), { width: 320 })).toMatchObject(FULL);
    });

    it("sizes the full form by a caller's width class and leaves the square a square", async () => {
        const wide = 'calc(var(--spacing) * 80)';
        const plain = draw({ class: 'w-80' });
        expect((await look(plain, { width: 1920 })).width).toBe(wide);
        const below = draw({ compactBelow: 'lg', class: 'w-80' });
        expect((await look(below, { width: 1920 })).width).toBe(wide);
        expect(await look(below, { width: 500 })).toMatchObject(COMPACT);
        const always = draw({ compact: true, class: 'w-80' });
        expect(await look(always, { width: 1920 })).toMatchObject(COMPACT);
    });

    it("stays a square whatever a caller's class does to its box", async () => {
        const box = 'flex-1 h-10 min-h-12 py-4';
        const always = draw({ compact: true, class: box });
        expect(await look(always, { width: 1920 })).toMatchObject(COMPACT);
        for (const [name, edge] of EDGES) {
            const below = draw({ compactBelow: name, class: box });
            expect(await look(below, { width: edge - 1 })).toMatchObject(COMPACT);
            // The full form is the caller's.
            expect(await look(below, { width: edge })).toMatchObject({
                height: 'calc(var(--spacing) * 10)',
                flex: '1',
            });
        }
    });

    it('sets its 160px floor only where the caller chose no width', () => {
        const floors = (given?: string): string[] =>
            [...draw(given ? { class: given } : {}).querySelector('button')!.classList].filter(
                (name) => name.startsWith('min-w-'),
            );
        for (const none of [undefined, 'flex-1', 'mt-2 h-10', 'shadow-sm'])
            expect(floors(none), none).toEqual(['min-w-40']);
        for (const width of [
            'w-32',
            'w-80',
            'w-full',
            'w-auto',
            'w-[9rem]',
            'size-8',
            'max-w-32',
            'max-sm:w-8',
            'md:w-72',
            'mt-2 !w-40',
        ])
            expect(floors(width), width).toEqual([]);
        expect(floors('min-w-0')).toEqual(['min-w-0']);
    });

    it('fades by half and answers no pointer while disabled, in both forms', async () => {
        const dead = { disabled: true };
        for (const props of [{}, { compact: true }]) {
            const live = await look(draw(props), { width: 1920 });
            expect([live.opacity, live.pointer]).toEqual([undefined, undefined]);
            const off = await look(draw({ ...props, ...dead }), {
                width: 1920,
            });
            expect([off.opacity, off.pointer]).toEqual(['50%', 'none']);
        }
    });

    it('takes a muted fill and the full ink under the pointer, in both forms', async () => {
        for (const props of [{}, { compact: true }]) {
            const host = draw(props);
            expect(await look(host, { width: 1920 })).toMatchObject({
                fill: 'var(--background)',
                ink: 'var(--muted-foreground)',
            });
            expect(await look(host, { width: 1920, hovered: true })).toMatchObject({
                fill: 'var(--muted)',
                ink: 'var(--foreground)',
            });
        }
    });

    it('drops the keycaps where the main pointer is a finger', async () => {
        const host = draw({});
        expect((await look(host, { width: 1920, coarse: true })).caps).toEqual([false, false]);
    });

    it('is 48px at the touch size: a square with a 20px glyph, a full form that keeps its floor', async () => {
        const touch = { minHeight: '3rem', side: '3rem', glyph: '1.25rem', caps: [false, false] };
        const host = draw({ compactBelow: 'lg' }, 'touch');
        expect(await look(host, { width: 500 })).toMatchObject({ ...COMPACT, ...touch });
        expect(await look(host, { width: 1920 })).toMatchObject({ ...FULL, ...touch });
        // At the normal size the property is unset, and the side is its 2rem.
        expect((await look(draw({ compact: true }), { width: 500 })).side).toBeUndefined();
    });
});
