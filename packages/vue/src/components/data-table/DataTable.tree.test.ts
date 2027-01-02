import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import type { DataTableColumn } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
});

interface Part {
    id: number;
    parent: number | null;
    name: string;
    stock: number;
}

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'stock', label: 'Stock', align: 'right' },
];

const parts: Part[] = [
    { id: 1, parent: null, name: 'Brakes', stock: 30 },
    { id: 2, parent: 1, name: 'Disc brakes', stock: 30 },
    { id: 3, parent: 2, name: 'Brake pads, resin', stock: 24 },
    { id: 4, parent: 2, name: 'Disc rotor, 160 mm', stock: 6 },
    { id: 5, parent: 1, name: 'Rim brakes', stock: 0 },
    { id: 6, parent: null, name: 'Drivetrain', stock: 41 },
];

const byId = new Map(parts.map((p) => [p.id, p]));
function pathOf(part: Part): string[] {
    const out: string[] = [];
    let at = part.parent === null ? undefined : byId.get(part.parent);
    while (at !== undefined) {
        out.unshift(at.name);
        at = at.parent === null ? undefined : byId.get(at.parent);
    }
    return out;
}

const cellSlots = {
    'cell:name': ({ row }: { row: Part }) => h('span', row.name),
    'cell:stock': ({ row }: { row: Part }) => h('span', String(row.stock)),
};

function mountTree(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(DataTable, {
        attachTo: document.body,
        props: {
            columns,
            rows: parts,
            rowKey: (row: unknown) => (row as Part).id,
            visibleKeys: ['name', 'stock'],
            sort: null,
            columnMenu: false,
            parentKey: (row: unknown) => (row as Part).parent,
            ...props,
        } as never,
        slots: { ...cellSlots, ...slots } as never,
    });
    mounted.push(wrapper);
    return wrapper;
}

const table = () => document.querySelector('table')!;
const bodyRows = () =>
    Array.from(document.querySelectorAll<HTMLTableRowElement>('tbody tr[data-row-key]'));
const row = (name: string) => bodyRows().find((tr) => tr.textContent?.includes(name))!;
const treeCell = (name: string) =>
    row(name).querySelector<HTMLElement>('[data-slot="data-table-tree-cell"]')!;
const caret = (name: string) => treeCell(name).querySelector<HTMLButtonElement>('button')!;
const names = () =>
    bodyRows().map(
        (tr) => tr.querySelector('[data-slot="data-table-tree-label"]')?.textContent ?? '',
    );
const key = (el: Element, k: string, init: KeyboardEventInit = {}) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...init }));

function emitted(wrapper: VueWrapper, name: string): unknown[][] {
    return (wrapper.emitted(name) ?? []) as unknown[][];
}

describe('DataTable without tree rows', () => {
    it('draws what it drew without the tree props', () => {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns: [
                    { key: 'name', label: 'Part', sortable: true },
                    { key: 'stock', label: 'Stock', align: 'right', truncate: true },
                ],
                rows: parts.slice(0, 2),
                rowKey: (r: unknown) => (r as Part).id,
                visibleKeys: ['name', 'stock'],
                sort: null,
                columnMenu: false,
                rowActivatable: true,
                selectedKeys: [2],
                expandedKeys: [1],
                rowActions: () => [{ label: 'Reorder', handler: () => undefined }],
            } as never,
            slots: {
                ...cellSlots,
                expanded: ({ row: r }: { row: Part }) => h('p', `Shelf of ${r.name}`),
                actions: () => h('button', { type: 'button' }, 'Edit'),
            } as never,
        });
        mounted.push(wrapper);
        const html = wrapper
            .html()
            .replace(/\s*<!--[^]*?-->/g, '')
            .replace(/v-\d+|reka-[\w-]+|«[^»]*»/g, 'ID');
        expect(html).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-3">
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1">
              <table data-slot="table" class="w-full caption-bottom text-[12.5px]">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase w-px [&amp;:has([role=checkbox])]:pr-1"><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-all" aria-label="Select all rows on this page" role="checkbox" type="button" aria-checked="mixed" aria-required="false" data-state="indeterminate"><span data-state="indeterminate" style="pointer-events: none;" data-slot="checkbox-indicator" class="text-primary-foreground"><svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12h12"></path></svg></span></button>
                    </th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 w-px"><span class="sr-only">Expand</span></th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 px-0" aria-sort="none"><button type="button" data-slot="data-table-sort" data-testid="sortable-head-button" class="hover:bg-muted/50 hover:text-foreground focus-visible:ring-ring flex h-8 w-full items-center gap-1 rounded-sm px-2.5 uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset justify-start"><span>Part</span><span data-testid="sortable-head-indicator" data-direction="none" aria-hidden="true" class="text-[8px] leading-none opacity-40">↕</span></button></th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right" style="width: 100%;">Stock</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 w-px" data-testid="data-table-actions-head"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid border-b-0 data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0" aria-haspopup="menu">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-1" aria-label="Select row" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked">
                      </button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px pr-0"><button type="button" aria-expanded="true" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" data-testid="data-table-expand-1" aria-controls="v_2d_0-panel-n-1" aria-label="Collapse"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform rotate-90"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right max-w-0"><span data-state="closed" data-grace-area-trigger="" data-slot="data-table-cell-text" class="block truncate rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>30</span></span>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right" data-actions-cell=""><button type="button">Edit</button><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="data-table-row-menu-1" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
                  </tr>
                  <tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors hover:bg-transparent" id="v_2d_0-panel-n-1" data-testid="data-table-expanded" data-row-key="1">
                    <td data-slot="table-cell" class="align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 bg-muted/40 p-0 pb-3" colspan="5">
                      <div data-slot="data-table-panel" class="sticky start-0 w-[var(--brix-table-visible-width,auto)]">
                        <p>Shelf of Brakes</p>
                      </div>
                    </td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-body-row="" data-row-key="2" data-state="selected" tabindex="-1" aria-haspopup="menu">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-2" aria-label="Select row" role="checkbox" type="button" aria-checked="true" aria-required="false" data-state="checked"><span data-state="checked" style="pointer-events: none;" data-slot="checkbox-indicator" class="text-primary-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 h-3.5 w-3.5"><path d="m5 12 5 5 9-10"></path></svg></span></button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px pr-0"><button type="button" aria-expanded="false" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" data-testid="data-table-expand-2" aria-label="Expand"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Disc brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right max-w-0"><span data-state="closed" data-grace-area-trigger="" data-slot="data-table-cell-text" class="block truncate rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>30</span></span>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right" data-actions-cell=""><button type="button">Edit</button><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="data-table-row-menu-2" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });
});

