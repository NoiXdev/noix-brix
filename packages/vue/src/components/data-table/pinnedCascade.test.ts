import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import {
    PINNED_CELL,
    PINNED_CELL_DROP_WASH,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_MENU_OPEN_WASH,
    PINNED_CELL_OPEN_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_START,
} from './pinned';

/*
 * A flush table's pinned actions cell takes its row's wash through rules that select the row:
 * under the pointer, chosen, with its menu open and drop-marked. Those are rules of equal reach on
 * one cell, and a test that reads class names passes whichever of them the browser applies. This
 * suite compiles `pinned.ts`'s strings with the workspace's Tailwind and resolves the cell's
 * background the way the cascade does (the matching rule of the highest specificity, a later one
 * breaking a tie), in Tailwind's order and in the reverse order: a winner that changes with the
 * order won by where Tailwind happened to emit it, and fails here. The model is the radio group's
 * suite.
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

/** The value the cascade gives `property` on `el`, with the rules in the given order. */
function resolve(el: Element, property: string, list: Rule[]): string | undefined {
    let best: { score: number; value: string } | undefined;
    for (const rule of list) {
        const value = rule.decls.get(property);
        if (value === undefined) continue;
        const scores = rule.selectors
            .filter((selector) => matches(el, asAttributes(selector)))
            .map(specificity);
        if (scores.length === 0) continue;
        const score = Math.max(...scores);
        if (!best || score >= best.score) best = { score, value };
    }
    return best?.value;
}

const THEME = `@theme {
    --color-card: #fff; --color-muted: #eee; --color-primary: #00f;
}
@tailwind utilities;`;

async function compiled(classes: string[]): Promise<Rule[]> {
    const compiler = await compile(THEME, { base: '/' });
    return rules(compiler.build(classes.flatMap((c) => c.split(/\s+/)).filter(Boolean)));
}

/** Every class a flush table with selection, row menus and drops gives a pinned body cell. */
const CELL = [
    PINNED_CELL,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_MENU_OPEN_WASH,
    PINNED_CELL_DROP_WASH,
    PINNED_CELL_OPEN_WASH,
].join(' ');
/** The same cell at the start edge. */
const START = CELL.replace(PINNED_CELL, PINNED_CELL_START);

interface State {
    drop?: boolean;
    selected?: boolean;
    menuOpen?: boolean;
    hovered?: boolean;
    /** A control in the row is open, as an expanded row's caret is. */
    opened?: boolean;
}

/** A row carrying `state` as the table writes it, and its pinned cell. */
function scene(state: State, classes = CELL): Element {
    const table = document.createElement('table');
    const row = table
        .appendChild(document.createElement('tbody'))
        .appendChild(document.createElement('tr'));
    if (state.drop) row.setAttribute('data-drop-target', '');
    if (state.selected) row.setAttribute('data-state', 'selected');
    if (state.menuOpen) row.setAttribute('data-menu-open', '');
    if (state.hovered) row.setAttribute('data-hv', '');
    const cell = row.appendChild(document.createElement('td'));
    cell.className = classes;
    if (state.opened) {
        cell.appendChild(document.createElement('button')).setAttribute('aria-expanded', 'true');
    }
    return cell;
}

const DROP = /var\(--primary\)_?\s*10%/;
const MUTED = /var\(--muted\)_?\s*50%/;

/** The background in both orders: equal, and the expected value. */
function expectBoth(list: Rule[], el: Element, expected: RegExp): void {
    const forward = resolve(el, 'background-color', list);
    const backward = resolve(el, 'background-color', [...list].reverse());
    expect(forward, "background-color in Tailwind's order").toMatch(expected);
    expect(backward, 'background-color with the order reversed').toBe(forward);
}

describe("the pinned cell's washes, compiled", () => {
    it('takes the drop wash over the chosen, the menu-open and the hover wash', async () => {
        const list = await compiled([CELL]);
        for (const state of [
            {},
            { selected: true },
            { menuOpen: true },
            { hovered: true },
            { selected: true, menuOpen: true, hovered: true },
        ]) {
            expectBoth(list, scene({ drop: true, ...state }), DROP);
        }
    });

    it('keeps the muted wash on a row that is not drop-marked', async () => {
        const list = await compiled([CELL]);
        for (const state of [{ selected: true }, { menuOpen: true }, { hovered: true }]) {
            expectBoth(list, scene(state), MUTED);
        }
        expectBoth(list, scene({}), /var\(--color-card\)/);
    });
    // Fails if: a start pin answers a state its row has with another ground than the end pin's, or
    // an expanded row's pins stay card-coloured beside its wash.
    it('gives a cell pinned at the start the same grounds, an open row included', async () => {
        const list = await compiled([START]);
        expectBoth(list, scene({}, START), /var\(--color-card\)/);
        for (const state of [{ selected: true }, { hovered: true }, { opened: true }]) {
            expectBoth(list, scene(state, START), MUTED);
            expectBoth(list, scene({ drop: true, ...state }, START), DROP);
        }
    });
});
