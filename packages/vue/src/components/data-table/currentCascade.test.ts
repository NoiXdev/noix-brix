import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { compile } from 'tailwindcss';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

/*
 * The current row (`currentKey`, #269) holds its opaque `--muted` under the pointer, chosen, with
 * its menu open and with a control in it open, gives its fill to the drop mark, keeps its 3px bar
 * in every one of those states, and steps the bar 2px in under the focus ring; a flush table's
 * pinned actions cell follows the row. Those are rules of equal reach on one element, and a test
 * that reads class names passes whichever the browser applies. This suite mounts the table, reads
 * the classes it draws in each state, compiles them with the workspace's Tailwind and resolves
 * each property the way the cascade does, in Tailwind's order and in the reverse order: a winner
 * that changes with the order won by where Tailwind happened to emit it, and fails here. The
 * helpers are the pinned cell's suite's. The React package's `currentCascade.test.tsx` holds the
 * same cases.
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

/**
 * Whether `el` matches `selector`. The arbitrary washes compile to a class full of escaped
 * brackets, parentheses and commas, which jsdom's selector engine does not match, so a selector
 * of the form `<row> > .<class>` is read by hand: the class unescaped against the cell's own list,
 * the row half by the engine.
 */
function matches(el: Element, selector: string): boolean {
    const at = selector.lastIndexOf(' > .');
    const last = at < 0 ? selector : selector.slice(at + 3);
    if (!last.startsWith('.') || !last.includes('\\')) return el.matches(selector);
    if (!el.classList.contains(last.slice(1).replace(/\\(.)/g, '$1'))) return false;
    return at < 0 || (el.parentElement?.matches(selector.slice(0, at)) ?? false);
}

/**
 * Whether `el` matches a compound selector that starts with one escaped class, `.<class><tail>`:
 * the class read by hand against the element's own list, the tail (attributes, states) by the
 * engine.
 */
