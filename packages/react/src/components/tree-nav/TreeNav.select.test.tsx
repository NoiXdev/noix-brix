import de from '@noix-dev/brix-core/catalogues/de.json';
import { useState, type ReactNode } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { navRowCurrentClass } from '../nav/navClasses';
import { NAV_COLLAPSED } from '../nav/navRegistry';
import { TreeNav, type TreeNavProps } from './TreeNav';
import type { TreeNavRow } from './types';

// The workshop's groups, a record to pick rather than a page to open.
const GROUPS: TreeNavRow[] = [
    { key: 'workshop', label: 'Workshop' },
    { key: 'bench', parentKey: 'workshop', label: 'Bench', count: 3 },
    { key: 'wheels', parentKey: 'bench', label: 'Wheels' },
    { key: 'counter', label: 'Counter', to: '/counter' },
    { key: 'stock', label: 'Stock room', disabled: true },
];

// jsdom has no navigation, and an anchor press it is left to follow prints an error.
const swallow = (event: Event) => event.preventDefault();
beforeEach(() => window.addEventListener('click', swallow));
afterEach(() => {
    cleanup();
    window.removeEventListener('click', swallow);
    document.body.innerHTML = '';
});

interface Options {
    props?: Partial<TreeNavProps>;
    selected?: string;
    labels?: Record<string, string>;
    wrap?: (node: ReactNode) => ReactNode;
}

function draw(options: Options = {}) {
    const state = {
        open: [] as string[],
        selected: options.selected,
        setOpen: (() => undefined) as (next: string[]) => void,
    };
    const calls: string[] = [];
    const onSelect = vi.fn((key: string) => calls.push(`select:${key}`));
    function Host() {
        const [open, setOpen] = useState<string[]>([]);
        const [selected, setSelected] = useState(options.selected);
        state.open = open;
        state.selected = selected;
        state.setOpen = setOpen;
        return (
            <TreeNav
                rows={GROUPS}
                aria-label="Groups"
                mode="select"
                {...options.props}
                open={open}
                onOpenChange={setOpen}
                selected={selected}
                onSelectedChange={(next) => {
                    calls.push(`model:${next}`);
                    setSelected(next);
                }}
                onSelect={onSelect}
            />
        );
    }
    const wrap = options.wrap ?? ((node: ReactNode) => node);
    render(
        <>
            {wrap(
                options.labels ? (
                    <UiLabelsProvider labels={options.labels}>
                        <Host />
                    </UiLabelsProvider>
                ) : (
                    <Host />
                ),
            )}
        </>,
    );
    return { state, onSelect, calls };
}

const tree = (): HTMLElement => document.querySelector<HTMLElement>('[data-slot="tree-nav"]')!;
const rows = (): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]'),
];
const row = (label: string): HTMLElement => {
    const found = rows().find(
        (el) => el.querySelector('[data-slot="tree-nav-label"]')?.textContent === label,
    );
    if (found === undefined) throw new Error(`no row named ${label}`);
    return found;
};
const toggle = (label: string): HTMLElement =>
    row(label).querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!;
