import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import {
    ColumnMenu,
    ExpandCaret,
    PINNED_CELL,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_WASH,
    SortableHead,
    TableLoadingRow,
    TableProgressRow,
    defaultVisibleKeys,
    headSelection,
    isRowActivationTarget,
    nextSort,
    withPageSelected,
    withRowSelected,
    type DataTableColumn,
    type SelectionKey,
    type TableSort,
} from '../../index';
import * as door from './index';
import { Checkbox } from '../checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../table';

// The parts `DataTable` is built from are public (ADR 0022), and everything below is what that
// promises: each one works in a table that is NOT a `DataTable`, built by hand from the table
// primitives, with nothing from `DataTable` around it.
afterEach(() => {
    document.body.replaceChildren();
});

const NAMES = [
    'ColumnMenu',
    'ExpandCaret',
    'PINNED_CELL',
    'PINNED_CELL_HOVER_WASH',
    'PINNED_CELL_SELECTED_WASH',
    'PINNED_CELL_WASH',
    'SortableHead',
    'TableLoadingRow',
    'TableProgressRow',
    'headSelection',
    'isRowActivationTarget',
    'nextSort',
    'opensRowMenu',
    'orderedColumns',
    'withPageSelected',
    'withRowSelected',
];

// Names the door gained after the sixteen parts: the per-row activation rule, and the start edge's pin.
const LATER = ['isRowActivatable', 'PINNED_CELL_START'];

describe('the public surface', () => {
    it('lets the sixteen parts out of the family door, with the two it already had', () => {
        expect(Object.keys(door).sort()).toEqual(
            ['DataTable', 'defaultVisibleKeys', ...NAMES, ...LATER].sort(),
        );
    });

    it.each([...NAMES, ...LATER])('reaches the root barrel: %s', (name) => {
        expect((barrel as Record<string, unknown>)[name]).toBeDefined();
        expect((barrel as Record<string, unknown>)[name]).toBe(
            (door as Record<string, unknown>)[name],
        );
    });

    it('keeps no alias under the old names of the pinned-cell strings', () => {
        for (const old of ['PINNED', 'PINNED_WASH', 'PINNED_HOVER_WASH']) {
            expect(old in door).toBe(false);
            expect(old in barrel).toBe(false);
        }
    });
});

const nameColumn: DataTableColumn = { key: 'name', label: 'Name', sortable: true };
const bayColumn: DataTableColumn = { key: 'bay', label: 'Bay' };

describe('SortableHead and nextSort, in a table built by hand', () => {
    it('sits in a header row, and nextSort closes the loop asc, desc, none', async () => {
        const sort = ref<TableSort>(null);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Table, null, () =>
                        h(TableHeader, null, () =>
                            h(TableRow, null, () => [
                                h(SortableHead, {
                                    column: nameColumn,
                                    sort: sort.value,
                                    onCycle: (key: string) =>
                                        (sort.value = nextSort(sort.value, key)),
                                }),
                                h(SortableHead, { column: bayColumn, sort: sort.value }),
                            ]),
                        ),
                    ),
            }),
            { attachTo: document.body },
        );
        const th = () => wrapper.findAll('th');
        const click = async () => {
            await wrapper.get('[data-testid="sortable-head-button"]').trigger('click');
        };

        expect(th()[0]!.attributes('aria-sort')).toBe('none');
        await click();
        expect(sort.value).toEqual({ column: 'name', direction: 'asc' });
        expect(th()[0]!.attributes('aria-sort')).toBe('ascending');
        await click();
        expect(sort.value).toEqual({ column: 'name', direction: 'desc' });
        expect(th()[0]!.attributes('aria-sort')).toBe('descending');
        await click();
        expect(sort.value).toBeNull();
        // A column that is not sortable is a plain head: no button and no `aria-sort`.
        expect(th()[1]!.find('button').exists()).toBe(false);
        expect(th()[1]!.attributes('aria-sort')).toBeUndefined();
    });

    it('says its menu in the contract English with no provider anywhere above it', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Table, null, () =>
                        h(TableHeader, null, () =>
                            h(TableRow, null, () =>
                                h(SortableHead, {
                                    column: {
                                        key: 'when',
                                        label: 'When',
                                        sortChoices: [{ column: 'due', label: 'Due' }],
                                    },
                                    sort: null,
                                }),
                            ),
                        ),
                    ),
            }),
            { attachTo: document.body },
        );
        const button = wrapper.get('[data-testid="sortable-head-button"]');
        button.element.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        const menu = document.querySelector('[data-testid="sortable-head-menu"]');
        expect(menu?.textContent).toContain(DEFAULT_UI_LABELS.tableSortBy);
        expect(menu?.textContent).toContain(`Due ${DEFAULT_UI_LABELS.tableSortAscending}`);
        wrapper.unmount();
    });
});

