import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { type Component, defineComponent, h, ref } from 'vue';
import { DEFAULT_UI_LABELS, type DataTableColumn, type TableSort } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import DataTable from './DataTable.vue';
import { PINNED_CELL_HOVER_WASH, PINNED_CELL_SELECTED_WASH } from './pinned';
import RowActions from '../row-actions/RowActions.vue';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import SortableHead from './SortableHead.vue';
import { createLinkDoor } from '../../linkDoor';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    // A pointer press ends a key's hold on the next contextmenu (`holdKeyContextmenu`), which a
    // case that presses the ContextMenu key with no keyup would otherwise leave to the next case.
    document.dispatchEvent(new Event('pointerdown'));
    window.getSelection()?.removeAllRanges();
    document.body.innerHTML = '';
});

interface Row {
    id: number;
    name: string;
    city: string;
    note: string;
}

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'city', label: 'City' },
    { key: 'note', label: 'Note', defaultVisible: false },
];

const rows: Row[] = [
    { id: 1, name: 'Ada', city: 'Leeds', note: 'first note' },
    { id: 2, name: 'Bob', city: 'York', note: 'second note' },
];

const cellSlots = {
    'cell:name': ({ row }: { row: Row }) => h('strong', { 'data-testid': 'name-cell' }, row.name),
    'cell:city': ({ row }: { row: Row }) => h('span', { 'data-testid': 'city-cell' }, row.city),
    'cell:note': ({ row }: { row: Row }) => h('em', { 'data-testid': 'note-cell' }, row.note),
};

interface MountOptions {
    visibleKeys?: string[];
    sort?: TableSort;
    loading?: boolean;
    emptyText?: string;
    rows?: Row[];
    cols?: DataTableColumn[];
    withActions?: boolean;
    // Renders a caller-owned toolbar through the `toolbar` slot. `placeMenu: false` leaves the
    // ColumnMenu out of it on purpose.
    toolbar?: { placeMenu: boolean };
    rowActivatable?: boolean;
    withExpanded?: boolean;
    expandedKeys?: (string | number)[];
    flush?: boolean;
    loadingText?: string;
    // The `empty` slot's content.
    empty?: () => unknown;
}

function mountTable(options: MountOptions = {}) {
    const slots: Record<string, unknown> = { ...cellSlots };
    if (options.withActions) {
        slots.actions = ({ row }: { row: Row }) =>
            h('button', { type: 'button', 'data-testid': 'row-action' }, `Edit ${row.name}`);
    }
    if (options.withExpanded) {
        slots.expanded = ({ row }: { row: Row }) =>
            h('div', { 'data-testid': `panel-${row.id}` }, [
                h('button', { type: 'button', 'data-testid': `panel-link-${row.id}` }, row.note),
            ]);
    }
    if (options.empty) slots.empty = options.empty;
    if (options.toolbar) {
        const { placeMenu } = options.toolbar;
        slots.toolbar = ({ columnMenu }: { columnMenu: Component }) =>
            h('div', { 'data-testid': 'custom-toolbar' }, [
                h('input', { 'data-testid': 'custom-filter' }),
                placeMenu ? h(columnMenu) : null,
            ]);
    }
    const wrapper = mount(DataTable, {
        // The column menu's panel is portalled to <body>, so the table lives in the document.
        attachTo: document.body,
        props: {
            columns: options.cols ?? columns,
            rows: options.rows ?? rows,
            // `mount()` cannot carry the component's generic, so rows are `unknown` here.
            rowKey: (row: unknown) => (row as Row).id,
            visibleKeys: options.visibleKeys ?? ['name', 'city'],
            sort: options.sort ?? null,
            loading: options.loading,
            emptyText: options.emptyText,
            rowActivatable: options.rowActivatable,
            expandedKeys: options.expandedKeys,
            flush: options.flush,
            loadingText: options.loadingText,
        },
        slots: slots as never,
    });
    mounted.push(wrapper);
    return wrapper;
}

function headerLabels(wrapper: ReturnType<typeof mountTable>): string[] {
    // Strip the sort indicator glyph SortableHead appends to sortable labels.
    return wrapper.findAll('thead th').map((th) => th.text().replace(/[▲▼↕]/g, '').trim());
}

// The column menu's panel is portalled, so its parts are reached through the document.
const inDocument = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
async function pressElement(el: Element | null) {
    (el as HTMLElement).click();
    await flushPromises();
}