const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
};
/** Every id a row's `aria-labelledby` names, each found exactly once in the document. */
const namedOnce = (el: HTMLElement): boolean =>
    (el.getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .every(
            (id) =>
                [...document.querySelectorAll('[id]')].filter((node) => node.id === id).length ===
                1,
        );
const click = (el: Element): void => {
    act(() => {
        el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    });
};

describe('TreeNav in mode="select"', () => {
    it('is a single-select tree: the selected row is aria-selected and no row is current', () => {
        draw({ selected: 'counter', props: { current: 'workshop' } });
        expect(tree().getAttribute('role')).toBe('tree');
        expect(tree().getAttribute('aria-multiselectable')).toBe('false');
        expect(row('Counter').getAttribute('aria-selected')).toBe('true');
        for (const label of ['Workshop', 'Stock room']) {
            expect(row(label).getAttribute('aria-selected')).toBe('false');
        }
        expect(document.querySelector('[aria-current]')).toBeNull();
    });

    it('does not read `current`: only the selected row has the look and the tab stop', () => {
        draw({ selected: 'counter', props: { current: 'workshop' } });
        const look = navRowCurrentClass.split(' ')[0]!;
        expect(row('Workshop').classList.contains(look)).toBe(false);
        expect(row('Counter').classList.contains(look)).toBe(true);
        expect(rows().filter((el) => el.getAttribute('tabindex') === '0')).toEqual([
            row('Counter'),
        ]);
    });

    it('draws no link: a row with `to` is a row that selects', () => {
        draw();
        expect(document.querySelector('a')).toBeNull();
        expect(row('Counter').tagName).toBe('DIV');
    });

    it('selects on a press: onSelectedChange, then onSelect', () => {
        const { state, calls } = draw();
        click(row('Counter'));
        expect(state.selected).toBe('counter');
        expect(calls).toEqual(['model:counter', 'select:counter']);
        expect(row('Counter').getAttribute('aria-selected')).toBe('true');
        expect(row('Counter').getAttribute('tabindex')).toBe('0');
    });

    it('selects on Enter, and never a disabled row', () => {
        const { state, onSelect } = draw();
        press(row('Workshop'), 'Enter');
        expect(state.selected).toBe('workshop');
        press(row('Stock room'), 'Enter');
        click(row('Stock room'));
        expect(state.selected).toBe('workshop');
        expect(onSelect.mock.calls).toEqual([['workshop']]);
    });

    it('selects on Space outside a type-ahead prefix, once however long it is held', () => {
        const { state, onSelect } = draw();
        const event = press(row('Workshop'), ' ');
        expect(event.defaultPrevented).toBe(true);
        expect(state.selected).toBe('workshop');
        press(row('Workshop'), ' ', { repeat: true });
        press(row('Stock room'), ' ');
        expect(onSelect.mock.calls).toEqual([['workshop']]);
    });

    it('keeps Space in a running type-ahead prefix: "Stock room" is found, not selected', () => {
        const { state } = draw();
        act(() => row('Workshop').focus());
        for (const key of ['s', 't', 'o', 'c', 'k', ' ']) press(document.activeElement!, key);
        expect(state.selected).toBeUndefined();
        expect(document.activeElement).toBe(row('Stock room'));
    });

    it('selects without a model of its own (defaultSelected)', () => {
        const onSelectedChange = vi.fn();
        render(
            <TreeNav
                rows={GROUPS}
                aria-label="Groups"
                mode="select"
                defaultSelected="workshop"
                onSelectedChange={onSelectedChange}
            />,
        );
        expect(row('Workshop').getAttribute('aria-selected')).toBe('true');
        click(row('Counter'));
        expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith('counter');
        expect(row('Counter').getAttribute('aria-selected')).toBe('true');
        expect(row('Workshop').getAttribute('aria-selected')).toBe('false');
    });

    it('keeps the tree view keys: ArrowRight opens and ArrowDown walks', () => {
        const { state } = draw({ selected: 'workshop' });
        act(() => row('Workshop').focus());
        press(row('Workshop'), 'ArrowRight');
        expect(state.open).toEqual(['workshop']);
        press(row('Workshop'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Bench'));
    });

    it('opens the folders that hold the selected row', () => {
        const { state } = draw({ selected: 'wheels' });
        expect(state.open).toEqual(expect.arrayContaining(['workshop', 'bench']));
        expect(row('Wheels').getAttribute('aria-selected')).toBe('true');
    });

    it('draws the selected row with the current row look', () => {
        draw({ selected: 'counter' });
        const selected = row('Counter').className;
        expect(selected).not.toBe(row('Workshop').className);
        cleanup();
        render(<TreeNav rows={GROUPS} aria-label="Groups" current="counter" />);
        expect(row('Counter').className).toBe(selected);
    });

    it('names a folder chevron as a button out of the tab order', () => {
        draw();
        const chevron = toggle('Workshop');
        expect(chevron.tagName).toBe('BUTTON');
        expect(chevron.getAttribute('type')).toBe('button');
        expect(chevron.getAttribute('tabindex')).toBe('-1');
        expect(chevron.hasAttribute('aria-hidden')).toBe(false);
        expect(screen.getByRole('button', { name: 'Expand Workshop' })).toBe(chevron);
        click(chevron);
        expect(screen.getByRole('button', { name: 'Collapse Workshop' })).toBe(toggle('Workshop'));
    });

    it('opens on a chevron press without selecting, and leaves the focus on the row', () => {
        const { state, onSelect } = draw();
        click(toggle('Workshop'));
        expect(state.open).toEqual(['workshop']);
        expect(state.selected).toBeUndefined();
        expect(onSelect).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(row('Workshop'));
        press(row('Workshop'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Bench'));
    });

    it('never lets the chevron keep the focus: focus arriving there goes to the row', () => {
        draw();
        act(() => toggle('Workshop').focus());
        expect(document.activeElement).toBe(row('Workshop'));
        press(row('Workshop'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Counter'));
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 });
        act(() => {
            toggle('Workshop').dispatchEvent(down);
        });
        expect(down.defaultPrevented).toBe(true);
    });

    it('gives the chevron a 24px hit area, in a navigation tree too', () => {
        draw();
        expect(toggle('Workshop').className).toContain('after:-inset-[4.5px]');
        cleanup();
        render(<TreeNav rows={GROUPS} aria-label="Groups" />);
        expect(toggle('Workshop').className).toContain('after:-inset-[4.5px]');
    });

    it('names a row by its label, its summed count and its end, each id once', () => {
        draw({
            props: { rowEnd: ({ row: r }) => (r.key === 'workshop' ? 'Open' : null) },
        });
        const workshop = row('Workshop');
        const name = screen.getByRole('treeitem', { name: /^Workshop \S.* Open$/ });
        expect(name).toBe(workshop);
        expect(workshop.getAttribute('aria-labelledby')!.split(' ')).toHaveLength(3);
        expect(name.textContent).toContain('3');
        for (const el of rows()) expect(namedOnce(el)).toBe(true);
    });

    it('keeps the ids of two trees on one page apart', () => {
        render(
            <>
                <TreeNav rows={GROUPS} mode="select" aria-label="Groups" />
                <TreeNav rows={GROUPS} mode="select" aria-label="More groups" />
            </>,
        );
        expect(rows()).toHaveLength(6);
        for (const el of rows()) expect(namedOnce(el)).toBe(true);
    });

    it('in the rail: rows stay aria-selected, no chevron, named by the rail name', () => {
        draw({
            selected: 'counter',
            props: { icon: () => <svg /> },
            wrap: (node) => <NAV_COLLAPSED value={true}>{node}</NAV_COLLAPSED>,
        });
        expect(document.querySelector('[data-slot="tree-nav-toggle"]')).toBeNull();
        const drawn = rows();
        expect(drawn.map((el) => el.getAttribute('aria-selected'))).toEqual([
            'false',
            'true',
            'false',
        ]);
        expect(drawn.every((el) => !el.hasAttribute('aria-labelledby'))).toBe(true);
        expect(screen.getByRole('treeitem', { name: 'Counter' })).toBe(drawn[1]);
    });

    it("keeps the chevron's name out of the row's", () => {
        const { state } = draw();
        act(() => state.setOpen(['workshop']));
        expect(screen.getByRole('treeitem', { name: 'Workshop' })).toBe(row('Workshop'));
        const bench = screen.getByRole('treeitem', { name: /^Bench \S/ });
        expect(bench).toBe(row('Bench'));
        expect(bench.getAttribute('aria-labelledby')).not.toBeNull();
    });

    it("takes the chevron's words from the label contract", () => {
        draw({ labels: de });
        expect(toggle('Workshop').getAttribute('aria-label')).toBe('Workshop aufklappen');
        cleanup();
        draw({ labels: { treeNavExpand: 'Show {name}' } });
        expect(toggle('Workshop').getAttribute('aria-label')).toBe('Show Workshop');
    });
});

describe('TreeNav without mode', () => {
    it('is unchanged: aria-current, no aria-selected, links, and a hidden chevron', () => {
        render(<TreeNav rows={GROUPS} aria-label="Groups" current="counter" />);
        expect(tree().hasAttribute('aria-multiselectable')).toBe(false);
        expect(document.querySelector('[aria-selected]')).toBeNull();
        expect(document.querySelector('[aria-labelledby]')).toBeNull();
        expect(row('Counter').getAttribute('aria-current')).toBe('page');
        expect(row('Counter').tagName).toBe('A');
        const chevron = toggle('Workshop');
        expect(chevron.tagName).toBe('SPAN');
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
        expect(chevron.hasAttribute('aria-label')).toBe(false);
        expect(chevron.hasAttribute('tabindex')).toBe(false);
    });

    it('does not read `selected`', () => {
        const onSelectedChange = vi.fn();
        render(
            <TreeNav
                rows={GROUPS}
                aria-label="Groups"
                selected="counter"
                onSelectedChange={onSelectedChange}
            />,
        );
        expect(document.querySelector('[aria-selected]')).toBeNull();
        click(row('Workshop'));
        expect(onSelectedChange).not.toHaveBeenCalled();
    });
});