describe('ExpandCaret and isRowActivationTarget, in a row built by hand', () => {
    function build(onActivate: () => void, onFold: () => void) {
        return mount(
            defineComponent({
                setup: () => () =>
                    h(Table, null, () =>
                        h(TableBody, null, () => [
                            // A group header: the caller's own click, and the caret has none of its
                            // own, so it folds by bubbling.
                            h(TableRow, { 'data-testid': 'group', onClick: onFold }, () =>
                                h(TableCell, { colspan: 2 }, () =>
                                    h(ExpandCaret, { expanded: true, 'aria-label': 'Fold' }),
                                ),
                            ),
                            h(
                                TableRow,
                                {
                                    'data-testid': 'row',
                                    onClick: (event: MouseEvent) => {
                                        if (isRowActivationTarget(event)) onActivate();
                                    },
                                },
                                () => [
                                    h(TableCell, {
                                        'data-testid': 'box-cell',
                                        'data-selection-cell': '',
                                    }),
                                    h(TableCell, { 'data-testid': 'plain' }, () => 'Ada'),
                                    h(TableCell, { 'data-actions-cell': '' }, () =>
                                        h('span', { 'data-testid': 'in-actions' }, '⋮'),
                                    ),
                                ],
                            ),
                        ]),
                    ),
            }),
        );
    }

    it('folds a group by bubbling, since the caret carries no click of its own', async () => {
        let folds = 0;
        const wrapper = build(
            () => {},
            () => folds++,
        );
        await wrapper.get('button[aria-label="Fold"]').trigger('click');
        expect(folds).toBe(1);
    });

    it('activates the row on a plain cell and not in a cell marked as the actions cell', async () => {
        let activations = 0;
        const wrapper = build(
            () => activations++,
            () => {},
        );
        await wrapper.get('[data-testid="plain"]').trigger('click');
        expect(activations).toBe(1);
        await wrapper.get('[data-testid="in-actions"]').trigger('click');
        expect(activations).toBe(1);
    });

    it('does not activate the row on a press in a cell marked as the selection cell', async () => {
        let activations = 0;
        const wrapper = build(
            () => activations++,
            () => {},
        );
        // The cell itself, beside where its box would be: a near miss meant for the box.
        await wrapper.get('[data-testid="box-cell"]').trigger('click');
        expect(activations).toBe(0);
    });
});