function matchesCompound(el: Element, compound: string): boolean {
    if (!compound.startsWith('.')) return el.matches(compound);
    let i = 1;
    let name = '';
    while (i < compound.length && !/[[:.\s]/.test(compound[i]!)) {
        if (compound[i] === '\\') {
            name += compound[i + 1];
            i += 2;
        } else {
            name += compound[i];
            i += 1;
        }
    }
    const tail = compound.slice(i);
    return el.classList.contains(name) && (tail === '' || el.matches(`*${tail}`));
}

/**
 * `matches` for the pinned cell's `<row> > .<class>` form, and by hand the two forms it does not
 * read: a compound on the element itself (`.<class>[data-state="selected"]`) and the bar's
 * `<row> > td:first-child`.
 */
function matchesBar(el: Element, selector: string): boolean {
    // `:where(<selector>)`: the same reach at no weight.
    if (selector.startsWith(':where(') && selector.endsWith(')')) {
        return matchesBar(el, selector.slice(':where('.length, -1));
    }
    const child = ' > td:first-child';
    if (!selector.endsWith(child)) {
        return selector.includes(' > ') ? matches(el, selector) : matchesCompound(el, selector);
    }
    return (
        el.matches('td:first-child') &&
        el.parentElement !== null &&
        matchesCompound(el.parentElement, selector.slice(0, -child.length))
    );
}

/** The value the cascade gives `property` on `el`, with the rules in the given order. */
function resolve(el: Element, property: string, list: Rule[]): string | undefined {
    let best: { score: number; value: string } | undefined;
    for (const rule of list) {
        const value = rule.decls.get(property);
        if (value === undefined) continue;
        const scores = rule.selectors
            .filter((selector) => matchesBar(el, asAttributes(selector)))
            .map(specificity);
        if (scores.length === 0) continue;
        const score = Math.max(...scores);
        if (!best || score >= best.score) best = { score, value };
    }
    return best?.value;
}

const THEME = `@theme {
    --spacing: 0.25rem; --color-card: #fff; --color-muted: #eee; --color-primary: #00f;
}
@tailwind utilities;`;

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

/** The value of `property` on the `::after` of `el`, the rules in the given order. */
function resolveAfter(el: Element, property: string, list: Rule[]): string | undefined {
    const after = list
        .map((rule) => ({
            decls: rule.decls,
            selectors: rule.selectors
                .filter((selector) => selector.endsWith('::after'))
                .map((selector) => selector.slice(0, -'::after'.length)),
        }))
        .filter((rule) => rule.selectors.length > 0);
    return resolve(el, property, after);
}

/** Both orders: equal, and the expected value. */
function both(get: (list: Rule[]) => string | undefined, list: Rule[], expected: RegExp): void {
    const forward = get(list);
    const backward = get([...list].reverse());
    expect(forward, "in Tailwind's order").toMatch(expected);
    expect(backward, 'with the order reversed').toBe(forward);
}

const mounted: VueWrapper[] = [];

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

interface Job {
    id: number;
    bike: string;
}

const columns: DataTableColumn[] = [{ key: 'bike', label: 'Job' }];
const jobs: Job[] = [
    { id: 1048, bike: 'Wheel build, Ines' },
    { id: 1053, bike: 'Brake bleed, Pavel' },
];

function mountTable(props: Record<string, unknown>): void {
    mounted.push(
        mount(DataTable as never, {
            attachTo: document.body,
            props: {
                'aria-label': 'Jobs on the bench',
                columns,
                rows: jobs,
                rowKey: (row: Job) => row.id,
                sort: null,
                columnMenu: false,
                currentKey: 1053,
                selectedKeys: [1053],
                rowActivatable: true,
                rowActions: () => [{ label: 'Close the job', handler: () => undefined }],
                canDrop: () => true,
                ...props,
            } as never,
            slots: { 'cell:bike': ({ row }: { row: Job }) => row.bike } as never,
        }),
    );
}

const row = () => document.querySelector<HTMLElement>('tr[data-row-key="1053"]')!;

function rightClick(on: Element): void {
    on.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
    on.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
}

function dragenter(on: Element): void {
    const event = new Event('dragenter', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { types: [], dropEffect: 'move', effectAllowed: 'all', items: [], files: [] },
    });
    on.dispatchEvent(event);
}

interface Drawn {
    name: string;
    row: string;
    cell: string;
    pinned: string;
    drop: boolean;
}

/** The classes the table draws on the current row, its first cell and its pinned cell. */
async function drawnStates(flush: boolean): Promise<Drawn[]> {
    mountTable({ flush });
    await flushPromises();
    const take = (name: string, drop = false): Drawn => ({
        name,
        row: row().className,
        cell: row().querySelector('td')!.className,
        pinned: row().querySelector('[data-actions-cell]')!.className,
        drop,
    });
    const out = [take('chosen')];
    rightClick(row().querySelector('td:not([data-selection-cell])')!);
    await flushPromises();
    expect(row().hasAttribute('data-menu-open')).toBe(true);
    out.push(take('menu open'));
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await flushPromises();
    dragenter(row().querySelector('td:not([data-selection-cell])')!);
    await flushPromises();
    expect(row().hasAttribute('data-drop-target')).toBe(true);
    out.push(take('drop', true));
    return out;
}

interface State {
    selected?: boolean;
    menuOpen?: boolean;
    expanded?: boolean;
    hovered?: boolean;
    focused?: boolean;
    drop?: boolean;
}

const STATES: State[] = [
    {},
    { hovered: true },
    { selected: true },
    { menuOpen: true },
    { expanded: true },
    { selected: true, menuOpen: true, hovered: true, expanded: true, focused: true },
];