describe('DataTable', () => {
    it('renders headers and cells only for the visible columns, via the cell slots', () => {
        const wrapper = mountTable();

        expect(headerLabels(wrapper)).toEqual(expect.arrayContaining(['Name', 'City']));
        expect(headerLabels(wrapper)).toHaveLength(2);

        const bodyRows = wrapper.findAll('tbody tr');
        expect(bodyRows).toHaveLength(2);
        expect(bodyRows[0]!.findAll('td').map((td) => td.text())).toEqual(['Ada', 'Leeds']);
        expect(bodyRows[1]!.findAll('td').map((td) => td.text())).toEqual(['Bob', 'York']);
        // The cell body is the slot's own markup, not a generic text dump.
        expect(bodyRows[0]!.get('[data-testid="name-cell"]').element.tagName).toBe('STRONG');
    });

    it('hides a defaultVisible:false column that is not in visibleKeys', () => {
        const wrapper = mountTable({ visibleKeys: ['name', 'city'] });

        expect(wrapper.text()).not.toContain('Note');
        expect(wrapper.text()).not.toContain('first note');
        expect(wrapper.findAll('[data-testid="note-cell"]')).toHaveLength(0);
    });

    it('shows a hidden-by-default column once it is part of visibleKeys', () => {
        const wrapper = mountTable({ visibleKeys: ['name', 'city', 'note'] });

        expect(headerLabels(wrapper)).toHaveLength(3);
        expect(wrapper.findAll('[data-testid="note-cell"]').map((c) => c.text())).toEqual([
            'first note',
            'second note',
        ]);
    });

    it('renders visible columns in column-definition order, not visibleKeys order', () => {
        const wrapper = mountTable({ visibleKeys: ['city', 'name'] });

        expect(
            wrapper
                .findAll('tbody tr')[0]!
                .findAll('td')
                .map((td) => td.text()),
        ).toEqual(['Ada', 'Leeds']);
    });

    it('always renders an alwaysVisible column even when it is missing from visibleKeys', () => {
        const wrapper = mountTable({
            cols: [...columns, { key: 'pinned', label: 'Fix', alwaysVisible: true }],
            visibleKeys: ['name'],
        });

        expect(headerLabels(wrapper)).toEqual(expect.arrayContaining(['Name', 'Fix']));
        expect(headerLabels(wrapper)).not.toContain('City');
    });

    describe('sorting', () => {
        async function clickSortable(wrapper: ReturnType<typeof mountTable>) {
            await wrapper.get('[data-testid="sortable-head-button"]').trigger('click');
        }

        it('starts ascending when the column is not the active sort', async () => {
            const wrapper = mountTable({ sort: null });
            await clickSortable(wrapper);
            expect(wrapper.emitted('update:sort')).toEqual([
                [{ column: 'name', direction: 'asc' }],
            ]);
        });

        it('starts ascending when another column is the active sort', async () => {
            const wrapper = mountTable({ sort: { column: 'city', direction: 'desc' } });
            await clickSortable(wrapper);
            expect(wrapper.emitted('update:sort')).toEqual([
                [{ column: 'name', direction: 'asc' }],
            ]);
        });

        it('flips ascending to descending', async () => {
            const wrapper = mountTable({ sort: { column: 'name', direction: 'asc' } });
            await clickSortable(wrapper);
            expect(wrapper.emitted('update:sort')).toEqual([
                [{ column: 'name', direction: 'desc' }],
            ]);
        });

        it('clears the sort after descending', async () => {
            const wrapper = mountTable({ sort: { column: 'name', direction: 'desc' } });
            await clickSortable(wrapper);
            expect(wrapper.emitted('update:sort')).toEqual([[null]]);
        });

        it('reflects the current sort on the header and renders no button for unsortable columns', () => {
            const wrapper = mountTable({ sort: { column: 'name', direction: 'asc' } });
            expect(wrapper.findAll('[data-testid="sortable-head-button"]')).toHaveLength(1);
            const nameHead = wrapper.findAll('thead th').find((th) => th.text().includes('Name'));
            expect(nameHead!.attributes('aria-sort')).toBe('ascending');
        });

        it('emits the UI column key, not the API sortKey', async () => {
            const wrapper = mountTable({
                cols: [{ key: 'name', label: 'Name', sortable: true, sortKey: 'last_name' }],
                visibleKeys: ['name'],
            });
            await clickSortable(wrapper);
            expect(wrapper.emitted('update:sort')).toEqual([
                [{ column: 'name', direction: 'asc' }],
            ]);
        });

        it('passes a sort picked from a column menu on as it is', () => {
            const wrapper = mountTable({
                cols: [
                    {
                        key: 'name',
                        label: 'Name',
                        sortChoices: [{ column: 'city', label: 'City' }],
                    },
                    { key: 'city', label: 'City', sortable: true, defaultVisible: false },
                ],
                visibleKeys: ['name'],
            });
            wrapper
                .findComponent(SortableHead)
                .vm.$emit('choose', { column: 'city', direction: 'desc' });
            expect(wrapper.emitted('update:sort')).toEqual([
                [{ column: 'city', direction: 'desc' }],
            ]);
        });
    });

    describe('column menu', () => {
        async function openMenu(wrapper: ReturnType<typeof mountTable>) {
            await pressElement(wrapper.get('[data-testid="column-menu-trigger"]').element);
        }

        it('re-emits a toggle from the embedded ColumnMenu as update:visibleKeys', async () => {
            const wrapper = mountTable({ visibleKeys: ['name', 'city'] });
            await openMenu(wrapper);
            await pressElement(inDocument('column-menu-option-note'));

            expect(wrapper.emitted('update:visibleKeys')).toEqual([[['name', 'city', 'note']]]);
        });

        it('emits the default-visible set when the menu asks for a reset', async () => {
            const wrapper = mountTable({ visibleKeys: ['name', 'city', 'note'] });
            await openMenu(wrapper);
            await pressElement(inDocument('column-menu-reset'));

            expect(wrapper.emitted('update:visibleKeys')).toEqual([[['name', 'city']]]);
        });

        it('keeps alwaysVisible columns in the reset set, even when they are not default-visible', async () => {
            const wrapper = mountTable({
                cols: [
                    ...columns,
                    { key: 'pinned', label: 'Fix', alwaysVisible: true, defaultVisible: false },
                ],
                visibleKeys: ['name', 'city', 'note'],
            });
            await openMenu(wrapper);
            await pressElement(inDocument('column-menu-reset'));

            expect(wrapper.emitted('update:visibleKeys')).toEqual([[['name', 'city', 'pinned']]]);
        });
    });

    describe('toolbar', () => {
        const triggerSelector = '[data-testid="column-menu-trigger"]';

        it('renders the ColumnMenu in its own toolbar by default', () => {
            const wrapper = mountTable();

            expect(wrapper.find('[data-testid="custom-toolbar"]').exists()).toBe(false);
            expect(wrapper.findAll(triggerSelector)).toHaveLength(1);
            expect(
                wrapper.get('[data-testid="data-table-toolbar"]').find(triggerSelector).exists(),
            ).toBe(true);
        });

        it('renders the caller toolbar slot, with the ColumnMenu inline, instead of the default', () => {
            const wrapper = mountTable({ toolbar: { placeMenu: true } });

            const custom = wrapper.get('[data-testid="custom-toolbar"]');
            expect(custom.find('[data-testid="custom-filter"]').exists()).toBe(true);
            // The ColumnMenu sits in the caller's row, next to its filter, and is not duplicated.
            expect(custom.find(triggerSelector).exists()).toBe(true);
            expect(wrapper.findAll(triggerSelector)).toHaveLength(1);
            // The slot lives inside the table's toolbar region, above the table.
            expect(wrapper.get('[data-testid="data-table-toolbar"]').element).toBe(
                custom.element.parentElement,
            );
        });

        it('renders no ColumnMenu when the caller toolbar does not place it', () => {
            const wrapper = mountTable({ toolbar: { placeMenu: false } });

            expect(wrapper.find('[data-testid="custom-filter"]').exists()).toBe(true);
            expect(wrapper.find(triggerSelector).exists()).toBe(false);
        });

        it('wires the inline ColumnMenu to update:visibleKeys', async () => {
            const wrapper = mountTable({
                toolbar: { placeMenu: true },
                visibleKeys: ['name', 'city'],
            });
            await pressElement(wrapper.get(triggerSelector).element);
            await pressElement(inDocument('column-menu-option-note'));

            expect(wrapper.emitted('update:visibleKeys')).toEqual([[['name', 'city', 'note']]]);
        });

        it('resets to the default-visible set from the inline ColumnMenu', async () => {
            const wrapper = mountTable({
                toolbar: { placeMenu: true },
                cols: [
                    ...columns,
                    { key: 'pinned', label: 'Fix', alwaysVisible: true, defaultVisible: false },
                ],
                visibleKeys: ['name', 'city', 'note'],
            });
            await pressElement(wrapper.get(triggerSelector).element);
            await pressElement(inDocument('column-menu-reset'));

            expect(wrapper.emitted('update:visibleKeys')).toEqual([[['name', 'city', 'pinned']]]);
        });

        it.each([
            ['default', undefined],
            ['slot', { placeMenu: true }],
        ])(
            'keeps the ColumnMenu panel open when props change (%s toolbar)',
            async (_name, toolbar) => {
                const wrapper = mountTable({ toolbar, visibleKeys: ['name', 'city'] });
                await pressElement(wrapper.get(triggerSelector).element);
                expect(inDocument('column-menu-panel')).not.toBeNull();

                // A re-render of the table (new rows, new visible keys) must not remount the menu.
                await wrapper.setProps({ visibleKeys: ['name', 'city', 'note'], rows: [] });

                await flushPromises();

                expect(inDocument('column-menu-panel')).not.toBeNull();
                expect(inDocument('column-menu-option-note')!.getAttribute('data-state')).toBe(
                    'checked',
                );
            },
        );
    });

    /**
     * `flush`: the table runs to its container's edges. The toolbar keeps the container's
     * gutter, the rows and the pinned actions cell reach the edge, and the actions cell stays
     * put while wide columns scroll sideways.
     */
    describe('flush', () => {
        it('keeps the plain layout by default', () => {
            const wrapper = mountTable({ withActions: true });

            expect(wrapper.get('[data-testid="data-table-toolbar"]').classes()).not.toContain(
                'px-4',
            );
            expect(wrapper.get('[data-actions-cell]').classes()).not.toContain('sticky');
        });

        it('gives the toolbar the card gutter and puts a line above the table', () => {
            const wrapper = mountTable({ flush: true });

            expect(wrapper.get('[data-testid="data-table-toolbar"]').classes()).toContain('px-4');
            expect(wrapper.get('[data-slot="table-container"]').classes()).toContain('border-t');
            expect(wrapper.get('thead tr').classes()).toContain('bg-muted/50');
        });

        it('pins the row menu to the right edge while the columns scroll', () => {
            const wrapper = mountTable({ flush: true, withActions: true });

            expect(wrapper.get('[data-actions-cell]').classes()).toEqual(
                expect.arrayContaining(['sticky', 'right-0']),
            );
            expect(wrapper.get('[data-testid="data-table-actions-head"]').classes()).toEqual(
                expect.arrayContaining(['sticky', 'right-0']),
            );
        });
    });

    /**
     * `groupKey` folds runs of rows with the same key under one header row. The caller
     * orders the rows so a group is one run (the API sorts by the group first); the table
     * only draws what it is given.
     */
    describe('grouping', () => {
        const groupedRows: Row[] = [
            { id: 1, name: 'Ada', city: 'Leeds', note: 'a' },
            { id: 2, name: 'Bob', city: 'Leeds', note: 'b' },
            { id: 3, name: 'Cem', city: 'York', note: 'c' },
        ];

        function mountGrouped(collapsedGroups: (string | number)[] = []) {
            return mount(DataTable, {
                props: {
                    columns,
                    rows: groupedRows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name', 'city'],
                    sort: null,
                    groupKey: (row: unknown) => (row as Row).city,
                    collapsedGroups,
                },
                slots: {
                    ...cellSlots,
                    group: ({ rows: inGroup, groupKey }: { rows: Row[]; groupKey: string }) =>
                        h('span', { 'data-testid': `group-label-${groupKey}` }, [
                            `${groupKey} (${inGroup.length})`,
                            h('a', { href: '#', 'data-testid': `group-link-${groupKey}` }, 'go'),
                        ]),
                } as never,
            });
        }

        it('puts one header before each run of rows that share a key', () => {
            const wrapper = mountGrouped();
            const order = wrapper
                .findAll('tbody tr')
                .map(
                    (tr) =>
                        tr.attributes('data-group-key') ?? `row-${tr.attributes('data-row-key')}`,
                );

            expect(order).toEqual(['Leeds', 'row-1', 'row-2', 'York', 'row-3']);
            expect(wrapper.get('[data-testid="group-label-Leeds"]').text()).toContain('Leeds (2)');
        });

        it('asks to collapse a group when its header is clicked, and hides a collapsed one', async () => {
            const wrapper = mountGrouped();

            await wrapper.get('[data-group-key="Leeds"]').trigger('click');
            expect(wrapper.emitted('update:collapsedGroups')).toEqual([[['Leeds']]]);

            const collapsed = mountGrouped(['Leeds']);
            expect(collapsed.find('[data-row-key="1"]').exists()).toBe(false);
            expect(collapsed.find('[data-row-key="3"]').exists()).toBe(true);
            expect(
                collapsed.get('[data-group-key="Leeds"] button').attributes('aria-expanded'),
            ).toBe('false');
        });

        it('leaves a click on a link inside the header to the link', async () => {
            const wrapper = mountGrouped();

            await wrapper.get('[data-testid="group-link-Leeds"]').trigger('click');

            expect(wrapper.emitted('update:collapsedGroups')).toBeUndefined();
        });

        it('draws no headers without a groupKey', () => {
            const wrapper = mountTable();

            expect(wrapper.find('[data-group-key]').exists()).toBe(false);
        });
    });

    describe('actions column', () => {
        it('renders the actions slot in a trailing cell of every row', () => {
            const wrapper = mountTable({ withActions: true });

            const headers = wrapper.findAll('thead th');
            expect(headers).toHaveLength(3);
            // The trailing header has no sort button.
            expect(headers[2]!.find('[data-testid="sortable-head-button"]').exists()).toBe(false);

            const bodyRows = wrapper.findAll('tbody tr');
            for (const [index, row] of bodyRows.entries()) {
                const cells = row.findAll('td');
                expect(cells).toHaveLength(3);
                expect(cells[2]!.get('[data-testid="row-action"]').text()).toBe(
                    `Edit ${rows[index]!.name}`,
                );
            }
        });

        it('never lists the actions column in the ColumnMenu', async () => {
            const wrapper = mountTable({ withActions: true });
            await pressElement(wrapper.get('[data-testid="column-menu-trigger"]').element);

            const optionKeys = [
                ...document.querySelectorAll('[data-testid^="column-menu-option-"]'),
            ].map((el) => el.getAttribute('data-testid')!.replace('column-menu-option-', ''));
            expect(optionKeys).toEqual(['name', 'city', 'note']);
            expect(inDocument('column-menu-panel')!.textContent).not.toContain(
                DEFAULT_UI_LABELS.tableActions,
            );
        });

        it('renders no trailing column when the actions slot is not provided', () => {
            const wrapper = mountTable({ withActions: false });

            expect(wrapper.findAll('thead th')).toHaveLength(2);
            expect(wrapper.findAll('tbody tr')[0]!.findAll('td')).toHaveLength(2);
        });
    });

    describe('empty and loading states', () => {
        it('shows the empty text, spanning all visible columns, when there are no rows', () => {
            const wrapper = mountTable({ rows: [], emptyText: 'No bikes on the bench.' });

            const empty = wrapper.get('[data-testid="data-table-empty"]');
            expect(empty.text()).toBe('No bikes on the bench.');
            expect(empty.get('td').attributes('colspan')).toBe('2');
            expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(0);
        });

        // The empty row's markup before the `empty` slot existed, recorded before it was added:
        // a table that is given only `emptyText`, or nothing, draws it byte for byte.
        it('draws the empty row it drew before the slot, with emptyText and without', () => {
            expect(
                mountTable({ rows: [], emptyText: 'No bikes on the bench.' })
                    .get('[data-testid="data-table-empty"]')
                    .html(),
            ).toMatchInlineSnapshot(`
              "<tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-empty">
                <td data-slot="table-cell" class="[&amp;:has([role=checkbox])]:pr-0 text-foreground p-4 align-middle text-sm whitespace-nowrap" colspan="2">
                  <div data-slot="table-empty" data-state="empty" role="status" class="flex items-center justify-center gap-2 py-10"><span class="text-muted-foreground">No bikes on the bench.</span></div>
                </td>
              </tr>"
            `);
            expect(mountTable({ rows: [] }).get('[data-testid="data-table-empty"]').html())
                .toMatchInlineSnapshot(`
              "<tr data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors" data-testid="data-table-empty">
                <td data-slot="table-cell" class="[&amp;:has([role=checkbox])]:pr-0 text-foreground p-4 align-middle text-sm whitespace-nowrap" colspan="2">
                  <div data-slot="table-empty" data-state="empty" role="status" class="flex items-center justify-center gap-2 py-10"><span class="text-muted-foreground">No entries</span></div>
                </td>
              </tr>"
            `);
        });

        describe('the empty slot', () => {
            const emptyBlock = () =>
                h('div', { 'data-testid': 'workshop-empty' }, [
                    h('h3', 'No jobs match'),
                    h('button', { type: 'button', 'data-testid': 'reset' }, 'Reset filters'),
                ]);

            it('draws its content inside the empty row, in place of the text', () => {
                const wrapper = mountTable({ rows: [], emptyText: 'Unused', empty: emptyBlock });
                const empty = wrapper.get('[data-testid="data-table-empty"]');
                expect(empty.element.tagName).toBe('TR');
                expect(empty.get('td').attributes('colspan')).toBe('2');
                const status = empty.get('[data-slot="table-empty"]');
                expect(status.attributes('role')).toBe('status');
                expect(status.find('[data-testid="workshop-empty"]').exists()).toBe(true);
                expect(empty.text()).not.toContain('Unused');
                expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(0);
            });

            it('falls back to the text when it holds nothing', () => {
                const wrapper = mountTable({ rows: [], emptyText: 'No bikes', empty: () => [] });
                const empty = wrapper.get('[data-testid="data-table-empty"]');
                expect(empty.text()).toBe('No bikes');
                expect(empty.get('td').classes()).toContain('whitespace-nowrap');
            });

            it('lets its content wrap, where the text stays on one line', () => {
                const cell = mountTable({ rows: [], empty: emptyBlock }).get(
                    '[data-testid="data-table-empty"] td',
                );
                expect(cell.classes()).toContain('whitespace-normal');
                expect(cell.classes()).not.toContain('whitespace-nowrap');
            });

            it('keeps a press inside it to its own control', async () => {
                const wrapper = mountTable({ rows: [], rowActivatable: true, empty: emptyBlock });
                await wrapper.get('[data-testid="reset"]').trigger('click');
                expect(wrapper.emitted('rowActivate')).toBeUndefined();
            });

            it('gives way to the first-load row while loading, and is drawn with no column left', () => {
                const loading = mountTable({ rows: [], loading: true, empty: emptyBlock });
                expect(loading.find('[data-testid="workshop-empty"]').exists()).toBe(false);
                const hidden = mountTable({ visibleKeys: ['gone'], empty: emptyBlock });
                expect(hidden.find('[data-testid="workshop-empty"]').exists()).toBe(true);
            });

            it('is not drawn while there are rows', () => {
                const wrapper = mountTable({ empty: emptyBlock });
                expect(wrapper.find('[data-testid="workshop-empty"]').exists()).toBe(false);
            });
        });

        it('includes the actions column in the empty-state colspan', () => {
            const wrapper = mountTable({ rows: [], withActions: true });

            expect(wrapper.get('[data-testid="data-table-empty"] td').attributes('colspan')).toBe(
                '3',
            );
        });

        it('says what the contract says when no emptyText is given', () => {
            const wrapper = mountTable({ rows: [] });
            expect(wrapper.get('[data-testid="data-table-empty"]').text()).toBe(
                DEFAULT_UI_LABELS.tableEmpty,
            );
        });

        it('takes the empty text from the contract in force, and a prop still beats it', () => {
            const Host = defineComponent({
                props: { emptyText: { type: String, default: undefined } },
                setup(props) {
                    provideUiLabels({ tableEmpty: 'Nothing on the bench' });
                    return () =>
                        h(DataTable as Component, {
                            columns,
                            rows: [],
                            rowKey: (row: unknown) => (row as Row).id,
                            visibleKeys: ['name'],
                            sort: null,
                            emptyText: props.emptyText,
                        });
                },
            });
            expect(mount(Host).get('[data-testid="data-table-empty"]').text()).toBe(
                'Nothing on the bench',
            );
            expect(
                mount(Host, { props: { emptyText: 'Try another filter' } })
                    .get('[data-testid="data-table-empty"]')
                    .text(),
            ).toBe('Try another filter');
        });

        // The column menu never lets the last column go, but `visibleKeys` is the caller's
        // (a stale stored preference can name nothing that exists), and a table that draws
        // rows of no cells has collapsed to nothing with no way to say why.
        describe('with every column hidden', () => {
            const hidden = { visibleKeys: [] as string[] };

            it('still renders, and says it is empty instead of drawing cell-less rows', () => {
                const wrapper = mountTable(hidden);

                expect(wrapper.get('[data-testid="data-table-empty"]').text()).toBe(
                    DEFAULT_UI_LABELS.tableEmpty,
                );
                expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(0);
                expect(wrapper.find('table').exists()).toBe(true);
                expect(
                    wrapper.get('[data-testid="data-table-empty"] td').attributes('colspan'),
                ).toBe('1');
            });

            it('spans the leading caret and the trailing actions that are still drawn', () => {
                const wrapper = mountTable({ ...hidden, withActions: true, withExpanded: true });

                expect(
                    wrapper.get('[data-testid="data-table-empty"] td').attributes('colspan'),
                ).toBe('2');
                expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(0);
            });

            it('keeps the column menu, so the columns can be brought back', async () => {
                const wrapper = mountTable(hidden);
                await pressElement(wrapper.get('[data-testid="column-menu-trigger"]').element);
                await pressElement(inDocument('column-menu-option-name'));

                expect(wrapper.emitted('update:visibleKeys')).toEqual([[['name']]]);
            });

            it('keeps an always-visible column, so the table is not empty then', () => {
                const wrapper = mountTable({
                    ...hidden,
                    cols: [...columns, { key: 'pinned', label: 'Fix', alwaysVisible: true }],
                });

                expect(wrapper.find('[data-testid="data-table-empty"]').exists()).toBe(false);
                expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(2);
            });

            it('still says the table is loading on a first load', () => {
                const wrapper = mountTable({ ...hidden, rows: [], loading: true });

                expect(wrapper.find('[data-testid="data-table-empty"]').exists()).toBe(false);
                expect(wrapper.get('[data-testid="data-table-loading"]').text()).toContain(
                    DEFAULT_UI_LABELS.tableLoading,
                );
            });

            it('draws no group headers over rows it does not draw', () => {
                const wrapper = mount(DataTable, {
                    props: {
                        columns,
                        rows,
                        rowKey: (row: unknown) => (row as Row).id,
                        visibleKeys: [],
                        sort: null,
                        groupKey: (row: unknown) => (row as Row).city,
                    },
                });
                expect(wrapper.find('[data-group-key]').exists()).toBe(false);
                expect(wrapper.find('[data-testid="data-table-empty"]').exists()).toBe(true);
            });
        });

        it('does not show the empty state while rows are present', () => {
            const wrapper = mountTable();

            expect(wrapper.find('[data-testid="data-table-empty"]').exists()).toBe(false);
        });

        it("shows the spinner and the contract's loading text on first load", () => {
            const wrapper = mountTable({ rows: [], loading: true, emptyText: 'Nothing here' });

            expect(wrapper.find('[data-testid="data-table-empty"]').exists()).toBe(false);
            const loading = wrapper.get('[data-testid="data-table-loading"]');
            const status = loading.get('[data-slot="table-empty"]');
            expect(status.attributes('role')).toBe('status');
            expect(status.attributes('data-state')).toBe('loading');
            expect(loading.text()).toContain(DEFAULT_UI_LABELS.tableLoading);
            expect(loading.find('[aria-hidden="true"]').exists()).toBe(true);
            expect(loading.get('td').attributes('colspan')).toBe('2');
            expect(wrapper.find('[data-testid="data-table-progress"]').exists()).toBe(false);
            expect(wrapper.text()).not.toContain('Nothing here');
        });

        it('shows the progress bar and keeps rows on reload', () => {
            const wrapper = mountTable({ loading: true, withActions: true });

            expect(wrapper.findAll('[data-testid="data-table-row"]')).toHaveLength(2);
            expect(wrapper.find('[data-testid="data-table-loading"]').exists()).toBe(false);
            expect(wrapper.get('table').attributes('aria-busy')).toBe('true');

            const progress = wrapper.get('[data-testid="data-table-progress"]');
            expect(progress.attributes('role')).toBe('progressbar');
            expect(progress.attributes('aria-label')).toBe(DEFAULT_UI_LABELS.tableLoading);
            // Directly under the header row, spanning every column.
            const cell = progress.element.closest('td');
            expect(cell?.getAttribute('colspan')).toBe('3');
            expect(cell?.closest('thead')).not.toBeNull();
        });

        it('shows neither when not loading', () => {
            const wrapper = mountTable();

            expect(wrapper.find('[data-testid="data-table-loading"]').exists()).toBe(false);
            expect(wrapper.find('[data-testid="data-table-progress"]').exists()).toBe(false);
        });

        it('uses a provided label', () => {
            const Host = defineComponent({
                props: { withRows: { type: Boolean, default: false } },
                setup(props) {
                    provideUiLabels({ tableLoading: 'Loading…' });
                    return () =>
                        h(DataTable as Component, {
                            columns,
                            rows: props.withRows ? rows : [],
                            rowKey: (row: unknown) => (row as Row).id,
                            visibleKeys: ['name'],
                            sort: null,
                            loading: true,
                        });
                },
            });
            const first = mount(Host);
            expect(first.get('[data-testid="data-table-loading"]').text()).toContain('Loading…');

            const reload = mount(Host, { props: { withRows: true } });
            expect(reload.get('[data-testid="data-table-progress"]').attributes('aria-label')).toBe(
                'Loading…',
            );
        });

        it('loadingText prop wins', () => {
            const first = mountTable({ rows: [], loading: true, loadingText: 'Please wait' });
            expect(first.get('[data-testid="data-table-loading"]').text()).toContain('Please wait');

            const reload = mountTable({ loading: true, loadingText: 'Please wait' });
            expect(reload.get('[data-testid="data-table-progress"]').attributes('aria-label')).toBe(
                'Please wait',
            );
        });

        it('is not busy when idle', () => {
            const wrapper = mountTable();

            expect(wrapper.get('table').attributes('aria-busy')).toBeUndefined();
        });
    });

    describe('row activation', () => {
        it('emits rowActivate with the row when a data cell is clicked', async () => {
            const wrapper = mountTable({ rowActivatable: true });
            await wrapper.get('[data-testid="name-cell"]').trigger('click');
            expect(wrapper.emitted('rowActivate')).toEqual([[rows[0]]]);
        });

        it('does not emit when the press ends a text selection inside the row', async () => {
            const wrapper = mountTable({ rowActivatable: true });
            const cell = wrapper.get('[data-testid="name-cell"]');
            window.getSelection()!.selectAllChildren(cell.element);
            expect(window.getSelection()!.toString()).toBe('Ada');
            await cell.trigger('click');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();

            window.getSelection()!.removeAllRanges();
            await cell.trigger('click');
            expect(wrapper.emitted('rowActivate')).toEqual([[rows[0]]]);
        });

        it('marks activatable rows with a pointer cursor', () => {
            const wrapper = mountTable({ rowActivatable: true });
            expect(wrapper.get('[data-testid="data-table-row"]').classes()).toContain(
                'cursor-pointer',
            );
        });

        it('does not emit or show a pointer cursor when rowActivatable is off (default)', async () => {
            const wrapper = mountTable();
            await wrapper.get('[data-testid="name-cell"]').trigger('click');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
            expect(wrapper.get('[data-testid="data-table-row"]').classes()).not.toContain(
                'cursor-pointer',
            );
        });

        it('ignores clicks on the actions cell and its controls', async () => {
            const wrapper = mountTable({ rowActivatable: true, withActions: true });
            // The kebab/edit control inside the actions cell keeps its own behaviour.
            await wrapper.get('[data-testid="row-action"]').trigger('click');
            // The empty part of the actions cell does not open the row either.
            await wrapper.get('td[data-actions-cell]').trigger('click');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        it('ignores a click on a link inside a data cell so the link navigates instead', async () => {
            const wrapper = mount(DataTable, {
                props: {
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name', 'city'],
                    sort: null,
                    rowActivatable: true,
                },
                slots: {
                    'cell:name': ({ row }: { row: Row }) =>
                        h('a', { href: '#', 'data-testid': 'name-link' }, row.name),
                    'cell:city': ({ row }: { row: Row }) => h('span', row.city),
                } as never,
            });
            await wrapper.get('[data-testid="name-link"]').trigger('click');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });
    });

    it('exposes the row key on each body row', () => {
        const wrapper = mountTable();

        expect(
            wrapper
                .findAll('[data-testid="data-table-row"]')
                .map((r) => r.attributes('data-row-key')),
        ).toEqual(['1', '2']);
    });

    describe('expandable rows', () => {
        const panels = (wrapper: ReturnType<typeof mountTable>) =>
            wrapper
                .findAll('[data-testid="data-table-expanded"]')
                .map((r) => r.attributes('data-row-key'));
        const toggle = (wrapper: ReturnType<typeof mountTable>, id: number) =>
            wrapper.get(`[data-testid="data-table-expand-${id}"]`);

        it('adds nothing at all without an expanded slot', () => {
            const wrapper = mountTable();

            expect(wrapper.find('[data-testid="data-table-expand-1"]').exists()).toBe(false);
            expect(panels(wrapper)).toEqual([]);
            // No leading column either: the header is still just the two visible ones.
            expect(wrapper.findAll('thead th')).toHaveLength(2);
        });

        it('renders a panel only for the keys it was given', () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [2] });

            expect(panels(wrapper)).toEqual(['2']);
            expect(wrapper.find('[data-testid="panel-2"]').exists()).toBe(true);
            expect(wrapper.find('[data-testid="panel-1"]').exists()).toBe(false);
        });

        it('renders a panel for every expanded key, not just the first', () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1, 2] });
            expect(panels(wrapper)).toEqual(['1', '2']);
        });

        it('puts the panel directly under its own row', () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1] });

            const bodyRows = wrapper.findAll('tbody tr');
            expect(bodyRows[0]!.attributes('data-testid')).toBe('data-table-row');
            expect(bodyRows[0]!.attributes('data-row-key')).toBe('1');
            expect(bodyRows[1]!.attributes('data-testid')).toBe('data-table-expanded');
            expect(bodyRows[1]!.attributes('data-row-key')).toBe('1');
        });

        it('spans the panel across every column, the caret and the actions cell included', () => {
            const wrapper = mountTable({
                withExpanded: true,
                withActions: true,
                expandedKeys: [1],
            });

            // 2 visible columns + caret + actions.
            expect(wrapper.findAll('thead th')).toHaveLength(4);
            expect(
                wrapper.get('[data-testid="data-table-expanded"] td').attributes('colspan'),
            ).toBe('4');
        });

        it('asks for a key to be added when a collapsed row is toggled', async () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [2] });

            await toggle(wrapper, 1).trigger('click');

            expect(
                wrapper.emitted<[(string | number)[]]>('update:expandedKeys')!.at(-1)![0],
            ).toEqual([2, 1]);
        });

        it('asks for a key to be removed when an expanded row is toggled', async () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1, 2] });

            await toggle(wrapper, 1).trigger('click');

            expect(
                wrapper.emitted<[(string | number)[]]>('update:expandedKeys')!.at(-1)![0],
            ).toEqual([2]);
        });

        it('says whether a row is expanded, and which panel the caret controls', () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1] });

            expect(toggle(wrapper, 1).attributes('aria-expanded')).toBe('true');
            expect(toggle(wrapper, 2).attributes('aria-expanded')).toBe('false');
            const controls = toggle(wrapper, 1).attributes('aria-controls');
            expect(wrapper.get('[data-testid="data-table-expanded"]').attributes('id')).toBe(
                controls,
            );
        });

        it("gives rows keyed 1 and '1' panels of their own, each named by its own caret", () => {
            const mixed = [rows[0]!, { ...rows[1]!, id: '1' as unknown as number }];
            const wrapper = mountTable({
                withExpanded: true,
                rows: mixed,
                expandedKeys: [1, '1'],
            });

            const panels = wrapper.findAll('[data-testid="data-table-expanded"]');
            const carets = wrapper.findAll('[data-testid^="data-table-expand-"]');
            expect(panels).toHaveLength(2);
            expect(carets).toHaveLength(2);
            const ids = panels.map((panel) => panel.attributes('id'));
            expect(ids[0]).not.toBe(ids[1]);
            expect(carets.map((caret) => caret.attributes('aria-controls'))).toEqual(ids);
            for (const id of ids)
                expect(wrapper.element.ownerDocument.querySelectorAll(`[id="${id}"]`)).toHaveLength(
                    1,
                );
        });

        it('names a panel by a caret id with no whitespace when the key holds a space and a colon', () => {
            const odd = [{ ...rows[0]!, id: 'a b:c' as unknown as number }];
            const wrapper = mountTable({ withExpanded: true, rows: odd, expandedKeys: ['a b:c'] });

            const controls = wrapper
                .get('[data-testid^="data-table-expand-"]')
                .attributes('aria-controls')!;
            expect(controls).not.toMatch(/\s/);
            expect(wrapper.get('[data-testid="data-table-expanded"]').attributes('id')).toBe(
                controls,
            );
        });

        it('gives a row keyed 1 a different panel id in each of two tables on one page', () => {
            const table = () =>
                h(
                    DataTable as Component,
                    {
                        columns,
                        rows,
                        rowKey: (row: Row) => row.id,
                        visibleKeys: ['name', 'city'],
                        sort: null,
                        expandedKeys: [1],
                    },
                    { expanded: () => h('div', { 'data-testid': 'data-table-expanded-probe' }) },
                );
            const Host = defineComponent({ render: () => h('div', [table(), table()]) });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper as never);

            const ids = wrapper
                .findAll('[data-testid="data-table-expanded"]')
                .map((panel) => panel.attributes('id'));
            expect(ids).toHaveLength(2);
            expect(ids[0]).not.toBe(ids[1]);
        });

        describe('at the visible width', () => {
            type Observed = { callback: () => void; targets: Element[]; disconnect: Mock };
            let observers: Observed[] = [];
            const stubObserver = () => {
                observers = [];
                vi.stubGlobal(
                    'ResizeObserver',
                    class {
                        record: Observed;
                        constructor(callback: () => void) {
                            this.record = { callback, targets: [], disconnect: vi.fn() };
                            observers.push(this.record);
                        }
                        observe(el: Element): void {
                            this.record.targets.push(el);
                        }
                        unobserve(): void {}
                        disconnect(): void {
                            this.record.disconnect();
                        }
                    },
                );
            };
            const container = (wrapper: ReturnType<typeof mountTable>) =>
                wrapper.get('[data-slot="table-container"]').element as HTMLElement;
            const setWidth = (el: HTMLElement, width: number) =>
                Object.defineProperty(el, 'clientWidth', { configurable: true, value: width });
            afterEach(() => vi.unstubAllGlobals());

            // Fails if: the panel's content sits straight in the cell, where it takes the
            // table's width, or the cell's own fill and padding move onto the wrapper.
            it('wraps the panel in a sticky box that reads the visible width', () => {
                const wrapper = mountTable({ withExpanded: true, expandedKeys: [1] });
                const cell = wrapper.get('[data-testid="data-table-expanded"] > td');
                const panel = cell.get(':scope > [data-slot="data-table-panel"]');
                expect(panel.classes()).toEqual(
                    expect.arrayContaining([
                        'sticky',
                        'start-0',
                        'w-[var(--brix-table-visible-width,auto)]',
                    ]),
                );
                expect(panel.find('[data-testid="panel-1"]').exists()).toBe(true);
                expect(cell.classes()).toEqual(
                    expect.arrayContaining(['bg-muted/40', 'p-0', 'pb-3']),
                );
            });

            // Fails if: a flush table's panel cell, padded 16px at both ends by the flush rules,
            // holds a wrapper as wide as the visible box, which then overruns it by 32px.
            it('cancels the flush padding so a flush panel stays inside the visible box', () => {
                const wrapper = mountTable({ withExpanded: true, expandedKeys: [1], flush: true });
                const panel = wrapper.get('[data-slot="data-table-panel"]');
                expect(panel.classes()).toEqual(expect.arrayContaining(['-mx-4', 'px-4']));
                const plain = mountTable({ withExpanded: true, expandedKeys: [1] });
                expect(plain.get('[data-slot="data-table-panel"]').classes()).not.toContain(
                    '-mx-4',
                );
            });

            // Fails if: the width is not measured on the scroll box, or a resize leaves it stale.
            it('writes the visible width on the scroll box, and again on a resize', async () => {
                stubObserver();
                const wrapper = mountTable({ withExpanded: true, expandedKeys: [] });
                await flushPromises();
                const box = container(wrapper);
                expect(box.style.getPropertyValue('--brix-table-visible-width')).toBe('');
                expect(observers).toHaveLength(1);
                expect(observers[0]!.targets).toEqual([box]);
                setWidth(box, 390);
                observers[0]!.callback();
                expect(box.style.getPropertyValue('--brix-table-visible-width')).toBe('390px');
                setWidth(box, 312);
                observers[0]!.callback();
                expect(box.style.getPropertyValue('--brix-table-visible-width')).toBe('312px');
            });

            // Fails if: a table that draws no panel pays for an observer, or one that does
            // builds one per panel rather than one for the table.
            it('builds one observer for a table with panels and none for one without', async () => {
                stubObserver();
                mountTable();
                await flushPromises();
                expect(observers).toHaveLength(0);
                mountTable({ withExpanded: true, expandedKeys: [1, 2] });
                await flushPromises();
                expect(observers).toHaveLength(1);
            });

            // Fails if: the observer outlives the table.
            it('lets go of its observer when it unmounts', async () => {
                stubObserver();
                const wrapper = mountTable({ withExpanded: true, expandedKeys: [1] });
                await flushPromises();
                wrapper.unmount();
                mounted.splice(mounted.indexOf(wrapper), 1);
                expect(observers[0]!.disconnect).toHaveBeenCalled();
            });
        });

        // jsdom turns no key press into a click, so a keyboard claim cannot be driven here; what
        // makes the caret keyboard-activable in a browser is that it is a real, typed button.
        it('draws the caret as a real button, which is what lets the keyboard reach it', async () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [] });

            expect(toggle(wrapper, 1).element.tagName).toBe('BUTTON');
            expect(toggle(wrapper, 1).attributes('type')).toBe('button');
            await toggle(wrapper, 1).trigger('click');

            expect(
                wrapper.emitted<[(string | number)[]]>('update:expandedKeys')!.at(-1)![0],
            ).toEqual([1]);
        });

        // The caret sits inside the row, so without this a click on it would toggle twice.
        it('does not also activate the row when the caret is clicked', async () => {
            const wrapper = mountTable({
                withExpanded: true,
                rowActivatable: true,
                expandedKeys: [],
            });

            await toggle(wrapper, 1).trigger('click');

            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        it('does not activate the row when something inside the panel is clicked', async () => {
            const wrapper = mountTable({
                withExpanded: true,
                rowActivatable: true,
                expandedKeys: [1],
            });

            await wrapper.get('[data-testid="panel-link-1"]').trigger('click');

            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        it('drops the divider under an open row, so its panel reads as part of it', () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1] });
            const [open, closed] = wrapper.findAll('[data-testid="data-table-row"]');

            expect(open!.classes()).toContain('border-b-0');
            expect(closed!.classes()).not.toContain('border-b-0');
        });

        it('collapses everything on Escape', async () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1, 2] });

            await wrapper.get('[data-testid="panel-link-1"]').trigger('keydown', {
                key: 'Escape',
            });

            expect(
                wrapper.emitted<[(string | number)[]]>('update:expandedKeys')!.at(-1)![0],
            ).toEqual([]);
        });

        it("runs a consumer's keydown handler before the table collapses its rows", async () => {
            const log: string[] = [];
            const wrapper = mount(DataTable, {
                attachTo: document.body,
                props: {
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name'],
                    sort: null,
                    expandedKeys: [1],
                    'onUpdate:expandedKeys': () => log.push('collapse'),
                } as never,
                attrs: { onKeydown: (event: KeyboardEvent) => log.push(`consumer:${event.key}`) },
                slots: { ...cellSlots, expanded: () => h('p', 'More') } as never,
            });
            mounted.push(wrapper);

            await wrapper.get('[data-testid="data-table"]').trigger('keydown', { key: 'Escape' });
            await wrapper.get('[data-testid="data-table"]').trigger('keydown', { key: 'a' });

            expect(log).toEqual(['consumer:Escape', 'collapse', 'consumer:a']);
        });

        it('puts a consumer class and id on the root beside its own class', () => {
            const wrapper = mount(DataTable, {
                props: {
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name'],
                    sort: null,
                } as never,
                attrs: { id: 'jobs', class: 'extra' },
                slots: cellSlots as never,
            });
            mounted.push(wrapper);

            expect(wrapper.attributes('id')).toBe('jobs');
            expect(wrapper.classes()).toEqual(expect.arrayContaining(['flex', 'extra']));
        });

        it('says nothing on Escape when nothing is expanded', async () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [] });

            await wrapper
                .get('[data-testid="data-table-row"]')
                .trigger('keydown', { key: 'Escape' });

            expect(wrapper.emitted('update:expandedKeys')).toBeUndefined();
        });

        // One Escape does one thing. A table inside a Dialog collapsed its rows AND closed the
        // dialog on a single key, because the handler acted and let the event carry on.
        it('stops Escape where it acted, and lets it pass where it did not', async () => {
            const escape = () =>
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });

            const open = mountTable({ withExpanded: true, expandedKeys: [1, 2] });
            // The element the table is mounted into stands in for whatever encloses it.
            const around: HTMLElement | null = open.element.parentElement;
            expect(around, 'the table has an ancestor to propagate to').not.toBeNull();
            const reached: string[] = [];
            around!.addEventListener('keydown', (event: KeyboardEvent) => reached.push(event.key));

            open.get('[data-testid="panel-link-1"]').element.dispatchEvent(escape());
            await flushPromises();
            expect(open.emitted<[(string | number)[]]>('update:expandedKeys')!.at(-1)![0]).toEqual(
                [],
            );
            expect(reached).toEqual([]);

            // With nothing open the key is not the table's, so it has to reach the enclosure.
            const shut = mountTable({ withExpanded: true, expandedKeys: [] });
            const outside: HTMLElement | null = shut.element.parentElement;
            expect(outside, 'the second table has an ancestor to propagate to').not.toBeNull();
            const passed: string[] = [];
            outside!.addEventListener('keydown', (event: KeyboardEvent) => passed.push(event.key));

            shut.get('[data-testid="data-table-row"]').element.dispatchEvent(escape());
            await flushPromises();
            expect(shut.emitted('update:expandedKeys')).toBeUndefined();
            expect(passed).toEqual(['Escape']);
        });

        it('leaves a key for a row that is no longer in the list alone', async () => {
            // Paging away and back must not silently drop someone else's state.
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [99] });

            expect(panels(wrapper)).toEqual([]);
            await toggle(wrapper, 1).trigger('click');
            expect(
                wrapper.emitted<[(string | number)[]]>('update:expandedKeys')!.at(-1)![0],
            ).toEqual([99, 1]);
        });
    });

    describe('wording', () => {
        it('names the caret column and the actions column from the contract, for a reader only', () => {
            const wrapper = mountTable({ withActions: true, withExpanded: true });
            const heads = wrapper.findAll('thead th');

            expect(heads[0]!.get('.sr-only').text()).toBe(DEFAULT_UI_LABELS.tableExpandRow);
            expect(wrapper.get('[data-testid="data-table-actions-head"] .sr-only').text()).toBe(
                DEFAULT_UI_LABELS.tableActions,
            );
        });

        it('names each row caret for the action it would take, from the contract', () => {
            const wrapper = mountTable({ withExpanded: true, expandedKeys: [1] });

            expect(
                wrapper.get('[data-testid="data-table-expand-1"]').attributes('aria-label'),
            ).toBe(DEFAULT_UI_LABELS.tableCollapseRow);
            expect(
                wrapper.get('[data-testid="data-table-expand-2"]').attributes('aria-label'),
            ).toBe(DEFAULT_UI_LABELS.tableExpandRow);
        });

        it('names each group caret for the action it would take, from the contract', () => {
            const wrapper = mount(DataTable, {
                props: {
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name'],
                    sort: null,
                    groupKey: (row: unknown) => (row as Row).city,
                    collapsedGroups: ['Leeds'],
                },
                slots: cellSlots as never,
            });

            expect(wrapper.get('[data-group-key="Leeds"] button').attributes('aria-label')).toBe(
                DEFAULT_UI_LABELS.tableExpandGroup,
            );
            expect(wrapper.get('[data-group-key="York"] button').attributes('aria-label')).toBe(
                DEFAULT_UI_LABELS.tableCollapseGroup,
            );
        });

        it('takes all of it from the contract in force', () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        tableExpandRow: 'Open',
                        tableCollapseRow: 'Shut',
                        tableActions: 'Row tools',
                    });
                    return () =>
                        h(
                            DataTable as Component,
                            {
                                columns,
                                rows,
                                rowKey: (row: unknown) => (row as Row).id,
                                visibleKeys: ['name'],
                                sort: null,
                                expandedKeys: [1],
                            },
                            {
                                actions: () => h('span'),
                                expanded: () => h('div'),
                                'cell:name': ({ row }: { row: Row }) => h('b', row.name),
                            },
                        );
                },
            });
            const wrapper = mount(Host);

            expect(
                wrapper.get('[data-testid="data-table-expand-1"]').attributes('aria-label'),
            ).toBe('Shut');
            expect(
                wrapper.get('[data-testid="data-table-expand-2"]').attributes('aria-label'),
            ).toBe('Open');
            expect(wrapper.get('[data-testid="data-table-actions-head"]').text()).toBe('Row tools');
        });
    });

    describe('glyph slots', () => {
        it('passes expand-icon on to every row caret and every group caret', () => {
            const wrapper = mount(DataTable, {
                props: {
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name'],
                    sort: null,
                    groupKey: (row: unknown) => (row as Row).city,
                },
                slots: {
                    ...cellSlots,
                    expanded: () => h('div'),
                    'expand-icon': () => h('i', { 'data-glyph': 'caret' }),
                } as never,
            });

            // Two rows and two groups, each with the caller's glyph and not the drawn one.
            expect(wrapper.findAll('[data-glyph="caret"]')).toHaveLength(4);
            expect(wrapper.findAll('tbody svg')).toHaveLength(0);
        });

        it('passes the column menu its glyph slots', async () => {
            const wrapper = mount(DataTable, {
                attachTo: document.body,
                props: {
                    columns,
                    rows,
                    rowKey: (row: unknown) => (row as Row).id,
                    visibleKeys: ['name'],
                    sort: null,
                },
                slots: {
                    ...cellSlots,
                    'columns-icon': () => h('i', { 'data-glyph': 'columns' }),
                    'chevron-icon': () => h('i', { 'data-glyph': 'chevron' }),
                    'search-icon': () => h('i', { 'data-glyph': 'search' }),
                } as never,
            });
            mounted.push(wrapper);
            await pressElement(wrapper.get('[data-testid="column-menu-trigger"]').element);

            for (const glyph of ['columns', 'chevron', 'search']) {
                expect(document.querySelector(`[data-glyph="${glyph}"]`), glyph).not.toBeNull();
            }
        });
    });

    /**
     * `selectedKeys` puts a box column in front of the row: a box per row and one in the head
     * for the page. Binding the prop is the switch, `[]` included; the list is the caller's, and
     * the table never adds or removes a key whose row it does not draw or `selectable` refuses.
     */
    describe('row selection', () => {
        interface Bike {
            key: string | number;
            name: string;
            bay: string;
        }

        const bikes: Bike[] = [
            { key: 'a', name: 'Tourer', bay: 'North' },
            { key: 'b', name: 'Fixie', bay: 'North' },
            { key: 'c', name: 'Cargo', bay: 'South' },
        ];

        const bikeColumns: DataTableColumn[] = [
            { key: 'name', label: 'Bike' },
            { key: 'bay', label: 'Bay' },
        ];

        interface SelectOptions {
            selectedKeys?: (string | number)[];
            selectable?: (row: Bike) => boolean;
            rows?: Bike[];
            withExpanded?: boolean;
            withActions?: boolean;
            rowActivatable?: boolean;
            flush?: boolean;
            groupByBay?: boolean;
            collapsedGroups?: (string | number)[];
        }

        function mountSelecting(options: SelectOptions = {}) {
            const slots: Record<string, unknown> = {
                'cell:name': ({ row }: { row: Bike }) =>
                    h('span', { 'data-testid': `name-${String(row.key)}` }, row.name),
                'cell:bay': ({ row }: { row: Bike }) => h('span', row.bay),
            };
            if (options.withExpanded) {
                slots.expanded = () => h('div');
            }
            if (options.withActions) {
                slots.actions = () => h('span');
            }
            const props: Record<string, unknown> = {
                columns: bikeColumns,
                rows: options.rows ?? bikes,
                rowKey: (row: unknown) => (row as Bike).key,
                visibleKeys: ['name', 'bay'],
                sort: null,
                selectable: options.selectable as ((row: unknown) => boolean) | undefined,
                rowActivatable: options.rowActivatable,
                flush: options.flush,
            };
            // Left out rather than passed as `undefined`, so "unbound" is the caller's absence.
            if ('selectedKeys' in options) {
                props.selectedKeys = options.selectedKeys;
            }
            if (options.groupByBay) {
                props.groupKey = (row: unknown) => (row as Bike).bay;
                props.collapsedGroups = options.collapsedGroups ?? [];
            }
            const wrapper = mount(DataTable, { props: props as never, slots: slots as never });
            mounted.push(wrapper);
            return wrapper;
        }

        const head = (wrapper: VueWrapper) => wrapper.get('[data-testid="data-table-select-all"]');
        const box = (wrapper: VueWrapper, key: string | number) =>
            wrapper.get(`[data-testid="data-table-select-${key}"]`);
        const lastSelection = (wrapper: VueWrapper) =>
            wrapper.emitted<[(string | number)[]]>('update:selectedKeys')!.at(-1)![0];

        it('draws no column when selectedKeys is not bound, and keeps the colspan', () => {
            const wrapper = mountSelecting();

            expect(wrapper.find('[data-testid="data-table-select-all"]').exists()).toBe(false);
            expect(wrapper.find('[data-selection-cell]').exists()).toBe(false);
            expect(wrapper.findAll('thead th')).toHaveLength(2);
            expect(wrapper.findAll('tbody tr')[0]!.findAll('td')).toHaveLength(2);
            expect(wrapper.get('tbody tr').attributes('data-state')).toBeUndefined();

            const empty = mountSelecting({ rows: [] });
            expect(empty.get('[data-testid="data-table-empty"] td').attributes('colspan')).toBe(
                '2',
            );
        });

        it('draws the column when bound to an empty list, and counts it in the colspan', () => {
            const wrapper = mountSelecting({ selectedKeys: [] });

            expect(wrapper.findAll('[data-testid="data-table-select-all"]')).toHaveLength(1);
            expect(wrapper.findAll('[data-selection-cell]')).toHaveLength(3);
            for (const bike of bikes) {
                expect(box(wrapper, bike.key).attributes('role')).toBe('checkbox');
            }

            const empty = mountSelecting({ selectedKeys: [], rows: [] });
            expect(empty.get('[data-testid="data-table-empty"] td').attributes('colspan')).toBe(
                '3',
            );
        });

        it('puts the box cell first, before the caret cell', () => {
            const wrapper = mountSelecting({ selectedKeys: [], withExpanded: true });

            const headCells = wrapper.findAll('thead th');
            expect(headCells[0]!.find('[data-testid="data-table-select-all"]').exists()).toBe(true);
            const cells = wrapper.get('[data-row-key="a"]').findAll('td');
            expect(cells[0]!.attributes()).toHaveProperty('data-selection-cell');
            expect(cells[1]!.find('[data-testid="data-table-expand-a"]').exists()).toBe(true);
        });

        it("asks to add a row's key at the end, or to remove it, keeping keys of other pages", async () => {
            const adding = mountSelecting({ selectedKeys: ['x'] });
            await box(adding, 'b').trigger('click');
            expect(adding.emitted('update:selectedKeys')).toEqual([[['x', 'b']]]);

            const removing = mountSelecting({ selectedKeys: ['x', 'b'] });
            await box(removing, 'b').trigger('click');
            expect(removing.emitted('update:selectedKeys')).toEqual([[['x']]]);
        });

        it('reads none, some and all of the page in the header box', () => {
            expect(head(mountSelecting({ selectedKeys: [] })).attributes('aria-checked')).toBe(
                'false',
            );
            expect(head(mountSelecting({ selectedKeys: ['b'] })).attributes('aria-checked')).toBe(
                'mixed',
            );
            expect(
                head(mountSelecting({ selectedKeys: ['a', 'b', 'c'] })).attributes('aria-checked'),
            ).toBe('true');
        });

        it('adds the missing page keys from indeterminate, and removes them from checked', async () => {
            const some = mountSelecting({ selectedKeys: ['x', 'b'] });
            await head(some).trigger('click');
            expect(lastSelection(some)).toEqual(['x', 'b', 'a', 'c']);

            const all = mountSelecting({ selectedKeys: ['x', 'a', 'b', 'c'] });
            await head(all).trigger('click');
            expect(lastSelection(all)).toEqual(['x']);
        });

        describe('with a row selectable refuses', () => {
            const notCargo = (row: Bike) => row.key !== 'c';

            it("disables the refused row's box and leaves it out of the count", async () => {
                const wrapper = mountSelecting({ selectedKeys: ['a', 'b'], selectable: notCargo });

                expect(box(wrapper, 'c').attributes()).toHaveProperty('disabled');
                expect(box(wrapper, 'a').attributes()).not.toHaveProperty('disabled');
                expect(head(wrapper).attributes('aria-checked')).toBe('true');

                const none = mountSelecting({ selectedKeys: [], selectable: notCargo });
                await head(none).trigger('click');
                expect(lastSelection(none)).toEqual(['a', 'b']);
            });

            it('draws a refused row already in the list checked, and never removes its key', async () => {
                const wrapper = mountSelecting({
                    selectedKeys: ['c', 'a', 'b'],
                    selectable: notCargo,
                });

                expect(box(wrapper, 'c').attributes('aria-checked')).toBe('true');
                expect(box(wrapper, 'c').attributes()).toHaveProperty('disabled');
                await head(wrapper).trigger('click');
                expect(lastSelection(wrapper)).toEqual(['c']);
            });
        });

        it('disables the header box, unchecked, when there is no key to pick', () => {
            const refused = mountSelecting({ selectedKeys: ['a'], selectable: () => false });
            expect(head(refused).attributes()).toHaveProperty('disabled');
            expect(head(refused).attributes('aria-checked')).toBe('false');

            const empty = mountSelecting({ selectedKeys: ['a'], rows: [] });
            expect(head(empty).attributes()).toHaveProperty('disabled');
            expect(head(empty).attributes('aria-checked')).toBe('false');
        });

        it('does not count the rows of a folded group, and keeps their keys', async () => {
            const wrapper = mountSelecting({
                selectedKeys: ['c', 'a', 'b'],
                groupByBay: true,
                collapsedGroups: ['South'],
            });

            // Only the drawn rows, `a` and `b`, are this page; both are chosen.
            expect(head(wrapper).attributes('aria-checked')).toBe('true');
            await head(wrapper).trigger('click');
            expect(lastSelection(wrapper)).toEqual(['c']);

            const none = mountSelecting({
                selectedKeys: [],
                groupByBay: true,
                collapsedGroups: ['South'],
            });
            await head(none).trigger('click');
            expect(lastSelection(none)).toEqual(['a', 'b']);
        });

        it('marks a chosen row selected, with the half wash, and an unchosen row not at all', () => {
            const wrapper = mountSelecting({ selectedKeys: ['a'] });
            const chosen = wrapper.get('[data-row-key="a"]');

            expect(chosen.attributes('data-state')).toBe('selected');
            expect(wrapper.get('[data-row-key="b"]').attributes('data-state')).toBeUndefined();
            // The half wash replaces `TableRow`'s full one rather than sitting beside it.
            expect(chosen.classes()).toContain('data-[state=selected]:bg-muted/50');
            expect(chosen.classes()).not.toContain('data-[state=selected]:bg-muted');
        });

        it("gives a flush table's pinned actions cell the chosen row's wash", () => {
            const wrapper = mountSelecting({ selectedKeys: [], flush: true, withActions: true });

            expect(wrapper.get('[data-actions-cell]').classes()).toEqual(
                expect.arrayContaining(
                    [PINNED_CELL_HOVER_WASH, PINNED_CELL_SELECTED_WASH].flatMap((s) =>
                        s.split(' '),
                    ),
                ),
            );
        });

        it("does not activate the row on a press in the box's own cell", async () => {
            const wrapper = mountSelecting({ selectedKeys: [], rowActivatable: true });

            await wrapper.get('[data-row-key="a"] [data-selection-cell]').trigger('click');
            await box(wrapper, 'a').trigger('click');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();

            await wrapper.get('[data-testid="name-a"]').trigger('click');
            expect(wrapper.emitted('rowActivate')).toEqual([[bikes[0]]]);
        });

        it('takes 0 and the empty string as keys', async () => {
            const odd: Bike[] = [
                { key: 0, name: 'Tandem', bay: 'North' },
                { key: '', name: 'Unicycle', bay: 'North' },
            ];

            const zero = mountSelecting({ selectedKeys: [], rows: odd });
            await box(zero, 0).trigger('click');
            expect(lastSelection(zero)).toEqual([0]);

            const blank = mountSelecting({ selectedKeys: [0], rows: odd });
            await box(blank, '').trigger('click');
            expect(lastSelection(blank)).toEqual([0, '']);
        });

        describe('wording', () => {
            it('names both boxes from the contract when nothing is provided', () => {
                const wrapper = mountSelecting({ selectedKeys: [] });

                expect(head(wrapper).attributes('aria-label')).toBe(
                    DEFAULT_UI_LABELS.tableSelectAllRows,
                );
                expect(head(wrapper).attributes('aria-label')).toBe('Select all rows on this page');
                expect(box(wrapper, 'a').attributes('aria-label')).toBe('Select row');
            });

            // German values, as the appearance picker's suite uses: a value in another language
            // is the one kind that cannot match the English default by coincidence, so the
            // assertion proves the provided catalogue is read.
            it('takes both names from a provided catalogue', () => {
                const Host = defineComponent({
                    setup() {
                        provideUiLabels({
                            tableSelectRow: 'Zeile auswählen',
                            tableSelectAllRows: 'Alle Zeilen dieser Seite auswählen',
                        });
                        return () =>
                            h(
                                DataTable as Component,
                                {
                                    columns: bikeColumns,
                                    rows: bikes,
                                    rowKey: (row: unknown) => (row as Bike).key,
                                    visibleKeys: ['name'],
                                    sort: null,
                                    selectedKeys: [],
                                },
                                { 'cell:name': ({ row }: { row: Bike }) => h('b', row.name) },
                            );
                    },
                });
                const wrapper = mount(Host);
                mounted.push(wrapper);

                expect(head(wrapper).attributes('aria-label')).toBe(
                    'Alle Zeilen dieser Seite auswählen',
                );
                expect(box(wrapper, 'b').attributes('aria-label')).toBe('Zeile auswählen');
            });
        });
    });

    describe('rows from the keyboard', () => {
        interface Bike {
            key: string | number;
            name: string;
            bay: string;
        }

        const bikes: Bike[] = [
            { key: 'a', name: 'Tourer', bay: 'North' },
            { key: 'b', name: 'Fixie', bay: 'North' },
            { key: 'c', name: 'Cargo', bay: 'South' },
        ];

        interface KeyOptions {
            rows?: Bike[];
            rowActivatable?: boolean;
            groupKey?: boolean;
            collapsedGroups?: (string | number)[];
            withExpanded?: boolean;
            expandedKeys?: (string | number)[];
            selectedKeys?: (string | number)[];
            link?: boolean;
            rowActions?: boolean;
            onRemove?: (key: string | number) => void;
        }

        function mountKeys(options: KeyOptions = {}) {
            const slots: Record<string, unknown> = {
                'cell:name': ({ row }: { row: Bike }) =>
                    options.link
                        ? h('a', { href: '#', 'data-testid': `link-${String(row.key)}` }, row.name)
                        : h('span', row.name),
                'cell:bay': ({ row }: { row: Bike }) => h('span', row.bay),
            };
            if (options.withExpanded) {
                slots.expanded = ({ row }: { row: Bike }) =>
                    h('button', { type: 'button', 'data-testid': `inner-${String(row.key)}` }, 'x');
            }
            if (options.rowActions) {
                slots.actions = ({ row }: { row: Bike }) =>
                    h(RowActions, {
                        actions: [{ label: 'Remove', handler: () => options.onRemove?.(row.key) }],
                        kebabTestid: `kebab-${String(row.key)}`,
                    });
            }
            const props: Record<string, unknown> = {
                columns: [
                    { key: 'name', label: 'Bike' },
                    { key: 'bay', label: 'Bay' },
                ],
                rows: options.rows ?? bikes,
                rowKey: (row: unknown) => (row as Bike).key,
                visibleKeys: ['name', 'bay'],
                sort: null,
                rowActivatable: options.rowActivatable ?? true,
                expandedKeys: options.expandedKeys,
                selectedKeys: options.selectedKeys,
            };
            if (options.groupKey) {
                props.groupKey = (row: unknown) => (row as Bike).bay;
                props.collapsedGroups = options.collapsedGroups ?? [];
            }
            const wrapper = mount(DataTable, {
                attachTo: document.body,
                props: props as never,
                slots: slots as never,
            });
            mounted.push(wrapper);
            return wrapper;
        }

        const rowEls = (wrapper: VueWrapper) => wrapper.findAll('[data-testid="data-table-row"]');
        const stops = (wrapper: VueWrapper) =>
            rowEls(wrapper).map((r) => r.attributes('tabindex') ?? null);
        const focused = () =>
            document.activeElement?.getAttribute('data-row-key') ?? document.activeElement;

        function key(target: Element, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
            const event = new KeyboardEvent('keydown', {
                key: name,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            target.dispatchEvent(event);
            return event;
        }

        it('gives the first body row the one tab stop and the others none', () => {
            const wrapper = mountKeys();
            expect(stops(wrapper)).toEqual(['0', '-1', '-1']);
        });

        it('adds no tabindex, no ring and no key effect without rowActivatable', async () => {
            const wrapper = mountKeys({ rowActivatable: false });
            expect(stops(wrapper)).toEqual([null, null, null]);
            for (const row of rowEls(wrapper)) {
                expect(row.classes().join(' ')).not.toContain('outline-solid');
            }
            const event = key(rowEls(wrapper)[0]!.element, 'Enter');
            key(rowEls(wrapper)[0]!.element, 'ArrowDown');
            expect(event.defaultPrevented).toBe(false);
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
            expect(document.activeElement).toBe(document.body);
        });

        it('draws the inset focus ring of the control-state recipe on the row', () => {
            const classes = rowEls(mountKeys())[0]!.classes();
            for (const token of [
                'outline-none',
                'focus-visible:outline-2',
                'focus-visible:outline-solid',
                'outline-ring',
            ]) {
                expect(classes).toContain(token);
            }
        });

        it('activates the focused row on Enter and not on Space', () => {
            const wrapper = mountKeys();
            const second = rowEls(wrapper)[1]!.element as HTMLElement;
            second.focus();
            const space = key(second, ' ');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
            expect(space.defaultPrevented).toBe(false);
            key(second, 'Enter');
            expect(wrapper.emitted('rowActivate')).toEqual([[bikes[1]]]);
        });

        it('moves with the arrows, keeps the stop on the row focus is on, and stays at the ends', async () => {
            const wrapper = mountKeys();
            const els = () => rowEls(wrapper).map((r) => r.element as HTMLElement);
            els()[0]!.focus();

            const down = key(els()[0]!, 'ArrowDown');
            await flushPromises();
            expect(down.defaultPrevented).toBe(true);
            expect(focused()).toBe('b');
            expect(stops(wrapper)).toEqual(['-1', '0', '-1']);

            key(els()[1]!, 'ArrowDown');
            key(els()[2]!, 'ArrowDown');
            await flushPromises();
            expect(focused()).toBe('c');
            expect(stops(wrapper)).toEqual(['-1', '-1', '0']);

            key(els()[2]!, 'ArrowUp');
            key(els()[1]!, 'ArrowUp');
            key(els()[0]!, 'ArrowUp');
            await flushPromises();
            expect(focused()).toBe('a');
        });

        it('goes to the first and the last row with Home and End', async () => {
            const wrapper = mountKeys();
            const els = () => rowEls(wrapper).map((r) => r.element as HTMLElement);
            els()[1]!.focus();
            expect(key(els()[1]!, 'End').defaultPrevented).toBe(true);
            await flushPromises();
            expect(focused()).toBe('c');
            key(els()[2]!, 'Home');
            await flushPromises();
            expect(focused()).toBe('a');
        });

        it('leaves a key pressed inside a control in the row to that control', async () => {
            const wrapper = mountKeys({ link: true, selectedKeys: [] });
            const link = wrapper.get('[data-testid="link-b"]').element;
            for (const name of ['Enter', 'ArrowDown', 'Home', 'End']) {
                expect(key(link, name).defaultPrevented).toBe(false);
            }
            const box = wrapper.get('[data-testid="data-table-select-b"]').element;
            expect(key(box, ' ').defaultPrevented).toBe(false);
            // The box answers Enter itself; the row neither activates nor moves focus.
            key(box, 'Enter');
            expect(key(box, 'ArrowDown').defaultPrevented).toBe(false);
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
            expect(document.activeElement).toBe(document.body);
        });

        it('leaves keys in the actions cell and an open row menu to them', () => {
            const wrapper = mount(DataTable, {
                attachTo: document.body,
                props: {
                    columns: [{ key: 'name', label: 'Bike' }],
                    rows: bikes,
                    rowKey: (row: unknown) => (row as Bike).key,
                    visibleKeys: ['name'],
                    sort: null,
                    rowActivatable: true,
                } as never,
                slots: {
                    'cell:name': ({ row }: { row: Bike }) => h('span', row.name),
                    actions: () => h('button', { type: 'button', 'data-testid': 'menu' }, 'Menu'),
                } as never,
            });
            mounted.push(wrapper);
            const button = wrapper.get('[data-testid="menu"]').element;
            expect(key(button, 'ArrowDown').defaultPrevented).toBe(false);
            expect(key(button, 'Enter').defaultPrevented).toBe(false);
            const cell = wrapper.get('td[data-actions-cell]').element;
            expect(key(cell, 'Enter').defaultPrevented).toBe(false);
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        it('hands the stop to the first row when the row that held it leaves the data', async () => {
            const wrapper = mountKeys();
            (rowEls(wrapper)[2]!.element as HTMLElement).focus();
            await flushPromises();
            expect(stops(wrapper)).toEqual(['-1', '-1', '0']);
            (document.activeElement as HTMLElement).blur();

            await wrapper.setProps({ rows: bikes.slice(0, 2) });
            expect(stops(wrapper)).toEqual(['0', '-1']);

            await wrapper.setProps({ rows: [bikes[1]!, bikes[2]!] });
            expect(stops(wrapper)).toEqual(['0', '-1']);
        });

        it('keeps the stop on the same row when the rows are reordered', async () => {
            const wrapper = mountKeys();
            (rowEls(wrapper)[1]!.element as HTMLElement).focus();
            await flushPromises();
            await wrapper.setProps({ rows: [bikes[2]!, bikes[1]!, bikes[0]!] });
            await flushPromises();
            expect(stops(wrapper)).toEqual(['-1', '0', '-1']);
            expect(focused()).toBe('b');
        });

        it('skips group headings and does not reach the rows of a folded group', async () => {
            const wrapper = mountKeys({ groupKey: true, collapsedGroups: ['South'] });
            expect(stops(wrapper)).toEqual(['0', '-1']);
            const heading = wrapper.get('[data-testid="data-table-group"]');
            expect(heading.attributes('tabindex')).toBeUndefined();
            const els = () => rowEls(wrapper).map((r) => r.element as HTMLElement);
            els()[1]!.focus();
            key(els()[1]!, 'ArrowDown');
            await flushPromises();
            expect(focused()).toBe('b');

            await wrapper.setProps({ collapsedGroups: [] });
            key(els()[1]!, 'ArrowDown');
            await flushPromises();
            expect(focused()).toBe('c');
        });

        it('hands the stop on when the folded group held it', async () => {
            const wrapper = mountKeys({ groupKey: true });
            (rowEls(wrapper)[2]!.element as HTMLElement).focus();
            await flushPromises();
            (document.activeElement as HTMLElement).blur();
            await wrapper.setProps({ collapsedGroups: ['South'] });
            expect(stops(wrapper)).toEqual(['0', '-1']);
        });

        it('skips an expanded panel between two rows', async () => {
            const wrapper = mountKeys({ withExpanded: true, expandedKeys: ['a'] });
            const panel = wrapper.get('[data-testid="data-table-expanded"]');
            expect(panel.attributes('tabindex')).toBeUndefined();
            expect(stops(wrapper)).toEqual(['0', '-1', '-1']);
            const first = rowEls(wrapper)[0]!.element as HTMLElement;
            first.focus();
            key(first, 'ArrowDown');
            await flushPromises();
            expect(focused()).toBe('b');
        });

        it('makes a row the stop when focus lands on a control inside it', async () => {
            const wrapper = mountKeys({ link: true });
            expect(stops(wrapper)).toEqual(['0', '-1', '-1']);
            (wrapper.get('[data-testid="link-b"]').element as HTMLElement).focus();
            await flushPromises();
            expect(stops(wrapper)).toEqual(['-1', '0', '-1']);
        });

        it('ignores Shift and an Enter that is an auto-repeat', async () => {
            const wrapper = mountKeys();
            const second = rowEls(wrapper)[1]!.element as HTMLElement;
            second.focus();
            expect(key(second, 'ArrowDown', { shiftKey: true }).defaultPrevented).toBe(false);
            expect(key(second, 'Enter', { shiftKey: true }).defaultPrevented).toBe(false);
            expect(key(second, 'Enter', { repeat: true }).defaultPrevented).toBe(false);
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
            expect(key(second, 'Enter').defaultPrevented).toBe(true);
            expect(wrapper.emitted('rowActivate')).toHaveLength(1);
        });

        it('ignores a key held with Alt, Control or Meta on a focused row', async () => {
            const wrapper = mountKeys();
            const second = rowEls(wrapper)[1]!.element as HTMLElement;
            second.focus();
            expect(key(second, 'ArrowDown', { ctrlKey: true }).defaultPrevented).toBe(false);
            expect(key(second, 'Enter', { altKey: true }).defaultPrevented).toBe(false);
            expect(key(second, 'Home', { metaKey: true }).defaultPrevented).toBe(false);
            await flushPromises();
            expect(focused()).toBe('b');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        describe('when the focused row leaves the drawn rows', () => {
            it('moves focus to the row now at its position', async () => {
                const wrapper = mountKeys();
                (rowEls(wrapper)[1]!.element as HTMLElement).focus();
                await flushPromises();
                await wrapper.setProps({ rows: [bikes[0]!, bikes[2]!] });
                await flushPromises();
                expect(focused()).toBe('c');
                expect(stops(wrapper)).toEqual(['-1', '0']);
            });

            it('moves focus to the last row when the last row left', async () => {
                const wrapper = mountKeys();
                (rowEls(wrapper)[2]!.element as HTMLElement).focus();
                await flushPromises();
                await wrapper.setProps({ rows: bikes.slice(0, 2) });
                await flushPromises();
                expect(focused()).toBe('b');
                expect(stops(wrapper)).toEqual(['-1', '0']);
            });

            it('does the same when focus was on a control inside the row', async () => {
                const wrapper = mountKeys({ link: true });
                (wrapper.get('[data-testid="link-a"]').element as HTMLElement).focus();
                await flushPromises();
                await wrapper.setProps({ rows: bikes.slice(1) });
                await flushPromises();
                expect(focused()).toBe('b');
            });

            it('does the same when the row of the focused control is the one a menu is on', async () => {
                const wrapper = mountKeys({ rowActions: true });
                (wrapper.get('[data-testid="kebab-b"]').element as HTMLElement).focus();
                await flushPromises();
                await wrapper.setProps({ rows: [bikes[0]!, bikes[2]!] });
                await flushPromises();
                expect(focused()).toBe('c');
            });

            it('moves focus to the neighbour when the row is removed from its own open menu', async () => {
                const wrapper: VueWrapper = mountKeys({
                    rowActions: true,
                    onRemove: (removed) =>
                        void wrapper.setProps({ rows: bikes.filter((b) => b.key !== removed) }),
                });
                const kebab = wrapper.get('[data-testid="kebab-b"]').element as HTMLElement;
                kebab.focus();
                await wrapper.get('[data-testid="kebab-b"]').trigger('click');
                await flushPromises();
                const entry = document.querySelector<HTMLElement>('[role="menuitem"]');
                expect(entry).not.toBeNull();
                entry!.focus();
                entry!.click();
                await flushPromises();
                await new Promise((resolve) => setTimeout(resolve, 120));
                await flushPromises();
                expect(rowEls(wrapper).map((r) => r.attributes('data-row-key'))).toEqual([
                    'a',
                    'c',
                ]);
                expect(focused()).toBe('c');
                expect(stops(wrapper)).toEqual(['-1', '0']);
            });

            it('follows a folded group that held focus', async () => {
                const wrapper = mountKeys({ groupKey: true });
                (rowEls(wrapper)[2]!.element as HTMLElement).focus();
                await flushPromises();
                await wrapper.setProps({ collapsedGroups: ['South'] });
                await flushPromises();
                expect(focused()).toBe('b');
            });

            it('leaves focus alone when the table did not hold it', async () => {
                const wrapper = mountKeys();
                const outside = document.createElement('input');
                document.body.append(outside);
                (rowEls(wrapper)[1]!.element as HTMLElement).focus();
                await flushPromises();
                outside.focus();
                await wrapper.setProps({ rows: [bikes[0]!, bikes[2]!] });
                await flushPromises();
                expect(document.activeElement).toBe(outside);
                outside.remove();
            });

            it('leaves focus alone when no body row is left', async () => {
                const wrapper = mountKeys();
                (rowEls(wrapper)[0]!.element as HTMLElement).focus();
                await flushPromises();
                await wrapper.setProps({ rows: [] });
                await flushPromises();
                expect(document.activeElement).toBe(document.body);
            });
        });

        it('has no stop when every group is folded, and does not throw', () => {
            const wrapper = mountKeys({ groupKey: true, collapsedGroups: ['North', 'South'] });
            expect(rowEls(wrapper)).toHaveLength(0);
            expect(wrapper.findAll('[tabindex="0"]')).toHaveLength(0);
        });

        it('draws no stop for an empty table', () => {
            const wrapper = mountKeys({ rows: [] });
            expect(rowEls(wrapper)).toHaveLength(0);
        });
    });
});

describe('DataTable stage 3', () => {
    interface Job {
        id: number;
        title: string;
        customer: string;
        due: string;
    }
    const jobs: Job[] = [
        { id: 1042, title: 'Brake bleed', customer: 'Ada', due: 'Mon' },
        { id: 1043, title: 'New chain', customer: 'Bob', due: 'Tue' },
    ];
    const jobColumns: DataTableColumn[] = [
        { key: 'id', label: 'Job', sortable: true },
        { key: 'title', label: 'Work' },
        { key: 'customer', label: 'Customer' },
        { key: 'due', label: 'Due', defaultVisible: false },
    ];
    const jobSlots = {
        'cell:id': ({ row }: { row: Job }) => `W-${row.id}`,
        'cell:title': ({ row }: { row: Job }) => row.title,
        'cell:customer': ({ row }: { row: Job }) => row.customer,
        'cell:due': ({ row }: { row: Job }) => row.due,
    };
    const push = vi.fn();
    // vue-router's RouterLink, as far as a press goes, as in the row-actions suite.
    const RouterLink = defineComponent({
        props: { to: { type: String, required: true } },
        setup(props, { slots }) {
            return () =>
                h(
                    'a',
                    {
                        href: props.to,
                        onClick: (event: MouseEvent) => {
                            if (
                                event.defaultPrevented ||
                                event.button !== 0 ||
                                event.metaKey ||
                                event.ctrlKey ||
                                event.shiftKey ||
                                event.altKey
                            ) {
                                return;
                            }
                            event.preventDefault();
                            push(props.to);
                        },
                    },
                    slots.default?.(),
                );
        },
    });

    function mountJobs(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
        push.mockClear();
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns: jobColumns,
                rows: jobs,
                rowKey: (row: unknown) => (row as Job).id,
                sort: null,
                ...props,
            },
            slots: { ...jobSlots, ...slots } as never,
            global: { components: { RouterLink } },
        });
        mounted.push(wrapper);
        return wrapper;
    }

    const heads = (wrapper: VueWrapper): string[] =>
        wrapper.findAll('thead th').map((th) => th.text().replace(/[▲▼↕]/g, '').trim());
    const bodyRow = (wrapper: VueWrapper, index = 0): HTMLElement =>
        wrapper.findAll('tbody tr[data-testid="data-table-row"]')[index]!.element as HTMLElement;
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await flushPromises();
    };

    describe('the toolbar and the visible columns', () => {
        // Fails if: a table with no menu and no toolbar still draws an empty toolbar row.
        it('draws no toolbar row without a column menu or a toolbar', () => {
            const wrapper = mountJobs({ columnMenu: false });
            expect(wrapper.find('[data-testid="data-table-toolbar"]').exists()).toBe(false);
        });

        // Fails if: the toolbar slot's column menu still draws a menu when the menu is off.
        it('gives the toolbar slot an empty column menu when the menu is off', () => {
            const wrapper = mountJobs(
                { columnMenu: false },
                {
                    toolbar: ({ columnMenu }: { columnMenu: Component }) =>
                        h('div', { 'data-testid': 'own-toolbar' }, [h(columnMenu)]),
                },
            );
            expect(wrapper.find('[data-testid="own-toolbar"]').exists()).toBe(true);
            expect(wrapper.find('[data-testid="column-menu-trigger"]').exists()).toBe(false);
        });

        // Fails if: an unbound table draws nothing, or every column, instead of its defaults.
        it('shows the default-visible columns when visibleKeys is unset', () => {
            const wrapper = mountJobs();
            expect(heads(wrapper)).toEqual(['Job', 'Work', 'Customer']);
        });

        // Fails if: the table cannot hold its own columns, or stops reporting the change.
        it('keeps its own visible columns and still reports them', async () => {
            const wrapper = mountJobs();
            await pressElement(wrapper.find('[data-testid="column-menu-trigger"]').element);
            const box = inDocument('column-menu-option-customer');
            await pressElement(box);
            expect(heads(wrapper)).toEqual(['Job', 'Work']);
            expect(wrapper.emitted('update:visibleKeys')).toEqual([[['id', 'title']]]);
        });

        // Fails if: a column added after mount ignores its defaultVisible.
        it('shows a column added later unless it is hidden by default', async () => {
            const wrapper = mountJobs();
            await wrapper.setProps({
                columns: [
                    ...jobColumns,
                    { key: 'bike', label: 'Bike' },
                    { key: 'bay', label: 'Bay', defaultVisible: false },
                ],
            });
            expect(heads(wrapper)).toEqual(['Job', 'Work', 'Customer', 'Bike']);
        });

        // Fails if: the drawn order stops following the keys when asked to.
        it('draws columns in the order of the visible keys', () => {
            const wrapper = mountJobs({
                visibleKeys: ['due', 'customer', 'id'],
                columnOrder: 'visibleKeys',
            });
            expect(heads(wrapper)).toEqual(['Due', 'Customer', 'Job']);
        });

        // Fails if: an always-visible column the keys leave out is not drawn first.
        it('draws an unnamed always-visible column first', () => {
            const wrapper = mountJobs({
                columns: [{ ...jobColumns[0]!, alwaysVisible: true }, ...jobColumns.slice(1)],
                visibleKeys: ['due', 'customer'],
                columnOrder: 'visibleKeys',
            });
            expect(heads(wrapper)).toEqual(['Job', 'Due', 'Customer']);
        });
    });

    describe('column sizes and classes', () => {
        const styled: DataTableColumn[] = [
            {
                key: 'id',
                label: 'Job',
                width: '6rem',
                minWidth: '4rem',
                class: 'w-24',
                headClass: 'text-muted-foreground',
                cellClass: 'font-mono',
            },
            { key: 'title', label: 'Work', align: 'right', class: 'text-left' },
        ];

        // Fails if: a column's width gives way to a truncate column that takes all the room.
        it('holds a width beside a truncate column with none', () => {
            const wrapper = mountJobs({
                columns: [
                    { key: 'id', label: 'Job', width: '9rem' },
                    { key: 'title', label: 'Work', truncate: true },
                ],
            });
            const [id, title] = [
                ...(wrapper.element as HTMLElement).querySelectorAll<HTMLElement>('thead th'),
            ];
            expect([id!.style.width, id!.style.minWidth]).toEqual(['9rem', '9rem']);
            expect([title!.style.width, title!.style.minWidth]).toEqual(['100%', '']);
        });

        // Fails if: class, headClass or cellClass land on the wrong cells.
        it('puts class on head and cells, headClass on the head only, cellClass on cells only', () => {
            const wrapper = mountJobs({ columns: styled });
            const th = wrapper.findAll('thead th')[0]!.element;
            const td = wrapper.findAll('tbody td')[0]!.element;
            expect(th.className).toContain('w-24');
            expect(th.className).toContain('text-muted-foreground');
            expect(th.className).not.toContain('font-mono');
            expect(td.className).toContain('w-24');
            expect(td.className).toContain('font-mono');
            expect(td.className).not.toContain('text-muted-foreground');
        });

        // Fails if: the table's own alignment beats the caller's class.
        it("lets a column class win over the table's", () => {
            const wrapper = mountJobs({ columns: styled });
            const td = wrapper.findAll('tbody tr')[0]!.findAll('td')[1]!.element;
            expect(td.className).toContain('text-left');
            expect(td.className).not.toContain('text-right');
        });

        // Fails if: width and minWidth are not written on the head.
        it('writes width and minWidth on the head', () => {
            const wrapper = mountJobs({ columns: styled });
            const th = wrapper.findAll('thead th')[0]!.element as HTMLElement;
            expect(th.style.width).toBe('6rem');
            expect(th.style.minWidth).toBe('4rem');
        });

        // Fails if: a cut cell is not a tab stop with a tooltip, or one that fits still is.
        it('cuts a truncated cell and shows its text in a tooltip only while cut, without a name', async () => {
            // The engine measures an open tooltip with one, which jsdom does not have.
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    observe(): void {}
                    unobserve(): void {}
                    disconnect(): void {}
                },
            );
            const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get');
            vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
            wide.mockImplementation(function (this: HTMLElement) {
                return this.textContent?.includes('Brake') === true ? 300 : 50;
            });
            const wrapper = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
            });
            await wrapper.vm.$forceUpdate();
            await flushPromises();
            const spans = wrapper.findAll('[data-slot="data-table-cell-text"]');
            expect(spans).toHaveLength(2);
            expect(spans[0]!.attributes('tabindex')).toBe('0');
            expect(spans[0]!.attributes('data-slot')).toBe('data-table-cell-text');
            expect(spans[0]!.element.closest('[data-slot="tooltip-trigger"]')).toBeDefined();
            expect(spans[1]!.attributes('tabindex')).toBeUndefined();
            // A `span` with no role may carry no name (#374), and its text is whole in the document.
            (spans[0]!.element as HTMLElement).focus();
            await flushPromises();
            expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain('Brake');
            expect(wrapper.findAll('[data-slot="tooltip-name"]')).toHaveLength(0);
            for (const name of ['aria-label', 'aria-labelledby', 'aria-describedby']) {
                expect(spans[0]!.attributes(name)).toBeUndefined();
            }
            vi.unstubAllGlobals();
            vi.restoreAllMocks();
        });

        // Cuts the cells whose text names a brake job, as the case above does.
        const cutBrake = (): void => {
            const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get');
            vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
            wide.mockImplementation(function (this: HTMLElement) {
                return this.textContent?.includes('Brake') === true ? 300 : 50;
            });
        };

        // Fails if: a cut cell, which is a tab stop, draws only the browser's outline instead of
        // the recipe's ring, outset as the cut link in the same cell draws it: the cell's padding
        // and the table box's block padding leave the ring and its gap room.
        it("draws the recipe's outset focus ring on a cut cell", async () => {
            cutBrake();
            const wrapper = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
            });
            await wrapper.vm.$forceUpdate();
            await flushPromises();
            const span = wrapper.get('[data-slot="data-table-cell-text"]').element;
            for (const name of [
                'outline-none',
                'focus-visible:ring-2',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
            ]) {
                expect(span.classList.contains(name)).toBe(true);
            }
            expect(span.getAttribute('class')).not.toContain('ring-inset');
            vi.restoreAllMocks();
        });

        // Fails if: a row link ignores the application's link door.
        it('draws a row link through the link door', async () => {
            const navigate = vi.fn();
            const wrapper = mount(DataTable, {
                attachTo: document.body,
                props: {
                    columns: jobColumns,
                    rows: jobs,
                    rowKey: (row: unknown) => (row as Job).id,
                    sort: null,
                    rowHref: (row: unknown) => `/jobs/${(row as Job).id}`,
                },
                slots: jobSlots as never,
                global: {
                    components: { RouterLink },
                    plugins: [createLinkDoor({ navigate, href: (to) => `/bench${String(to)}` })],
                },
            });
            mounted.push(wrapper);
            await flushPromises();
            const anchor = bodyRow(wrapper).querySelector('a[data-slot="data-table-row-link"]')!;
            expect(anchor.getAttribute('href')).toBe(`/bench/jobs/${jobs[0]!.id}`);
            const event = new MouseEvent('click', { bubbles: true, cancelable: true });
            anchor.dispatchEvent(event);
            expect(navigate).toHaveBeenCalledWith(`/jobs/${jobs[0]!.id}`, event);
            expect(push).not.toHaveBeenCalled();
        });

        // Fails if: a truncated link column adds a second tab stop beside its anchor, or the
        // anchor is not the cut element.
        it('cuts the anchor itself in a truncated link column', async () => {
            cutBrake();
            const wrapper = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
                rowHref: (row: unknown) => `/jobs/${(row as Job).id}`,
            });
            await wrapper.vm.$forceUpdate();
            await flushPromises();
            const cell = bodyRow(wrapper).querySelector('td')!;
            const anchor = cell.querySelector('a[data-slot="data-table-row-link"]')!;
            expect(anchor.classList.contains('truncate')).toBe(true);
            // Only as wide as its text: the room beside it is the row's.
            expect(anchor.className).toContain('inline-block max-w-full');
            expect(anchor.classList.contains('block')).toBe(false);
            expect(anchor.hasAttribute('tabindex')).toBe(false);
            expect(cell.querySelector('[data-slot="data-table-cell-text"]')).toBeNull();
            expect(cell.querySelectorAll('a, [tabindex]')).toHaveLength(1);
            vi.restoreAllMocks();
        });

        // Fails if: the table's observer outlives it.
        it('lets go of its observer when it unmounts', async () => {
            const disconnect = vi.fn();
            const built = vi.fn();
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    constructor() {
                        built();
                    }
                    observe(): void {}
                    unobserve(): void {}
                    disconnect = disconnect;
                },
            );
            const wrapper = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
            });
            await flushPromises();
            expect(built).toHaveBeenCalledTimes(1);
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);
            expect(disconnect).toHaveBeenCalled();
            vi.unstubAllGlobals();
        });
    });

    describe('the footer', () => {
        const footer = { footer: () => h('nav', { 'data-testid': 'pager' }, 'Pager') };

        // Fails if: the footer is drawn outside the table or spans fewer cells than the head.
        it('draws the footer inside the table across every column', () => {
            const wrapper = mountJobs({}, footer);
            const cell = wrapper.get('tfoot td').element as HTMLTableCellElement;
            expect(cell.colSpan).toBe(wrapper.findAll('thead tr:first-child th').length);
            expect(
                cell.querySelector('[data-slot="data-table-footer"] [data-testid="pager"]'),
            ).not.toBeNull();
        });

        // Fails if: the footer goes away while the table loads or has nothing to show.
        it('draws the footer while loading and when empty', async () => {
            const wrapper = mountJobs({ rows: [], loading: true }, footer);
            expect(wrapper.find('tfoot [data-testid="pager"]').exists()).toBe(true);
            await wrapper.setProps({ loading: false });
            expect(wrapper.find('[data-testid="data-table-empty"]').exists()).toBe(true);
            expect(wrapper.find('tfoot [data-testid="pager"]').exists()).toBe(true);
        });

        // Fails if: a table without a footer draws an empty one.
        it('draws no tfoot without a footer', () => {
            expect(mountJobs().find('tfoot').exists()).toBe(false);
        });
    });

    describe('the sort cycle', () => {
        // Fails if: asc-desc returns to no sort.
        it('cycles without none under asc-desc', async () => {
            const wrapper = mountJobs({ sortCycle: 'asc-desc' });
            for (let press = 0; press < 3; press += 1) {
                await wrapper.get('[data-testid="sortable-head-button"]').trigger('click');
                const all = wrapper.emitted('update:sort')!;
                await wrapper.setProps({ sort: all[all.length - 1]![0] });
            }
            expect(wrapper.emitted('update:sort')).toEqual([
                [{ column: 'id', direction: 'asc' }],
                [{ column: 'id', direction: 'desc' }],
                [{ column: 'id', direction: 'asc' }],
            ]);
        });
    });

    describe('rows that are links', () => {
        const linked = {
            rowHref: (row: unknown) =>
                (row as Job).id === 1042 ? `/jobs/${(row as Job).id}` : undefined,
        };
        const anchors = (wrapper: VueWrapper) =>
            wrapper.findAll('a[data-slot="data-table-row-link"]');

        // Fails if: a linked row is not one anchor in its link column, or an unlinked row has one.
        it('wraps the link column content in one anchor, and none for a row without a link', () => {
            const wrapper = mountJobs(linked);
            expect(anchors(wrapper)).toHaveLength(1);
            expect(anchors(wrapper)[0]!.attributes('href')).toBe('/jobs/1042');
            expect(anchors(wrapper)[0]!.text()).toBe('W-1042');
            expect(anchors(wrapper)[0]!.element.closest('td')).toBe(
                bodyRow(wrapper).querySelector('td'),
            );
        });

        // Fails if: rowLinkLabel does not name the link, or a missing column is not skipped.
        it('names the link with rowLinkLabel and falls back to the first drawn column', () => {
            const wrapper = mountJobs({
                ...linked,
                rowLinkColumn: 'gone',
                rowLinkLabel: (row: unknown) => `W-${(row as Job).id}, ${(row as Job).title}`,
            });
            expect(anchors(wrapper)[0]!.attributes('aria-label')).toBe('W-1042, Brake bleed');
            expect(anchors(wrapper)[0]!.text()).toBe('W-1042');
        });

        // Fails if: the link column the caller named is not the one that holds the link.
        it('puts the link in the named column', () => {
            const wrapper = mountJobs({ ...linked, rowLinkColumn: 'title' });
            expect(anchors(wrapper)[0]!.text()).toBe('Brake bleed');
        });

        // Fails if: an in-app link is not handed to the application's router.
        it('hands the link to the registered RouterLink', () => {
            const wrapper = mountJobs(linked);
            const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            anchors(wrapper)[0]!.element.dispatchEvent(event);
            expect(push).toHaveBeenCalledWith('/jobs/1042');
            expect(event.defaultPrevented).toBe(true);
        });

        // Fails if: a press on a plain cell of a linked activatable row activates instead of
        // following the link.
        it('follows the link from a press on a plain cell of an activatable row', async () => {
            const wrapper = mountJobs({ ...linked, rowActivatable: true });
            const cell = bodyRow(wrapper).querySelectorAll('td')[1]!;
            cell.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            await flushPromises();
            expect(push).toHaveBeenCalledTimes(1);
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        // Fails if: Enter on a linked row activates instead of following the link.
        it('follows the link on Enter on the row', async () => {
            const wrapper = mountJobs({ ...linked, rowActivatable: true });
            const row = bodyRow(wrapper);
            row.focus();
            row.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
            );
            await flushPromises();
            expect(push).toHaveBeenCalledWith('/jobs/1042');
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        // Fails if: a row without a link stops activating.
        it('still activates a row without a link', async () => {
            const wrapper = mountJobs({ ...linked, rowActivatable: true });
            bodyRow(wrapper, 1)
                .querySelectorAll('td')[1]!
                .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            await flushPromises();
            expect(wrapper.emitted('rowActivate')).toHaveLength(1);
            expect(push).not.toHaveBeenCalled();
        });

        // Fails if: a modified or middle press on a plain cell follows the link.
        it('does not follow on a modified or middle press on a cell', async () => {
            const wrapper = mountJobs({ ...linked, rowActivatable: true });
            const cell = bodyRow(wrapper).querySelectorAll('td')[1]!;
            cell.dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }));
            cell.dispatchEvent(new MouseEvent('click', { bubbles: true, button: 1 }));
            await flushPromises();
            expect(push).not.toHaveBeenCalled();
            expect(wrapper.emitted('rowActivate')).toBeUndefined();
        });

        // Fails if: a link makes rows pressable in a table that did not ask for it.
        it('does not make rows pressable without rowActivatable', async () => {
            const wrapper = mountJobs(linked);
            bodyRow(wrapper)
                .querySelectorAll('td')[1]!
                .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
            await flushPromises();
            expect(push).not.toHaveBeenCalled();
            expect(bodyRow(wrapper).hasAttribute('tabindex')).toBe(false);
        });
    });

    describe('naming rows', () => {
        // Fails if: rowLabel does not reach the row's box.
        it('names each box with rowLabel', () => {
            const wrapper = mountJobs({
                selectedKeys: [],
                rowLabel: (row: unknown) => `Job ${(row as Job).id}`,
            });
            expect(
                wrapper.get('[data-testid="data-table-select-1042"]').attributes('aria-label'),
            ).toBe('Select Job 1042');
        });

        // Fails if: an empty name or no rowLabel loses the plain name.
        it('keeps the plain name without rowLabel or for an empty one', () => {
            const wrapper = mountJobs({ selectedKeys: [], rowLabel: () => '' });
            expect(
                wrapper.get('[data-testid="data-table-select-1042"]').attributes('aria-label'),
            ).toBe('Select row');
        });
    });

    describe('the row menu', () => {
        const handler = vi.fn();
        const menu = {
            rowActions: (row: unknown) =>
                (row as Job).id === 1042
                    ? [
                          { label: 'Mark as ready', handler, testid: 'ready' },
                          { label: 'Open job card', href: '/jobs/1042', testid: 'open' },
                      ]
                    : [],
            rowLabel: (row: unknown) => `Job ${(row as Job).id}`,
        };
        const panel = (): HTMLElement | null => document.body.querySelector('[role="menu"]');
        const contextOn = (target: Element, init: MouseEventInit = {}): MouseEvent => {
            const event = new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                clientX: 120,
                clientY: 80,
                ...init,
            });
            target.dispatchEvent(event);
            return event;
        };

        // Fails if: a row with actions has no kebab, or a row with none draws one.
        it('draws a kebab per row with actions and none for an empty list', () => {
            const wrapper = mountJobs(menu);
            expect(wrapper.find('[data-testid="data-table-row-menu-1042"]').exists()).toBe(true);
            expect(wrapper.find('[data-testid="data-table-row-menu-1043"]').exists()).toBe(false);
            const span = wrapper.get('[data-testid="data-table-row-menu-1042"]').element
                .parentElement!;
            expect(span.dataset.slot).toBe('row-actions');
            expect(span.closest('td')!.hasAttribute('data-actions-cell')).toBe(true);
        });

        // Fails if: the kebab is not named by the row.
        it('names the kebab with rowLabel', () => {
            const wrapper = mountJobs(menu);
            expect(
                wrapper.get('[data-testid="data-table-row-menu-1042"]').attributes('aria-label'),
            ).toBe('Actions for Job 1042');
        });

        // Fails if: the actions slot and the kebab do not share the cell, slot first.
        it('draws actions slot content before the kebab', () => {
            const wrapper = mountJobs(menu, {
                actions: () => h('button', { type: 'button', 'data-testid': 'own-action' }, 'Edit'),
            });
            const cell = wrapper.get('[data-testid="own-action"]').element.closest('td')!;
            expect(cell.querySelector('[data-testid="data-table-row-menu-1042"]')).not.toBeNull();
            expect(cell.firstElementChild!.getAttribute('data-testid')).toBe('own-action');
        });

        // Fails if: a right-click on the row does not open its menu in place of the browser's.
        it('opens the row menu at the pointer on a right-click', async () => {
            const wrapper = mountJobs(menu);
            const event = contextOn(bodyRow(wrapper).querySelectorAll('td')[1]!);
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panel()).not.toBeNull();
            expect(document.body.querySelector('[data-testid="ready"]')).not.toBeNull();
        });

        // Fails if: the row menu takes the browser's menu away from a link, a field or a
        // selection.
        it("leaves the browser's menu on a link, a field and selected text", async () => {
            const wrapper = mountJobs(
                { ...menu, rowHref: () => '/jobs/1042' },
                { 'cell:title': () => h('input', { 'data-testid': 'field' }) },
            );
            const onLink = contextOn(wrapper.get('a[data-slot="data-table-row-link"]').element);
            const onField = contextOn(wrapper.get('[data-testid="field"]').element);
            const range = document.createRange();
            range.selectNodeContents(bodyRow(wrapper).querySelectorAll('td')[2]!);
            document.getSelection()!.addRange(range);
            // The selection counts when the right press went down in it (core's keepsBrowserMenu).
            bodyRow(wrapper)
                .querySelectorAll('td')[2]!
                .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
            const onSelection = contextOn(bodyRow(wrapper).querySelectorAll('td')[2]!);
            await settle();
            expect([onLink, onField, onSelection].map((e) => e.defaultPrevented)).toEqual([
                false,
                false,
                false,
            ]);
            expect(panel()).toBeNull();
        });

        // Fails if: a row with no actions takes the browser's menu away.
        it('opens nothing on a row whose list is empty', async () => {
            const wrapper = mountJobs(menu);
            const event = contextOn(bodyRow(wrapper, 1).querySelectorAll('td')[1]!);
            await settle();
            expect(event.defaultPrevented).toBe(false);
            expect(panel()).toBeNull();
        });

        // Fails if: the ContextMenu key or Shift+F10 on a focused row opens nothing.
        it.each([
            ['ContextMenu', { key: 'ContextMenu' }],
            ['Shift+F10', { key: 'F10', shiftKey: true }],
        ])('opens from %s on a focused row', async (_name, init) => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            const row = bodyRow(wrapper);
            row.focus();
            // A row scrolled out of sight since it took the focus is brought back first (#371).
            const shown = vi.fn();
            row.scrollIntoView = shown;
            const event = new KeyboardEvent('keydown', {
                bubbles: true,
                cancelable: true,
                ...init,
            });
            row.dispatchEvent(event);
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
            expect(panel()).not.toBeNull();
            expect(document.activeElement?.getAttribute('data-testid')).toBe('ready');
        });

        // The row's box, so a point can lie inside or outside it.
        const boxed = (row: HTMLElement): HTMLElement => {
            const box = { x: 0, y: 60, left: 0, top: 60, right: 800, bottom: 100 };
            row.getBoundingClientRect = () => ({ ...box, width: 800, height: 40 }) as DOMRect;
            return row;
        };
        const pointOf = (wrapper: VueWrapper): unknown =>
            wrapper.findComponent(RowActionsMenu).props('point');
        const pressKey = (target: Element, type: 'keydown' | 'keyup'): KeyboardEvent => {
            const event = new KeyboardEvent(type, {
                key: 'ContextMenu',
                bubbles: true,
                cancelable: true,
            });
            target.dispatchEvent(event);
            return event;
        };

        // Fails if: a pointer right-click on the row does not open at the pointer.
        it('opens at the pointer for a point inside the row', async () => {
            const wrapper = mountJobs(menu);
            contextOn(boxed(bodyRow(wrapper)).querySelectorAll('td')[1]!, {
                clientX: 120,
                clientY: 80,
            });
            await settle();
            expect(pointOf(wrapper)).toEqual({ x: 120, y: 80 });
        });

        // Fails if: a contextmenu the platform raised from the keyboard, at a point of its own
        // choosing outside the row, opens there instead of at the row.
        it.each([
            [0, 0],
            [120, 400],
        ])('opens at the row for a point outside it (%s, %s)', async (clientX, clientY) => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            const event = contextOn(boxed(bodyRow(wrapper)), { clientX, clientY });
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panel()).not.toBeNull();
            expect(pointOf(wrapper)).toBeNull();
        });

        // Fails if: the contextmenu a platform raises on the key's keydown, while focus is on the
        // row, opens the menu a second time at a point.
        it("cancels the key's own contextmenu on the row and opens nothing again", async () => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            const row = boxed(bodyRow(wrapper));
            row.focus();
            pressKey(row, 'keydown');
            const event = contextOn(row, { clientX: 120, clientY: 80 });
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(pointOf(wrapper)).toBeNull();
            expect(document.body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        });

        // Fails if: the contextmenu a platform raises on the key's keyup, when focus is already
        // in the menu's panel, opens the browser's menu over the row's.
        it("cancels the key's own contextmenu raised on keyup in the panel", async () => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            const row = bodyRow(wrapper);
            row.focus();
            pressKey(row, 'keydown');
            await settle();
            const inPanel = document.activeElement!;
            expect(inPanel.getAttribute('data-testid')).toBe('ready');
            pressKey(inPanel, 'keyup');
            const event = contextOn(inPanel, { clientX: 0, clientY: 0 });
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panel()).not.toBeNull();
            expect(pointOf(wrapper)).toBeNull();
        });

        // Fails if: a table with no row menu takes the browser's menu, or the key, away.
        it("leaves the key and the browser's menu alone without row actions", async () => {
            const wrapper = mountJobs({ rowActivatable: true });
            const row = bodyRow(wrapper);
            row.focus();
            const key = pressKey(row, 'keydown');
            const event = contextOn(row, { clientX: 0, clientY: 0 });
            await settle();
            expect([key.defaultPrevented, event.defaultPrevented]).toEqual([false, false]);
            expect(panel()).toBeNull();
        });

        // Fails if: a menu opened from the row of an activatable table returns focus elsewhere.
        it('returns focus to the row after a right-click menu in an activatable table', async () => {
            const wrapper = mountJobs({ ...menu, rowActivatable: true });
            const row = bodyRow(wrapper);
            row.focus();
            contextOn(row.querySelectorAll('td')[1]!);
            await settle();
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(row);
        });

        // Fails if: the kebab's own menu stops returning focus to the kebab.
        it('returns focus to the kebab otherwise', async () => {
            const wrapper = mountJobs(menu);
            const kebab = wrapper.get('[data-testid="data-table-row-menu-1042"]')
                .element as HTMLElement;
            contextOn(bodyRow(wrapper).querySelectorAll('td')[1]!);
            await settle();
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await settle();
            expect(document.activeElement).toBe(kebab);
        });

        // Fails if: a command row's action does not run from the row menu.
        it('runs a command row from the row menu', async () => {
            handler.mockClear();
            const wrapper = mountJobs(menu);
            contextOn(bodyRow(wrapper).querySelectorAll('td')[1]!);
            await settle();
            document.body.querySelector<HTMLElement>('[data-testid="ready"]')!.click();
            await settle();
            expect(handler).toHaveBeenCalledTimes(1);
        });
    });
});