describe('DataTable tree rows', () => {
    it('is a treegrid whose rows say their level, place and state', () => {
        mountTree({ openKeys: [1] });
        expect(table().getAttribute('role')).toBe('treegrid');
        expect(names()).toEqual(['Brakes', 'Disc brakes', 'Rim brakes', 'Drivetrain']);
        const disc = row('Disc brakes');
        expect(disc.getAttribute('aria-level')).toBe('2');
        expect(disc.getAttribute('aria-expanded')).toBe('false');
        expect(disc.getAttribute('aria-posinset')).toBe('1');
        expect(disc.getAttribute('aria-setsize')).toBe('2');
        expect(row('Brakes').getAttribute('aria-expanded')).toBe('true');
        expect(row('Drivetrain').getAttribute('aria-level')).toBe('1');
        expect(row('Drivetrain').getAttribute('aria-posinset')).toBe('2');
        expect(row('Rim brakes').hasAttribute('aria-expanded')).toBe(false);
    });

    it('indents the first cell by 24px a level and bolds a row with children', () => {
        mountTree({ openKeys: [1, 2] });
        expect(treeCell('Brakes').style.paddingInlineStart).toBe('0px');
        expect(treeCell('Disc brakes').style.paddingInlineStart).toBe('24px');
        expect(treeCell('Brake pads, resin').style.paddingInlineStart).toBe('48px');
        const label = (n: string) =>
            treeCell(n).querySelector('[data-slot="data-table-tree-label"]')!;
        expect(label('Disc brakes').className).toContain('font-semibold');
        expect(label('Brake pads, resin').className).not.toContain('font-semibold');
        // Only the first drawn column carries the tree.
        expect(
            row('Disc brakes').querySelectorAll('[data-slot="data-table-tree-cell"]'),
        ).toHaveLength(1);
    });

    // Fails if: the caret leaves the accessibility tree or goes unnamed, so a touch, switch or
    // voice-control user has no control that opens a branch.
    it('draws the caret as a named control out of the tab order, and an empty room for a leaf', () => {
        mountTree({ openKeys: [1, 2], rowLabel: (r: unknown) => (r as Part).name });
        const c = caret('Disc brakes');
        expect(c.getAttribute('tabindex')).toBe('-1');
        expect(c.hasAttribute('aria-hidden')).toBe(false);
        expect(c.getAttribute('aria-label')).toBe('Collapse Disc brakes');
        // The row carries the state; a caret that also wrote it would wash the open row.
        expect(c.hasAttribute('aria-expanded')).toBe(false);
        expect(treeCell('Brake pads, resin').querySelector('button')).toBeNull();
        expect(
            treeCell('Brake pads, resin').querySelector('[data-slot="data-table-tree-leaf"]'),
        ).not.toBeNull();
    });

    it('toggles a row from its caret and never activates the row', async () => {
        const wrapper = mountTree({ openKeys: [1], rowActivatable: true });
        caret('Disc brakes').click();
        await flushPromises();
        expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
        caret('Brakes').click();
        await flushPromises();
        expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[]]);
        expect(wrapper.emitted('rowActivate')).toBeUndefined();
    });

    it('holds the open rows itself when openKeys is not bound', async () => {
        const wrapper = mountTree();
        expect(names()).toEqual(['Brakes', 'Drivetrain']);
        caret('Brakes').click();
        await flushPromises();
        expect(names()).toEqual(['Brakes', 'Disc brakes', 'Rim brakes', 'Drivetrain']);
        expect(emitted(wrapper, 'update:openKeys')).toEqual([[[1]]]);
    });

    it('opens, moves in, closes and moves out with the side arrows', async () => {
        const wrapper = mountTree({ openKeys: [1] });
        const disc = row('Disc brakes');
        disc.focus();
        key(disc, 'ArrowRight');
        await flushPromises();
        expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
        await wrapper.setProps({ openKeys: [1, 2] } as never);
        key(row('Disc brakes'), 'ArrowRight');
        await flushPromises();
        expect(document.activeElement).toBe(row('Brake pads, resin'));
        key(row('Brake pads, resin'), 'ArrowLeft');
        await flushPromises();
        expect(document.activeElement).toBe(row('Disc brakes'));
        key(row('Disc brakes'), 'ArrowLeft');
        await flushPromises();
        expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1]]);
        // A leaf at level 1 has nothing to do with either key.
        key(row('Drivetrain'), 'ArrowRight');
        key(row('Drivetrain'), 'ArrowLeft');
        expect(emitted(wrapper, 'update:openKeys')).toHaveLength(2);
        // Held with a modifier, the key is the browser's.
        key(row('Brakes'), 'ArrowLeft', { altKey: true });
        expect(emitted(wrapper, 'update:openKeys')).toHaveLength(2);
    });

    it('makes the rows one tab stop with the arrows, and Enter only with rowActivatable', async () => {
        const wrapper = mountTree({ openKeys: [1] });
        expect(bodyRows().map((tr) => tr.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
        ]);
        expect(row('Brakes').className).toContain('focus-visible:outline-solid');
        expect(row('Brakes').className).not.toContain('cursor-pointer');
        row('Brakes').focus();
        key(row('Brakes'), 'End');
        await flushPromises();
        expect(document.activeElement).toBe(row('Drivetrain'));
        key(row('Drivetrain'), 'Enter');
        expect(wrapper.emitted('rowActivate')).toBeUndefined();
        await wrapper.setProps({ rowActivatable: true } as never);
        key(row('Drivetrain'), 'Enter');
        expect(emitted(wrapper, 'rowActivate')).toHaveLength(1);
    });

    it('moves focus to the parent when a closing row takes the focused child away', async () => {
        const wrapper = mountTree({ openKeys: [1, 2] });
        row('Disc rotor, 160 mm').focus();
        await wrapper.setProps({ openKeys: [1] } as never);
        await flushPromises();
        await new Promise((r) => setTimeout(r, 0));
        expect(document.activeElement).toBe(row('Disc brakes'));
    });

    it('stops the indent at the limit and marks a deeper row', () => {
        const chain: Part[] = Array.from({ length: 7 }, (_, i) => ({
            id: 100 + i,
            parent: i === 0 ? null : 99 + i,
            name: `Level ${i + 1}`,
            stock: 1,
        }));
        mountTree({
            rows: chain,
            openKeys: chain.map((p) => p.id),
            rowPath: (r: unknown) => chain.slice(0, (r as Part).id - 100).map((p) => p.name),
        });
        expect(treeCell('Level 5').style.paddingInlineStart).toBe('96px');
        expect(treeCell('Level 5').querySelector('[data-slot="data-table-tree-deep"]')).toBeNull();
        const seventh = treeCell('Level 7');
        expect(seventh.style.paddingInlineStart).toBe('96px');
        const marker = seventh.querySelector<HTMLElement>('[data-slot="data-table-tree-deep"]')!;
        expect(marker.textContent).toBe('… / ');
        expect(marker.getAttribute('aria-hidden')).toBe('true');
        expect(marker.className).toContain('text-muted-foreground');
        expect(marker.getAttribute('title')).toBe(
            'Level 1 / Level 2 / Level 3 / Level 4 / Level 5 / Level 6',
        );
        expect(row('Level 7').getAttribute('aria-level')).toBe('7');
    });

    it('reads a limit below 1 as 1', () => {
        mountTree({ openKeys: [1, 2], treeIndentLimit: 0 });
        expect(treeCell('Brake pads, resin').style.paddingInlineStart).toBe('24px');
        expect(
            treeCell('Brake pads, resin').querySelector('[data-slot="data-table-tree-deep"]'),
        ).not.toBeNull();
    });

    it('draws a flat table with the path before the name', () => {
        mountTree({
            treeFlat: true,
            rowPath: pathOf,
            selectedKeys: [4],
            openKeys: [],
        });
        expect(table().hasAttribute('role')).toBe(false);
        expect(bodyRows()).toHaveLength(6);
        expect(document.querySelector('[data-slot="data-table-tree-cell"]')).toBeNull();
        expect(document.querySelectorAll('tbody button[tabindex="-1"]')).toHaveLength(0);
        const pads = row('Brake pads, resin');
        expect(pads.hasAttribute('aria-level')).toBe(false);
        expect(pads.hasAttribute('tabindex')).toBe(false);
        const path = pads.querySelector<HTMLElement>('[data-slot="data-table-tree-path"]')!;
        expect(path.textContent).toBe('Brakes / Disc brakes / ');
        expect(path.className).toContain('text-muted-foreground');
        // The drawn path is the cell's text, read when walking the cells, so the row does not
        // repeat it in a description.
        expect(pads.hasAttribute('aria-description')).toBe(false);
        const chosen = row('Disc rotor, 160 mm').querySelector<HTMLElement>(
            '[data-slot="data-table-tree-path"]',
        )!;
        expect(chosen.className).toContain('text-foreground');
        expect(chosen.className).not.toContain('text-muted-foreground');
        // A row at the root has no path to draw.
        expect(row('Drivetrain').querySelector('[data-slot="data-table-tree-path"]')).toBeNull();
        expect(row('Drivetrain').hasAttribute('aria-description')).toBe(false);
    });

    it('builds the tree within each group', () => {
        mountTree({
            openKeys: [1],
            groupKey: (r: unknown) => ((r as Part).id === 6 ? 'b' : 'a'),
        });
        expect(names()).toEqual(['Brakes', 'Disc brakes', 'Rim brakes', 'Drivetrain']);
        expect(row('Drivetrain').getAttribute('aria-posinset')).toBe('1');
        expect(row('Drivetrain').getAttribute('aria-setsize')).toBe('1');
    });

    it('picks one row at a time: a parent box does not pick its children', async () => {
        const wrapper = mountTree({ openKeys: [1], selectedKeys: [] });
        const box = row('Brakes').querySelector<HTMLElement>('[role="checkbox"]')!;
        box.click();
        await flushPromises();
        expect(emitted(wrapper, 'update:selectedKeys').at(-1)).toEqual([[1]]);
        // The header box works on the drawn rows: a closed parent's children are not among them.
        document.querySelector<HTMLElement>('[data-testid="data-table-select-all"]')!.click();
        await flushPromises();
        expect(emitted(wrapper, 'update:selectedKeys').at(-1)).toEqual([[1, 2, 5, 6]]);
    });

    it('takes the role off again when the tree goes', async () => {
        const wrapper = mountTree({ openKeys: [1] });
        await wrapper.setProps({ treeFlat: true } as never);
        expect(table().hasAttribute('role')).toBe(false);
    });

    it('turns its carets with the expand glyph the caller gives', () => {
        mountTree(
            { openKeys: [1] },
            { 'expand-icon': () => h('i', { 'data-testid': 'own-glyph' }) },
        );
        expect(caret('Brakes').querySelector('[data-testid="own-glyph"]')).not.toBeNull();
    });
});

