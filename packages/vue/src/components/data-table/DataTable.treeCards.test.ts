import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

// A tree's cards (issue #332's approved page, 1-A): `parentKey` with `cardsBelow`. The React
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
        listeners.forEach((fn) => fn());
        await flushPromises();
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

let mounted: VueWrapper | null = null;
const unmount = () => {
    mounted?.unmount();
    mounted = null;
};
afterEach(() => {
    unmount();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

/** The tree as cards; the open keys are the parent's, given back as they change. */
function draw(props: Record<string, unknown>, panel = false) {
    const resize = stubViewport();
    const text = (key: 'name' | 'stock' | 'shelf') => (cell: { row: Part }) =>
        h('span', String(cell.row[key]));
    const wrapper: VueWrapper = mount(DataTable, {
        attachTo: document.body,
        props: {
            'aria-label': 'Parts',
            columns,
            rows: parts,
            rowKey: (part: Part) => part.id,
            parentKey: (part: Part) => part.parent,
            rowPath: pathOf,
            rowLabel: (part: Part) => part.name,
            cardsBelow: QUERY,
            openKeys: [],
            'onUpdate:openKeys': (openKeys: unknown) => wrapper.setProps({ openKeys } as never),
            ...props,
        } as never,
        slots: {
            'cell:name': text('name'),
            'cell:stock': text('stock'),
            'cell:shelf': text('shelf'),
            ...(panel ? { expanded: text('name') } : {}),
        } as never,
    }) as unknown as VueWrapper;
    mounted = wrapper;
    return resize;
}
const settle = async () => {
    await nextTick();
    await flushPromises();
};
const press = async (el: Element) => {
    (el as HTMLElement).click();
    await settle();
};
const focus = async (id: string) => {
    card(id).focus();
    await settle();
};
const key = async (name: string) => {
    document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
    await settle();
};

describe('DataTable, a tree as cards', () => {
    it('draws every shown row as a card in the order of the tree, and warns of nothing', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        draw({ openKeys: ['brakes'] });
        expect(document.querySelector('table')).toBeNull();
        expect(keys()).toEqual(['brakes', 'disc', 'rim', 'drive']);
        expect(warn).not.toHaveBeenCalled();
    });

    it('is a named treegrid whose rows say their level, position and state', () => {
        draw({ openKeys: ALL });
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
        draw({ openKeys: ALL });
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
        draw({ openKeys: ALL, treeIndentLimit: 1 });
        expect(card('pads').style.marginInlineStart).toBe('16px');
        expect(path('pads')!.textContent).toBe('Brakes / Disc brakes');
        unmount();
        draw({ openKeys: ALL, rowPath: undefined });
        expect(path('four')).toBeNull();
    });

    it('turns the path to the foreground on a chosen card', () => {
        draw({ openKeys: ALL, selectedKeys: ['four'] });
        expect(path('four')!.className.split(' ')).toContain('text-foreground');
        expect(path('four')!.className).not.toContain('text-muted-foreground');
    });

    it('moves the content and not the card under flush, the panel still at its edges', () => {
        draw({ openKeys: ALL, flush: true, expandedKeys: ['disc', 'brakes'] }, true);
        expect(card('disc').style.marginInlineStart).toBe('');
        expect(cell('disc').style.paddingInlineStart).toBe('16px');
        expect(cell('brakes').style.paddingInlineStart).toBe('');
        const panel = card('disc').querySelector<HTMLElement>('[data-slot="data-table-panel"]')!;
        expect(cell('disc').contains(panel)).toBe(true);
        expect(panel.style.marginInlineStart.replace(/\s/g, '')).toBe('calc(-1rem-16px)');
        expect(panel.style.paddingInlineStart.replace(/\s/g, '')).toBe('calc(16px+1rem)');
    });

    it('folds and opens a branch from the caret, which is no tab stop, and keeps a leaf its place', async () => {
        draw({ openKeys: ['brakes'], rowActivatable: true });
        expect(caret('brakes')!.getAttribute('aria-label')).toBe('Collapse Brakes');
        expect(caret('brakes')!.tabIndex).toBe(-1);
        expect(caret('brakes')!.hasAttribute('aria-expanded')).toBe(false);
        expect(caret('rim')).toBeNull();
        expect(card('rim').querySelector('[data-slot="data-table-card-leaf"]')).not.toBeNull();
        await press(caret('brakes')!);
        expect(keys()).toEqual(['brakes', 'drive']);
        expect(held()).toBe('brakes');
        await press(caret('brakes')!);
        expect(keys()).toEqual(['brakes', 'disc', 'rim', 'drive']);
    });

    it('keeps the keys of the tree and its one tab stop', async () => {
        draw({ openKeys: [] });
        expect(cards().map((el) => el.tabIndex)).toEqual([0, -1]);
        await focus('brakes');
        await key('ArrowRight');
        expect(keys()).toEqual(['brakes', 'disc', 'rim', 'drive']);
        await key('ArrowRight');
        expect(held()).toBe('disc');
        await key('ArrowDown');
        expect(held()).toBe('rim');
        await key('ArrowLeft');
        expect(held()).toBe('brakes');
        await key('End');
        expect(held()).toBe('drive');
        expect(cards().filter((el) => el.tabIndex === 0)).toEqual([card('drive')]);
        await key('Home');
        await key('ArrowLeft');
        expect(keys()).toEqual(['brakes', 'drive']);
    });

    it('hands the focus of a card to the parent that folds over it', async () => {
        draw({ openKeys: ALL });
        await focus('pads');
        await mounted!.setProps({ openKeys: [] } as never);
        await settle();
        expect(keys()).toEqual(['brakes', 'drive']);
        expect(held()).toBe('brakes');
    });

    it('keeps the focus on the row across the breakpoint, both ways', async () => {
        const resize = draw({ openKeys: ALL });
        await focus('pads');
        await resize(false);
        expect(document.querySelector('table')!.getAttribute('role')).toBe('treegrid');
        expect(held()).toBe('pads');
        expect(document.activeElement!.tagName).toBe('TR');
        await resize(true);
        expect(held()).toBe('pads');
        expect(document.activeElement!.getAttribute('data-slot')).toBe('data-table-card');
    });

    it('leads the head line with the caret, or its place, before the panel caret and the box', () => {
        draw({ openKeys: ['brakes'], selectedKeys: [], expandedKeys: [] }, true);
        const head = (id: string) =>
            Array.from(card(id).querySelector('[data-slot="data-table-card-head"]')!.children).map(
                (el) => el.getAttribute('data-slot')!.replace('data-table-card-', ''),
            );
        expect(head('brakes')).toEqual(['caret', 'caret', 'select', 'title']);
        expect(head('rim')).toEqual(['leaf', 'caret', 'select', 'title']);
        expect(caret('brakes')!.tabIndex).toBe(-1);
    });

    it('chooses per card, and every drawn card from select all', async () => {
        const chosen = vi.fn();
        draw({ openKeys: ['brakes'], selectedKeys: [], 'onUpdate:selectedKeys': chosen });
        await press(card('brakes').querySelector('[data-testid="data-table-select-brakes"]')!);
        expect(chosen).toHaveBeenLastCalledWith(['brakes']);
        await press(document.querySelector('[data-testid="data-table-select-all"]')!);
        expect(chosen).toHaveBeenLastCalledWith(['brakes', 'disc', 'rim', 'drive']);
    });

    it('marks the current card and keeps its indent', () => {
        draw({ openKeys: ALL, currentKey: 'pads' });
        expect(card('pads').getAttribute('aria-current')).toBe('true');
        expect(card('pads').style.marginInlineStart).toBe('32px');
    });

    it('draws a group as a rowgroup with its band as a row', () => {
        draw({ openKeys: [], groupKey: (row: Part) => row.shelf.charAt(0) });
        const band = document.querySelector('[data-testid="data-table-group"]')!;
        expect(band.parentElement!.getAttribute('role')).toBe('rowgroup');
        expect(band.getAttribute('role')).toBe('row');
        expect(band.firstElementChild!.getAttribute('role')).toBe('gridcell');
        expect(list()!.querySelector('ul, li')).toBeNull();
        expect(keys()).toEqual(['brakes', 'drive']);
    });
});
