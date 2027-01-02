import { DEFAULT_UI_LABELS, type DataTableColumn, type TableSort } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { LinkDoorProvider } from '../../linkDoor';
import { Dialog } from '../dialog';
import { RowActions } from '../row-actions';
import { DataTable } from './DataTable';
import type { DataTableProps } from './DataTable';
import { PINNED_CELL_HOVER_WASH, PINNED_CELL_SELECTED_WASH } from './pinned';

installDomShims();

afterEach(() => {
    cleanup();
    // A pointer press ends a key's hold on the next contextmenu (`holdKeyContextmenu`), which a
    // case that presses the ContextMenu key with no keyup would otherwise leave to the next case.
    document.dispatchEvent(new Event('pointerdown'));
    window.getSelection()?.removeAllRanges();
    document.body.replaceChildren();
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

const cells: DataTableProps<Row>['cells'] = {
    name: ({ row }) => <strong data-testid="name-cell">{row.name}</strong>,
    city: ({ row }) => <span data-testid="city-cell">{row.city}</span>,
    note: ({ row }) => <em data-testid="note-cell">{row.note}</em>,
};

interface MountOptions {
    visibleKeys?: string[];
    sort?: TableSort;
    loading?: boolean;
    emptyText?: string;
    rows?: Row[];
    cols?: DataTableColumn[];
    withActions?: boolean;
    // Renders a caller-owned toolbar through the `toolbar` render prop. `placeMenu: false` leaves
    // the ColumnMenu out of it on purpose.
    toolbar?: { placeMenu: boolean };
    rowActivatable?: boolean;
    withExpanded?: boolean;
    expandedKeys?: (string | number)[];
    flush?: boolean;
    loadingText?: string;
    // The `empty` prop: a node or a render function.
    empty?: DataTableProps<Row>['empty'];
}

function makeSpies() {
    return {
        onVisibleKeysChange: vi.fn<(keys: string[]) => void>(),
        onSortChange: vi.fn<(sort: TableSort) => void>(),
        onRowActivate: vi.fn<(row: Row) => void>(),
        onExpandedKeysChange: vi.fn<(keys: (string | number)[]) => void>(),
        onCollapsedGroupsChange: vi.fn<(keys: (string | number)[]) => void>(),
        onSelectedKeysChange: vi.fn<(keys: (string | number)[]) => void>(),
    };
}

type Spies = ReturnType<typeof makeSpies>;

function tableFor(options: MountOptions, spies: Spies) {
    return (
        <DataTable<Row>
            columns={options.cols ?? columns}
            rows={options.rows ?? rows}
            rowKey={(row) => row.id}
            visibleKeys={options.visibleKeys ?? ['name', 'city']}
            sort={options.sort ?? null}
            loading={options.loading}
            emptyText={options.emptyText}
            empty={options.empty}
            rowActivatable={options.rowActivatable}
            expandedKeys={options.expandedKeys}
            flush={options.flush}
            loadingText={options.loadingText}
            cells={cells}
            actions={
                options.withActions
                    ? ({ row }) => (
                          <button type="button" data-testid="row-action">
                              Edit {row.name}
                          </button>
                      )
                    : undefined
            }
            expanded={
                options.withExpanded
                    ? ({ row }) => (
                          <div data-testid={`panel-${row.id}`}>
                              <button type="button" data-testid={`panel-link-${row.id}`}>
                                  {row.note}
                              </button>
                          </div>
                      )
                    : undefined
            }
            toolbar={
                options.toolbar
                    ? ({ columnMenu }) => (
                          <div data-testid="custom-toolbar">
                              <input data-testid="custom-filter" />
                              {options.toolbar!.placeMenu ? columnMenu : null}
                          </div>
                      )
                    : undefined
            }
            {...spies}
        />
    );
}

function mountTable(options: MountOptions = {}) {
    const spies = makeSpies();
    const view = render(tableFor(options, spies));
    return {
        ...view,
        ...spies,
        update: (next: MountOptions) => view.rerender(tableFor(next, spies)),
    };
}

type Mounted = { container: HTMLElement };

function headerLabels({ container }: Mounted): string[] {
    // Strip the sort indicator glyph SortableHead appends to sortable labels.
    return [...container.querySelectorAll('thead th')].map((th) =>
        (th.textContent ?? '').replace(/[▲▼↕]/g, '').trim(),
    );
}

const bodyRows = ({ container }: Mounted) => [...container.querySelectorAll('tbody tr')];
const cellTexts = (row: Element) => [...row.querySelectorAll('td')].map((td) => td.textContent);
const get = ({ container }: Mounted, selector: string) => {
    const found = container.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};
const find = ({ container }: Mounted, selector: string) =>
    container.querySelector<HTMLElement>(selector);
const all = ({ container }: Mounted, selector: string) => [
    ...container.querySelectorAll<HTMLElement>(selector),
];
const classes = (el: Element) => el.className.split(/\s+/);

// The column menu's panel is portalled, so its parts are reached through the document.
const inDocument = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
async function pressElement(el: Element | null) {
    fireEvent.click(el!);
    await settle();
}

describe('DataTable', () => {
    it('renders headers and cells only for the visible columns, via the cell render props', () => {
        const view = mountTable();

        expect(headerLabels(view)).toEqual(expect.arrayContaining(['Name', 'City']));
        expect(headerLabels(view)).toHaveLength(2);

        const drawn = bodyRows(view);
        expect(drawn).toHaveLength(2);
        expect(cellTexts(drawn[0]!)).toEqual(['Ada', 'Leeds']);
        expect(cellTexts(drawn[1]!)).toEqual(['Bob', 'York']);
        // The cell body is the render prop's own markup, not a generic text dump.
        expect(drawn[0]!.querySelector('[data-testid="name-cell"]')!.tagName).toBe('STRONG');
    });

    it('hides a defaultVisible:false column that is not in visibleKeys', () => {
        const view = mountTable({ visibleKeys: ['name', 'city'] });

        expect(view.container.textContent).not.toContain('Note');
        expect(view.container.textContent).not.toContain('first note');
        expect(all(view, '[data-testid="note-cell"]')).toHaveLength(0);
    });

    it('shows a hidden-by-default column once it is part of visibleKeys', () => {
        const view = mountTable({ visibleKeys: ['name', 'city', 'note'] });

        expect(headerLabels(view)).toHaveLength(3);
        expect(all(view, '[data-testid="note-cell"]').map((c) => c.textContent)).toEqual([
            'first note',
            'second note',
        ]);
    });

    it('renders visible columns in column-definition order, not visibleKeys order', () => {
        const view = mountTable({ visibleKeys: ['city', 'name'] });

        expect(cellTexts(bodyRows(view)[0]!)).toEqual(['Ada', 'Leeds']);
    });

    it('always renders an alwaysVisible column even when it is missing from visibleKeys', () => {
        const view = mountTable({
            cols: [...columns, { key: 'pinned', label: 'Fix', alwaysVisible: true }],
            visibleKeys: ['name'],
        });

        expect(headerLabels(view)).toEqual(expect.arrayContaining(['Name', 'Fix']));
        expect(headerLabels(view)).not.toContain('City');
    });

    // Fails if: a column with no render function stops drawing its cell, so the row's cells and
    // the head no longer line up.
    it('draws an empty cell for a visible column that has no render function', () => {
        const spies = makeSpies();
        const { container } = render(
            <DataTable<Row>
                columns={columns}
                rows={rows}
                rowKey={(row) => row.id}
                visibleKeys={['name', 'city']}
                sort={null}
                cells={{ name: ({ row }) => row.name }}
                {...spies}
            />,
        );

        expect(cellTexts(bodyRows({ container })[0]!)).toEqual(['Ada', '']);
    });

    describe('sorting', () => {
        function clickSortable(view: Mounted) {
            fireEvent.click(get(view, '[data-testid="sortable-head-button"]'));
        }

        it('starts ascending when the column is not the active sort', () => {
            const view = mountTable({ sort: null });
            clickSortable(view);
            expect(view.onSortChange.mock.calls).toEqual([[{ column: 'name', direction: 'asc' }]]);
        });

        it('starts ascending when another column is the active sort', () => {
            const view = mountTable({ sort: { column: 'city', direction: 'desc' } });
            clickSortable(view);
            expect(view.onSortChange.mock.calls).toEqual([[{ column: 'name', direction: 'asc' }]]);
        });

        it('flips ascending to descending', () => {
            const view = mountTable({ sort: { column: 'name', direction: 'asc' } });
            clickSortable(view);
            expect(view.onSortChange.mock.calls).toEqual([[{ column: 'name', direction: 'desc' }]]);
        });

        it('clears the sort after descending', () => {
            const view = mountTable({ sort: { column: 'name', direction: 'desc' } });
            clickSortable(view);
            expect(view.onSortChange.mock.calls).toEqual([[null]]);
        });

        it('reflects the current sort on the header and renders no button for unsortable columns', () => {
            const view = mountTable({ sort: { column: 'name', direction: 'asc' } });
            expect(all(view, '[data-testid="sortable-head-button"]')).toHaveLength(1);
            const nameHead = all(view, 'thead th').find((th) => th.textContent?.includes('Name'));
            expect(nameHead!.getAttribute('aria-sort')).toBe('ascending');
        });

        it('reports the UI column key, not the API sortKey', () => {
            const view = mountTable({
                cols: [{ key: 'name', label: 'Name', sortable: true, sortKey: 'last_name' }],
                visibleKeys: ['name'],
            });
            clickSortable(view);
            expect(view.onSortChange.mock.calls).toEqual([[{ column: 'name', direction: 'asc' }]]);
        });

        // The Vue case emits `choose` from the head's instance; here the head's menu is opened and
        // the entry pressed, which is the only way a React caller reaches it.
        it('passes a sort picked from a column menu on as it is', async () => {
            const view = mountTable({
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
            fireEvent.pointerDown(get(view, '[data-testid="sortable-head-button"]'), {
                button: 0,
                ctrlKey: false,
                pointerType: 'mouse',
            });
            await settle();
            await pressElement(inDocument('sortable-head-choice-city-desc'));

            expect(view.onSortChange.mock.calls).toEqual([[{ column: 'city', direction: 'desc' }]]);
        });
    });

    describe('column menu', () => {
        async function openMenu(view: Mounted) {
            await pressElement(get(view, '[data-testid="column-menu-trigger"]'));
        }

        it('passes a toggle from the embedded ColumnMenu on to onVisibleKeysChange', async () => {
            const view = mountTable({ visibleKeys: ['name', 'city'] });
            await openMenu(view);
            await pressElement(inDocument('column-menu-option-note'));

            expect(view.onVisibleKeysChange.mock.calls).toEqual([[['name', 'city', 'note']]]);
        });

        it('reports the default-visible set when the menu asks for a reset', async () => {
            const view = mountTable({ visibleKeys: ['name', 'city', 'note'] });
            await openMenu(view);
            await pressElement(inDocument('column-menu-reset'));

            expect(view.onVisibleKeysChange.mock.calls).toEqual([[['name', 'city']]]);
        });

        it('keeps alwaysVisible columns in the reset set, even when they are not default-visible', async () => {
            const view = mountTable({
                cols: [
                    ...columns,
                    { key: 'pinned', label: 'Fix', alwaysVisible: true, defaultVisible: false },
                ],
                visibleKeys: ['name', 'city', 'note'],
            });
            await openMenu(view);
            await pressElement(inDocument('column-menu-reset'));

            expect(view.onVisibleKeysChange.mock.calls).toEqual([[['name', 'city', 'pinned']]]);
        });
    });

    describe('toolbar', () => {
        const triggerSelector = '[data-testid="column-menu-trigger"]';

        it('renders the ColumnMenu in its own toolbar by default', () => {
            const view = mountTable();

            expect(find(view, '[data-testid="custom-toolbar"]')).toBeNull();
            expect(all(view, triggerSelector)).toHaveLength(1);
            expect(
                get(view, '[data-testid="data-table-toolbar"]').querySelector(triggerSelector),
            ).not.toBeNull();
            // Alone, the control is pushed to the right.
            expect(classes(get(view, '[data-testid="data-table-toolbar"]'))).toContain(
                'justify-end',
            );
        });

        it('renders the caller toolbar, with the ColumnMenu inline, instead of the default', () => {
            const view = mountTable({ toolbar: { placeMenu: true } });

            const custom = get(view, '[data-testid="custom-toolbar"]');
            expect(custom.querySelector('[data-testid="custom-filter"]')).not.toBeNull();
            // The ColumnMenu sits in the caller's row, next to its filter, and is not duplicated.
            expect(custom.querySelector(triggerSelector)).not.toBeNull();
            expect(all(view, triggerSelector)).toHaveLength(1);
            // The toolbar lives inside the table's toolbar region, above the table.
            expect(get(view, '[data-testid="data-table-toolbar"]')).toBe(custom.parentElement);
            expect(classes(get(view, '[data-testid="data-table-toolbar"]'))).not.toContain(
                'justify-end',
            );
        });

        it('renders no ColumnMenu when the caller toolbar does not place it', () => {
            const view = mountTable({ toolbar: { placeMenu: false } });

            expect(find(view, '[data-testid="custom-filter"]')).not.toBeNull();
            expect(find(view, triggerSelector)).toBeNull();
        });

        it('wires the inline ColumnMenu to onVisibleKeysChange', async () => {
            const view = mountTable({
                toolbar: { placeMenu: true },
                visibleKeys: ['name', 'city'],
            });
            await pressElement(get(view, triggerSelector));
            await pressElement(inDocument('column-menu-option-note'));

            expect(view.onVisibleKeysChange.mock.calls).toEqual([[['name', 'city', 'note']]]);
        });

        it('resets to the default-visible set from the inline ColumnMenu', async () => {
            const view = mountTable({
                toolbar: { placeMenu: true },
                cols: [
                    ...columns,
                    { key: 'pinned', label: 'Fix', alwaysVisible: true, defaultVisible: false },
                ],
                visibleKeys: ['name', 'city', 'note'],
            });
            await pressElement(get(view, triggerSelector));
            await pressElement(inDocument('column-menu-reset'));

            expect(view.onVisibleKeysChange.mock.calls).toEqual([[['name', 'city', 'pinned']]]);
        });

        it.each([
            ['default', undefined],
            ['render prop', { placeMenu: true }],
        ])(
            'keeps the ColumnMenu panel open when props change (%s toolbar)',
            async (_name, toolbar) => {
                const view = mountTable({ toolbar, visibleKeys: ['name', 'city'] });
                await pressElement(get(view, triggerSelector));
                expect(inDocument('column-menu-panel')).not.toBeNull();

                // A re-render of the table (new rows, new visible keys) must not remount the menu.
                view.update({ toolbar, visibleKeys: ['name', 'city', 'note'], rows: [] });
                await settle();

                expect(inDocument('column-menu-panel')).not.toBeNull();
                expect(inDocument('column-menu-option-note')!.getAttribute('data-state')).toBe(
                    'checked',
                );
            },
        );

        // Review Focus 5, through the table: the menu handed to `toolbar` is the same instance from
        // one render of the table to the next, so its own state (the open panel, the typed search,
        // the focus in it) survives a new `rows` array and a sort change.
        it.each([
            ['default', undefined],
            ['render prop', { placeMenu: true }],
        ])(
            'keeps the open panel, its typed search and its focus across new rows and a new sort (%s toolbar)',
            async (_name, toolbar) => {
                const view = mountTable({ toolbar, visibleKeys: ['name', 'city'] });
                await pressElement(get(view, triggerSelector));
                const search = inDocument('column-menu-search') as HTMLInputElement;
                search.focus();
                fireEvent.change(search, { target: { value: 'no' } });
                await settle();
                expect(inDocument('column-menu-option-name')).toBeNull();

                view.update({ toolbar, visibleKeys: ['name', 'city'], rows: [...rows] });
                await settle();
                view.update({
                    toolbar,
                    visibleKeys: ['name', 'city'],
                    rows: [rows[1]!],
                    sort: { column: 'name', direction: 'desc' },
                });
                await settle();

                expect(inDocument('column-menu-panel')).not.toBeNull();
                expect(inDocument('column-menu-search')).toBe(search);
                expect(search.value).toBe('no');
                expect(document.activeElement).toBe(search);
                // The search still filters: only Note matches.
                expect(inDocument('column-menu-option-name')).toBeNull();
                expect(inDocument('column-menu-option-note')).not.toBeNull();
                // And the table did take the new props.
                expect(bodyRows(view)).toHaveLength(1);
            },
        );

        it('keeps the panel open when a parent that owns every prop re-renders on each report', async () => {
            function Owner() {
                const [visibleKeys, setVisibleKeys] = useState(['name', 'city']);
                const [sort, setSort] = useState<TableSort>(null);
                const [list, setList] = useState(rows);
                return (
                    <>
                        <button
                            type="button"
                            data-testid="reload"
                            onClick={() => setList([...list])}
                        />
                        <DataTable<Row>
                            columns={columns}
                            rows={list}
                            rowKey={(row) => row.id}
                            visibleKeys={visibleKeys}
                            onVisibleKeysChange={setVisibleKeys}
                            sort={sort}
                            onSortChange={setSort}
                            cells={cells}
                            toolbar={({ columnMenu }) => <div>{columnMenu}</div>}
                        />
                    </>
                );
            }
            const { container } = render(<Owner />);
            await pressElement(container.querySelector(triggerSelector));
            await pressElement(inDocument('column-menu-option-note'));
            fireEvent.click(container.querySelector('[data-testid="sortable-head-button"]')!);
            fireEvent.click(container.querySelector('[data-testid="reload"]')!);
            await settle();

            expect(inDocument('column-menu-panel')).not.toBeNull();
            expect(inDocument('column-menu-option-note')!.getAttribute('data-state')).toBe(
                'checked',
            );
            expect(container.querySelector('th[aria-sort="ascending"]')?.textContent).toContain(
                'Name',
            );
        });
    });

    /**
     * `flush`: the table runs to its container's edges. The toolbar keeps the container's
     * gutter, the rows and the pinned actions cell reach the edge, and the actions cell stays
     * put while wide columns scroll sideways.
     */
    describe('flush', () => {
        it('keeps the plain layout by default', () => {
            const view = mountTable({ withActions: true });

            expect(classes(get(view, '[data-testid="data-table-toolbar"]'))).not.toContain('px-4');
            expect(classes(get(view, '[data-actions-cell]'))).not.toContain('sticky');
            expect(classes(get(view, '[data-testid="data-table"]'))).toContain('gap-3');
        });

        it('gives the toolbar the card gutter and puts a line above the table', () => {
            const view = mountTable({ flush: true });

            expect(classes(get(view, '[data-testid="data-table-toolbar"]'))).toContain('px-4');
            expect(classes(get(view, '[data-slot="table-container"]'))).toContain('border-t');
            expect(classes(get(view, 'thead tr'))).toContain('bg-muted/50');
            expect(classes(get(view, '[data-testid="data-table"]'))).toContain('gap-0');
            expect(classes(get(view, 'table'))).toContain('[&_td:first-child]:pl-4');
        });

        it('pins the row menu to the right edge while the columns scroll', () => {
            const view = mountTable({ flush: true, withActions: true });

            expect(classes(get(view, '[data-actions-cell]'))).toEqual(
                expect.arrayContaining(['sticky', 'right-0']),
            );
            expect(classes(get(view, '[data-testid="data-table-actions-head"]'))).toEqual(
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
            const spies = makeSpies();
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={groupedRows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name', 'city']}
                    sort={null}
                    groupKey={(row) => row.city}
                    collapsedGroups={collapsedGroups}
                    cells={cells}
                    group={({ rows: inGroup, groupKey }) => (
                        <span data-testid={`group-label-${groupKey}`}>
                            {`${groupKey} (${inGroup.length})`}
                            <a href="#" data-testid={`group-link-${groupKey}`}>
                                go
                            </a>
                        </span>
                    )}
                    {...spies}
                />,
            );
            return { ...view, ...spies };
        }

        it('puts one header before each run of rows that share a key', () => {
            const view = mountGrouped();
            const order = bodyRows(view).map(
                (tr) =>
                    tr.getAttribute('data-group-key') ?? `row-${tr.getAttribute('data-row-key')}`,
            );

            expect(order).toEqual(['Leeds', 'row-1', 'row-2', 'York', 'row-3']);
            expect(get(view, '[data-testid="group-label-Leeds"]').textContent).toContain(
                'Leeds (2)',
            );
        });

        it('asks to collapse a group when its header is clicked, and hides a collapsed one', () => {
            const view = mountGrouped();

            fireEvent.click(get(view, '[data-group-key="Leeds"]'));
            expect(view.onCollapsedGroupsChange.mock.calls).toEqual([[['Leeds']]]);
            cleanup();

            const collapsed = mountGrouped(['Leeds']);
            expect(find(collapsed, '[data-row-key="1"]')).toBeNull();
            expect(find(collapsed, '[data-row-key="3"]')).not.toBeNull();
            expect(
                get(collapsed, '[data-group-key="Leeds"] button').getAttribute('aria-expanded'),
            ).toBe('false');
        });

        // Review Focus 4: the caret has no handler of its own, so its press reaches the header's
        // and folds the group exactly once.
        it('folds a group once from a press on its caret, by bubbling', () => {
            const view = mountGrouped(['York']);

            fireEvent.click(get(view, '[data-group-key="Leeds"] button'));
            expect(view.onCollapsedGroupsChange.mock.calls).toEqual([[['York', 'Leeds']]]);
            fireEvent.click(get(view, '[data-group-key="York"] button'));
            expect(view.onCollapsedGroupsChange.mock.calls.at(-1)).toEqual([[]]);
            expect(view.onCollapsedGroupsChange).toHaveBeenCalledTimes(2);
        });

        it('leaves a click on a link inside the header to the link', () => {
            const view = mountGrouped();

            fireEvent.click(get(view, '[data-testid="group-link-Leeds"]'));

            expect(view.onCollapsedGroupsChange).not.toHaveBeenCalled();
        });

        it('draws no headers without a groupKey', () => {
            const view = mountTable();

            expect(find(view, '[data-group-key]')).toBeNull();
        });

        it('hands the group render prop its key, its rows and whether it is folded', () => {
            const seen: { groupKey: string | number; rows: number[]; collapsed: boolean }[] = [];
            render(
                <DataTable<Row>
                    columns={columns}
                    rows={groupedRows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    groupKey={(row) => row.city}
                    collapsedGroups={['York']}
                    group={(state) => {
                        seen.push({ ...state, rows: state.rows.map((row) => row.id) });
                        return null;
                    }}
                />,
            );

            expect(seen).toEqual([
                { groupKey: 'Leeds', rows: [1, 2], collapsed: false },
                { groupKey: 'York', rows: [3], collapsed: true },
            ]);
        });
    });

    describe('actions column', () => {
        it('renders the actions render prop in a trailing cell of every row', () => {
            const view = mountTable({ withActions: true });

            const headers = all(view, 'thead th');
            expect(headers).toHaveLength(3);
            // The trailing header has no sort button.
            expect(headers[2]!.querySelector('[data-testid="sortable-head-button"]')).toBeNull();

            for (const [index, row] of bodyRows(view).entries()) {
                const rowCells = [...row.querySelectorAll('td')];
                expect(rowCells).toHaveLength(3);
                expect(rowCells[2]!.querySelector('[data-testid="row-action"]')!.textContent).toBe(
                    `Edit ${rows[index]!.name}`,
                );
            }
        });

        it('never lists the actions column in the ColumnMenu', async () => {
            const view = mountTable({ withActions: true });
            await pressElement(get(view, '[data-testid="column-menu-trigger"]'));

            const optionKeys = [
                ...document.querySelectorAll('[data-testid^="column-menu-option-"]'),
            ].map((el) => el.getAttribute('data-testid')!.replace('column-menu-option-', ''));
            expect(optionKeys).toEqual(['name', 'city', 'note']);
            expect(inDocument('column-menu-panel')!.textContent).not.toContain(
                DEFAULT_UI_LABELS.tableActions,
            );
        });

        it('renders no trailing column when the actions render prop is not provided', () => {
            const view = mountTable({ withActions: false });

            expect(all(view, 'thead th')).toHaveLength(2);
            expect(bodyRows(view)[0]!.querySelectorAll('td')).toHaveLength(2);
        });
    });

    describe('empty and loading states', () => {
        it('shows the empty text, spanning all visible columns, when there are no rows', () => {
            const view = mountTable({ rows: [], emptyText: 'No bikes on the bench.' });

            const empty = get(view, '[data-testid="data-table-empty"]');
            expect(empty.textContent).toBe('No bikes on the bench.');
            expect(empty.querySelector('td')!.getAttribute('colspan')).toBe('2');
            expect(all(view, '[data-testid="data-table-row"]')).toHaveLength(0);
        });

        // The empty row's markup before the `empty` prop existed, recorded before it was added:
        // a table that is given only `emptyText`, or nothing, draws it byte for byte.
        it('draws the empty row it drew before the prop, with emptyText and without', () => {
            const withText = mountTable({ rows: [], emptyText: 'No bikes on the bench.' });
            expect(
                get(withText, '[data-testid="data-table-empty"]').outerHTML,
            ).toMatchInlineSnapshot(
                `"<tr data-testid="data-table-empty" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td colspan="2" data-slot="table-cell" class="[&amp;:has([role=checkbox])]:pr-0 text-foreground p-4 align-middle text-sm whitespace-nowrap"><div data-slot="table-empty" data-state="empty" role="status" class="flex items-center justify-center gap-2 py-10"><span class="text-muted-foreground">No bikes on the bench.</span></div></td></tr>"`,
            );
            withText.unmount();
            const bare = mountTable({ rows: [] });
            expect(get(bare, '[data-testid="data-table-empty"]').outerHTML).toMatchInlineSnapshot(
                `"<tr data-testid="data-table-empty" data-slot="table-row" class="hover:bg-muted/50 data-[state=selected]:bg-muted has-aria-expanded:bg-muted/50 border-b transition-colors"><td colspan="2" data-slot="table-cell" class="[&amp;:has([role=checkbox])]:pr-0 text-foreground p-4 align-middle text-sm whitespace-nowrap"><div data-slot="table-empty" data-state="empty" role="status" class="flex items-center justify-center gap-2 py-10"><span class="text-muted-foreground">No entries</span></div></td></tr>"`,
            );
        });

        describe('the empty prop', () => {
            const emptyBlock = (
                <div data-testid="workshop-empty">
                    <h3>No jobs match</h3>
                    <button type="button" data-testid="reset">
                        Reset filters
                    </button>
                </div>
            );

            it('draws a node inside the empty row, in place of the text', () => {
                const view = mountTable({ rows: [], emptyText: 'Unused', empty: emptyBlock });
                const empty = get(view, '[data-testid="data-table-empty"]');
                expect(empty.tagName).toBe('TR');
                expect(empty.querySelector('td')!.getAttribute('colspan')).toBe('2');
                const status = empty.querySelector('[data-slot="table-empty"]')!;
                expect(status.getAttribute('role')).toBe('status');
                expect(status.querySelector('[data-testid="workshop-empty"]')).not.toBeNull();
                expect(empty.textContent).not.toContain('Unused');
                expect(all(view, '[data-testid="data-table-row"]')).toHaveLength(0);
            });

            it('draws what a render function returns', () => {
                const view = mountTable({ rows: [], empty: () => emptyBlock });
                expect(
                    get(view, '[data-testid="data-table-empty"] [data-testid="workshop-empty"]'),
                ).not.toBeNull();
            });

            it('falls back to the text when it holds nothing', () => {
                const view = mountTable({ rows: [], emptyText: 'No bikes', empty: () => null });
                expect(get(view, '[data-testid="data-table-empty"]').textContent).toBe('No bikes');
                expect(
                    get(view, '[data-testid="data-table-empty"] td').classList.contains(
                        'whitespace-nowrap',
                    ),
                ).toBe(true);
            });

            it('lets its content wrap, where the text stays on one line', () => {
                const view = mountTable({ rows: [], empty: emptyBlock });
                const cell = get(view, '[data-testid="data-table-empty"] td');
                expect(cell.classList.contains('whitespace-normal')).toBe(true);
                expect(cell.classList.contains('whitespace-nowrap')).toBe(false);
            });

            it('keeps a press inside it to its own control', () => {
                const view = mountTable({ rows: [], rowActivatable: true, empty: emptyBlock });
                fireEvent.click(get(view, '[data-testid="reset"]'));
                expect(view.onRowActivate).not.toHaveBeenCalled();
            });

            it('gives way to the first-load row while loading, and is drawn with no column left', () => {
                const loading = mountTable({ rows: [], loading: true, empty: emptyBlock });
                expect(
                    loading.container.querySelector('[data-testid="workshop-empty"]'),
                ).toBeNull();
                loading.unmount();
                const hidden = mountTable({ visibleKeys: ['gone'], empty: emptyBlock });
                expect(
                    hidden.container.querySelector('[data-testid="workshop-empty"]'),
                ).not.toBeNull();
            });

            it('is not drawn while there are rows', () => {
                const view = mountTable({ empty: emptyBlock });
                expect(view.container.querySelector('[data-testid="workshop-empty"]')).toBeNull();
            });
        });

        it('includes the actions column in the empty-state colspan', () => {
            const view = mountTable({ rows: [], withActions: true });

            expect(get(view, '[data-testid="data-table-empty"] td').getAttribute('colspan')).toBe(
                '3',
            );
        });

        it('says what the contract says when no emptyText is given', () => {
            const view = mountTable({ rows: [] });
            expect(get(view, '[data-testid="data-table-empty"]').textContent).toBe(
                DEFAULT_UI_LABELS.tableEmpty,
            );
        });

        it('takes the empty text from the contract in force, and a prop still beats it', () => {
            const host = (emptyText?: string) => (
                <UiLabelsProvider labels={{ tableEmpty: 'Nothing on the bench' }}>
                    <DataTable<Row>
                        columns={columns}
                        rows={[]}
                        rowKey={(row) => row.id}
                        visibleKeys={['name']}
                        sort={null}
                        emptyText={emptyText}
                    />
                </UiLabelsProvider>
            );
            const view = render(host());
            expect(get(view, '[data-testid="data-table-empty"]').textContent).toBe(
                'Nothing on the bench',
            );
            view.rerender(host('Try another filter'));
            expect(get(view, '[data-testid="data-table-empty"]').textContent).toBe(
                'Try another filter',
            );
        });

        // The column menu never lets the last column go, but `visibleKeys` is the caller's
        // (a stale stored preference can name nothing that exists), and a table that draws
        // rows of no cells has collapsed to nothing with no way to say why.
        describe('with every column hidden', () => {
            const hidden = { visibleKeys: [] as string[] };

            it('still renders, and says it is empty instead of drawing cell-less rows', () => {
                const view = mountTable(hidden);

                expect(get(view, '[data-testid="data-table-empty"]').textContent).toBe(
                    DEFAULT_UI_LABELS.tableEmpty,
                );
                expect(all(view, '[data-testid="data-table-row"]')).toHaveLength(0);
                expect(find(view, 'table')).not.toBeNull();
                expect(
                    get(view, '[data-testid="data-table-empty"] td').getAttribute('colspan'),
                ).toBe('1');
            });

            it('spans the leading caret and the trailing actions that are still drawn', () => {
                const view = mountTable({ ...hidden, withActions: true, withExpanded: true });

                expect(
                    get(view, '[data-testid="data-table-empty"] td').getAttribute('colspan'),
                ).toBe('2');
                expect(all(view, '[data-testid="data-table-row"]')).toHaveLength(0);
            });

            it('keeps the column menu, so the columns can be brought back', async () => {
                const view = mountTable(hidden);
                await pressElement(get(view, '[data-testid="column-menu-trigger"]'));
                await pressElement(inDocument('column-menu-option-name'));

                expect(view.onVisibleKeysChange.mock.calls).toEqual([[['name']]]);
            });

            it('keeps an always-visible column, so the table is not empty then', () => {
                const view = mountTable({
                    ...hidden,
                    cols: [...columns, { key: 'pinned', label: 'Fix', alwaysVisible: true }],
                });

                expect(find(view, '[data-testid="data-table-empty"]')).toBeNull();
                expect(all(view, '[data-testid="data-table-row"]')).toHaveLength(2);
            });

            it('still says the table is loading on a first load', () => {
                const view = mountTable({ ...hidden, rows: [], loading: true });

                expect(find(view, '[data-testid="data-table-empty"]')).toBeNull();
                expect(get(view, '[data-testid="data-table-loading"]').textContent).toContain(
                    DEFAULT_UI_LABELS.tableLoading,
                );
            });

            it('draws no group headers over rows it does not draw', () => {
                const view = render(
                    <DataTable<Row>
                        columns={columns}
                        rows={rows}
                        rowKey={(row) => row.id}
                        visibleKeys={[]}
                        sort={null}
                        groupKey={(row) => row.city}
                    />,
                );
                expect(find(view, '[data-group-key]')).toBeNull();
                expect(find(view, '[data-testid="data-table-empty"]')).not.toBeNull();
            });
        });

        it('does not show the empty state while rows are present', () => {
            const view = mountTable();

            expect(find(view, '[data-testid="data-table-empty"]')).toBeNull();
        });

        it("shows the spinner and the contract's loading text on first load", () => {
            const view = mountTable({ rows: [], loading: true, emptyText: 'Nothing here' });

            expect(find(view, '[data-testid="data-table-empty"]')).toBeNull();
            const loading = get(view, '[data-testid="data-table-loading"]');
            const status = loading.querySelector('[data-slot="table-empty"]')!;
            expect(status.getAttribute('role')).toBe('status');
            expect(status.getAttribute('data-state')).toBe('loading');
            expect(loading.textContent).toContain(DEFAULT_UI_LABELS.tableLoading);
            expect(loading.querySelector('[aria-hidden="true"]')).not.toBeNull();
            expect(loading.querySelector('td')!.getAttribute('colspan')).toBe('2');
            expect(find(view, '[data-testid="data-table-progress"]')).toBeNull();
            expect(view.container.textContent).not.toContain('Nothing here');
        });

        it('shows the progress bar and keeps rows on reload', () => {
            const view = mountTable({ loading: true, withActions: true });

            expect(all(view, '[data-testid="data-table-row"]')).toHaveLength(2);
            expect(find(view, '[data-testid="data-table-loading"]')).toBeNull();
            expect(get(view, 'table').getAttribute('aria-busy')).toBe('true');
            expect(classes(get(view, 'tbody'))).toEqual(
                expect.arrayContaining(['opacity-60', 'transition-opacity']),
            );

            const progress = get(view, '[data-testid="data-table-progress"]');
            expect(progress.getAttribute('role')).toBe('progressbar');
            expect(progress.getAttribute('aria-label')).toBe(DEFAULT_UI_LABELS.tableLoading);
            // Directly under the header row, spanning every column.
            const cell = progress.closest('td');
            expect(cell?.getAttribute('colspan')).toBe('3');
            expect(cell?.closest('thead')).not.toBeNull();
        });

        it('shows neither when not loading', () => {
            const view = mountTable();

            expect(find(view, '[data-testid="data-table-loading"]')).toBeNull();
            expect(find(view, '[data-testid="data-table-progress"]')).toBeNull();
        });

        it('uses a provided label', () => {
            const host = (withRows: boolean) => (
                <UiLabelsProvider labels={{ tableLoading: 'Loading…' }}>
                    <DataTable<Row>
                        columns={columns}
                        rows={withRows ? rows : []}
                        rowKey={(row) => row.id}
                        visibleKeys={['name']}
                        sort={null}
                        loading
                    />
                </UiLabelsProvider>
            );
            const first = render(host(false));
            expect(get(first, '[data-testid="data-table-loading"]').textContent).toContain(
                'Loading…',
            );
            cleanup();

            const reload = render(host(true));
            expect(
                get(reload, '[data-testid="data-table-progress"]').getAttribute('aria-label'),
            ).toBe('Loading…');
        });

        it('loadingText prop wins', () => {
            const first = mountTable({ rows: [], loading: true, loadingText: 'Please wait' });
            expect(get(first, '[data-testid="data-table-loading"]').textContent).toContain(
                'Please wait',
            );
            cleanup();

            const reload = mountTable({ loading: true, loadingText: 'Please wait' });
            expect(
                get(reload, '[data-testid="data-table-progress"]').getAttribute('aria-label'),
            ).toBe('Please wait');
        });

        it('is not busy when idle', () => {
            const view = mountTable();

            expect(get(view, 'table').hasAttribute('aria-busy')).toBe(false);
        });
    });

    describe('row activation', () => {
        it('reports onRowActivate with the row when a data cell is clicked', () => {
            const view = mountTable({ rowActivatable: true });
            fireEvent.click(get(view, '[data-testid="name-cell"]'));
            expect(view.onRowActivate.mock.calls).toEqual([[rows[0]]]);
        });

        it('marks activatable rows with a pointer cursor', () => {
            const view = mountTable({ rowActivatable: true });
            expect(classes(get(view, '[data-testid="data-table-row"]'))).toContain(
                'cursor-pointer',
            );
        });

        it('does not report or show a pointer cursor when rowActivatable is off (default)', () => {
            const view = mountTable();
            fireEvent.click(get(view, '[data-testid="name-cell"]'));
            expect(view.onRowActivate).not.toHaveBeenCalled();
            expect(classes(get(view, '[data-testid="data-table-row"]'))).not.toContain(
                'cursor-pointer',
            );
        });

        it('ignores clicks on the actions cell and its controls', () => {
            const view = mountTable({ rowActivatable: true, withActions: true });
            // The kebab/edit control inside the actions cell keeps its own behaviour.
            fireEvent.click(get(view, '[data-testid="row-action"]'));
            // The empty part of the actions cell does not open the row either.
            fireEvent.click(get(view, 'td[data-actions-cell]'));
            expect(view.onRowActivate).not.toHaveBeenCalled();
        });

        it('ignores a click on a link inside a data cell so the link navigates instead', () => {
            const onRowActivate = vi.fn();
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name', 'city']}
                    sort={null}
                    rowActivatable
                    onRowActivate={onRowActivate}
                    cells={{
                        name: ({ row }) => (
                            <a href="#" data-testid="name-link">
                                {row.name}
                            </a>
                        ),
                        city: ({ row }) => <span>{row.city}</span>,
                    }}
                />,
            );
            fireEvent.click(get(view, '[data-testid="name-link"]'));
            expect(onRowActivate).not.toHaveBeenCalled();
        });

        // Review Focus 4: every kind of control the ignore list names, inside a data cell of an
        // activatable row, keeps its own press; the plain text beside them still activates.
        it.each([
            ['a button', <button key="hit" type="button" data-testid="hit" />],
            ['a field', <input key="hit" data-testid="hit" />],
            ['a list', <select key="hit" data-testid="hit" />],
            ['a text area', <textarea key="hit" data-testid="hit" />],
            [
                'a label',
                <label key="hit">
                    <span data-testid="hit">Bay</span>
                </label>,
            ],
            [
                'a menu row',
                <div key="hit" role="menuitem">
                    <span data-testid="hit">Open job</span>
                </div>,
            ],
        ] as [string, ReactNode][])(
            'ignores a press on %s inside a data cell',
            (_name, control) => {
                const onRowActivate = vi.fn();
                const view = render(
                    <DataTable<Row>
                        columns={columns}
                        rows={rows}
                        rowKey={(row) => row.id}
                        visibleKeys={['name', 'city']}
                        sort={null}
                        rowActivatable
                        onRowActivate={onRowActivate}
                        cells={{
                            name: ({ row }) => (row.id === 1 ? control : row.name),
                            city: ({ row }) => (
                                <span data-testid={`plain-${row.id}`}>{row.city}</span>
                            ),
                        }}
                    />,
                );
                fireEvent.click(get(view, '[data-testid="hit"]'));
                expect(onRowActivate).not.toHaveBeenCalled();
                fireEvent.click(get(view, '[data-testid="plain-1"]'));
                expect(onRowActivate.mock.calls).toEqual([[rows[0]]]);
            },
        );

        it('does not activate a row from a press that ends a text selection inside it', () => {
            const view = mountTable({ rowActivatable: true });
            const cell = get(view, '[data-testid="name-cell"]');
            window.getSelection()!.selectAllChildren(cell);
            expect(window.getSelection()!.toString()).toBe('Ada');

            fireEvent.click(cell);
            expect(view.onRowActivate).not.toHaveBeenCalled();

            window.getSelection()!.removeAllRanges();
            fireEvent.click(cell);
            expect(view.onRowActivate.mock.calls).toEqual([[rows[0]]]);
        });

        it('activates no row from a press on a group header', () => {
            const onRowActivate = vi.fn();
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    rowActivatable
                    onRowActivate={onRowActivate}
                    groupKey={(row) => row.city}
                    group={({ groupKey }) => <span data-testid="label">{groupKey}</span>}
                />,
            );
            fireEvent.click(get(view, '[data-testid="label"]'));
            expect(onRowActivate).not.toHaveBeenCalled();
        });
    });

    it('exposes the row key on each body row', () => {
        const view = mountTable();

        expect(
            all(view, '[data-testid="data-table-row"]').map((r) => r.getAttribute('data-row-key')),
        ).toEqual(['1', '2']);
    });

    describe('expandable rows', () => {
        const panels = (view: Mounted) =>
            all(view, '[data-testid="data-table-expanded"]').map((r) =>
                r.getAttribute('data-row-key'),
            );
        const toggle = (view: Mounted, id: number) =>
            get(view, `[data-testid="data-table-expand-${id}"]`);
        const lastExpanded = (view: { onExpandedKeysChange: Spies['onExpandedKeysChange'] }) =>
            view.onExpandedKeysChange.mock.calls.at(-1)![0];

        it('adds nothing at all without an expanded render prop', () => {
            const view = mountTable();

            expect(find(view, '[data-testid="data-table-expand-1"]')).toBeNull();
            expect(panels(view)).toEqual([]);
            // No leading column either: the header is still just the two visible ones.
            expect(all(view, 'thead th')).toHaveLength(2);
        });

        it('renders a panel only for the keys it was given', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [2] });

            expect(panels(view)).toEqual(['2']);
            expect(find(view, '[data-testid="panel-2"]')).not.toBeNull();
            expect(find(view, '[data-testid="panel-1"]')).toBeNull();
        });

        it('renders a panel for every expanded key, not just the first', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1, 2] });
            expect(panels(view)).toEqual(['1', '2']);
        });

        it('puts the panel directly under its own row', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1] });

            const drawn = bodyRows(view);
            expect(drawn[0]!.getAttribute('data-testid')).toBe('data-table-row');
            expect(drawn[0]!.getAttribute('data-row-key')).toBe('1');
            expect(drawn[1]!.getAttribute('data-testid')).toBe('data-table-expanded');
            expect(drawn[1]!.getAttribute('data-row-key')).toBe('1');
        });

        it('spans the panel across every column, the caret and the actions cell included', () => {
            const view = mountTable({
                withExpanded: true,
                withActions: true,
                expandedKeys: [1],
            });

            // 2 visible columns + caret + actions.
            expect(all(view, 'thead th')).toHaveLength(4);
            expect(
                get(view, '[data-testid="data-table-expanded"] td').getAttribute('colspan'),
            ).toBe('4');
        });

        it('asks for a key to be added when a collapsed row is toggled', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [2] });

            fireEvent.click(toggle(view, 1));

            expect(lastExpanded(view)).toEqual([2, 1]);
        });

        it('asks for a key to be removed when an expanded row is toggled', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1, 2] });

            fireEvent.click(toggle(view, 1));

            expect(lastExpanded(view)).toEqual([2]);
        });

        it('says whether a row is expanded, and which panel the caret controls', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1] });

            expect(toggle(view, 1).getAttribute('aria-expanded')).toBe('true');
            expect(toggle(view, 2).getAttribute('aria-expanded')).toBe('false');
            expect(toggle(view, 2).hasAttribute('aria-controls')).toBe(false);
            const controls = toggle(view, 1).getAttribute('aria-controls');
            expect(get(view, '[data-testid="data-table-expanded"]').getAttribute('id')).toBe(
                controls,
            );
        });

        it("gives rows keyed 1 and '1' panels of their own, each named by its own caret", () => {
            const mixed = [rows[0]!, { ...rows[1]!, id: '1' as unknown as number }];
            const view = mountTable({ withExpanded: true, rows: mixed, expandedKeys: [1, '1'] });

            const panels = all(view, '[data-testid="data-table-expanded"]');
            const carets = all(view, '[data-testid^="data-table-expand-"]');
            expect(panels).toHaveLength(2);
            expect(carets).toHaveLength(2);
            const ids = panels.map((panel) => panel.getAttribute('id'));
            expect(ids[0]).not.toBe(ids[1]);
            expect(carets.map((caret) => caret.getAttribute('aria-controls'))).toEqual(ids);
            for (const id of ids) expect(all(view, `[id="${id}"]`)).toHaveLength(1);
        });

        it('names a panel by a caret id with no whitespace when the key holds a space and a colon', () => {
            const odd = [{ ...rows[0]!, id: 'a b:c' as unknown as number }];
            const view = mountTable({ withExpanded: true, rows: odd, expandedKeys: ['a b:c'] });

            const controls = get(view, '[data-testid^="data-table-expand-"]').getAttribute(
                'aria-controls',
            )!;
            expect(controls).not.toMatch(/\s/);
            expect(get(view, '[data-testid="data-table-expanded"]').getAttribute('id')).toBe(
                controls,
            );
        });

        it('gives a row keyed 1 a different panel id in each of two tables', () => {
            const first = mountTable({ withExpanded: true, expandedKeys: [1] });
            const second = mountTable({ withExpanded: true, expandedKeys: [1] });

            expect(get(first, '[data-testid="data-table-expanded"]').getAttribute('id')).not.toBe(
                get(second, '[data-testid="data-table-expanded"]').getAttribute('id'),
            );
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
            const setWidth = (el: HTMLElement, width: number) =>
                Object.defineProperty(el, 'clientWidth', { configurable: true, value: width });
            afterEach(() => vi.unstubAllGlobals());

            // Fails if: the panel's content sits straight in the cell, where it takes the
            // table's width, or the cell's own fill and padding move onto the wrapper.
            it('wraps the panel in a sticky box that reads the visible width', () => {
                const view = mountTable({ withExpanded: true, expandedKeys: [1] });
                const cell = get(view, '[data-testid="data-table-expanded"] > td');
                const panel = cell.querySelector(':scope > [data-slot="data-table-panel"]')!;
                expect(panel).not.toBeNull();
                expect([...panel.classList]).toEqual(
                    expect.arrayContaining([
                        'sticky',
                        'start-0',
                        'w-[var(--brix-table-visible-width,auto)]',
                    ]),
                );
                expect(panel.querySelector('[data-testid="panel-1"]')).not.toBeNull();
                expect([...cell.classList]).toEqual(
                    expect.arrayContaining(['bg-muted/40', 'p-0', 'pb-3']),
                );
            });

            // Fails if: a flush table's panel cell, padded 16px at both ends by the flush rules,
            // holds a wrapper as wide as the visible box, which then overruns it by 32px.
            it('cancels the flush padding so a flush panel stays inside the visible box', () => {
                const view = mountTable({ withExpanded: true, expandedKeys: [1], flush: true });
                const panel = get(view, '[data-slot="data-table-panel"]');
                expect([...panel.classList]).toEqual(expect.arrayContaining(['-mx-4', 'px-4']));
                const plain = mountTable({ withExpanded: true, expandedKeys: [1] });
                expect(get(plain, '[data-slot="data-table-panel"]').classList).not.toContain(
                    '-mx-4',
                );
            });

            // Fails if: the width is not measured on the scroll box, or a resize leaves it stale.
            it('writes the visible width on the scroll box, and again on a resize', async () => {
                stubObserver();
                const view = mountTable({ withExpanded: true, expandedKeys: [] });
                await settle();
                const box = get(view, '[data-slot="table-container"]');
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
            // builds one per panel, or one per render, rather than one for the table.
            it('builds one observer for a table with panels and none for one without', async () => {
                stubObserver();
                mountTable();
                await settle();
                expect(observers).toHaveLength(0);
                const view = mountTable({ withExpanded: true, expandedKeys: [1, 2] });
                await settle();
                expect(observers).toHaveLength(1);
                view.update({ withExpanded: true, expandedKeys: [1] });
                await settle();
                expect(observers).toHaveLength(1);
            });

            // Fails if: the observer outlives the table.
            it('lets go of its observer when it unmounts', async () => {
                stubObserver();
                const view = mountTable({ withExpanded: true, expandedKeys: [1] });
                await settle();
                view.unmount();
                expect(observers[0]!.disconnect).toHaveBeenCalled();
            });
        });

        // jsdom turns no key press into a click, so a keyboard claim cannot be driven here; what
        // makes the caret keyboard-activable in a browser is that it is a real, typed button.
        it('draws the caret as a real button, which is what lets the keyboard reach it', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [] });

            expect(toggle(view, 1).tagName).toBe('BUTTON');
            expect(toggle(view, 1).getAttribute('type')).toBe('button');
            fireEvent.click(toggle(view, 1));

            expect(lastExpanded(view)).toEqual([1]);
        });

        // The caret sits inside the row, so without this a click on it would toggle twice.
        it('does not also activate the row when the caret is clicked', () => {
            const view = mountTable({
                withExpanded: true,
                rowActivatable: true,
                expandedKeys: [],
            });

            fireEvent.click(toggle(view, 1));

            expect(view.onRowActivate).not.toHaveBeenCalled();
            expect(view.onExpandedKeysChange).toHaveBeenCalledTimes(1);
        });

        it('does not activate the row when something inside the panel is clicked', () => {
            const view = mountTable({
                withExpanded: true,
                rowActivatable: true,
                expandedKeys: [1],
            });

            fireEvent.click(get(view, '[data-testid="panel-link-1"]'));
            fireEvent.click(get(view, '[data-testid="panel-1"]'));

            expect(view.onRowActivate).not.toHaveBeenCalled();
        });

        it('drops the divider under an open row, so its panel reads as part of it', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1] });
            const [open, closed] = all(view, '[data-testid="data-table-row"]');

            expect(classes(open!)).toContain('border-b-0');
            expect(classes(closed!)).not.toContain('border-b-0');
        });

        it('collapses everything on Escape', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1, 2] });

            fireEvent.keyDown(get(view, '[data-testid="panel-link-1"]'), { key: 'Escape' });

            expect(lastExpanded(view)).toEqual([]);
        });

        it('says nothing on Escape when nothing is expanded', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [] });

            fireEvent.keyDown(get(view, '[data-testid="data-table-row"]'), { key: 'Escape' });

            expect(view.onExpandedKeysChange).not.toHaveBeenCalled();
        });

        // One Escape does one thing. Where the table acts it stops the key, so an ancestor that
        // listens in the bubble phase never sees it; where it does not act the key passes on. A
        // listener in the capture phase (the shipped `Dialog`'s) is not reached by the stop; that
        // case is the window listener's, pinned in "inside a Dialog" below.
        it('stops Escape where it acted, and lets it pass where it did not', () => {
            const escape = () =>
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
            // `document.body` stands in for whatever encloses the table: React dispatches at the
            // root it renders into, which is the body's child, so the body is the first place a
            // stopped key does not reach.
            const reached: string[] = [];
            const listen = (event: KeyboardEvent) => reached.push(event.key);
            document.body.addEventListener('keydown', listen);

            const open = mountTable({ withExpanded: true, expandedKeys: [1, 2] });
            get(open, '[data-testid="panel-link-1"]').dispatchEvent(escape());
            expect(lastExpanded(open)).toEqual([]);
            expect(reached).toEqual([]);
            cleanup();

            // With nothing open the key is not the table's, so it has to reach the enclosure.
            const shut = mountTable({ withExpanded: true, expandedKeys: [] });
            get(shut, '[data-testid="data-table-row"]').dispatchEvent(escape());
            expect(shut.onExpandedKeysChange).not.toHaveBeenCalled();
            expect(reached).toEqual(['Escape']);
            document.body.removeEventListener('keydown', listen);
        });

        it('leaves Escape alone in a table that expands nothing, whatever expandedKeys holds', () => {
            const view = mountTable({ expandedKeys: [1] });

            fireEvent.keyDown(get(view, '[data-testid="data-table-row"]'), { key: 'Escape' });

            expect(view.onExpandedKeysChange).not.toHaveBeenCalled();
        });

        it('leaves a key for a row that is no longer in the list alone', () => {
            // Paging away and back must not silently drop someone else's state.
            const view = mountTable({ withExpanded: true, expandedKeys: [99] });

            expect(panels(view)).toEqual([]);
            fireEvent.click(toggle(view, 1));
            expect(lastExpanded(view)).toEqual([99, 1]);
        });

        /**
         * Inside the shipped `Dialog`, which listens for Escape on the document in the capture
         * phase, before the table's own handler, and dismisses unless the key is already
         * cancelled. While rows are expanded the table cancels an Escape aimed inside its root from
         * a capture listener on `window`, so one Escape collapses the rows and leaves the dialog
         * open, as the Vue family does (probed), and the next one closes the dialog.
         */
        describe('inside a Dialog', () => {
            type Log = {
                open: boolean;
                expanded: (string | number)[];
                show?: () => void;
            };

            function DialogHost({
                start,
                late,
                log,
            }: {
                start: (string | number)[];
                late: boolean;
                log: Log;
            }) {
                const [open, setOpen] = useState(true);
                const [expandedKeys, setExpandedKeys] = useState(start);
                const [shown, setShown] = useState(!late);
                log.open = open;
                log.expanded = expandedKeys;
                log.show = () => setShown(true);
                return (
                    <Dialog open={open} onOpenChange={setOpen} title="Job">
                        {shown ? (
                            <DataTable<Row>
                                columns={columns}
                                rows={rows}
                                rowKey={(row) => row.id}
                                visibleKeys={['name', 'city']}
                                sort={null}
                                expandedKeys={expandedKeys}
                                onExpandedKeysChange={setExpandedKeys}
                                cells={cells}
                                expanded={({ row }) => (
                                    <button type="button" data-testid={`inside-${row.id}`}>
                                        {row.note}
                                    </button>
                                )}
                            />
                        ) : null}
                    </Dialog>
                );
            }

            async function mountInDialog(start: (string | number)[], late = false) {
                const log: Log = { open: true, expanded: start };
                render(<DialogHost start={start} late={late} log={log} />);
                await settle();
                if (late) {
                    await act(async () => log.show!());
                    await settle();
                }
                return log;
            }

            async function escapeOn(target: HTMLElement) {
                target.focus();
                const event = new KeyboardEvent('keydown', {
                    key: 'Escape',
                    bubbles: true,
                    cancelable: true,
                });
                target.dispatchEvent(event);
                await settle();
                return event;
            }

            const row = () =>
                document.querySelector<HTMLElement>('[data-testid="data-table-row"]')!;

            it('lets an Escape with nothing expanded close the dialog', async () => {
                const log = await mountInDialog([]);

                await escapeOn(row());

                expect(log.open).toBe(false);
                expect(log.expanded).toEqual([]);
            });

            it.each([
                ['mounted with the dialog', false],
                ['mounted after the dialog', true],
            ])(
                'collapses the rows and keeps the dialog on one Escape, and closes it on the next (%s)',
                async (_name, late) => {
                    const log = await mountInDialog([1], late);

                    await escapeOn(inDocument('inside-1')!);
                    expect(log.expanded).toEqual([]);
                    expect(log.open).toBe(true);

                    await escapeOn(row());
                    expect(log.open).toBe(false);
                },
            );

            // A capture listener added after the table's runs after it and before the dialog's, so
            // what it reads is what the table did to the key.
            it('cancels an Escape inside its root while rows are expanded, and only then', async () => {
                const log = await mountInDialog([1]);
                const seen: boolean[] = [];
                const read = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
                window.addEventListener('keydown', read, { capture: true });

                await escapeOn(inDocument('inside-1')!);
                await escapeOn(row());
                window.removeEventListener('keydown', read, { capture: true });

                expect(seen).toEqual([true, false]);
                expect(log.open).toBe(false);
            });

            it('leaves an Escape in the column menu to the menu: it closes the panel only', async () => {
                const log = await mountInDialog([1]);
                await pressElement(inDocument('column-menu-trigger'));
                const search = inDocument('column-menu-search')!;
                expect(search).not.toBeNull();
                const seen: boolean[] = [];
                const read = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
                window.addEventListener('keydown', read, { capture: true });

                await escapeOn(search);
                window.removeEventListener('keydown', read, { capture: true });

                expect(seen).toEqual([false]);
                expect(inDocument('column-menu-panel')).toBeNull();
                expect(log.expanded).toEqual([1]);
                expect(log.open).toBe(true);

                // The rows are still the table's to collapse, and the dialog stays for that key.
                await escapeOn(row());
                expect(log.expanded).toEqual([]);
                expect(log.open).toBe(true);
            });

            // The cost, pinned: a handler inside the table sees the key already cancelled while
            // rows are expanded, and untouched when nothing is.
            it('hands a consumer onKeyDown an Escape already cancelled while rows are expanded', () => {
                const seen: boolean[] = [];
                const table = (expandedKeys: (string | number)[]) => (
                    <DataTable<Row>
                        columns={columns}
                        rows={rows}
                        rowKey={(r) => r.id}
                        visibleKeys={['name']}
                        sort={null}
                        expandedKeys={expandedKeys}
                        expanded={() => <div />}
                        onKeyDown={(event) => seen.push(event.defaultPrevented)}
                    />
                );
                const view = render(table([1]));
                fireEvent.keyDown(get(view, '[data-testid="data-table-row"]'), { key: 'Escape' });
                view.rerender(table([]));
                fireEvent.keyDown(get(view, '[data-testid="data-table-row"]'), { key: 'Escape' });

                expect(seen).toEqual([true, false]);
            });

            it('listens on window only while something is expanded, and stops on unmount', () => {
                const added = vi.spyOn(window, 'addEventListener');
                const removed = vi.spyOn(window, 'removeEventListener');
                const keydown = (spy: typeof added) =>
                    spy.mock.calls.filter(([type]) => type === 'keydown').length;
                const table = (expandedKeys: (string | number)[]) => (
                    <DataTable<Row>
                        columns={columns}
                        rows={rows}
                        rowKey={(r) => r.id}
                        visibleKeys={['name']}
                        sort={null}
                        expandedKeys={expandedKeys}
                        expanded={() => <div />}
                    />
                );

                const view = render(table([]));
                expect(keydown(added)).toBe(0);
                view.rerender(table([1]));
                expect(keydown(added)).toBe(1);
                view.rerender(table([1, 2]));
                expect(keydown(added)).toBe(1);
                view.unmount();
                expect(keydown(removed)).toBe(1);
                added.mockRestore();
                removed.mockRestore();
            });
        });
    });

    describe('wording', () => {
        it('names the caret column and the actions column from the contract, for a reader only', () => {
            const view = mountTable({ withActions: true, withExpanded: true });
            const heads = all(view, 'thead th');

            expect(heads[0]!.querySelector('.sr-only')!.textContent).toBe(
                DEFAULT_UI_LABELS.tableExpandRow,
            );
            expect(get(view, '[data-testid="data-table-actions-head"] .sr-only').textContent).toBe(
                DEFAULT_UI_LABELS.tableActions,
            );
        });

        it('names each row caret for the action it would take, from the contract', () => {
            const view = mountTable({ withExpanded: true, expandedKeys: [1] });

            expect(
                get(view, '[data-testid="data-table-expand-1"]').getAttribute('aria-label'),
            ).toBe(DEFAULT_UI_LABELS.tableCollapseRow);
            expect(
                get(view, '[data-testid="data-table-expand-2"]').getAttribute('aria-label'),
            ).toBe(DEFAULT_UI_LABELS.tableExpandRow);
        });

        it('names each group caret for the action it would take, from the contract', () => {
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    groupKey={(row) => row.city}
                    collapsedGroups={['Leeds']}
                    cells={cells}
                />,
            );

            expect(get(view, '[data-group-key="Leeds"] button').getAttribute('aria-label')).toBe(
                DEFAULT_UI_LABELS.tableExpandGroup,
            );
            expect(get(view, '[data-group-key="York"] button').getAttribute('aria-label')).toBe(
                DEFAULT_UI_LABELS.tableCollapseGroup,
            );
        });

        it('takes all of it from the contract in force', () => {
            const view = render(
                <UiLabelsProvider
                    labels={{
                        tableExpandRow: 'Open',
                        tableCollapseRow: 'Shut',
                        tableActions: 'Row tools',
                    }}
                >
                    <DataTable<Row>
                        columns={columns}
                        rows={rows}
                        rowKey={(row) => row.id}
                        visibleKeys={['name']}
                        sort={null}
                        expandedKeys={[1]}
                        actions={() => <span />}
                        expanded={() => <div />}
                        cells={{ name: ({ row }) => <b>{row.name}</b> }}
                    />
                </UiLabelsProvider>,
            );

            expect(
                get(view, '[data-testid="data-table-expand-1"]').getAttribute('aria-label'),
            ).toBe('Shut');
            expect(
                get(view, '[data-testid="data-table-expand-2"]').getAttribute('aria-label'),
            ).toBe('Open');
            expect(get(view, '[data-testid="data-table-actions-head"]').textContent).toBe(
                'Row tools',
            );
        });
    });

    describe('glyph props', () => {
        it('passes expandIcon on to every row caret and every group caret', () => {
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    groupKey={(row) => row.city}
                    cells={cells}
                    expanded={() => <div />}
                    expandIcon={<i data-glyph="caret" />}
                />,
            );

            // Two rows and two groups, each with the caller's glyph and not the drawn one.
            expect(all(view, '[data-glyph="caret"]')).toHaveLength(4);
            expect(all(view, 'tbody svg')).toHaveLength(0);
        });

        it.each([
            ['undefined', undefined],
            ['null', null],
            ['false', false],
            ['an empty string', ''],
        ])('draws the package caret when expandIcon is %s', (_name, icon) => {
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    groupKey={(row) => row.city}
                    cells={cells}
                    expanded={() => <div />}
                    expandIcon={icon}
                />,
            );

            expect(all(view, 'tbody svg')).toHaveLength(4);
        });

        it('passes the column menu its glyph props', async () => {
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    cells={cells}
                    columnsIcon={<i data-glyph="columns" />}
                    chevronIcon={<i data-glyph="chevron" />}
                    searchIcon={<i data-glyph="search" />}
                />,
            );
            await pressElement(get(view, '[data-testid="column-menu-trigger"]'));

            for (const glyph of ['columns', 'chevron', 'search']) {
                expect(document.querySelector(`[data-glyph="${glyph}"]`), glyph).not.toBeNull();
            }
        });
    });

    describe('the attributes of the caller', () => {
        it('lands className and a data attribute on the outer element, beside its own', () => {
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    className="[&_td]:whitespace-nowrap"
                    data-mark="outer"
                    aria-label="Jobs"
                />,
            );
            const root = get(view, '[data-testid="data-table"]');

            expect(root).toBe(view.container.firstElementChild);
            expect(classes(root)).toEqual(
                expect.arrayContaining(['flex', 'flex-col', 'gap-3', '[&_td]:whitespace-nowrap']),
            );
            expect(root.getAttribute('data-mark')).toBe('outer');
            // The name is the table's, not the outer element's.
            expect(root.hasAttribute('aria-label')).toBe(false);
            expect(get(view, 'table').getAttribute('aria-label')).toBe('Jobs');
        });

        it('keeps its own test id against a consumer value, even undefined', () => {
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    {...{ 'data-testid': undefined }}
                />,
            );

            expect(view.container.firstElementChild!.getAttribute('data-testid')).toBe(
                'data-table',
            );
        });

        it('runs a consumer onKeyDown first, and its own Escape handling after it, even when the consumer cancels', () => {
            const order: string[] = [];
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name']}
                    sort={null}
                    expandedKeys={[1]}
                    expanded={() => <button type="button" data-testid="inside" />}
                    onExpandedKeysChange={() => order.push('table')}
                    onKeyDown={(event) => {
                        order.push('consumer');
                        event.preventDefault();
                    }}
                />,
            );

            fireEvent.keyDown(get(view, '[data-testid="inside"]'), { key: 'Escape' });

            expect(order).toEqual(['consumer', 'table']);
        });

        it('erases nothing when an optional prop is passed as undefined', () => {
            const spies = makeSpies();
            const view = render(
                <DataTable<Row>
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name', 'city']}
                    sort={null}
                    loading={undefined}
                    loadingText={undefined}
                    emptyText={undefined}
                    rowActivatable={undefined}
                    expandedKeys={undefined}
                    flush={undefined}
                    groupKey={undefined}
                    collapsedGroups={undefined}
                    selectedKeys={undefined}
                    selectable={undefined}
                    cells={cells}
                    actions={undefined}
                    expanded={() => <div />}
                    toolbar={undefined}
                    group={undefined}
                    {...spies}
                />,
            );

            expect(cellTexts(bodyRows(view)[0]!)).toEqual(['', 'Ada', 'Leeds']);
            expect(find(view, '[data-testid="data-table-select-all"]')).toBeNull();
            expect(find(view, '[data-testid="data-table-expanded"]')).toBeNull();
            expect(classes(get(view, '[data-testid="data-table-toolbar"]'))).toContain(
                'justify-end',
            );
            fireEvent.click(get(view, '[data-testid="data-table-expand-1"]'));
            expect(spies.onExpandedKeysChange.mock.calls).toEqual([[[1]]]);
            fireEvent.click(get(view, '[data-testid="name-cell"]'));
            expect(spies.onRowActivate).not.toHaveBeenCalled();
        });
    });

    /**
     * `selectedKeys` puts a box column in front of the row: a box per row and one in the head
     * for the page. Passing the prop is the switch, `[]` included; the list is the caller's, and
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
            const onSelectedKeysChange = vi.fn<(keys: (string | number)[]) => void>();
            const onRowActivate = vi.fn<(row: Bike) => void>();
            // Left out rather than passed as `undefined`, so "not passed" is the caller's absence.
            const selection =
                'selectedKeys' in options ? { selectedKeys: options.selectedKeys } : {};
            const grouping = options.groupByBay
                ? {
                      groupKey: (row: Bike) => row.bay,
                      collapsedGroups: options.collapsedGroups ?? [],
                  }
                : {};
            const view = render(
                <DataTable<Bike>
                    columns={bikeColumns}
                    rows={options.rows ?? bikes}
                    rowKey={(row) => row.key}
                    visibleKeys={['name', 'bay']}
                    sort={null}
                    selectable={options.selectable}
                    rowActivatable={options.rowActivatable}
                    flush={options.flush}
                    onSelectedKeysChange={onSelectedKeysChange}
                    onRowActivate={onRowActivate}
                    cells={{
                        name: ({ row }) => (
                            <span data-testid={`name-${String(row.key)}`}>{row.name}</span>
                        ),
                        bay: ({ row }) => <span>{row.bay}</span>,
                    }}
                    expanded={options.withExpanded ? () => <div /> : undefined}
                    actions={options.withActions ? () => <span /> : undefined}
                    {...selection}
                    {...grouping}
                />,
            );
            return { ...view, onSelectedKeysChange, onRowActivate };
        }

        type Selecting = ReturnType<typeof mountSelecting>;
        const head = (view: Mounted) => get(view, '[data-testid="data-table-select-all"]');
        const box = (view: Mounted, key: string | number) =>
            get(view, `[data-testid="data-table-select-${key}"]`);
        const lastSelection = (view: Selecting) => view.onSelectedKeysChange.mock.calls.at(-1)![0];
        // Every reported list, checked for the two things Review Focus 3 forbids.
        const assertClean = (view: Selecting) => {
            for (const [keys] of view.onSelectedKeysChange.mock.calls) {
                expect(new Set(keys).size).toBe(keys.length);
                expect(keys).not.toContain(undefined);
            }
        };

        it('draws no column when selectedKeys is not passed, and keeps the colspan', () => {
            const view = mountSelecting();

            expect(find(view, '[data-testid="data-table-select-all"]')).toBeNull();
            expect(find(view, '[data-selection-cell]')).toBeNull();
            expect(all(view, 'thead th')).toHaveLength(2);
            expect(bodyRows(view)[0]!.querySelectorAll('td')).toHaveLength(2);
            expect(get(view, 'tbody tr').hasAttribute('data-state')).toBe(false);
            cleanup();

            const empty = mountSelecting({ rows: [] });
            expect(get(empty, '[data-testid="data-table-empty"] td').getAttribute('colspan')).toBe(
                '2',
            );
        });

        // Review Focus 3: a key passed as `undefined` is "not passed".
        it('draws no column when selectedKeys is passed as undefined', () => {
            const view = mountSelecting({ selectedKeys: undefined });

            expect(find(view, '[data-testid="data-table-select-all"]')).toBeNull();
            expect(find(view, '[data-selection-cell]')).toBeNull();
            expect(all(view, 'thead th')).toHaveLength(2);
        });

        it('draws the column when passed an empty list, and counts it in the colspan', () => {
            const view = mountSelecting({ selectedKeys: [] });

            expect(all(view, '[data-testid="data-table-select-all"]')).toHaveLength(1);
            expect(all(view, '[data-selection-cell]')).toHaveLength(3);
            for (const bike of bikes) {
                expect(box(view, bike.key).getAttribute('role')).toBe('checkbox');
            }
            cleanup();

            const empty = mountSelecting({ selectedKeys: [], rows: [] });
            expect(get(empty, '[data-testid="data-table-empty"] td').getAttribute('colspan')).toBe(
                '3',
            );
        });

        it('puts the box cell first, before the caret cell', () => {
            const view = mountSelecting({ selectedKeys: [], withExpanded: true });

            const headCells = all(view, 'thead th');
            expect(headCells[0]!.querySelector('[data-testid="data-table-select-all"]')).not.toBe(
                null,
            );
            const rowCells = [...get(view, '[data-row-key="a"]').querySelectorAll('td')];
            expect(rowCells[0]!.hasAttribute('data-selection-cell')).toBe(true);
            expect(rowCells[1]!.querySelector('[data-testid="data-table-expand-a"]')).not.toBe(
                null,
            );
        });

        it("asks to add a row's key at the end, or to remove it, keeping keys of other pages", () => {
            const adding = mountSelecting({ selectedKeys: ['x'] });
            fireEvent.click(box(adding, 'b'));
            expect(adding.onSelectedKeysChange.mock.calls).toEqual([[['x', 'b']]]);
            cleanup();

            const removing = mountSelecting({ selectedKeys: ['x', 'b'] });
            fireEvent.click(box(removing, 'b'));
            expect(removing.onSelectedKeysChange.mock.calls).toEqual([[['x']]]);
        });

        it('reads none, some and all of the page in the header box', () => {
            expect(head(mountSelecting({ selectedKeys: [] })).getAttribute('aria-checked')).toBe(
                'false',
            );
            cleanup();
            expect(head(mountSelecting({ selectedKeys: ['b'] })).getAttribute('aria-checked')).toBe(
                'mixed',
            );
            cleanup();
            expect(
                head(mountSelecting({ selectedKeys: ['a', 'b', 'c'] })).getAttribute(
                    'aria-checked',
                ),
            ).toBe('true');
        });

        it('adds the missing page keys from indeterminate, and removes them from checked', () => {
            const some = mountSelecting({ selectedKeys: ['x', 'b'] });
            fireEvent.click(head(some));
            expect(lastSelection(some)).toEqual(['x', 'b', 'a', 'c']);
            cleanup();

            const all = mountSelecting({ selectedKeys: ['x', 'a', 'b', 'c'] });
            fireEvent.click(head(all));
            expect(lastSelection(all)).toEqual(['x']);
        });

        describe('with a row selectable refuses', () => {
            const notCargo = (row: Bike) => row.key !== 'c';

            it("disables the refused row's box and leaves it out of the count", () => {
                const view = mountSelecting({ selectedKeys: ['a', 'b'], selectable: notCargo });

                expect(box(view, 'c').hasAttribute('disabled')).toBe(true);
                expect(box(view, 'a').hasAttribute('disabled')).toBe(false);
                expect(head(view).getAttribute('aria-checked')).toBe('true');
                cleanup();

                const none = mountSelecting({ selectedKeys: [], selectable: notCargo });
                fireEvent.click(head(none));
                expect(lastSelection(none)).toEqual(['a', 'b']);
            });

            it('draws a refused row already in the list checked, and never removes its key', () => {
                const view = mountSelecting({
                    selectedKeys: ['c', 'a', 'b'],
                    selectable: notCargo,
                });

                expect(box(view, 'c').getAttribute('aria-checked')).toBe('true');
                expect(box(view, 'c').hasAttribute('disabled')).toBe(true);
                fireEvent.click(head(view));
                expect(lastSelection(view)).toEqual(['c']);
            });

            // Review Focus 3: a page that mixes pickable and refused rows, with a stale key and
            // a refused key in the list, through a whole round of the header box.
            it('selects and clears a mixed page with a stale key in the list, never twice and never undefined', () => {
                const view = mountSelecting({
                    selectedKeys: ['gone', 'c', 'b'],
                    selectable: notCargo,
                });

                expect(head(view).getAttribute('aria-checked')).toBe('mixed');
                fireEvent.click(head(view));
                expect(lastSelection(view)).toEqual(['gone', 'c', 'b', 'a']);
                cleanup();

                const full = mountSelecting({
                    selectedKeys: ['gone', 'c', 'b', 'a'],
                    selectable: notCargo,
                });
                expect(head(full).getAttribute('aria-checked')).toBe('true');
                fireEvent.click(head(full));
                expect(lastSelection(full)).toEqual(['gone', 'c']);
                fireEvent.click(box(full, 'a'));
                expect(lastSelection(full)).toEqual(['gone', 'c', 'b']);
                assertClean(full);
            });
        });

        it('disables the header box, unchecked, when there is no key to pick', () => {
            const refused = mountSelecting({ selectedKeys: ['a'], selectable: () => false });
            expect(head(refused).hasAttribute('disabled')).toBe(true);
            expect(head(refused).getAttribute('aria-checked')).toBe('false');
            cleanup();

            const empty = mountSelecting({ selectedKeys: ['a'], rows: [] });
            expect(head(empty).hasAttribute('disabled')).toBe(true);
            expect(head(empty).getAttribute('aria-checked')).toBe('false');
        });

        it('does not count the rows of a folded group, and keeps their keys', () => {
            const view = mountSelecting({
                selectedKeys: ['c', 'a', 'b'],
                groupByBay: true,
                collapsedGroups: ['South'],
            });

            // Only the drawn rows, `a` and `b`, are this page; both are chosen.
            expect(head(view).getAttribute('aria-checked')).toBe('true');
            fireEvent.click(head(view));
            expect(lastSelection(view)).toEqual(['c']);
            cleanup();

            const none = mountSelecting({
                selectedKeys: [],
                groupByBay: true,
                collapsedGroups: ['South'],
            });
            fireEvent.click(head(none));
            expect(lastSelection(none)).toEqual(['a', 'b']);
            assertClean(none);
        });

        it('marks a chosen row selected, with the half wash, and an unchosen row not at all', () => {
            const view = mountSelecting({ selectedKeys: ['a'] });
            const chosen = get(view, '[data-row-key="a"]');

            expect(chosen.getAttribute('data-state')).toBe('selected');
            expect(get(view, '[data-row-key="b"]').hasAttribute('data-state')).toBe(false);
            // The half wash replaces `TableRow`'s full one rather than sitting beside it.
            expect(classes(chosen)).toContain('data-[state=selected]:bg-muted/50');
            expect(classes(chosen)).not.toContain('data-[state=selected]:bg-muted');
        });

        it("gives a flush table's pinned actions cell the chosen row's wash", () => {
            const view = mountSelecting({ selectedKeys: [], flush: true, withActions: true });

            expect(classes(get(view, '[data-actions-cell]'))).toEqual(
                expect.arrayContaining(
                    [PINNED_CELL_HOVER_WASH, PINNED_CELL_SELECTED_WASH].flatMap((s) =>
                        s.split(' '),
                    ),
                ),
            );
        });

        it("does not activate the row on a press in the box's own cell", () => {
            const view = mountSelecting({ selectedKeys: [], rowActivatable: true });

            fireEvent.click(get(view, '[data-row-key="a"] [data-selection-cell]'));
            fireEvent.click(box(view, 'a'));
            expect(view.onRowActivate).not.toHaveBeenCalled();

            fireEvent.click(get(view, '[data-testid="name-a"]'));
            expect(view.onRowActivate.mock.calls).toEqual([[bikes[0]]]);
        });

        it('takes 0 and the empty string as keys', () => {
            const odd: Bike[] = [
                { key: 0, name: 'Tandem', bay: 'North' },
                { key: '', name: 'Unicycle', bay: 'North' },
            ];

            const zero = mountSelecting({ selectedKeys: [], rows: odd });
            fireEvent.click(box(zero, 0));
            expect(lastSelection(zero)).toEqual([0]);
            cleanup();

            const blank = mountSelecting({ selectedKeys: [0], rows: odd });
            fireEvent.click(box(blank, ''));
            expect(lastSelection(blank)).toEqual([0, '']);
        });

        describe('wording', () => {
            it('names both boxes from the contract when nothing is provided', () => {
                const view = mountSelecting({ selectedKeys: [] });

                expect(head(view).getAttribute('aria-label')).toBe(
                    DEFAULT_UI_LABELS.tableSelectAllRows,
                );
                expect(head(view).getAttribute('aria-label')).toBe('Select all rows on this page');
                expect(box(view, 'a').getAttribute('aria-label')).toBe('Select row');
            });

            // German values, as the Vue suite uses: a value in another language is the one kind
            // that cannot match the English default by coincidence, so the assertion proves the
            // provided catalogue is read.
            it('takes both names from a provided catalogue', () => {
                const view = render(
                    <UiLabelsProvider
                        labels={{
                            tableSelectRow: 'Zeile auswählen',
                            tableSelectAllRows: 'Alle Zeilen dieser Seite auswählen',
                        }}
                    >
                        <DataTable<Bike>
                            columns={bikeColumns}
                            rows={bikes}
                            rowKey={(row) => row.key}
                            visibleKeys={['name']}
                            sort={null}
                            selectedKeys={[]}
                            cells={{ name: ({ row }) => <b>{row.name}</b> }}
                        />
                    </UiLabelsProvider>,
                );

                expect(head(view).getAttribute('aria-label')).toBe(
                    'Alle Zeilen dieser Seite auswählen',
                );
                expect(box(view, 'b').getAttribute('aria-label')).toBe('Zeile auswählen');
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
            withActions?: boolean;
            rowActions?: boolean;
            onRemove?: (key: string | number) => void;
            onKeyDown?: (event: unknown) => void;
        }

        function keysTable(options: KeyOptions, onRowActivate: (row: Bike) => void) {
            return (
                <DataTable<Bike>
                    columns={[
                        { key: 'name', label: 'Bike' },
                        { key: 'bay', label: 'Bay' },
                    ]}
                    rows={options.rows ?? bikes}
                    rowKey={(row) => row.key}
                    visibleKeys={['name', 'bay']}
                    sort={null}
                    rowActivatable={options.rowActivatable ?? true}
                    expandedKeys={options.expandedKeys}
                    selectedKeys={options.selectedKeys}
                    groupKey={options.groupKey ? (row) => row.bay : undefined}
                    collapsedGroups={options.groupKey ? (options.collapsedGroups ?? []) : undefined}
                    onRowActivate={onRowActivate}
                    onKeyDown={options.onKeyDown}
                    cells={{
                        name: ({ row }) =>
                            options.link ? (
                                <a href="#" data-testid={`link-${String(row.key)}`}>
                                    {row.name}
                                </a>
                            ) : (
                                <span>{row.name}</span>
                            ),
                        bay: ({ row }) => <span>{row.bay}</span>,
                    }}
                    expanded={
                        options.withExpanded
                            ? ({ row }) => (
                                  <button type="button" data-testid={`inner-${String(row.key)}`}>
                                      x
                                  </button>
                              )
                            : undefined
                    }
                    actions={
                        options.rowActions
                            ? ({ row }) => (
                                  <RowActions
                                      actions={[
                                          {
                                              label: 'Remove',
                                              handler: () => options.onRemove?.(row.key),
                                          },
                                      ]}
                                      kebabTestid={`kebab-${String(row.key)}`}
                                  />
                              )
                            : options.withActions
                              ? () => (
                                    <button type="button" data-testid="menu">
                                        Menu
                                    </button>
                                )
                              : undefined
                    }
                />
            );
        }

        function mountKeys(options: KeyOptions = {}) {
            const onRowActivate = vi.fn<(row: Bike) => void>();
            const view = render(keysTable(options, onRowActivate));
            return {
                ...view,
                onRowActivate,
                update: (next: KeyOptions) => view.rerender(keysTable(next, onRowActivate)),
            };
        }

        const rowEls = (view: Mounted) => all(view, '[data-testid="data-table-row"]');
        const stops = (view: Mounted) => rowEls(view).map((r) => r.getAttribute('tabindex'));
        const focused = () => document.activeElement?.getAttribute('data-row-key') ?? null;
        // `fireEvent` answers false when a handler cancelled the event.
        const press = (target: Element, name: string, init: KeyboardEventInit = {}) =>
            !fireEvent.keyDown(target, { key: name, ...init });

        it('gives the first body row the one tab stop and the others none', () => {
            expect(stops(mountKeys())).toEqual(['0', '-1', '-1']);
        });

        it('adds no tabindex, no ring and no key effect without rowActivatable', () => {
            const view = mountKeys({ rowActivatable: false });
            expect(stops(view)).toEqual([null, null, null]);
            for (const row of rowEls(view)) {
                expect(row.className).not.toContain('outline-solid');
            }
            expect(press(rowEls(view)[0]!, 'Enter')).toBe(false);
            expect(press(rowEls(view)[0]!, 'ArrowDown')).toBe(false);
            expect(view.onRowActivate).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(document.body);
        });

        it('draws the inset focus ring of the control-state recipe on the row', () => {
            const tokens = classes(rowEls(mountKeys())[0]!);
            for (const token of [
                'outline-none',
                'focus-visible:outline-2',
                'focus-visible:outline-solid',
                'outline-ring',
            ]) {
                expect(tokens).toContain(token);
            }
        });

        it('activates the focused row on Enter and not on Space', () => {
            const view = mountKeys();
            const second = rowEls(view)[1]!;
            act(() => second.focus());
            expect(press(second, ' ')).toBe(false);
            expect(view.onRowActivate).not.toHaveBeenCalled();
            expect(press(second, 'Enter')).toBe(true);
            expect(view.onRowActivate).toHaveBeenCalledExactlyOnceWith(bikes[1]);
        });

        it('moves with the arrows, keeps the stop on the row focus is on, and stays at the ends', () => {
            const view = mountKeys();
            const els = () => rowEls(view);
            act(() => els()[0]!.focus());

            expect(press(els()[0]!, 'ArrowDown')).toBe(true);
            expect(focused()).toBe('b');
            expect(stops(view)).toEqual(['-1', '0', '-1']);

            press(els()[1]!, 'ArrowDown');
            press(els()[2]!, 'ArrowDown');
            expect(focused()).toBe('c');
            expect(stops(view)).toEqual(['-1', '-1', '0']);

            press(els()[2]!, 'ArrowUp');
            press(els()[1]!, 'ArrowUp');
            press(els()[0]!, 'ArrowUp');
            expect(focused()).toBe('a');
        });

        it('goes to the first and the last row with Home and End', () => {
            const view = mountKeys();
            act(() => rowEls(view)[1]!.focus());
            expect(press(rowEls(view)[1]!, 'End')).toBe(true);
            expect(focused()).toBe('c');
            press(rowEls(view)[2]!, 'Home');
            expect(focused()).toBe('a');
        });

        it('leaves a key pressed inside a control in the row to that control', () => {
            const view = mountKeys({ link: true, selectedKeys: [] });
            const link = get(view, '[data-testid="link-b"]');
            for (const name of ['Enter', 'ArrowDown', 'Home', 'End']) {
                expect(press(link, name)).toBe(false);
            }
            const checkbox = get(view, '[data-testid="data-table-select-b"]');
            expect(press(checkbox, ' ')).toBe(false);
            // The box answers Enter itself; the row neither activates nor moves focus.
            press(checkbox, 'Enter');
            expect(press(checkbox, 'ArrowDown')).toBe(false);
            expect(view.onRowActivate).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(document.body);
        });

        it('leaves keys in the actions cell and its controls to them', () => {
            const view = mountKeys({ withActions: true });
            expect(press(get(view, '[data-testid="menu"]'), 'ArrowDown')).toBe(false);
            expect(press(get(view, '[data-testid="menu"]'), 'Enter')).toBe(false);
            expect(press(get(view, 'td[data-actions-cell]'), 'Enter')).toBe(false);
            expect(view.onRowActivate).not.toHaveBeenCalled();
        });

        it('hands the stop to the first row when the row that held it leaves the data', () => {
            const view = mountKeys();
            act(() => rowEls(view)[2]!.focus());
            expect(stops(view)).toEqual(['-1', '-1', '0']);
            act(() => (document.activeElement as HTMLElement).blur());

            view.update({ rows: bikes.slice(0, 2) });
            expect(stops(view)).toEqual(['0', '-1']);

            // The row that left does not take the stop back by returning.
            view.update({ rows: [bikes[1]!, bikes[2]!] });
            expect(stops(view)).toEqual(['0', '-1']);
        });

        it('keeps the stop on the same row when the rows are reordered', () => {
            const view = mountKeys();
            act(() => rowEls(view)[1]!.focus());
            view.update({ rows: [bikes[2]!, bikes[1]!, bikes[0]!] });
            expect(stops(view)).toEqual(['-1', '0', '-1']);
            expect(focused()).toBe('b');
        });

        it('skips group headings and does not reach the rows of a folded group', () => {
            const view = mountKeys({ groupKey: true, collapsedGroups: ['South'] });
            expect(stops(view)).toEqual(['0', '-1']);
            expect(
                get(view, '[data-testid="data-table-group"]').getAttribute('tabindex'),
            ).toBeNull();
            act(() => rowEls(view)[1]!.focus());
            press(rowEls(view)[1]!, 'ArrowDown');
            expect(focused()).toBe('b');

            view.update({ groupKey: true, collapsedGroups: [] });
            press(rowEls(view)[1]!, 'ArrowDown');
            expect(focused()).toBe('c');
        });

        it('hands the stop on when the folded group held it', () => {
            const view = mountKeys({ groupKey: true });
            act(() => rowEls(view)[2]!.focus());
            act(() => (document.activeElement as HTMLElement).blur());
            view.update({ groupKey: true, collapsedGroups: ['South'] });
            expect(stops(view)).toEqual(['0', '-1']);
        });

        it('skips an expanded panel between two rows', () => {
            const view = mountKeys({ withExpanded: true, expandedKeys: ['a'] });
            expect(
                get(view, '[data-testid="data-table-expanded"]').getAttribute('tabindex'),
            ).toBeNull();
            expect(stops(view)).toEqual(['0', '-1', '-1']);
            act(() => rowEls(view)[0]!.focus());
            press(rowEls(view)[0]!, 'ArrowDown');
            expect(focused()).toBe('b');
        });

        it('still hands a key to the caller onKeyDown after the row has acted', () => {
            const onKeyDown = vi.fn();
            const view = mountKeys({ withExpanded: true, expandedKeys: ['a'], onKeyDown });
            press(rowEls(view)[0]!, 'Enter');
            expect(view.onRowActivate).toHaveBeenCalledTimes(1);
            expect(onKeyDown).toHaveBeenCalledTimes(1);
        });

        it('makes a row the stop when focus lands on a control inside it', () => {
            const view = mountKeys({ link: true });
            expect(stops(view)).toEqual(['0', '-1', '-1']);
            act(() => get(view, '[data-testid="link-b"]').focus());
            expect(stops(view)).toEqual(['-1', '0', '-1']);
        });

        it('ignores Shift and an Enter that is an auto-repeat', () => {
            const view = mountKeys();
            const second = rowEls(view)[1]!;
            act(() => second.focus());
            expect(press(second, 'ArrowDown', { shiftKey: true })).toBe(false);
            expect(press(second, 'Enter', { shiftKey: true })).toBe(false);
            expect(press(second, 'Enter', { repeat: true })).toBe(false);
            expect(view.onRowActivate).not.toHaveBeenCalled();
            expect(press(second, 'Enter')).toBe(true);
            expect(view.onRowActivate).toHaveBeenCalledTimes(1);
        });

        it('ignores a key held with Alt, Control or Meta on a focused row', () => {
            const view = mountKeys();
            const second = rowEls(view)[1]!;
            act(() => second.focus());
            expect(press(second, 'ArrowDown', { ctrlKey: true })).toBe(false);
            expect(press(second, 'Enter', { altKey: true })).toBe(false);
            expect(press(second, 'Home', { metaKey: true })).toBe(false);
            expect(focused()).toBe('b');
            expect(view.onRowActivate).not.toHaveBeenCalled();
        });

        describe('when the focused row leaves the drawn rows', () => {
            it('moves focus to the row now at its position', () => {
                const view = mountKeys();
                act(() => rowEls(view)[1]!.focus());
                view.update({ rows: [bikes[0]!, bikes[2]!] });
                expect(focused()).toBe('c');
                expect(stops(view)).toEqual(['-1', '0']);
            });

            it('keeps the row element when two focus moves land in one batch', () => {
                // The second update of a batch is not computed eagerly: its updater runs in the
                // render, after the event, when React has already cleared `currentTarget`.
                const view = mountKeys();
                act(() => {
                    rowEls(view)[0]!.focus();
                    rowEls(view)[1]!.focus();
                });
                expect(() => view.update({ rows: [bikes[0]!, bikes[2]!] })).not.toThrow();
                expect(focused()).toBe('c');
            });

            it('moves focus to the last row when the last row left', () => {
                const view = mountKeys();
                act(() => rowEls(view)[2]!.focus());
                view.update({ rows: bikes.slice(0, 2) });
                expect(focused()).toBe('b');
                expect(stops(view)).toEqual(['-1', '0']);
            });

            it('does the same when focus was on a control inside the row', () => {
                const view = mountKeys({ link: true });
                act(() => get(view, '[data-testid="link-a"]').focus());
                view.update({ rows: bikes.slice(1), link: true });
                expect(focused()).toBe('b');
            });

            it('does the same when the control is the real row menu trigger', () => {
                const view = mountKeys({ rowActions: true });
                act(() => get(view, '[data-testid="kebab-b"]').focus());
                view.update({ rows: [bikes[0]!, bikes[2]!], rowActions: true });
                expect(focused()).toBe('c');
            });

            it('moves focus to the neighbour when the row is removed from its own open menu', async () => {
                const remaining = bikes.filter((b) => b.key !== 'b');
                const removal = { run: () => {} };
                const view = mountKeys({ rowActions: true, onRemove: () => removal.run() });
                removal.run = () =>
                    view.update({
                        rows: remaining,
                        rowActions: true,
                        onRemove: () => removal.run(),
                    });
                const kebab = get(view, '[data-testid="kebab-b"]');
                act(() => kebab.focus());
                act(() => {
                    fireEvent.pointerDown(kebab, { button: 0, pointerType: 'mouse' });
                });
                await settle();
                const entry = document.querySelector<HTMLElement>('[role="menuitem"]');
                expect(entry).not.toBeNull();
                act(() => entry!.focus());
                act(() => {
                    fireEvent.click(entry!);
                });
                await settle();
                await act(() => new Promise<void>((resolve) => setTimeout(resolve, 120)));
                expect(rowEls(view).map((r) => r.getAttribute('data-row-key'))).toEqual(['a', 'c']);
                expect(focused()).toBe('c');
                expect(stops(view)).toEqual(['-1', '0']);
            });

            it('follows a folded group that held focus', () => {
                const view = mountKeys({ groupKey: true });
                act(() => rowEls(view)[2]!.focus());
                view.update({ groupKey: true, collapsedGroups: ['South'] });
                expect(focused()).toBe('b');
            });

            it('leaves focus alone when the table did not hold it', () => {
                const view = mountKeys();
                const outside = document.createElement('input');
                document.body.append(outside);
                act(() => rowEls(view)[1]!.focus());
                act(() => outside.focus());
                view.update({ rows: [bikes[0]!, bikes[2]!] });
                expect(document.activeElement).toBe(outside);
                outside.remove();
            });

            it('leaves focus alone when no body row is left', () => {
                const view = mountKeys();
                act(() => rowEls(view)[0]!.focus());
                view.update({ rows: [] });
                expect(document.activeElement).toBe(document.body);
            });
        });

        it('has no stop when every group is folded, and does not throw', () => {
            const view = mountKeys({ groupKey: true, collapsedGroups: ['North', 'South'] });
            expect(rowEls(view)).toHaveLength(0);
            expect(all(view, '[tabindex="0"]')).toHaveLength(0);
        });

        it('draws no stop for an empty table', () => {
            expect(rowEls(mountKeys({ rows: [] }))).toHaveLength(0);
        });
    });

    // A key is `string | number`, and the table tells the two apart (a `Set`, strict equality),
    // so `1` and `'1'` are two rows and two groups. React keys are strings: written as they come,
    // the two would be one React key.
    describe('keys that differ only in type', () => {
        interface Part {
            id: number | string;
            bin: number | string;
            name: string;
        }

        const parts: Part[] = [
            { id: 1, bin: 1, name: 'Chain' },
            { id: '1', bin: '1', name: 'Cassette' },
        ];

        function Harness({ grouped }: { grouped: boolean }) {
            const [expandedKeys, setExpandedKeys] = useState<(string | number)[]>([]);
            return (
                <DataTable<Part>
                    columns={[{ key: 'name', label: 'Part' }]}
                    rows={parts}
                    rowKey={(part) => part.id}
                    groupKey={grouped ? (part) => part.bin : undefined}
                    visibleKeys={['name']}
                    sort={null}
                    cells={{ name: ({ row }) => <span data-testid="part-name">{row.name}</span> }}
                    expandedKeys={expandedKeys}
                    onExpandedKeysChange={setExpandedKeys}
                    expanded={({ row }) => <div data-testid="part-panel">{row.name}</div>}
                />
            );
        }

        function duplicateKeyErrors(spy: { mock: { calls: unknown[][] } }): unknown[][] {
            return spy.mock.calls.filter((call) =>
                call.some((arg) => typeof arg === 'string' && arg.includes('same key')),
            );
        }

        it('draws a row keyed 1 and a row keyed "1" as two rows, each expanding on its own', () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                const view = render(<Harness grouped={false} />);
                const names = () =>
                    all(view, '[data-testid="part-name"]').map((n) => n.textContent);
                const carets = () => all(view, '[data-testid="data-table-expand-1"]');
                const panels = () =>
                    all(view, '[data-testid="part-panel"]').map((n) => n.textContent);

                expect(names()).toEqual(['Chain', 'Cassette']);
                expect(carets()).toHaveLength(2);

                fireEvent.click(carets()[1]!);
                expect(panels()).toEqual(['Cassette']);
                fireEvent.click(carets()[0]!);
                expect(panels()).toEqual(['Chain', 'Cassette']);
                fireEvent.click(carets()[1]!);
                expect(panels()).toEqual(['Chain']);
                expect(names()).toEqual(['Chain', 'Cassette']);

                expect(duplicateKeyErrors(errors)).toEqual([]);
            } finally {
                errors.mockRestore();
            }
        });

        it('draws a group keyed 1 and a group keyed "1" as two groups', () => {
            const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
            try {
                const view = render(<Harness grouped />);

                expect(all(view, '[data-testid="data-table-group"]')).toHaveLength(2);
                expect(all(view, '[data-testid="part-name"]').map((n) => n.textContent)).toEqual([
                    'Chain',
                    'Cassette',
                ]);
                expect(duplicateKeyErrors(errors)).toEqual([]);
            } finally {
                errors.mockRestore();
            }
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
    const jobCells: DataTableProps<Job>['cells'] = {
        id: ({ row }) => `W-${row.id}`,
        title: ({ row }) => row.title,
        customer: ({ row }) => row.customer,
        due: ({ row }) => row.due,
    };

    function mountJobs(props: Partial<DataTableProps<Job>> = {}) {
        const onSortChange = vi.fn();
        const onVisibleKeysChange = vi.fn();
        const onRowActivate = vi.fn();
        function Host() {
            const [sort, setSort] = useState<TableSort>(null);
            return (
                <DataTable<Job>
                    columns={jobColumns}
                    rows={jobs}
                    rowKey={(row) => row.id}
                    cells={jobCells}
                    sort={sort}
                    onSortChange={(next) => {
                        onSortChange(next);
                        setSort(next);
                    }}
                    onVisibleKeysChange={onVisibleKeysChange}
                    onRowActivate={onRowActivate}
                    {...props}
                />
            );
        }
        const view = render(<Host />);
        return {
            view,
            container: view.container,
            onSortChange,
            onVisibleKeysChange,
            onRowActivate,
        };
    }

    const heads = (container: HTMLElement): string[] =>
        [...container.querySelectorAll('thead th')].map((th) =>
            (th.textContent ?? '').replace(/[▲▼↕]/g, '').trim(),
        );
    const bodyRow = (container: HTMLElement, index = 0): HTMLElement =>
        container.querySelectorAll<HTMLElement>('tbody tr[data-testid="data-table-row"]')[index]!;

    describe('the toolbar and the visible columns', () => {
        // Fails if: a table with no menu and no toolbar still draws an empty toolbar row.
        it('draws no toolbar row without a column menu or a toolbar', () => {
            const { container } = mountJobs({ columnMenu: false });
            expect(container.querySelector('[data-testid="data-table-toolbar"]')).toBeNull();
        });

        // Fails if: the toolbar's column menu still draws a menu when the menu is off.
        it('gives the toolbar an empty column menu when the menu is off', () => {
            const { container } = mountJobs({
                columnMenu: false,
                toolbar: ({ columnMenu }) => <div data-testid="own-toolbar">{columnMenu}</div>,
            });
            expect(container.querySelector('[data-testid="own-toolbar"]')).not.toBeNull();
            expect(container.querySelector('[data-testid="column-menu-trigger"]')).toBeNull();
        });

        // Fails if: an unbound table draws nothing, or every column, instead of its defaults.
        it('shows the default-visible columns when visibleKeys is unset', () => {
            const { container } = mountJobs();
            expect(heads(container)).toEqual(['Job', 'Work', 'Customer']);
        });

        // Fails if: the table cannot hold its own columns, or stops reporting the change.
        it('keeps its own visible columns and still reports them', async () => {
            const { container, onVisibleKeysChange } = mountJobs();
            await pressElement(container.querySelector('[data-testid="column-menu-trigger"]'));
            await pressElement(inDocument('column-menu-option-customer'));
            expect(heads(container)).toEqual(['Job', 'Work']);
            expect(onVisibleKeysChange.mock.calls).toEqual([[['id', 'title']]]);
        });

        // Fails if: a column added after mount ignores its defaultVisible.
        it('shows a column added later unless it is hidden by default', () => {
            const { view, container } = mountJobs();
            view.rerender(
                <DataTable<Job>
                    columns={[
                        ...jobColumns,
                        { key: 'bike', label: 'Bike' },
                        { key: 'bay', label: 'Bay', defaultVisible: false },
                    ]}
                    rows={jobs}
                    rowKey={(row) => row.id}
                    cells={jobCells}
                    sort={null}
                />,
            );
            expect(heads(container)).toEqual(['Job', 'Work', 'Customer', 'Bike']);
        });

        // Fails if: the drawn order stops following the keys when asked to.
        it('draws columns in the order of the visible keys', () => {
            const { container } = mountJobs({
                visibleKeys: ['due', 'customer', 'id'],
                columnOrder: 'visibleKeys',
            });
            expect(heads(container)).toEqual(['Due', 'Customer', 'Job']);
        });

        // Fails if: an always-visible column the keys leave out is not drawn first.
        it('draws an unnamed always-visible column first', () => {
            const { container } = mountJobs({
                columns: [{ ...jobColumns[0]!, alwaysVisible: true }, ...jobColumns.slice(1)],
                visibleKeys: ['due', 'customer'],
                columnOrder: 'visibleKeys',
            });
            expect(heads(container)).toEqual(['Job', 'Due', 'Customer']);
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
            const { container } = mountJobs({
                columns: [
                    { key: 'id', label: 'Job', width: '9rem' },
                    { key: 'title', label: 'Work', truncate: true },
                ],
            });
            const [id, title] = [...container.querySelectorAll<HTMLElement>('thead th')];
            expect([id!.style.width, id!.style.minWidth]).toEqual(['9rem', '9rem']);
            expect([title!.style.width, title!.style.minWidth]).toEqual(['100%', '']);
        });

        // Fails if: class, headClass or cellClass land on the wrong cells.
        it('puts class on head and cells, headClass on the head only, cellClass on cells only', () => {
            const { container } = mountJobs({ columns: styled });
            const th = container.querySelector('thead th')!;
            const td = container.querySelector('tbody td')!;
            expect(th.className).toContain('w-24');
            expect(th.className).toContain('text-muted-foreground');
            expect(th.className).not.toContain('font-mono');
            expect(td.className).toContain('w-24');
            expect(td.className).toContain('font-mono');
            expect(td.className).not.toContain('text-muted-foreground');
        });

        // Fails if: the table's own alignment beats the caller's class.
        it("lets a column class win over the table's", () => {
            const { container } = mountJobs({ columns: styled });
            const td = bodyRow(container).querySelectorAll('td')[1]!;
            expect(td.className).toContain('text-left');
            expect(td.className).not.toContain('text-right');
        });

        // Fails if: width and minWidth are not written on the head.
        it('writes width and minWidth on the head', () => {
            const { container } = mountJobs({ columns: styled });
            const th = container.querySelector<HTMLElement>('thead th')!;
            expect(th.style.width).toBe('6rem');
            expect(th.style.minWidth).toBe('4rem');
        });

        // Fails if: a cut cell is not a tab stop with a tooltip, or one that fits still is.
        it('cuts a truncated cell and shows its text in a tooltip only while cut, without a name', async () => {
            vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
            vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
                this: HTMLElement,
            ) {
                return this.textContent?.includes('Brake') === true ? 300 : 50;
            });
            const { container } = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
            });
            await settle();
            const spans = container.querySelectorAll('[data-slot="data-table-cell-text"]');
            expect(spans).toHaveLength(2);
            expect(spans[0]!.getAttribute('tabindex')).toBe('0');
            expect(spans[1]!.hasAttribute('tabindex')).toBe(false);
            // A `span` with no role may carry no name (#374), and its text is whole in the document.
            act(() => (spans[0] as HTMLElement).focus());
            await settle();
            expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain('Brake');
            expect(container.querySelectorAll('[data-slot="tooltip-name"]')).toHaveLength(0);
            for (const name of ['aria-label', 'aria-labelledby', 'aria-describedby']) {
                expect(spans[0]!.hasAttribute(name)).toBe(false);
            }
            vi.restoreAllMocks();
        });

        // Cuts the cells whose text names a brake job, as the case above does.
        const cutBrake = (): void => {
            vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(100);
            vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (
                this: HTMLElement,
            ) {
                return this.textContent?.includes('Brake') === true ? 300 : 50;
            });
        };

        // Fails if: a cut cell, which is a tab stop, draws only the browser's outline instead of
        // the recipe's ring, outset as the cut link in the same cell draws it: the cell's padding
        // and the table box's block padding leave the ring and its gap room.
        it("draws the recipe's outset focus ring on a cut cell", async () => {
            cutBrake();
            const { container } = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
            });
            await settle();
            const span = container.querySelector('[data-slot="data-table-cell-text"]')!;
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

        // Fails if: a truncated link column adds a second tab stop beside its anchor, or the
        // anchor is not the cut element.
        it('cuts the anchor itself in a truncated link column', async () => {
            cutBrake();
            const { container } = mountJobs({
                columns: [{ key: 'title', label: 'Work', truncate: true }],
                rowHref: (row) => `/jobs/${row.id}`,
            });
            await settle();
            const cell = bodyRow(container).querySelector('td')!;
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

        // Fails if: a cut cell builds a new observer on every render of the table, or an
        // observer outlives the table.
        it('builds no observer on a re-render, and lets go of them on unmount', async () => {
            const built = vi.fn();
            const disconnect = vi.fn();
            vi.stubGlobal(
                'ResizeObserver',
                class {
                    constructor() {
                        built();
                    }
                    observe(): void {}
                    unobserve(): void {}
                    disconnect(): void {
                        disconnect();
                    }
                },
            );
            const { view } = mountJobs({
                columns: [
                    { key: 'id', label: 'Job', sortable: true },
                    { key: 'title', label: 'Work', truncate: true },
                ],
            });
            await settle();
            const first = built.mock.calls.length;
            expect(first).toBeGreaterThan(0);
            fireEvent.click(view.container.querySelector('[data-testid="sortable-head-button"]')!);
            await settle();
            fireEvent.click(view.container.querySelector('[data-testid="sortable-head-button"]')!);
            await settle();
            expect(built.mock.calls.length).toBe(first);
            view.unmount();
            expect(disconnect.mock.calls.length).toBe(first);
            vi.unstubAllGlobals();
        });
    });

    describe('the footer', () => {
        const footer = <nav data-testid="pager">Pager</nav>;

        // Fails if: the footer is drawn outside the table or spans fewer cells than the head.
        it('draws the footer inside the table across every column', () => {
            const { container } = mountJobs({ footer });
            const cell = container.querySelector<HTMLTableCellElement>('tfoot td')!;
            expect(cell.colSpan).toBe(container.querySelectorAll('thead tr:first-child th').length);
            expect(
                cell.querySelector('[data-slot="data-table-footer"] [data-testid="pager"]'),
            ).not.toBeNull();
        });

        // Fails if: the footer goes away while the table loads or has nothing to show.
        it('draws the footer while loading and when empty', () => {
            const loading = mountJobs({ rows: [], loading: true, footer });
            expect(loading.container.querySelector('tfoot [data-testid="pager"]')).not.toBeNull();
            cleanup();
            const empty = mountJobs({ rows: [], footer });
            expect(
                empty.container.querySelector('[data-testid="data-table-empty"]'),
            ).not.toBeNull();
            expect(empty.container.querySelector('tfoot [data-testid="pager"]')).not.toBeNull();
        });

        // Fails if: a table without a footer draws an empty one.
        it('draws no tfoot without a footer', () => {
            expect(mountJobs().container.querySelector('tfoot')).toBeNull();
        });

        // Fails if: a footer that renders nothing (`total > 0 && <Pagination />`) still draws a
        // washed, bordered, empty row.
        it.each([
            ['null', null],
            ['false', false],
        ])('draws no tfoot for a footer of %s', (_name, footer) => {
            expect(mountJobs({ footer }).container.querySelector('tfoot')).toBeNull();
        });
    });

    describe('the sort cycle', () => {
        // Fails if: asc-desc returns to no sort.
        it('cycles without none under asc-desc', () => {
            const { container, onSortChange } = mountJobs({ sortCycle: 'asc-desc' });
            for (let press = 0; press < 3; press += 1) {
                fireEvent.click(container.querySelector('[data-testid="sortable-head-button"]')!);
            }
            expect(onSortChange.mock.calls).toEqual([
                [{ column: 'id', direction: 'asc' }],
                [{ column: 'id', direction: 'desc' }],
                [{ column: 'id', direction: 'asc' }],
            ]);
        });
    });

    describe('rows that are links', () => {
        const rowHref = (row: Job) => (row.id === 1042 ? `/jobs/${row.id}` : undefined);
        const anchors = (container: HTMLElement) =>
            container.querySelectorAll<HTMLAnchorElement>('a[data-slot="data-table-row-link"]');

        // Fails if: a linked row is not one anchor in its link column, or an unlinked row has one.
        it('wraps the link column content in one anchor, and none for a row without a link', () => {
            const { container } = mountJobs({ rowHref });
            expect(anchors(container)).toHaveLength(1);
            expect(anchors(container)[0]!.getAttribute('href')).toBe('/jobs/1042');
            expect(anchors(container)[0]!.textContent).toBe('W-1042');
            expect(anchors(container)[0]!.closest('td')).toBe(
                bodyRow(container).querySelector('td'),
            );
        });

        // Fails if: rowLinkLabel does not name the link, or a missing column is not skipped.
        it('names the link with rowLinkLabel and falls back to the first drawn column', () => {
            const { container } = mountJobs({
                rowHref,
                rowLinkColumn: 'gone',
                rowLinkLabel: (row) => `W-${row.id}, ${row.title}`,
            });
            expect(anchors(container)[0]!.getAttribute('aria-label')).toBe('W-1042, Brake bleed');
        });

        // Fails if: the link column the caller named is not the one that holds the link.
        it('puts the link in the named column', () => {
            const { container } = mountJobs({ rowHref, rowLinkColumn: 'title' });
            expect(anchors(container)[0]!.textContent).toBe('Brake bleed');
        });

        // Fails if: a plain press on an in-app link is not handed to onNavigate.
        it('routes a plain press on the link', () => {
            const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            const { container } = mountJobs({ rowHref, onNavigate });
            const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            anchors(container)[0]!.dispatchEvent(event);
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/jobs/1042');
            expect(event.defaultPrevented).toBe(true);
        });

        // Fails if: a row link is not routed through the link door.
        it('routes a plain press on the link through the link door', () => {
            const navigate = vi.fn((_to: unknown, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            const { container } = render(
                <LinkDoorProvider door={{ navigate }}>
                    <DataTable<Job>
                        columns={jobColumns}
                        rows={jobs}
                        rowKey={(row) => row.id}
                        cells={jobCells}
                        sort={null}
                        rowHref={rowHref}
                    />
                </LinkDoorProvider>,
            );
            const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            anchors(container)[0]!.dispatchEvent(event);
            expect(navigate).toHaveBeenCalledTimes(1);
            expect(navigate.mock.calls[0]![0]).toBe('/jobs/1042');
            expect(event.defaultPrevented).toBe(true);
        });

        // Fails if: a modified press on the link is taken from the browser.
        it('leaves a modified press on the link to the browser', () => {
            const onNavigate = vi.fn();
            const { container } = mountJobs({ rowHref, onNavigate });
            const event = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                metaKey: true,
            });
            anchors(container)[0]!.dispatchEvent(event);
            expect(onNavigate).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(false);
        });

        // Fails if: a press on a plain cell of a linked activatable row activates instead of
        // following the link.
        it('follows the link from a press on a plain cell of an activatable row', () => {
            const { container, onRowActivate } = mountJobs({ rowHref, rowActivatable: true });
            const click = vi.spyOn(anchors(container)[0]!, 'click');
            fireEvent.click(bodyRow(container).querySelectorAll('td')[1]!);
            expect(click).toHaveBeenCalledTimes(1);
            expect(onRowActivate).not.toHaveBeenCalled();
        });

        // Fails if: Enter on a linked row activates instead of following the link.
        it('follows the link on Enter on the row', () => {
            const { container, onRowActivate } = mountJobs({ rowHref, rowActivatable: true });
            const click = vi.spyOn(anchors(container)[0]!, 'click');
            const row = bodyRow(container);
            row.focus();
            fireEvent.keyDown(row, { key: 'Enter' });
            expect(click).toHaveBeenCalledTimes(1);
            expect(onRowActivate).not.toHaveBeenCalled();
        });

        // Fails if: a row without a link stops activating.
        it('still activates a row without a link', () => {
            const { container, onRowActivate } = mountJobs({ rowHref, rowActivatable: true });
            fireEvent.click(bodyRow(container, 1).querySelectorAll('td')[1]!);
            expect(onRowActivate).toHaveBeenCalledTimes(1);
        });

        // Fails if: a modified or middle press on a plain cell follows the link.
        it('does not follow on a modified or middle press on a cell', () => {
            const { container, onRowActivate } = mountJobs({ rowHref, rowActivatable: true });
            const click = vi.spyOn(anchors(container)[0]!, 'click');
            const cell = bodyRow(container).querySelectorAll('td')[1]!;
            fireEvent.click(cell, { ctrlKey: true });
            fireEvent.click(cell, { button: 1 });
            expect(click).not.toHaveBeenCalled();
            expect(onRowActivate).not.toHaveBeenCalled();
        });

        // Fails if: a link makes rows pressable in a table that did not ask for it.
        it('does not make rows pressable without rowActivatable', () => {
            const { container } = mountJobs({ rowHref });
            const click = vi.spyOn(anchors(container)[0]!, 'click');
            fireEvent.click(bodyRow(container).querySelectorAll('td')[1]!);
            expect(click).not.toHaveBeenCalled();
            expect(bodyRow(container).hasAttribute('tabindex')).toBe(false);
        });
    });

    describe('naming rows', () => {
        // Fails if: rowLabel does not reach the row's box.
        it('names each box with rowLabel', () => {
            const { container } = mountJobs({
                selectedKeys: [],
                rowLabel: (row) => `Job ${row.id}`,
            });
            expect(
                container
                    .querySelector('[data-testid="data-table-select-1042"]')!
                    .getAttribute('aria-label'),
            ).toBe('Select Job 1042');
        });

        // Fails if: an empty name or no rowLabel loses the plain name.
        it('keeps the plain name without rowLabel or for an empty one', () => {
            const { container } = mountJobs({ selectedKeys: [], rowLabel: () => '' });
            expect(
                container
                    .querySelector('[data-testid="data-table-select-1042"]')!
                    .getAttribute('aria-label'),
            ).toBe('Select row');
        });
    });

    describe('the row menu', () => {
        const handler = vi.fn();
        const menu: Partial<DataTableProps<Job>> = {
            rowActions: (row) =>
                row.id === 1042
                    ? [
                          { label: 'Mark as ready', handler, testid: 'ready' },
                          { label: 'Open job card', href: '/jobs/1042', testid: 'open' },
                      ]
                    : [],
            rowLabel: (row) => `Job ${row.id}`,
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
            act(() => {
                target.dispatchEvent(event);
            });
            return event;
        };
        const kebabOf = (container: HTMLElement) =>
            container.querySelector<HTMLElement>('[data-testid="data-table-row-menu-1042"]');

        // Fails if: a row with actions has no kebab, or a row with none draws one.
        it('draws a kebab per row with actions and none for an empty list', () => {
            const { container } = mountJobs(menu);
            expect(kebabOf(container)).not.toBeNull();
            expect(container.querySelector('[data-testid="data-table-row-menu-1043"]')).toBeNull();
            const span = kebabOf(container)!.parentElement!;
            expect(span.dataset.slot).toBe('row-actions');
            expect(span.closest('td')!.hasAttribute('data-actions-cell')).toBe(true);
        });

        // Fails if: the kebab is not named by the row.
        it('names the kebab with rowLabel', () => {
            const { container } = mountJobs(menu);
            expect(kebabOf(container)!.getAttribute('aria-label')).toBe('Actions for Job 1042');
        });

        // Fails if: the actions render and the kebab do not share the cell, the render first.
        it('draws actions content before the kebab', () => {
            const { container } = mountJobs({
                ...menu,
                actions: () => (
                    <button type="button" data-testid="own-action">
                        Edit
                    </button>
                ),
            });
            const cell = container.querySelector('[data-testid="own-action"]')!.closest('td')!;
            expect(cell.querySelector('[data-testid="data-table-row-menu-1042"]')).not.toBeNull();
            expect(cell.firstElementChild!.getAttribute('data-testid')).toBe('own-action');
        });

        // Fails if: a right-click on the row does not open its menu in place of the browser's.
        it('opens the row menu at the pointer on a right-click', async () => {
            const { container } = mountJobs(menu);
            const event = contextOn(bodyRow(container).querySelectorAll('td')[1]!);
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panel()).not.toBeNull();
            expect(document.body.querySelector('[data-testid="ready"]')).not.toBeNull();
        });

        // Fails if: the row menu takes the browser's menu away from a link, a field or a
        // selection.
        it("leaves the browser's menu on a link, a field and selected text", async () => {
            const { container } = mountJobs({
                ...menu,
                rowHref: () => '/jobs/1042',
                cells: { ...jobCells, title: () => <input data-testid="field" /> },
            });
            const onLink = contextOn(
                container.querySelector('a[data-slot="data-table-row-link"]')!,
            );
            const onField = contextOn(container.querySelector('[data-testid="field"]')!);
            const range = document.createRange();
            range.selectNodeContents(bodyRow(container).querySelectorAll('td')[2]!);
            document.getSelection()!.addRange(range);
            // The selection counts when the right press went down in it (core's keepsBrowserMenu).
            bodyRow(container)
                .querySelectorAll('td')[2]!
                .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 2 }));
            const onSelection = contextOn(bodyRow(container).querySelectorAll('td')[2]!);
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
            const { container } = mountJobs(menu);
            const event = contextOn(bodyRow(container, 1).querySelectorAll('td')[1]!);
            await settle();
            expect(event.defaultPrevented).toBe(false);
            expect(panel()).toBeNull();
        });

        // Fails if: the ContextMenu key or Shift+F10 on a focused row opens nothing.
        it.each([
            ['ContextMenu', { key: 'ContextMenu' }],
            ['Shift+F10', { key: 'F10', shiftKey: true }],
        ])('opens from %s on a focused row', async (_name, init) => {
            const { container } = mountJobs({ ...menu, rowActivatable: true });
            const row = bodyRow(container);
            row.focus();
            // A row scrolled out of sight since it took the focus is brought back first (#371).
            const shown = vi.fn();
            row.scrollIntoView = shown;
            const event = new KeyboardEvent('keydown', {
                bubbles: true,
                cancelable: true,
                ...init,
            });
            act(() => {
                row.dispatchEvent(event);
            });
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
        // Open at a point: the cursor root's zero-size anchor sits at that point. At the row, the
        // menu has no such anchor and hangs from the kebab.
        const cursorAnchor = (): HTMLElement | null =>
            [
                ...document.body.querySelectorAll<HTMLElement>(
                    'span[aria-hidden="true"]:not([data-radix-focus-guard])',
                ),
            ].find((el) => el.style.position === 'fixed') ?? null;
        const atRow = (): boolean => cursorAnchor() === null;
        const pressKey = (target: Element, type: 'keydown' | 'keyup'): KeyboardEvent => {
            const event = new KeyboardEvent(type, {
                key: 'ContextMenu',
                bubbles: true,
                cancelable: true,
            });
            act(() => {
                target.dispatchEvent(event);
            });
            return event;
        };

        // Fails if: a pointer right-click on the row does not open at the pointer.
        it('opens at the pointer for a point inside the row', async () => {
            const { container } = mountJobs(menu);
            contextOn(boxed(bodyRow(container)).querySelectorAll('td')[1]!, {
                clientX: 120,
                clientY: 80,
            });
            await settle();
            expect(panel()).not.toBeNull();
            expect(atRow()).toBe(false);
            expect([cursorAnchor()!.style.left, cursorAnchor()!.style.top]).toEqual([
                '120px',
                '80px',
            ]);
        });

        // Fails if: a contextmenu the platform raised from the keyboard, at a point of its own
        // choosing outside the row, opens there instead of at the row.
        it.each([
            [0, 0],
            [120, 400],
        ])('opens at the row for a point outside it (%s, %s)', async (clientX, clientY) => {
            const { container } = mountJobs({ ...menu, rowActivatable: true });
            const event = contextOn(boxed(bodyRow(container)), { clientX, clientY });
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panel()).not.toBeNull();
            expect(atRow()).toBe(true);
        });

        // Fails if: the contextmenu a platform raises on the key's keydown, while focus is on the
        // row, opens the menu a second time at a point.
        it("cancels the key's own contextmenu on the row and opens nothing again", async () => {
            const { container } = mountJobs({ ...menu, rowActivatable: true });
            const row = boxed(bodyRow(container));
            row.focus();
            pressKey(row, 'keydown');
            const event = contextOn(row, { clientX: 120, clientY: 80 });
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(atRow()).toBe(true);
            expect(document.body.querySelectorAll('[role="menu"]')).toHaveLength(1);
        });

        // Fails if: the contextmenu a platform raises on the key's keyup, when focus is already
        // in the menu's panel, opens the browser's menu over the row's.
        it("cancels the key's own contextmenu raised on keyup in the panel", async () => {
            const { container } = mountJobs({ ...menu, rowActivatable: true });
            const row = bodyRow(container);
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
            expect(atRow()).toBe(true);
        });

        // Fails if: a table with no row menu takes the browser's menu, or the key, away.
        it("leaves the key and the browser's menu alone without row actions", async () => {
            const { container } = mountJobs({ rowActivatable: true });
            const row = bodyRow(container);
            row.focus();
            const key = pressKey(row, 'keydown');
            const event = contextOn(row, { clientX: 0, clientY: 0 });
            await settle();
            expect([key.defaultPrevented, event.defaultPrevented]).toEqual([false, false]);
            expect(panel()).toBeNull();
        });

        // Fails if: a right-click inside a consumer's own portal, which React bubbles through the
        // cell, opens the row's menu and takes the browser's away.
        it("leaves the browser's menu on a node a cell portals out of the row", async () => {
            mountJobs({
                ...menu,
                cells: {
                    ...jobCells,
                    title: ({ row }) =>
                        createPortal(
                            <span data-testid={`aside-${row.id}`}>aside</span>,
                            document.body,
                        ),
                },
            });
            const event = contextOn(document.body.querySelector('[data-testid="aside-1042"]')!);
            await settle();
            expect(event.defaultPrevented).toBe(false);
            expect(panel()).toBeNull();
        });

        // Fails if: the row's kebab stops opening on the pointer down, as every composing family's
        // menu trigger does, or opens on a bare click.
        it('opens the kebab on the pointer down and not on a bare click', async () => {
            const { container } = mountJobs(menu);
            fireEvent.click(kebabOf(container)!);
            await settle();
            expect(panel()).toBeNull();
            fireEvent.pointerDown(kebabOf(container)!, { button: 0, pointerType: 'mouse' });
            await settle();
            expect(panel()).not.toBeNull();
        });

        // Fails if: a menu's link row does not reach onNavigate for an in-app path.
        it("hands a menu link row's plain press to onNavigate", async () => {
            const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            const { container } = mountJobs({ ...menu, onNavigate });
            contextOn(bodyRow(container).querySelectorAll('td')[1]!);
            await settle();
            fireEvent.click(document.body.querySelector('[data-testid="open"]')!);
            await settle();
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/jobs/1042');
        });

        // Fails if: a menu opened from the row of an activatable table returns focus elsewhere.
        it('returns focus to the row after a right-click menu in an activatable table', async () => {
            const { container } = mountJobs({ ...menu, rowActivatable: true });
            const row = bodyRow(container);
            row.focus();
            contextOn(row.querySelectorAll('td')[1]!);
            await settle();
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(row);
        });

        // Fails if: a menu of a table without rowActivatable stops returning focus to the kebab.
        it('returns focus to the kebab otherwise', async () => {
            const { container } = mountJobs(menu);
            contextOn(bodyRow(container).querySelectorAll('td')[1]!);
            await settle();
            fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
            await settle();
            expect(document.activeElement).toBe(kebabOf(container));
        });

        // Fails if: a command row's action does not run from the row menu.
        it('runs a command row from the row menu', async () => {
            handler.mockClear();
            const { container } = mountJobs(menu);
            contextOn(bodyRow(container).querySelectorAll('td')[1]!);
            await settle();
            fireEvent.click(document.body.querySelector('[data-testid="ready"]')!);
            await settle();
            expect(handler).toHaveBeenCalledTimes(1);
        });
    });
});

describe('DataTable names', () => {
    function renderNamed(names: { 'aria-label'?: string; 'aria-labelledby'?: string }) {
        const view = render(
            <>
                <h2 id="bench-heading">Jobs on the bench</h2>
                <DataTable<Row>
                    {...names}
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    visibleKeys={['name', 'city']}
                    sort={null}
                    columnMenu={false}
                    cells={cells}
                />
            </>,
        );
        return {
            view,
            outer: document.querySelector('[data-testid="data-table"]')!,
            container: document.querySelector('[data-slot="table-container"]')!,
            table: document.querySelector('table')!,
        };
    }

    // Fails if: a flat table keeps its name on the outer box, where it names no table at all.
    it('puts aria-label on the table element of a flat table', () => {
        const { view, outer, container, table } = renderNamed({
            'aria-label': 'Jobs on the bench',
        });
        expect(view.getByRole('table', { name: 'Jobs on the bench' })).toBe(table);
        expect(outer.hasAttribute('aria-label')).toBe(false);
        expect(container.hasAttribute('aria-label')).toBe(false);
    });

    it('puts aria-labelledby on the table element, so a heading names the table', () => {
        const { view, outer, container, table } = renderNamed({
            'aria-labelledby': 'bench-heading',
        });
        expect(view.getByRole('table', { name: 'Jobs on the bench' })).toBe(table);
        expect(outer.hasAttribute('aria-labelledby')).toBe(false);
        expect(container.hasAttribute('aria-labelledby')).toBe(false);
    });

    // Fails if: an empty name is written as an empty attribute, which names the table nothing.
    it('writes nothing for an empty name', () => {
        const { outer, container, table } = renderNamed({ 'aria-label': '' });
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
    const opens = (row: Bike): boolean => row.status !== 'collected';
    const bikeCells: DataTableProps<Bike>['cells'] = {
        name: ({ row }) => <span>{row.name}</span>,
        status: ({ row }) => <span>{row.status}</span>,
    };

    function bikeTable(props: Partial<DataTableProps<Bike>>) {
        return (
            <DataTable<Bike>
                columns={[
                    { key: 'name', label: 'Bike' },
                    { key: 'status', label: 'Status' },
                ]}
                rows={bikes}
                rowKey={(row) => row.id}
                visibleKeys={['name', 'status']}
                sort={null}
                columnMenu={false}
                cells={bikeCells}
                rowActivatable={opens}
                {...props}
            />
        );
    }

    function mountBikes(props: Partial<DataTableProps<Bike>> = {}) {
        const view = render(bikeTable(props));
        return {
            ...view,
            update: (next: Partial<DataTableProps<Bike>>) => view.rerender(bikeTable(next)),
        };
    }

    const rowOf = (id: number): HTMLTableRowElement =>
        document.querySelector<HTMLTableRowElement>(`tbody tr[data-row-key="${id}"]`)!;
    const stops = (): (string | null)[] =>
        Array.from(document.querySelectorAll('tbody tr[data-row-key]')).map((tr) =>
            tr.getAttribute('tabindex'),
        );
    const focusedKey = (): string | null =>
        document.activeElement?.getAttribute('data-row-key') ?? null;
    const press = (target: Element, name: string): boolean => {
        let result = true;
        act(() => {
            result = fireEvent.keyDown(target, { key: name });
        });
        return result;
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
    it('walks past a refused row with the arrows, Home and End', () => {
        mountBikes();
        act(() => rowOf(2).focus());
        press(rowOf(2), 'ArrowDown');
        expect(focusedKey()).toBe('4');
        press(rowOf(4), 'ArrowUp');
        expect(focusedKey()).toBe('2');
        press(rowOf(2), 'End');
        expect(focusedKey()).toBe('4');
        press(rowOf(4), 'Home');
        expect(focusedKey()).toBe('2');
    });

    // Fails if: a press or Enter on a refused row calls onRowActivate.
    it('calls nothing for a press or Enter on a refused row', () => {
        const onRowActivate = vi.fn();
        mountBikes({ onRowActivate });
        fireEvent.click(rowOf(1).querySelector('td')!);
        const notPrevented = press(rowOf(1), 'Enter');
        expect(notPrevented).toBe(true);
        expect(onRowActivate).not.toHaveBeenCalled();
        fireEvent.click(rowOf(2).querySelector('td')!);
        expect(onRowActivate).toHaveBeenCalledWith(bikes[1]);
    });

    // Fails if: every row refused still leaves a tab stop.
    it('leaves no tab stop when no row opens', () => {
        mountBikes({ rowActivatable: () => false });
        expect(stops()).toEqual([null, null, null, null]);
        expect(document.querySelectorAll('tbody [tabindex="0"]')).toHaveLength(0);
    });

    // Fails if: the predicate is not asked again when state it reads outside the row changes
    // while the rows array stays the same.
    it('asks the predicate again when state it reads changes, rows unchanged', () => {
        const onRowActivate = vi.fn();
        function Host() {
            const [held, setHeld] = useState<number[]>([]);
            return (
                <>
                    <button type="button" data-testid="hold" onClick={() => setHeld([1, 3])}>
                        Hold
                    </button>
                    <button type="button" data-testid="free" onClick={() => setHeld([])}>
                        Free
                    </button>
                    {bikeTable({
                        rowActivatable: (row) => !held.includes(row.id),
                        onRowActivate,
                    })}
                </>
            );
        }
        render(<Host />);
        expect(stops()).toEqual(['0', '-1', '-1', '-1']);
        expect(rowOf(3).className).toContain('cursor-pointer');
        fireEvent.click(document.querySelector('[data-testid="hold"]')!);
        expect(stops()).toEqual([null, '0', null, '-1']);
        expect(rowOf(3).className).not.toContain('cursor-pointer');
        fireEvent.click(rowOf(3).querySelector('td')!);
        expect(onRowActivate).not.toHaveBeenCalled();
        fireEvent.click(document.querySelector('[data-testid="free"]')!);
        expect(stops()).toEqual(['0', '-1', '-1', '-1']);
    });

    // Fails if: a focused row that stops opening keeps the focus it can no longer take, or the
    // stop stays with it.
    it('hands focus to the stop at its position when the focused row stops opening', async () => {
        const view = mountBikes({ rowActivatable: () => true });
        act(() => rowOf(2).focus());
        expect(focusedKey()).toBe('2');
        view.update({ rowActivatable: (row) => row.id !== 2 });
        await settle();
        expect(focusedKey()).toBe('3');
        expect(stops()).toEqual(['-1', null, '0', '-1']);
        view.update({ rowActivatable: () => true });
        await settle();
        expect(stops()).toEqual(['-1', '-1', '0', '-1']);
    });

    // Fails if: a refused row's link stops being a link, or a press on its plain cells follows it.
    it("keeps a refused row's link a link and follows it from no plain cell", () => {
        const followed = vi.fn((event: Event) => event.preventDefault());
        const onRowActivate = vi.fn();
        mountBikes({ rowHref: (row) => `/bikes/${row.id}`, onRowActivate });
        const anchor = rowOf(1).querySelector<HTMLAnchorElement>(
            'a[data-slot="data-table-row-link"]',
        )!;
        expect(anchor.getAttribute('href')).toBe('/bikes/1');
        anchor.addEventListener('click', followed);
        fireEvent.click(rowOf(1).querySelectorAll('td')[1]!);
        press(rowOf(1), 'Enter');
        expect(followed).not.toHaveBeenCalled();
        expect(onRowActivate).not.toHaveBeenCalled();
        fireEvent.click(anchor);
        expect(followed).toHaveBeenCalledTimes(1);
    });
});

// A row's panel caret takes the row's name from `rowLabel`, as a tree row's caret does.
describe('DataTable panel caret names', () => {
    interface Node extends Row {
        parent: number | null;
    }
    function renderPanels(props: Partial<DataTableProps<Node>> = {}) {
        const nodes: Node[] = rows.map((row) => ({ ...row, parent: null }));
        return render(
            <DataTable<Node>
                columns={columns}
                rows={nodes}
                rowKey={(row) => row.id}
                visibleKeys={['name', 'city']}
                sort={null}
                columnMenu={false}
                expandedKeys={[1]}
                cells={cells as DataTableProps<Node>['cells']}
                expanded={({ row }) => <p>{row.note}</p>}
                {...props}
            />,
        );
    }
    const caretOf = (view: Mounted, id: number) =>
        get(view, `[data-testid="data-table-expand-${id}"]`).getAttribute('aria-label');

    // Fails if: the panel caret keeps the plain words while the table can name the row.
    it('names the caret with rowLabel, open and shut', () => {
        const view = renderPanels({ rowLabel: (row) => `Bike ${row.name}` });
        expect(caretOf(view, 1)).toBe('Collapse Bike Ada');
        expect(caretOf(view, 2)).toBe('Expand Bike Bob');
    });

    // Fails if: a table without rowLabel loses today's words.
    it('keeps the plain words without rowLabel', () => {
        const view = renderPanels();
        expect(caretOf(view, 1)).toBe('Collapse');
        expect(caretOf(view, 2)).toBe('Expand');
    });

    // Fails if: an empty name is written into the words.
    it('keeps the plain words for an empty name', () => {
        const view = renderPanels({ rowLabel: () => '' });
        expect(caretOf(view, 1)).toBe('Collapse');
        expect(caretOf(view, 2)).toBe('Expand');
    });

    // Fails if: the caret column's heading takes a row's name.
    it('keeps the plain heading over the caret column', () => {
        const view = renderPanels({ rowLabel: (row) => `Bike ${row.name}` });
        expect(all(view, 'thead th')[0]!.textContent).toBe('Expand');
    });

    // A tree row with a panel draws two carets: the tree's and the panel's. Both read the row's
    // name; each says its own state.
    it('names both carets of a tree row that has a panel', () => {
        const view = renderPanels({
            rows: [
                { id: 1, parent: null, name: 'Ada', city: 'Leeds', note: 'a' },
                { id: 2, parent: 1, name: 'Bob', city: 'York', note: 'b' },
            ],
            parentKey: (row) => row.parent,
            openKeys: [],
            rowLabel: (row) => `Bike ${row.name}`,
        });
        const tree = get(view, '[data-row-key="1"] [data-slot="data-table-tree-cell"] button');
        expect(tree.getAttribute('aria-label')).toBe('Expand Bike Ada');
        expect(caretOf(view, 1)).toBe('Collapse Bike Ada');
    });
});

// A group header's caret takes the group's name from `groupLabel`.
describe('DataTable group caret names', () => {
    const grouped: Row[] = [
        { id: 1, name: 'Ada', city: 'Leeds', note: 'a' },
        { id: 2, name: 'Bob', city: 'Leeds', note: 'b' },
        { id: 3, name: 'Cem', city: 'York', note: 'c' },
    ];
    function groupsTable(props: Partial<DataTableProps<Row>> = {}) {
        return (
            <DataTable<Row>
                columns={columns}
                rows={grouped}
                rowKey={(row) => row.id}
                visibleKeys={['name', 'city']}
                sort={null}
                columnMenu={false}
                groupKey={(row) => row.city}
                collapsedGroups={['York']}
                cells={cells}
                {...props}
            />
        );
    }
    const caretOf = (view: Mounted, key: string) =>
        get(view, `[data-testid="data-table-group"][data-group-key="${key}"] button`).getAttribute(
            'aria-label',
        );

    // Fails if: the group caret keeps the plain words while the caller names the group.
    it('names the caret with groupLabel, open and folded', () => {
        const view = render(
            groupsTable({ groupLabel: (key, inGroup) => `${key} (${inGroup.length})` }),
        );
        expect(caretOf(view, 'Leeds')).toBe('Collapse group Leeds (2)');
        expect(caretOf(view, 'York')).toBe('Expand group York (1)');
    });

    // Fails if: a table without groupLabel loses today's words.
    it('keeps the plain words without groupLabel', () => {
        const view = render(groupsTable());
        expect(caretOf(view, 'Leeds')).toBe('Collapse group');
        expect(caretOf(view, 'York')).toBe('Expand group');
    });

    // Fails if: an empty name is written into the words.
    it('keeps the plain words for an empty name', () => {
        const view = render(groupsTable({ groupLabel: () => '' }));
        expect(caretOf(view, 'Leeds')).toBe('Collapse group');
        expect(caretOf(view, 'York')).toBe('Expand group');
    });

    // Fails if: the named words do not come from the label contract.
    it('takes the named words from the label contract', () => {
        const view = render(
            <UiLabelsProvider
                labels={{
                    tableExpandGroupNamed: 'Open {group}',
                    tableCollapseGroupNamed: 'Shut {group}',
                }}
            >
                {groupsTable({ groupLabel: (key) => String(key) })}
            </UiLabelsProvider>,
        );
        expect(caretOf(view, 'Leeds')).toBe('Shut Leeds');
        expect(caretOf(view, 'York')).toBe('Open York');
    });

    // Rows whose key is null draw no header, so groupLabel is not asked about them.
    it('never asks groupLabel about rows without a group', () => {
        const groupLabel = vi.fn((key: string | number) => String(key));
        const view = render(
            groupsTable({
                rows: [...grouped, { id: 4, name: 'Dee', city: '', note: 'd' }],
                groupKey: (row) => (row.city === '' ? null : row.city) as string,
                groupLabel,
            }),
        );
        expect(all(view, '[data-testid="data-table-group"]')).toHaveLength(2);
        expect(groupLabel.mock.calls.map(([key]) => key).sort()).toEqual(['Leeds', 'York']);
        expect(find(view, '[data-row-key="4"]')).not.toBeNull();
    });
});