// The flat table in the shapes the first pin does not reach, each generated at the stream's base
// (006bf3cc) before the tree existed and held since: grouping with a folded group, `flush` with a
// row menu and selection, a row link, the column menu, loading and empty.
describe('DataTable without tree rows, in its other shapes', () => {
    function pinOf(props: Record<string, unknown>, slots: Record<string, unknown> = {}) {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns,
                rows: parts.slice(0, 3),
                rowKey: (r: unknown) => (r as Part).id,
                visibleKeys: ['name', 'stock'],
                sort: null,
                columnMenu: false,
                ...props,
            } as never,
            slots: { ...cellSlots, ...slots } as never,
        });
        mounted.push(wrapper);
        return wrapper
            .html()
            .replace(/\s*<!--[^]*?-->/g, '')
            .replace(/v-\d+|reka-[\w-]+|«[^»]*»/g, 'ID');
    }

    it('draws a grouped table with a folded group as it did', () => {
        expect(
            pinOf(
                {
                    groupKey: (r: unknown) => ((r as Part).id === 1 ? 'top' : 'under'),
                    collapsedGroups: ['under'],
                },
                { group: ({ groupKey }: { groupKey: string }) => h('b', groupKey) },
            ),
        ).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-3">
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1">
              <table data-slot="table" class="w-full caption-bottom text-[12.5px]">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0">Part</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors bg-primary/5 hover:bg-primary/10 cursor-pointer" data-testid="data-table-group" data-group-key="top">
                    <td data-slot="table-cell" class="px-2.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 py-2" colspan="2">
                      <div class="flex items-center gap-2"><button type="button" aria-expanded="true" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" aria-label="Collapse group"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform rotate-90"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button><b>top</b></div>
                    </td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="1">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                  </tr>
                  <tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors bg-primary/5 hover:bg-primary/10 cursor-pointer" data-testid="data-table-group" data-group-key="under">
                    <td data-slot="table-cell" class="px-2.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 py-2" colspan="2">
                      <div class="flex items-center gap-2"><button type="button" aria-expanded="false" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" aria-label="Expand group"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button><b>under</b></div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });

    it('draws a flush table with a row menu and selection as it did', () => {
        expect(
            pinOf({
                flush: true,
                selectedKeys: [1],
                rowLabel: (r: unknown) => (r as Part).name,
                rowActions: () => [{ label: 'Reorder', handler: () => undefined }],
            }),
        ).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-0">
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1 border-t border-border">
              <table data-slot="table" class="w-full caption-bottom text-[12.5px] [&amp;_td:first-child]:pl-4 [&amp;_td:last-child]:pr-4 [&amp;_th:first-child]:pl-4 [&amp;_th:last-child]:pr-4">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors bg-muted/50 hover:bg-muted/50">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase w-px [&amp;:has([role=checkbox])]:pr-1"><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-all" aria-label="Select all rows on this page" role="checkbox" type="button" aria-checked="mixed" aria-required="false" data-state="indeterminate"><span data-state="indeterminate" style="pointer-events: none;" data-slot="checkbox-indicator" class="text-primary-foreground"><svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12h12"></path></svg></span></button>
                    </th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0">Part</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right">Stock</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 w-px sticky right-0 bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]" data-testid="data-table-actions-head"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 border-b transition-colors data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-row-key="1" data-state="selected">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-1" aria-label="Select Brakes" role="checkbox" type="button" aria-checked="true" aria-required="false" data-state="checked"><span data-state="checked" style="pointer-events: none;" data-slot="checkbox-indicator" class="text-primary-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 h-3.5 w-3.5"><path d="m5 12 5 5 9-10"></path></svg></span></button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right sticky right-0 bg-card [tr:hover&gt;&amp;]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] [tr[data-state=selected]&gt;&amp;]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]" data-actions-cell=""><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="data-table-row-menu-1" aria-label="Actions for Brakes" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 border-b transition-colors data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-row-key="2">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-2" aria-label="Select Disc brakes" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked">
                      </button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Disc brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right sticky right-0 bg-card [tr:hover&gt;&amp;]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] [tr[data-state=selected]&gt;&amp;]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]" data-actions-cell=""><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="data-table-row-menu-2" aria-label="Actions for Disc brakes" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 border-b transition-colors data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-row-key="3">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button data-slot="checkbox" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-3" aria-label="Select Brake pads, resin" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked">
                      </button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brake pads, resin</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>24</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right sticky right-0 bg-card [tr:hover&gt;&amp;]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] [tr[data-state=selected]&gt;&amp;]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]" data-actions-cell=""><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="row-actions-trigger" data-testid="data-table-row-menu-3" aria-label="Actions for Brake pads, resin" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });

    it('draws a table of row links as it did', () => {
        expect(
            pinOf({
                rowHref: (r: unknown) => `/parts/${(r as Part).id}`,
                rowActivatable: true,
            }),
        ).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-3">
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1">
              <table data-slot="table" class="w-full caption-bottom text-[12.5px]">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0">Part</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid" data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><a href="/parts/1" data-slot="data-table-row-link" class="rounded-[5px] no-underline underline-offset-[3px] hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>Brakes</span></a></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid" data-testid="data-table-row" data-body-row="" data-row-key="2" tabindex="-1">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><a href="/parts/2" data-slot="data-table-row-link" class="rounded-[5px] no-underline underline-offset-[3px] hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>Disc brakes</span></a></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid" data-testid="data-table-row" data-body-row="" data-row-key="3" tabindex="-1">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><a href="/parts/3" data-slot="data-table-row-link" class="rounded-[5px] no-underline underline-offset-[3px] hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>Brake pads, resin</span></a></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>24</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });

    it('draws the column menu as it did', () => {
        expect(pinOf({ columnMenu: true })).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-3">
            <div data-testid="data-table-toolbar" class="flex flex-wrap items-center gap-2 justify-end"><button id="ID" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-testid="column-menu-trigger" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3.5"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
                  <rect width="18" height="18" x="3" y="3" rx="2"></rect>
                  <path d="M9 3v18"></path>
                  <path d="M15 3v18"></path>
                </svg><span>Columns</span><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
                  <path d="m6 9 6 6 6-6"></path>
                </svg></button>
            </div>
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1">
              <table data-slot="table" class="w-full caption-bottom text-[12.5px]">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0">Part</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="1">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="2">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Disc brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>30</span></td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-row" data-row-key="3">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brake pads, resin</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right"><span>24</span></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });

    it('draws a loading table as it did', () => {
        expect(pinOf({ loading: true, rows: [] })).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-3">
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1">
              <table data-slot="table" aria-busy="true" class="w-full caption-bottom text-[12.5px]">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0">Part</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0 opacity-60 transition-opacity">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-loading">
                    <td data-slot="table-cell" class="[&amp;:has([role=checkbox])]:pr-0 text-foreground p-4 align-middle text-sm whitespace-nowrap" colspan="2">
                      <div data-slot="table-empty" data-state="loading" role="status" class="flex items-center justify-center gap-2 py-10 text-muted-foreground"><span aria-hidden="true" class="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"></span> Loading data…</div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });

    it('draws an empty table as it did', () => {
        expect(pinOf({ rows: [] })).toMatchInlineSnapshot(`
          "<div data-testid="data-table" class="flex flex-col gap-3">
            <div data-slot="table-container" class="relative -my-1 w-full overflow-x-auto py-1">
              <table data-slot="table" class="w-full caption-bottom text-[12.5px]">
                <thead data-slot="table-header" class="[&amp;_tr]:border-b">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors">
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0">Part</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right">Stock</th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-empty">
                    <td data-slot="table-cell" class="[&amp;:has([role=checkbox])]:pr-0 text-foreground p-4 align-middle text-sm whitespace-nowrap" colspan="2">
                      <div data-slot="table-empty" data-state="empty" role="status" class="flex items-center justify-center gap-2 py-10"><span class="text-muted-foreground">No entries</span></div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>"
        `);
    });
});

describe('DataTable tree rows: names, keys and the flat path', () => {
    // Fails if: the caret goes unnamed without `rowLabel`, or keeps its name when the row turns.
    it('names the caret Expand or Collapse, with the row when the table can name it', async () => {
        const wrapper = mountTree({ openKeys: [] });
        expect(caret('Brakes').getAttribute('aria-label')).toBe('Expand');
        await wrapper.setProps({
            openKeys: [1],
            rowLabel: (r: unknown) => (r as Part).name,
        } as never);
        expect(caret('Brakes').getAttribute('aria-label')).toBe('Collapse Brakes');
        expect(caret('Disc brakes').getAttribute('aria-label')).toBe('Expand Disc brakes');
    });

    // Fails if: a press on the caret leaves the focus on the caret instead of the row.
    it('keeps the focus on the row after a press on its caret', async () => {
        mountTree({ openKeys: [1] });
        caret('Disc brakes').click();
        await flushPromises();
        expect(document.activeElement).toBe(row('Disc brakes'));
    });

    // Fails if: a name given to the table stays on the outer box, where the treegrid is unnamed.
    it('puts the name a tree table is given on its treegrid', () => {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            attrs: { 'aria-label': 'Parts on the shelf' },
            props: {
                columns,
                rows: parts,
                rowKey: (r: unknown) => (r as Part).id,
                visibleKeys: ['name', 'stock'],
                sort: null,
                columnMenu: false,
                parentKey: (r: unknown) => (r as Part).parent,
            } as never,
            slots: cellSlots as never,
        });
        mounted.push(wrapper);
        expect(table().getAttribute('aria-label')).toBe('Parts on the shelf');
        expect(
            document.querySelector('[data-testid="data-table"]')!.hasAttribute('aria-label'),
        ).toBe(false);
    });

    it('puts aria-labelledby on the treegrid too, and on a flat table once it is no tree', async () => {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            attrs: { 'aria-labelledby': 'shelf-heading' },
            props: {
                columns,
                rows: parts,
                rowKey: (r: unknown) => (r as Part).id,
                visibleKeys: ['name', 'stock'],
                sort: null,
                columnMenu: false,
                parentKey: (r: unknown) => (r as Part).parent,
            } as never,
            slots: cellSlots as never,
        });
        mounted.push(wrapper);
        const root = () => document.querySelector('[data-testid="data-table"]')!;
        expect(table().getAttribute('aria-labelledby')).toBe('shelf-heading');
        expect(root().hasAttribute('aria-labelledby')).toBe(false);
        // A table that is not a tree is named on its table element too, never on its outer box.
        await wrapper.setProps({ parentKey: undefined } as never);
        expect(table().getAttribute('aria-labelledby')).toBe('shelf-heading');
        expect(root().hasAttribute('aria-labelledby')).toBe(false);
    });

    // Fails if: a tree table with no name says nothing in development.
    it('warns in development when a tree table has no name', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        try {
            mountTree();
            await flushPromises();
            expect(warn.mock.calls.some((c) => String(c[0]).includes('treegrid'))).toBe(true);
        } finally {
            warn.mockRestore();
        }
    });

    // Fails if: the warning repeats on every update, or the treegrid loses its role once the name
    // is rendered rather than written.
    it('warns exactly once without a name, and keeps a named treegrid named', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        try {
            const wrapper = mountTree();
            await flushPromises();
            await wrapper.setProps({ openKeys: [1] } as never);
            await flushPromises();
            const calls = warn.mock.calls.filter((c) => String(c[0]).includes('treegrid'));
            expect(calls).toHaveLength(1);
        } finally {
            warn.mockRestore();
        }
        const named = mount(DataTable, {
            attachTo: document.body,
            attrs: { 'aria-label': 'Parts on the shelf' },
            props: {
                columns,
                rows: parts,
                rowKey: (r: unknown) => (r as Part).id,
                visibleKeys: ['name', 'stock'],
                sort: null,
                columnMenu: false,
                parentKey: (r: unknown) => (r as Part).parent,
            } as never,
            slots: cellSlots as never,
        });
        mounted.push(named);
        await flushPromises();
        const grid = named.element.querySelector('table')!;
        expect(grid.getAttribute('role')).toBe('treegrid');
        expect(grid.getAttribute('aria-label')).toBe('Parts on the shelf');
    });

    // Fails if: the role is written round a skeleton or an empty row, which have no tree rows.
    it('is a treegrid only while it draws rows', async () => {
        const wrapper = mountTree({ loading: true, rows: [] });
        expect(table().hasAttribute('role')).toBe(false);
        await wrapper.setProps({ loading: false, rows: [] } as never);
        expect(table().hasAttribute('role')).toBe(false);
        await wrapper.setProps({ rows: parts } as never);
        expect(table().getAttribute('role')).toBe('treegrid');
    });

    // Fails if: a held ArrowRight opens a whole branch, one level per repeat.
    it('ignores a held side arrow for opening and closing, but moves on a held one', async () => {
        const wrapper = mountTree({ openKeys: [1] });
        key(row('Disc brakes'), 'ArrowRight', { repeat: true });
        key(row('Brakes'), 'ArrowLeft', { repeat: true });
        await flushPromises();
        expect(emitted(wrapper, 'update:openKeys')).toHaveLength(0);
        row('Disc brakes').focus();
        key(row('Disc brakes'), 'ArrowLeft', { repeat: true });
        await flushPromises();
        expect(document.activeElement).toBe(row('Brakes'));
    });

    // Fails if: a right-to-left page keeps the physical keys, so ArrowRight opens against the
    // reading direction.
    it('follows the reading direction: in a right-to-left page ArrowLeft opens', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const wrapper = mountTree({ openKeys: [1] });
            key(row('Disc brakes'), 'ArrowRight');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys')).toHaveLength(0);
            key(row('Disc brakes'), 'ArrowLeft');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
            key(row('Brakes'), 'ArrowRight');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[]]);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('keeps the physical keys in a left-to-right page', async () => {
        document.documentElement.setAttribute('dir', 'ltr');
        try {
            const wrapper = mountTree({ openKeys: [1] });
            key(row('Disc brakes'), 'ArrowLeft');
            await flushPromises();
            expect(document.activeElement).toBe(row('Brakes'));
            key(row('Disc brakes'), 'ArrowRight');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    // Fails if: the path is a sibling of the label that cannot shrink, so a long path paints over
    // the next cell; it is part of the label's own run of text and is cut with it.
    it('draws the flat path inside the label, in the cut text of a truncating column', () => {
        mountTree({ treeFlat: true, rowPath: pathOf });
        const pad = row('Brake pads, resin');
        const label = pad.querySelector('[data-slot="data-table-tree-label"]')!;
        const path = pad.querySelector('[data-slot="data-table-tree-path"]')!;
        expect(label.contains(path)).toBe(true);
        expect(label.firstElementChild).toBe(path);
        // The drawn path is ordinary cell text: a reader walking the cells reads it.
        expect(path.hasAttribute('aria-hidden')).toBe(false);
        expect(pad.hasAttribute('aria-description')).toBe(false);
        expect(path.className).not.toContain('shrink-0');
        expect(path.className).not.toContain('whitespace-pre');
        expect(label.textContent).toBe('Brakes / Disc brakes / Brake pads, resin');

        document.body.innerHTML = '';
        mountTree({
            treeFlat: true,
            rowPath: pathOf,
            columns: [{ key: 'name', label: 'Part', truncate: true }, columns[1]],
        });
        const cutRow = row('Brake pads, resin');
        const cutText = cutRow.querySelector('[data-slot="data-table-cell-text"]')!;
        expect(cutText.querySelector('[data-slot="data-table-tree-path"]')).not.toBeNull();
        expect(cutText.textContent).toBe('Brakes / Disc brakes / Brake pads, resin');
    });
});

// Wraps `getComputedStyle` so that `direction` answers `dir`, as a browser does; jsdom answers ''.
function stubDirection(dir: string) {
    const real = window.getComputedStyle.bind(window);
    return vi.spyOn(window, 'getComputedStyle').mockImplementation((el, pseudo) => {
        const style = real(el, pseudo);
        return new Proxy(style, {
            get(target, prop) {
                if (prop === 'direction') {
                    return dir;
                }
                const value = Reflect.get(target, prop) as unknown;
                return typeof value === 'function' ? value.bind(target) : value;
            },
        });
    });
}

describe('DataTable tree rows, second fix round', () => {
    // Fails if: the role is read from the rows drawn, so a tree whose groups are all folded is
    // a plain table in one package and a treegrid in the other.
    it('is a treegrid with every group folded, because the data is a tree', () => {
        mountTree({ groupKey: () => 'shelf', collapsedGroups: ['shelf'] });
        expect(bodyRows()).toHaveLength(0);
        expect(table().getAttribute('role')).toBe('treegrid');
    });

    // Fails if: tree mode starts describing its rows with the path.
    it('gives a tree row no description, with or without rowPath', () => {
        mountTree({ rowPath: pathOf, openKeys: [1, 2] });
        const pads = row('Brake pads, resin');
        expect(pads.getAttribute('aria-level')).toBe('3');
        expect(pads.hasAttribute('aria-description')).toBe(false);
        expect(pads.querySelector('[data-slot="data-table-tree-path"]')).toBeNull();
    });

    // Fails if: the computed direction is not read, so a right-to-left row styled in CSS keeps
    // the physical keys.
    it('reads a computed right-to-left direction', async () => {
        const spy = stubDirection('rtl');
        try {
            const wrapper = mountTree({ openKeys: [1] });
            key(row('Disc brakes'), 'ArrowLeft');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
        } finally {
            spy.mockRestore();
        }
    });

    // Fails if: an ancestor's `dir` attribute overrules a computed left-to-right direction.
    it('keeps a computed left-to-right direction under a right-to-left ancestor', async () => {
        const spy = stubDirection('ltr');
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const wrapper = mountTree({ openKeys: [1] });
            key(row('Disc brakes'), 'ArrowRight');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
        } finally {
            document.documentElement.removeAttribute('dir');
            spy.mockRestore();
        }
    });

    // Fails if: an empty computed direction (jsdom) is not answered by the nearest `dir`.
    it('falls back to the nearest dir attribute when the computed direction is empty', async () => {
        const spy = stubDirection('');
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const wrapper = mountTree({ openKeys: [1] });
            key(row('Disc brakes'), 'ArrowLeft');
            await flushPromises();
            expect(emitted(wrapper, 'update:openKeys').at(-1)).toEqual([[1, 2]]);
        } finally {
            document.documentElement.removeAttribute('dir');
            spy.mockRestore();
        }
    });
});

describe('DataTable tree rows that open per row', () => {
    // Fails if: a tree row the predicate refuses stops being a stop, or Enter opens it anyway.
    it('keeps every row a stop and opens only the rows the predicate allows', async () => {
        const wrapper = mountTree({
            openKeys: [1],
            rowActivatable: (r: unknown) => (r as Part).stock > 0,
        });
        expect(bodyRows().map((tr) => tr.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
        ]);
        expect(bodyRows().every((tr) => tr.hasAttribute('data-body-row'))).toBe(true);
        expect(row('Rim brakes').className).toContain('focus-visible:outline-solid');
        expect(row('Rim brakes').className).not.toContain('cursor-pointer');
        row('Rim brakes').focus();
        key(row('Rim brakes'), 'Enter');
        expect(wrapper.emitted('rowActivate')).toBeUndefined();
        key(row('Rim brakes'), 'ArrowDown');
        await flushPromises();
        expect(document.activeElement).toBe(row('Drivetrain'));
        key(row('Drivetrain'), 'Enter');
        expect(emitted(wrapper, 'rowActivate')).toEqual([[parts[5]]]);
    });
});
