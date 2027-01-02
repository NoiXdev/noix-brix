import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DataTableColumn } from '@noix-dev/brix-core';
import { DataTable, type DataTableProps } from './DataTable';

// A tree's cards (issue #332's approved page, 1-A): `parentKey` with `cardsBelow`. The Vue
// package's suite of this name holds the same cases by name.

interface Part {
    id: string;
    parent: string | null;
    name: string;
    stock: number;
    shelf: string;
}

const parts: Part[] = [
    { id: 'brakes', parent: null, name: 'Brakes', stock: 30, shelf: 'B' },
    { id: 'disc', parent: 'brakes', name: 'Disc brakes', stock: 30, shelf: 'B2' },
    { id: 'pads', parent: 'disc', name: 'Brake pads', stock: 20, shelf: 'B2' },
    { id: 'sintered', parent: 'pads', name: 'Sintered', stock: 8, shelf: 'B2' },
    { id: 'four', parent: 'sintered', name: 'Four-piston fit', stock: 8, shelf: 'B2' },
    { id: 'rim', parent: 'brakes', name: 'Rim brakes', stock: 0, shelf: 'B3' },
    { id: 'drive', parent: null, name: 'Drivetrain', stock: 41, shelf: 'D' },
];
const ALL = ['brakes', 'disc', 'pads', 'sintered'];
const byId = new Map(parts.map((part) => [part.id, part]));
function pathOf(part: Part): string[] {
    const out: string[] = [];
    for (let at = byId.get(part.parent ?? ''); at; at = byId.get(at.parent ?? '')) {
        out.unshift(at.name);
    }
    return out;
}
const columns: DataTableColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'stock', label: 'Stock' },
    { key: 'shelf', label: 'Shelf' },
];

/** A viewport the case narrows and widens: the cards while narrow. */
function stubViewport() {
    let narrow = true;
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', (media: string) => ({
        get matches() {
            return narrow;
        },
        media,
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
    }));
    return async (next: boolean) => {
        narrow = next;
        await act(async () => listeners.forEach((fn) => fn()));
    };
}
const QUERY = '(max-width: 639px)';

const list = () => document.querySelector<HTMLElement>('[data-slot="data-table-cards"]');
const cards = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="data-table-card"]'));
const keys = () => cards().map((el) => el.getAttribute('data-row-key'));
const card = (id: string) =>
    document.querySelector<HTMLElement>(`[data-testid="data-table-row"][data-row-key="${id}"]`)!;
const caret = (id: string) =>
    card(id).querySelector<HTMLButtonElement>('[data-slot="data-table-card-caret"] > button');
const cell = (id: string) => card(id).firstElementChild as HTMLElement;
const path = (id: string) => card(id).querySelector('[data-slot="data-table-tree-path"]');
const held = () => document.activeElement?.getAttribute('data-row-key');

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

const tree = (props: Partial<DataTableProps<Part>>) => (
    <DataTable<Part>
        aria-label="Parts"
        columns={columns}
        rows={parts}
        rowKey={(part) => part.id}
        parentKey={(part) => part.parent}
        rowPath={pathOf}
        rowLabel={(part) => part.name}
        cardsBelow={QUERY}
        cells={{
            name: ({ row }) => row.name,
            stock: ({ row }) => row.stock,
            shelf: ({ row }) => row.shelf,
        }}
        {...props}
    />
);
function draw(props: Partial<DataTableProps<Part>>, panel = false) {
    const resize = stubViewport();
    render(tree(panel ? { ...props, expanded: ({ row }) => <p>{row.name}</p> } : props));
    return resize;
}
const focus = (id: string) => act(() => card(id).focus());
const key = (name: string) => fireEvent.keyDown(document.activeElement!, { key: name });