describe('DataTable names', () => {
    function mountNamed(attrs: Record<string, unknown>) {
        const wrapper = mount(
            defineComponent({
                setup: () => () => [
                    h('h2', { id: 'bench-heading' }, 'Jobs on the bench'),
                    h(
                        DataTable,
                        {
                            ...attrs,
                            columns,
                            rows,
                            rowKey: (r: unknown) => (r as Row).id,
                            visibleKeys: ['name', 'city'],
                            sort: null,
                            columnMenu: false,
                        } as never,
                        cellSlots as never,
                    ),
                ],
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        return {
            outer: document.querySelector('[data-testid="data-table"]')!,
            container: document.querySelector('[data-slot="table-container"]')!,
            table: document.querySelector('table')!,
        };
    }

    // Fails if: a flat table keeps its name on the outer box, where it names no table at all.
    it('puts aria-label on the table element of a flat table', () => {
        const { outer, container, table } = mountNamed({ 'aria-label': 'Jobs on the bench' });
        expect(table.getAttribute('aria-label')).toBe('Jobs on the bench');
        expect(outer.hasAttribute('aria-label')).toBe(false);
        expect(container.hasAttribute('aria-label')).toBe(false);
    });

    it('puts aria-labelledby on the table element, so a heading names the table', () => {
        const { outer, container, table } = mountNamed({ 'aria-labelledby': 'bench-heading' });
        const id = table.getAttribute('aria-labelledby');
        expect(id).toBe('bench-heading');
        expect(document.getElementById(id!)!.textContent).toBe('Jobs on the bench');
        expect(outer.hasAttribute('aria-labelledby')).toBe(false);
        expect(container.hasAttribute('aria-labelledby')).toBe(false);
    });

    // Fails if: an empty name is written as an empty attribute, which names the table nothing.
    it('writes nothing for an empty name', () => {
        const { outer, container, table } = mountNamed({ 'aria-label': '' });
        for (const el of [outer, container, table]) {
            expect(el.hasAttribute('aria-label')).toBe(false);
        }
    });
});

// `rowActivatable` as a predicate: a row it refuses is not a stop in a flat table, takes no press
// and no Enter, and hands the tab stop on; the rest of the table behaves as with `true`.
describe('DataTable rows that open per row', () => {
    interface Bike {
        id: number;
        name: string;
        status: 'waiting' | 'collected';
    }
    const bikes: Bike[] = [
        { id: 1, name: 'Tourer', status: 'collected' },
        { id: 2, name: 'Fixie', status: 'waiting' },
        { id: 3, name: 'Cargo', status: 'collected' },
        { id: 4, name: 'Gravel', status: 'waiting' },
    ];
    const opens = (row: unknown): boolean => (row as Bike).status !== 'collected';

    function mountBikes(props: Record<string, unknown> = {}) {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns: [
                    { key: 'name', label: 'Bike' },
                    { key: 'status', label: 'Status' },
                ],
                rows: bikes,
                rowKey: (row: unknown) => (row as Bike).id,
                visibleKeys: ['name', 'status'],
                sort: null,
                columnMenu: false,
                rowActivatable: opens,
                ...props,
            } as never,
            slots: {
                'cell:name': ({ row }: { row: Bike }) => h('span', row.name),
                'cell:status': ({ row }: { row: Bike }) => h('span', row.status),
            } as never,
        });
        mounted.push(wrapper);
        return wrapper;
    }

    const rowOf = (id: number): HTMLTableRowElement =>
        document.querySelector<HTMLTableRowElement>(`tbody tr[data-row-key="${id}"]`)!;
    const stops = (): (string | null)[] =>
        Array.from(document.querySelectorAll('tbody tr[data-row-key]')).map((tr) =>
            tr.getAttribute('tabindex'),
        );
    const focusedKey = (): string | null =>
        document.activeElement?.getAttribute('data-row-key') ?? null;
    const press = (target: Element, name: string): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event;
    };
    const settle = async (): Promise<void> => {
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();
    };

    // Fails if: a refused row keeps any mark of a stop or of a row that opens.
    it('draws a refused row with no stop, no pointer and no ring', () => {
        mountBikes({ rowActions: () => [{ label: 'Tag', handler: () => undefined }] });
        const refused = rowOf(1);
        expect(refused.hasAttribute('tabindex')).toBe(false);
        expect(refused.hasAttribute('data-body-row')).toBe(false);
        expect(refused.hasAttribute('aria-haspopup')).toBe(false);
        expect(refused.className).not.toContain('cursor-pointer');
        expect(refused.className).not.toContain('outline-solid');
        const open = rowOf(2);
        expect(open.getAttribute('tabindex')).toBe('0');
        expect(open.hasAttribute('data-body-row')).toBe(true);
        expect(open.getAttribute('aria-haspopup')).toBe('menu');
        expect(open.className).toContain('cursor-pointer');
        expect(open.className).toContain('focus-visible:outline-solid');
    });

    // Fails if: the stop stays on the first drawn row although it does not open.
    it('puts the tab stop on the first row that opens', () => {
        mountBikes();
        expect(stops()).toEqual([null, '0', null, '-1']);
    });

    // Fails if: the arrows, Home or End land on a refused row.
    it('walks past a refused row with the arrows, Home and End', async () => {
        mountBikes();
        rowOf(2).focus();
        press(rowOf(2), 'ArrowDown');
        await flushPromises();
        expect(focusedKey()).toBe('4');
        press(rowOf(4), 'ArrowUp');
        await flushPromises();
        expect(focusedKey()).toBe('2');
        press(rowOf(2), 'End');
        await flushPromises();
        expect(focusedKey()).toBe('4');
        press(rowOf(4), 'Home');
        await flushPromises();
        expect(focusedKey()).toBe('2');
    });

    // Fails if: a press or Enter on a refused row emits rowActivate.
    it('emits nothing for a press or Enter on a refused row', async () => {
        const wrapper = mountBikes();
        rowOf(1).querySelector('td')!.click();
        const enter = press(rowOf(1), 'Enter');
        await flushPromises();
        expect(enter.defaultPrevented).toBe(false);
        expect(wrapper.emitted('rowActivate')).toBeUndefined();
        rowOf(2).querySelector('td')!.click();
        expect(wrapper.emitted('rowActivate')).toEqual([[bikes[1]]]);
    });

    // Fails if: every row refused still leaves a tab stop, or a key effect.
    it('leaves no tab stop when no row opens', () => {
        mountBikes({ rowActivatable: () => false });
        expect(stops()).toEqual([null, null, null, null]);
        expect(document.querySelectorAll('tbody [tabindex="0"]')).toHaveLength(0);
    });

    // Fails if (Review focus 1): the predicate is not asked again when state it reads outside
    // the row changes while the rows array stays the same.
    it('asks the predicate again when state it reads changes, rows unchanged', async () => {
        const held = ref<number[]>([]);
        const wrapper = mountBikes({
            rowActivatable: (row: unknown) => !held.value.includes((row as Bike).id),
        });
        expect(stops()).toEqual(['0', '-1', '-1', '-1']);
        expect(rowOf(3).className).toContain('cursor-pointer');
        held.value = [1, 3];
        await flushPromises();
        expect(stops()).toEqual([null, '0', null, '-1']);
        expect(rowOf(3).className).not.toContain('cursor-pointer');
        rowOf(3).querySelector('td')!.click();
        expect(wrapper.emitted('rowActivate')).toBeUndefined();
        held.value = [];
        await flushPromises();
        expect(stops()).toEqual(['0', '-1', '-1', '-1']);
    });

    // Fails if: a focused row that stops opening keeps the focus it can no longer take, or the
    // stop stays with it.
    it('hands focus to the stop at its position when the focused row stops opening', async () => {
        const held = ref<number[]>([]);
        mountBikes({ rowActivatable: (row: unknown) => !held.value.includes((row as Bike).id) });
        rowOf(2).focus();
        await flushPromises();
        expect(focusedKey()).toBe('2');
        held.value = [2];
        await settle();
        expect(focusedKey()).toBe('3');
        expect(stops()).toEqual(['-1', null, '0', '-1']);
        held.value = [];
        await settle();
        expect(stops()).toEqual(['-1', '-1', '0', '-1']);
    });

    // Fails if: a refused row's link stops being a link, or a press on its plain cells follows it.
    it("keeps a refused row's link a link and follows it from no plain cell", async () => {
        const followed = vi.fn((event: Event) => event.preventDefault());
        const wrapper = mountBikes({ rowHref: (row: unknown) => `/bikes/${(row as Bike).id}` });
        const anchor = rowOf(1).querySelector<HTMLAnchorElement>(
            'a[data-slot="data-table-row-link"]',
        )!;
        expect(anchor.getAttribute('href')).toBe('/bikes/1');
        anchor.addEventListener('click', followed);
        rowOf(1).querySelectorAll('td')[1]!.click();
        press(rowOf(1), 'Enter');
        await flushPromises();
        expect(followed).not.toHaveBeenCalled();
        expect(wrapper.emitted('rowActivate')).toBeUndefined();
        anchor.click();
        expect(followed).toHaveBeenCalledTimes(1);
    });
});

