import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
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
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 w-px"><button class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-all" aria-label="Select all rows on this page" role="checkbox" type="button" aria-checked="mixed" aria-required="false" data-state="indeterminate"><span data-state="indeterminate" style="pointer-events: none;" class="text-primary-foreground"><svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="M6 12h12"></path></svg></span></button>
                    </th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 w-px"><span class="sr-only">Expand</span></th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 px-0" aria-sort="none"><button type="button" data-testid="sortable-head-button" class="hover:bg-muted/50 hover:text-foreground focus-visible:ring-ring flex h-8 w-full items-center gap-1 rounded-sm px-2.5 uppercase transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset justify-start"><span>Part</span><span data-testid="sortable-head-indicator" data-direction="none" aria-hidden="true" class="text-[8px] leading-none opacity-40">↕</span></button></th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 text-right" style="width: 100%;">Stock</th>
                    <th data-slot="table-head" class="text-muted-foreground h-8 px-2.5 text-left align-middle text-[10px] font-bold tracking-wide whitespace-nowrap uppercase [&amp;:has([role=checkbox])]:pr-0 w-px" data-testid="data-table-actions-head"><span class="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody data-slot="table-body" class="[&amp;_tr:last-child]:border-0">
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring border-b-0 data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-body-row="" data-row-key="1" tabindex="0">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-1" aria-label="Select row" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked">
                      </button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px pr-0"><button type="button" aria-expanded="true" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" data-testid="data-table-expand-1" aria-controls="v_2d_0-panel-n-1" aria-label="Collapse"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform rotate-90"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right max-w-0"><span data-state="closed" data-grace-area-trigger="" data-slot="data-table-cell-text" class="block truncate rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>30</span></span>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right" data-actions-cell=""><button type="button">Edit</button><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-testid="data-table-row-menu-1" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
                  </tr>
                  <tr data-slot="table-row" class="data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors hover:bg-transparent" id="v_2d_0-panel-n-1" data-testid="data-table-expanded" data-row-key="1">
                    <td data-slot="table-cell" class="align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 bg-muted/40 p-0 pb-3" colspan="5">
                      <p>Shelf of Brakes</p>
                    </td>
                  </tr>
                  <tr data-slot="table-row" class="hover:bg-muted/50 has-aria-expanded:bg-muted/50 border-b transition-colors cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[state=selected]:bg-muted/50" data-testid="data-table-row" data-body-row="" data-row-key="2" data-state="selected" tabindex="-1">
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px" data-selection-cell=""><button class="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50" data-testid="data-table-select-2" aria-label="Select row" role="checkbox" type="button" aria-checked="true" aria-required="false" data-state="checked"><span data-state="checked" style="pointer-events: none;" class="text-primary-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 h-3.5 w-3.5"><path d="m5 12 5 5 9-10"></path></svg></span></button>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 w-px pr-0"><button type="button" aria-expanded="false" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background inline-flex size-5 shrink-0 items-center justify-center rounded outline-none focus-visible:ring-2 focus-visible:ring-offset-2" data-testid="data-table-expand-2" aria-label="Expand"><span data-testid="expand-caret-glyph" class="inline-flex transition-transform"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" aria-hidden="true" stroke-width="2" xmlns="http://www.w3.org/2000/svg" stroke-linejoin="round" focusable="false" class="size-3.5"><path d="m9 18 6-6-6-6"></path></svg></span></button></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0"><span>Disc brakes</span></td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right max-w-0"><span data-state="closed" data-grace-area-trigger="" data-slot="data-table-cell-text" class="block truncate rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"><span>30</span></span>
                    </td>
                    <td data-slot="table-cell" class="px-2.5 py-1.5 align-middle whitespace-nowrap [&amp;:has([role=checkbox])]:pr-0 text-right" data-actions-cell=""><button type="button">Edit</button><span data-slot="row-actions" class="inline-flex"><button id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-testid="data-table-row-menu-2" aria-label="More actions" class="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2">⋮</button></span></td>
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

    it('draws the caret as a pointer target only, and an empty room for a leaf', () => {
        mountTree({ openKeys: [1, 2] });
        const c = caret('Disc brakes');
        expect(c.getAttribute('tabindex')).toBe('-1');
        expect(c.getAttribute('aria-hidden')).toBe('true');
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
        expect(row('Brakes').className).toContain('focus-visible:ring-inset');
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
        expect(pads.getAttribute('aria-description')).toBe('Brakes / Disc brakes');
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