describe('the selection arithmetic, driving boxes in a table built by hand', () => {
    it('keeps a foreign key in place, appends the page in row order, and removes only the page', async () => {
        const drawn = ref<SelectionKey[]>(['a', 'b', 'c']);
        // `x` is the key of no drawn row: another page's, say.
        const selected = ref<SelectionKey[]>(['x']);
        const wrapper = mount(
            defineComponent({
                setup: () => () => {
                    const head = headSelection(drawn.value, selected.value);
                    return h(Table, null, () => [
                        h(TableHeader, null, () =>
                            h(TableRow, null, () =>
                                h(TableHead, null, () =>
                                    h(Checkbox, {
                                        'data-testid': 'head-box',
                                        modelValue: head.checked,
                                        disabled: head.disabled,
                                        'onUpdate:modelValue': (on: boolean) =>
                                            (selected.value = withPageSelected(
                                                selected.value,
                                                drawn.value,
                                                on,
                                            )),
                                    }),
                                ),
                            ),
                        ),
                        h(TableBody, null, () =>
                            drawn.value.map((key) =>
                                h(TableRow, { key }, () =>
                                    h(TableCell, { 'data-selection-cell': '' }, () =>
                                        h(Checkbox, {
                                            'data-testid': `box-${key}`,
                                            modelValue: selected.value.includes(key),
                                            'onUpdate:modelValue': (on: boolean) =>
                                                (selected.value = withRowSelected(
                                                    selected.value,
                                                    key,
                                                    on,
                                                )),
                                        }),
                                    ),
                                ),
                            ),
                        ),
                    ]);
                },
            }),
        );
        const headBox = () => wrapper.get('[data-testid="head-box"]');

        expect(headBox().attributes('aria-checked')).toBe('false');
        await wrapper.get('[data-testid="box-b"]').trigger('click');
        expect(selected.value).toEqual(['x', 'b']);
        expect(headBox().attributes('aria-checked')).toBe('mixed');

        await headBox().trigger('click');
        expect(selected.value).toEqual(['x', 'b', 'a', 'c']);
        expect(headBox().attributes('aria-checked')).toBe('true');

        await headBox().trigger('click');
        expect(selected.value).toEqual(['x']);

        // An empty page has no key to pick: the head box is disabled and unchecked.
        drawn.value = [];
        selected.value = ['x', 'a'];
        await flushPromises();
        expect(headBox().attributes()).toHaveProperty('disabled');
        expect(headBox().attributes('aria-checked')).toBe('false');
        wrapper.unmount();
    });
});

describe('the pinned-cell strings, on a cell built by hand', () => {
    it('are class strings a cell takes as they are', () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Table, null, () =>
                        h(TableBody, null, () =>
                            h(TableRow, null, () =>
                                h(TableCell, { class: [PINNED_CELL, PINNED_CELL_HOVER_WASH] }),
                            ),
                        ),
                    ),
            }),
        );
        const classes = wrapper.get('td').classes();
        expect(classes).toContain('sticky');
        expect(classes).toContain('right-0');
        expect(classes).toContain('bg-card');
    });

    it('paint one colour: the header, hover and selected washes are the same mix', () => {
        const mix = 'color-mix(in_oklab,var(--muted)_50%,var(--card))';
        expect(PINNED_CELL_WASH).toBe(`bg-[${mix}]`);
        expect(PINNED_CELL_HOVER_WASH).toBe(`[tr:hover>&]:bg-[${mix}]`);
        expect(PINNED_CELL_SELECTED_WASH).toBe(`[tr[data-state=selected]>&]:bg-[${mix}]`);
    });
});

describe('ColumnMenu, beside a table that is not a DataTable', () => {
    const columns: DataTableColumn[] = [
        { key: 'id', label: 'Tag', alwaysVisible: true },
        { key: 'bike', label: 'Bike' },
        { key: 'due', label: 'Due', defaultVisible: false },
    ];

    it('is driven by the caller alone: it asks, and the caller restores the defaults', async () => {
        const visible = ref(['id', 'bike']);
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(ColumnMenu, {
                        columns,
                        visibleKeys: visible.value,
                        'onUpdate:visibleKeys': (keys: string[]) => (visible.value = keys),
                        onReset: () => (visible.value = defaultVisibleKeys(columns)),
                    }),
            }),
            { attachTo: document.body },
        );
        await wrapper.get('[data-testid="column-menu-trigger"]').trigger('click');
        await flushPromises();
        expect(document.body.textContent).toContain(DEFAULT_UI_LABELS.tableColumns);

        (document.querySelector('[data-testid="column-menu-show-all"]') as HTMLElement).click();
        await flushPromises();
        expect(visible.value).toEqual(['id', 'bike', 'due']);

        (document.querySelector('[data-testid="column-menu-reset"]') as HTMLElement).click();
        await flushPromises();
        expect(visible.value).toEqual(['id', 'bike']);
        wrapper.unmount();
    });
});