// A row's panel caret takes the row's name from `rowLabel`, as a tree row's caret does.
describe('DataTable panel caret names', () => {
    function mountPanels(props: Record<string, unknown> = {}) {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns,
                rows,
                rowKey: (row: unknown) => (row as Row).id,
                visibleKeys: ['name', 'city'],
                sort: null,
                columnMenu: false,
                expandedKeys: [1],
                ...props,
            } as never,
            slots: {
                ...cellSlots,
                expanded: ({ row }: { row: Row }) => h('p', row.note),
            } as never,
        });
        mounted.push(wrapper);
        return wrapper;
    }
    const caretOf = (wrapper: VueWrapper, id: number) =>
        wrapper.get(`[data-testid="data-table-expand-${id}"]`).attributes('aria-label');

    // Fails if: the panel caret keeps the plain words while the table can name the row.
    it('names the caret with rowLabel, open and shut', () => {
        const wrapper = mountPanels({ rowLabel: (row: unknown) => `Bike ${(row as Row).name}` });
        expect(caretOf(wrapper, 1)).toBe('Collapse Bike Ada');
        expect(caretOf(wrapper, 2)).toBe('Expand Bike Bob');
    });

    // Fails if: a table without rowLabel loses today's words.
    it('keeps the plain words without rowLabel', () => {
        const wrapper = mountPanels();
        expect(caretOf(wrapper, 1)).toBe('Collapse');
        expect(caretOf(wrapper, 2)).toBe('Expand');
    });

    // Fails if: an empty name is written into the words.
    it('keeps the plain words for an empty name', () => {
        const wrapper = mountPanels({ rowLabel: () => '' });
        expect(caretOf(wrapper, 1)).toBe('Collapse');
        expect(caretOf(wrapper, 2)).toBe('Expand');
    });

    // Fails if: the caret column's heading takes a row's name.
    it('keeps the plain heading over the caret column', () => {
        const wrapper = mountPanels({ rowLabel: (row: unknown) => `Bike ${(row as Row).name}` });
        expect(wrapper.findAll('thead th')[0]!.text()).toBe('Expand');
    });

    // A tree row with a panel draws two carets: the tree's and the panel's. Both read the row's
    // name; each says its own state.
    it('names both carets of a tree row that has a panel', () => {
        interface Node extends Row {
            parent: number | null;
        }
        const nodes: Node[] = [
            { id: 1, parent: null, name: 'Ada', city: 'Leeds', note: 'a' },
            { id: 2, parent: 1, name: 'Bob', city: 'York', note: 'b' },
        ];
        const wrapper = mountPanels({
            rows: nodes,
            parentKey: (row: unknown) => (row as Node).parent,
            openKeys: [],
            rowLabel: (row: unknown) => `Bike ${(row as Row).name}`,
        });
        const tree = wrapper.get('[data-row-key="1"] [data-slot="data-table-tree-cell"] button');
        expect(tree.attributes('aria-label')).toBe('Expand Bike Ada');
        expect(caretOf(wrapper, 1)).toBe('Collapse Bike Ada');
    });
});