/** A current row carrying `state` as the table writes it, with the given classes. */
function scene(drawn: Drawn, state: State): { tr: Element; td: Element; pinned: Element } {
    const table = document.createElement('table');
    const tr = table
        .appendChild(document.createElement('tbody'))
        .appendChild(document.createElement('tr'));
    tr.className = drawn.row;
    tr.setAttribute('aria-current', 'true');
    if (state.selected) tr.setAttribute('data-state', 'selected');
    if (state.menuOpen) tr.setAttribute('data-menu-open', '');
    if (state.hovered) tr.setAttribute('data-hv', '');
    if (state.focused) tr.setAttribute('data-fv', '');
    if (drawn.drop || state.drop) tr.setAttribute('data-drop-target', '');
    const td = tr.appendChild(document.createElement('td'));
    td.className = drawn.cell;
    if (state.expanded) td.appendChild(document.createElement('button')).ariaExpanded = 'true';
    const pinned = tr.appendChild(document.createElement('td'));
    pinned.className = drawn.pinned;
    return { tr, td, pinned };
}

const MUTED = /^var\(--color-muted\)$/;
const DROP = /(#00f|var\(--color-primary\)) 10%/;
const PINNED_DROP = /var\(--primary\)_?\s*10%/;

describe("the current row's fill and bar, compiled", () => {
    it('holds the opaque --muted in every state, and gives it to the drop mark', async () => {
        for (const flush of [false, true]) {
            const drawn = await drawnStates(flush);
            const list = await compiled(drawn.flatMap((d) => [d.row, d.cell, d.pinned]));
            for (const each of drawn) {
                // A drop-marked row that holds an expanded control keeps `TableRow`'s half wash
                // (`has-aria-expanded:bg-muted/50`), which `ROW_DROP_MARK` does not restate: the
                // table's, before the current row and apart from it.
                for (const state of STATES.filter((s) => !(each.drop && s.expanded))) {
                    const { tr } = scene(each, state);
                    both((l) => resolve(tr, 'background-color', l), list, each.drop ? DROP : MUTED);
                }
            }
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        }
    });

    it('keeps the 3px --primary bar at the start in every state, the drop mark too', async () => {
        const drawn = await drawnStates(false);
        const list = await compiled(drawn.flatMap((d) => [d.row, d.cell]));
        for (const each of drawn) {
            for (const state of STATES) {
                const { td } = scene(each, state);
                both((l) => resolveAfter(td, 'border-inline-start-width', l), list, /^3px$/);
                both((l) => resolveAfter(td, 'border-color', l), list, /--color-primary/);
                both((l) => resolveAfter(td, 'position', l), list, /^absolute$/);
                both(
                    (l) => resolveAfter(td, 'inset-inline-start', l),
                    list,
                    state.focused ? /\* 0\.5\)$/ : /\* 0\)$/,
                );
                both(
                    (l) => resolveAfter(td, 'inset-block', l),
                    list,
                    state.focused ? /\* 0\.5\)$/ : /^0px$/,
                );
                both((l) => resolve(td, 'position', l), list, /^relative$/);
            }
        }
    });

    it("leaves a caller's own sticky first column sticky, the bar's containing block all the same", async () => {
        mountTable({
            flush: false,
            selectedKeys: undefined,
            columns: [{ ...columns[0]!, class: 'sticky start-0' }],
        });
        await flushPromises();
        const cell = row().querySelector('td')!;
        expect(cell.className).toContain('sticky');
        const list = await compiled([row().className, cell.className]);
        for (const state of STATES) {
            const { td } = scene(
                {
                    name: 'sticky',
                    row: row().className,
                    cell: cell.className,
                    pinned: '',
                    drop: false,
                },
                state,
            );
            both((l) => resolve(td, 'position', l), list, /^sticky$/);
            both((l) => resolveAfter(td, 'position', l), list, /^absolute$/);
        }
    });

    it("gives a flush table's pinned cell the row's fill, and the drop wash under the mark", async () => {
        const drawn = await drawnStates(true);
        const list = await compiled(drawn.flatMap((d) => [d.row, d.cell, d.pinned]));
        for (const each of drawn) {
            for (const state of STATES) {
                const { pinned } = scene(each, state);
                both(
                    (l) => resolve(pinned, 'background-color', l),
                    list,
                    each.drop ? PINNED_DROP : MUTED,
                );
            }
        }
    });
});