describe('DataTable, a tree as cards', () => {
    it('draws every shown row as a card in the order of the tree, and warns of nothing', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        draw({ defaultOpenKeys: ['brakes'] });
        expect(document.querySelector('table')).toBeNull();
        expect(keys()).toEqual(['brakes', 'disc', 'rim', 'drive']);
        expect(warn).not.toHaveBeenCalled();
    });

    it('is a named treegrid whose rows say their level, position and state', () => {
        draw({ defaultOpenKeys: ALL });
        expect(list()!.tagName).toBe('DIV');
        expect(list()!.getAttribute('role')).toBe('treegrid');
        expect(list()!.getAttribute('aria-label')).toBe('Parts');
        const says = (id: string) =>
            ['role', 'aria-level', 'aria-setsize', 'aria-posinset', 'aria-expanded'].map((name) =>
                card(id).getAttribute(name),
            );
        expect(says('brakes')).toEqual(['row', '1', '2', '1', 'true']);
        expect(says('rim')).toEqual(['row', '2', '2', '2', null]);
        expect(says('drive')).toEqual(['row', '1', '2', '2', null]);
        for (const el of cards()) {
            expect(el.children).toHaveLength(1);
            expect(el.firstElementChild!.getAttribute('role')).toBe('gridcell');
        }
    });

    it('warns once of a tree with no name while it draws cards', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        draw({ 'aria-label': undefined });
        expect(warn.mock.calls.filter(([m]) => String(m).includes('needs a name'))).toHaveLength(1);
    });

    it('steps 16px in per level, three steps at the most, then prints the path', () => {
        draw({ defaultOpenKeys: ALL });
        const steps = ['brakes', 'disc', 'pads', 'sintered', 'four'].map(
            (id) => card(id).style.marginInlineStart,
        );
        expect(steps).toEqual(['', '16px', '32px', '48px', '48px']);
        expect(path('sintered')).toBeNull();
        expect(path('four')!.textContent).toBe('Brakes / Disc brakes / Brake pads / Sintered');
        expect(path('four')!.querySelectorAll('wbr')).toHaveLength(3);
        expect(path('four')!.className).toContain('text-muted-foreground');
        expect(path('four')!.nextElementSibling!.getAttribute('data-slot')).toBe(
            'data-table-card-head',
        );
        expect(card('four').querySelector('[data-slot="data-table-card-title"]')!.textContent).toBe(
            'Four-piston fit',
        );
    });

    it('takes a smaller indent limit of the table, and draws no path without rowPath', () => {
        draw({ defaultOpenKeys: ALL, treeIndentLimit: 1 });
        expect(card('pads').style.marginInlineStart).toBe('16px');
        expect(path('pads')!.textContent).toBe('Brakes / Disc brakes');
        cleanup();
        draw({ defaultOpenKeys: ALL, rowPath: undefined });
        expect(path('four')).toBeNull();
    });

    it('turns the path to the foreground on a chosen card', () => {
        draw({ defaultOpenKeys: ALL, selectedKeys: ['four'] });
        expect(path('four')!.className.split(' ')).toContain('text-foreground');
        expect(path('four')!.className).not.toContain('text-muted-foreground');
    });

    it('moves the content and not the card under flush, the panel still at its edges', () => {
        draw({ defaultOpenKeys: ALL, flush: true, expandedKeys: ['disc', 'brakes'] }, true);
        expect(card('disc').style.marginInlineStart).toBe('');
        expect(cell('disc').style.paddingInlineStart).toBe('16px');
        expect(cell('brakes').style.paddingInlineStart).toBe('');
        const panel = card('disc').querySelector<HTMLElement>('[data-slot="data-table-panel"]')!;
        expect(cell('disc').contains(panel)).toBe(true);
        expect(panel.style.marginInlineStart.replace(/\s/g, '')).toBe('calc(-1rem-16px)');
        expect(panel.style.paddingInlineStart.replace(/\s/g, '')).toBe('calc(16px+1rem)');
    });

    it('folds and opens a branch from the caret, which is no tab stop, and keeps a leaf its place', () => {
        draw({ defaultOpenKeys: ['brakes'], rowActivatable: true });
        expect(caret('brakes')!.getAttribute('aria-label')).toBe('Collapse Brakes');
        expect(caret('brakes')!.tabIndex).toBe(-1);
        expect(caret('brakes')!.hasAttribute('aria-expanded')).toBe(false);
        expect(caret('rim')).toBeNull();
        expect(card('rim').querySelector('[data-slot="data-table-card-leaf"]')).not.toBeNull();
        fireEvent.click(caret('brakes')!);
        expect(keys()).toEqual(['brakes', 'drive']);
        expect(held()).toBe('brakes');
        fireEvent.click(caret('brakes')!);
        expect(keys()).toEqual(['brakes', 'disc', 'rim', 'drive']);
    });

    it('keeps the keys of the tree and its one tab stop', () => {
        draw({ defaultOpenKeys: [] });
        expect(cards().map((el) => el.tabIndex)).toEqual([0, -1]);
        focus('brakes');
        key('ArrowRight');
        expect(keys()).toEqual(['brakes', 'disc', 'rim', 'drive']);
        key('ArrowRight');
        expect(held()).toBe('disc');
        key('ArrowDown');
        expect(held()).toBe('rim');
        key('ArrowLeft');
        expect(held()).toBe('brakes');
        key('End');
        expect(held()).toBe('drive');
        expect(cards().filter((el) => el.tabIndex === 0)).toEqual([card('drive')]);
        key('Home');
        key('ArrowLeft');
        expect(keys()).toEqual(['brakes', 'drive']);
    });

    it('hands the focus of a card to the parent that folds over it', () => {
        stubViewport();
        const { rerender } = render(tree({ openKeys: ALL }));
        focus('pads');
        rerender(tree({ openKeys: [] }));
        expect(keys()).toEqual(['brakes', 'drive']);
        expect(held()).toBe('brakes');
    });

    it('keeps the focus on the row across the breakpoint, both ways', async () => {
        const resize = draw({ defaultOpenKeys: ALL });
        focus('pads');
        await resize(false);
        expect(document.querySelector('table')!.getAttribute('role')).toBe('treegrid');
        expect(held()).toBe('pads');
        expect(document.activeElement!.tagName).toBe('TR');
        await resize(true);
        expect(held()).toBe('pads');
        expect(document.activeElement!.getAttribute('data-slot')).toBe('data-table-card');
    });

    it('leads the head line with the caret, or its place, before the panel caret and the box', () => {
        draw({ defaultOpenKeys: ['brakes'], selectedKeys: [], expandedKeys: [] }, true);
        const head = (id: string) =>
            Array.from(card(id).querySelector('[data-slot="data-table-card-head"]')!.children).map(
                (el) => el.getAttribute('data-slot')!.replace('data-table-card-', ''),
            );
        expect(head('brakes')).toEqual(['caret', 'caret', 'select', 'title']);
        expect(head('rim')).toEqual(['leaf', 'caret', 'select', 'title']);
        expect(caret('brakes')!.tabIndex).toBe(-1);
    });

    it('chooses per card, and every drawn card from select all', () => {
        const chosen = vi.fn();
        draw({ defaultOpenKeys: ['brakes'], selectedKeys: [], onSelectedKeysChange: chosen });
        fireEvent.click(card('brakes').querySelector('[data-testid="data-table-select-brakes"]')!);
        expect(chosen).toHaveBeenLastCalledWith(['brakes']);
        fireEvent.click(document.querySelector('[data-testid="data-table-select-all"]')!);
        expect(chosen).toHaveBeenLastCalledWith(['brakes', 'disc', 'rim', 'drive']);
    });

    it('marks the current card and keeps its indent', () => {
        draw({ defaultOpenKeys: ALL, currentKey: 'pads' });
        expect(card('pads').getAttribute('aria-current')).toBe('true');
        expect(card('pads').style.marginInlineStart).toBe('32px');
    });

    it('draws a group as a rowgroup with its band as a row', () => {
        draw({ defaultOpenKeys: [], groupKey: (row: Part) => row.shelf.charAt(0) });
        const band = document.querySelector('[data-testid="data-table-group"]')!;
        expect(band.parentElement!.getAttribute('role')).toBe('rowgroup');
        expect(band.getAttribute('role')).toBe('row');
        expect(band.firstElementChild!.getAttribute('role')).toBe('gridcell');
        expect(list()!.querySelector('ul, li')).toBeNull();
        expect(keys()).toEqual(['brakes', 'drive']);
    });
});