// A group header's caret takes the group's name from `groupLabel`.
describe('DataTable group caret names', () => {
    const grouped: Row[] = [
        { id: 1, name: 'Ada', city: 'Leeds', note: 'a' },
        { id: 2, name: 'Bob', city: 'Leeds', note: 'b' },
        { id: 3, name: 'Cem', city: 'York', note: 'c' },
    ];
    function mountGroups(props: Record<string, unknown> = {}) {
        const wrapper = mount(DataTable, {
            attachTo: document.body,
            props: {
                columns,
                rows: grouped,
                rowKey: (row: unknown) => (row as Row).id,
                visibleKeys: ['name', 'city'],
                sort: null,
                columnMenu: false,
                groupKey: (row: unknown) => (row as Row).city,
                collapsedGroups: ['York'],
                ...props,
            } as never,
            slots: cellSlots as never,
        });
        mounted.push(wrapper);
        return wrapper;
    }
    const caretOf = (wrapper: VueWrapper, key: string) =>
        wrapper
            .get(`[data-testid="data-table-group"][data-group-key="${key}"] button`)
            .attributes('aria-label');

    // Fails if: the group caret keeps the plain words while the caller names the group.
    it('names the caret with groupLabel, open and folded', () => {
        const wrapper = mountGroups({
            groupLabel: (key: string | number, inGroup: Row[]) => `${key} (${inGroup.length})`,
        });
        expect(caretOf(wrapper, 'Leeds')).toBe('Collapse group Leeds (2)');
        expect(caretOf(wrapper, 'York')).toBe('Expand group York (1)');
    });

    // Fails if: a table without groupLabel loses today's words.
    it('keeps the plain words without groupLabel', () => {
        const wrapper = mountGroups();
        expect(caretOf(wrapper, 'Leeds')).toBe('Collapse group');
        expect(caretOf(wrapper, 'York')).toBe('Expand group');
    });

    // Fails if: an empty name is written into the words.
    it('keeps the plain words for an empty name', () => {
        const wrapper = mountGroups({ groupLabel: () => '' });
        expect(caretOf(wrapper, 'Leeds')).toBe('Collapse group');
        expect(caretOf(wrapper, 'York')).toBe('Expand group');
    });

    // Fails if: the named words do not come from the label contract.
    it('takes the named words from the label contract', () => {
        const wrapper = mount(
            defineComponent({
                setup() {
                    provideUiLabels({
                        tableExpandGroupNamed: 'Open {group}',
                        tableCollapseGroupNamed: 'Shut {group}',
                    });
                    return () =>
                        h(
                            DataTable,
                            {
                                columns,
                                rows: grouped,
                                rowKey: (row: unknown) => (row as Row).id,
                                visibleKeys: ['name', 'city'],
                                sort: null,
                                columnMenu: false,
                                groupKey: (row: unknown) => (row as Row).city,
                                collapsedGroups: ['York'],
                                groupLabel: (key: string | number) => String(key),
                            } as never,
                            cellSlots as never,
                        );
                },
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect(caretOf(wrapper, 'Leeds')).toBe('Shut Leeds');
        expect(caretOf(wrapper, 'York')).toBe('Open York');
    });

    // Rows whose key is null draw no header, so groupLabel is not asked about them.
    it('never asks groupLabel about rows without a group', () => {
        const groupLabel = vi.fn((key: string | number) => String(key));
        const wrapper = mountGroups({
            rows: [...grouped, { id: 4, name: 'Dee', city: '', note: 'd' }],
            groupKey: (row: unknown) => ((row as Row).city === '' ? null : (row as Row).city),
            groupLabel,
        });
        expect(wrapper.findAll('[data-testid="data-table-group"]')).toHaveLength(2);
        expect(groupLabel.mock.calls.map(([key]) => key).sort()).toEqual(['Leeds', 'York']);
        expect(wrapper.find('[data-row-key="4"]').exists()).toBe(true);
    });
});