describe('the loading rows, in a table built by hand', () => {
    it('draw across the columns the caller counts, and the bar belongs after the header row', () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Table, { loading: true }, () => [
                        h(TableHeader, null, () => [
                            h(TableRow, null, () => h('th', { colspan: 3 }, 'Head')),
                            h(TableProgressRow, { colspan: 3, label: 'Reloading' }),
                        ]),
                        h(TableBody, null, () => h(TableLoadingRow, { colspan: 3 })),
                    ]),
            }),
        );
        expect(wrapper.get('table').attributes('aria-busy')).toBe('true');
        const bar = wrapper.get('[data-testid="data-table-progress"]');
        expect(bar.attributes('aria-label')).toBe('Reloading');
        expect(bar.element.closest('thead')).not.toBeNull();
        const loading = wrapper.get('[data-testid="data-table-loading"]');
        expect(loading.element.closest('tbody')).not.toBeNull();
        expect(loading.text()).toBe(DEFAULT_UI_LABELS.tableLoading);
        expect(loading.get('td').attributes('colspan')).toBe('3');
    });
});

describe('the contracts the docblocks state', () => {
    it('lets the attributes of the caller fall through ExpandCaret onto its button', () => {
        const wrapper = mount(ExpandCaret, {
            props: { expanded: true },
            attrs: {
                'aria-controls': 'panel-1',
                'aria-label': 'Fold',
                'data-testid': 'caret',
                id: 'c1',
            },
        });
        const button = wrapper.get('button');
        expect(button.attributes('aria-controls')).toBe('panel-1');
        expect(button.attributes('aria-label')).toBe('Fold');
        expect(button.attributes('data-testid')).toBe('caret');
        expect(button.attributes('id')).toBe('c1');
    });

    it('carries the whole sort a menu entry picked, in a header row by hand (the null of the clear entry is pinned in SortableHead.test.ts)', async () => {
        const wrapper = mount(
            defineComponent({
                setup: () => () =>
                    h(Table, null, () =>
                        h(TableHeader, null, () =>
                            h(TableRow, null, () =>
                                h(SortableHead, {
                                    column: {
                                        key: 'when',
                                        label: 'When',
                                        sortChoices: [{ column: 'due', label: 'Due' }],
                                    },
                                    sort: { column: 'due', direction: 'asc' },
                                    onChoose: (next: TableSort) => chosen.push(next),
                                }),
                            ),
                        ),
                    ),
            }),
            { attachTo: document.body },
        );
        const chosen: TableSort[] = [];
        wrapper
            .get('[data-testid="sortable-head-button"]')
            .element.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
        await flushPromises();
        (
            document.querySelector('[data-testid="sortable-head-choice-due-desc"]') as HTMLElement
        ).click();
        await flushPromises();
        expect(chosen).toEqual([{ column: 'due', direction: 'desc' }]);
        wrapper.unmount();
    });

    it('keeps an alwaysVisible key in what ColumnMenu emits, and never lists it for toggling', async () => {
        const columns: DataTableColumn[] = [
            { key: 'id', label: 'Tag', alwaysVisible: true },
            { key: 'bike', label: 'Bike' },
            { key: 'due', label: 'Due' },
        ];
        const wrapper = mount(ColumnMenu, {
            props: { columns, visibleKeys: ['id', 'bike', 'due'] },
            attachTo: document.body,
        });
        await wrapper.get('[data-testid="column-menu-trigger"]').trigger('click');
        await flushPromises();
        expect(document.querySelector('[data-testid="column-menu-option-id"]')).toBeNull();
        (document.querySelector('[data-testid="column-menu-option-bike"]') as HTMLElement).click();
        await flushPromises();
        expect(wrapper.emitted('update:visibleKeys')).toEqual([[['id', 'due']]]);
        wrapper.unmount();
    });
});
