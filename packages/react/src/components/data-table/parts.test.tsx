import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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
import { installDomShims } from '../../test/dom';
import { Checkbox } from '../checkbox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../table';
import * as door from './index';

// The parts `DataTable` is built from are public (ADR 0022), and everything below is what that
// promises: each one works in a table that is NOT a `DataTable`, built by hand from the table
// primitives, with nothing from `DataTable` around it. The parts are taken from the root barrel,
// which is where a consumer takes them from.
installDomShims();

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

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
    // Fails if: the loop asc, desc, none breaks, or a plain head grows a button or aria-sort.
    it('sits in a header row, and nextSort closes the loop asc, desc, none', () => {
        let latest: TableSort = null;
        function Built() {
            const [sort, setSort] = useState<TableSort>(null);
            latest = sort;
            return (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <SortableHead
                                column={nameColumn}
                                sort={sort}
                                onCycle={(key) => setSort(nextSort(sort, key))}
                            />
                            <SortableHead column={bayColumn} sort={sort} />
                        </TableRow>
                    </TableHeader>
                </Table>
            );
        }
        const { container } = render(<Built />);
        const th = () => [...container.querySelectorAll('th')];
        const click = () =>
            fireEvent.click(container.querySelector('[data-testid="sortable-head-button"]')!);

        expect(th()[0]!.getAttribute('aria-sort')).toBe('none');
        click();
        expect(latest).toEqual({ column: 'name', direction: 'asc' });
        expect(th()[0]!.getAttribute('aria-sort')).toBe('ascending');
        click();
        expect(latest).toEqual({ column: 'name', direction: 'desc' });
        expect(th()[0]!.getAttribute('aria-sort')).toBe('descending');
        click();
        expect(latest).toBeNull();
        // A column that is not sortable is a plain head: no button and no `aria-sort`.
        expect(th()[1]!.querySelector('button')).toBeNull();
        expect(th()[1]!.hasAttribute('aria-sort')).toBe(false);
    });

    // Fails if: the head stops reading its wording through the contract's English defaults when
    // no provider is above it.
    it('says its menu in the contract English with no provider anywhere above it', async () => {
        const { container } = render(
            <Table>
                <TableHeader>
                    <TableRow>
                        <SortableHead
                            column={{
                                key: 'when',
                                label: 'When',
                                sortChoices: [{ column: 'due', label: 'Due' }],
                            }}
                            sort={null}
                        />
                    </TableRow>
                </TableHeader>
            </Table>,
        );
        fireEvent.keyDown(container.querySelector('[data-testid="sortable-head-button"]')!, {
            key: 'ArrowDown',
        });
        await settle();
        const menu = document.querySelector('[data-testid="sortable-head-menu"]');
        expect(menu?.textContent).toContain(DEFAULT_UI_LABELS.tableSortBy);
        expect(menu?.textContent).toContain(`Due ${DEFAULT_UI_LABELS.tableSortAscending}`);
    });
});

describe('ExpandCaret and isRowActivationTarget, in a row built by hand', () => {
    // A consumer's handler gets the React event; the helper reads the native one it wraps.
    function build(onActivate: () => void, onFold: () => void) {
        return render(
            <Table>
                <TableBody>
                    {/* A group header: the caller's own click, and the caret has none of its own,
                        so it folds by bubbling. */}
                    <TableRow data-testid="group" onClick={onFold}>
                        <TableCell colSpan={2}>
                            <ExpandCaret expanded aria-label="Fold" />
                        </TableCell>
                    </TableRow>
                    <TableRow
                        data-testid="row"
                        onClick={(event) => {
                            if (isRowActivationTarget(event.nativeEvent, event.currentTarget))
                                onActivate();
                        }}
                    >
                        <TableCell data-testid="box-cell" data-selection-cell="" />
                        <TableCell data-testid="plain">Ada</TableCell>
                        <TableCell data-actions-cell="">
                            <span data-testid="in-actions">⋮</span>
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>,
        );
    }
    const at = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;

    // Fails if: the caret grows a click handler of its own, or its click stops bubbling.
    it('folds a group by bubbling, since the caret carries no click of its own', () => {
        const onFold = vi.fn();
        const { container } = build(() => {}, onFold);
        fireEvent.click(container.querySelector('button[aria-label="Fold"]')!);
        expect(onFold).toHaveBeenCalledTimes(1);
    });

    // Fails if: the actions cell stops being excluded, or a plain cell stops activating.
    it('activates the row on a plain cell and not in a cell marked as the actions cell', () => {
        const onActivate = vi.fn();
        build(onActivate, () => {});
        fireEvent.click(at('plain'));
        expect(onActivate).toHaveBeenCalledTimes(1);
        fireEvent.click(at('in-actions'));
        expect(onActivate).toHaveBeenCalledTimes(1);
    });

    // Fails if: the row is left out of the call, so a selection elsewhere in React's root container
    // blocks a press.
    it('still activates the row when text is selected outside the table', () => {
        const onActivate = vi.fn();
        build(onActivate, () => {});
        const outside = document.createElement('p');
        outside.textContent = 'elsewhere';
        // Inside React's root container, beside the table: the container is what a native event
        // reports as its current target during dispatch.
        document.querySelector('table')!.parentElement!.appendChild(outside);
        try {
            window.getSelection()!.selectAllChildren(outside);
            fireEvent.click(at('plain'));
            expect(onActivate).toHaveBeenCalledTimes(1);
        } finally {
            window.getSelection()!.removeAllRanges();
            outside.remove();
        }
    });

    // Fails if: the selection cell stops being excluded.
    it('does not activate the row on a press in a cell marked as the selection cell', () => {
        const onActivate = vi.fn();
        build(onActivate, () => {});
        // The cell itself, beside where its box would be: a near miss meant for the box.
        fireEvent.click(at('box-cell'));
        expect(onActivate).not.toHaveBeenCalled();
    });
});

describe('the selection arithmetic, driving boxes in a table built by hand', () => {
    // Fails if: a foreign key moves or is dropped, the page is not appended in row order, a
    // removal touches a foreign key, or an empty page does not disable the head box.
    it('keeps a foreign key in place, appends the page in row order, and removes only the page', () => {
        let latest: SelectionKey[] = [];
        function Built({ drawn }: { drawn: SelectionKey[] }) {
            // `x` is the key of no drawn row: another page's, say.
            const [selected, setSelected] = useState<SelectionKey[]>(['x']);
            latest = selected;
            const head = headSelection(drawn, selected);
            return (
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>
                                <Checkbox
                                    data-testid="head-box"
                                    value={head.checked}
                                    disabled={head.disabled}
                                    onValueChange={(on) =>
                                        setSelected(withPageSelected(selected, drawn, on))
                                    }
                                />
                            </TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {drawn.map((key) => (
                            <TableRow key={key}>
                                <TableCell data-selection-cell="">
                                    <Checkbox
                                        data-testid={`box-${key}`}
                                        value={selected.includes(key)}
                                        onValueChange={(on) =>
                                            setSelected(withRowSelected(selected, key, on))
                                        }
                                    />
                                </TableCell>
                            </TableRow>
                        ))}
                    </TableBody>
                </Table>
            );
        }
        const at = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement;
        const { rerender } = render(<Built drawn={['a', 'b', 'c']} />);
        const headBox = () => at('head-box');

        expect(headBox().getAttribute('aria-checked')).toBe('false');
        fireEvent.click(at('box-b'));
        expect(latest).toEqual(['x', 'b']);
        expect(headBox().getAttribute('aria-checked')).toBe('mixed');

        fireEvent.click(headBox());
        expect(latest).toEqual(['x', 'b', 'a', 'c']);
        expect(headBox().getAttribute('aria-checked')).toBe('true');

        fireEvent.click(headBox());
        expect(latest).toEqual(['x']);

        // An empty page has no key to pick: the head box is disabled and unchecked. The
        // list the caller holds is not touched by the page changing under it.
        fireEvent.click(at('box-a'));
        rerender(<Built drawn={[]} />);
        expect(headBox().hasAttribute('disabled')).toBe(true);
        expect(headBox().getAttribute('aria-checked')).toBe('false');
        expect(latest).toEqual(['x', 'a']);
    });
});

describe('the pinned-cell strings, on a cell built by hand', () => {
    // Fails if: a string stops being a class a cell takes as it is.
    it('are class strings a cell takes as they are', () => {
        const { container } = render(
            <Table>
                <TableBody>
                    <TableRow>
                        <TableCell className={`${PINNED_CELL} ${PINNED_CELL_HOVER_WASH}`} />
                    </TableRow>
                </TableBody>
            </Table>,
        );
        const classes = container.querySelector('td')!.className.split(/\s+/);
        expect(classes).toContain('sticky');
        expect(classes).toContain('right-0');
        expect(classes).toContain('bg-card');
    });

    // Fails if: one of the three washes drifts from the others.
    it('paint one colour: the header, hover and selected washes are the same mix', () => {
        const mix = 'color-mix(in_oklab,var(--muted)_50%,var(--card))';
        expect(PINNED_CELL_WASH).toBe(`bg-[${mix}]`);
        expect(PINNED_CELL_HOVER_WASH).toBe(`[tr:hover>&]:bg-[${mix}]`);
        expect(PINNED_CELL_SELECTED_WASH).toBe(`[tr[data-state=selected]>&]:bg-[${mix}]`);
    });
});

describe('the loading rows, in a table built by hand', () => {
    // Fails if: aria-busy, the bar's place in the header, the loading row's place in the body,
    // the contract's wording or the colspans go wrong.
    it('draw across the columns the caller counts, and the bar belongs after the header row', () => {
        const { container } = render(
            <Table loading>
                <TableHeader>
                    <TableRow>
                        <th colSpan={3}>Head</th>
                    </TableRow>
                    <TableProgressRow colspan={3} label="Reloading" />
                </TableHeader>
                <TableBody>
                    <TableLoadingRow colspan={3} />
                </TableBody>
            </Table>,
        );
        expect(container.querySelector('table')!.getAttribute('aria-busy')).toBe('true');
        const bar = container.querySelector('[data-testid="data-table-progress"]') as HTMLElement;
        expect(bar.getAttribute('aria-label')).toBe('Reloading');
        expect(bar.closest('thead')).not.toBeNull();
        const loading = container.querySelector(
            '[data-testid="data-table-loading"]',
        ) as HTMLElement;
        expect(loading.closest('tbody')).not.toBeNull();
        expect(loading.textContent).toBe(DEFAULT_UI_LABELS.tableLoading);
        expect(loading.querySelector('td')!.getAttribute('colspan')).toBe('3');
    });
});

describe('the contracts the docblocks state', () => {
    // Fails if: an attribute of the caller stops landing on the caret's button.
    it('lets the attributes of the caller fall through ExpandCaret onto its button', () => {
        const { container } = render(
            <ExpandCaret
                expanded
                aria-controls="panel-1"
                aria-label="Fold"
                data-testid="caret"
                id="c1"
            />,
        );
        const button = container.querySelector('button')!;
        expect(button.getAttribute('aria-controls')).toBe('panel-1');
        expect(button.getAttribute('aria-label')).toBe('Fold');
        expect(button.getAttribute('data-testid')).toBe('caret');
        expect(button.getAttribute('id')).toBe('c1');
    });

    // Fails if: a menu entry stops carrying the whole sort (column and direction) it picked.
    it('carries the whole sort a menu entry picked, in a header row by hand (the null of the clear entry is pinned in SortableHead.test.tsx)', async () => {
        const chosen: TableSort[] = [];
        const { container } = render(
            <Table>
                <TableHeader>
                    <TableRow>
                        <SortableHead
                            column={{
                                key: 'when',
                                label: 'When',
                                sortChoices: [{ column: 'due', label: 'Due' }],
                            }}
                            sort={{ column: 'due', direction: 'asc' }}
                            onChoose={(next) => chosen.push(next)}
                        />
                    </TableRow>
                </TableHeader>
            </Table>,
        );
        fireEvent.keyDown(container.querySelector('[data-testid="sortable-head-button"]')!, {
            key: 'ArrowDown',
        });
        await settle();
        fireEvent.click(
            document.querySelector('[data-testid="sortable-head-choice-due-desc"]') as HTMLElement,
        );
        await settle();
        expect(chosen).toEqual([{ column: 'due', direction: 'desc' }]);
    });
});

describe('ColumnMenu, beside a table that is not a DataTable', () => {
    const columns: DataTableColumn[] = [
        { key: 'id', label: 'Tag', alwaysVisible: true },
        { key: 'bike', label: 'Bike' },
        { key: 'due', label: 'Due', defaultVisible: false },
    ];
    const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

    // Fails if: the menu stops asking, or starts restoring the defaults itself.
    it('is driven by the caller alone: it asks, and the caller restores the defaults', async () => {
        let latest: string[] = [];
        function Built() {
            const [visible, setVisible] = useState(['id', 'bike']);
            latest = visible;
            return (
                <ColumnMenu
                    columns={columns}
                    visibleKeys={visible}
                    onVisibleKeysChange={setVisible}
                    onReset={() => setVisible(defaultVisibleKeys(columns))}
                />
            );
        }
        render(<Built />);
        fireEvent.click(byId('column-menu-trigger'));
        await settle();
        expect(document.body.textContent).toContain(DEFAULT_UI_LABELS.tableColumns);

        fireEvent.click(byId('column-menu-show-all'));
        await settle();
        expect(latest).toEqual(['id', 'bike', 'due']);

        fireEvent.click(byId('column-menu-reset'));
        await settle();
        expect(latest).toEqual(['id', 'bike']);
    });

    // Fails if: an always-visible key is dropped from what the menu reports, or listed for toggling.
    it('keeps an alwaysVisible key in what ColumnMenu reports, and never lists it for toggling', async () => {
        const reported: string[][] = [];
        render(
            <ColumnMenu
                columns={columns}
                visibleKeys={['id', 'bike', 'due']}
                onVisibleKeysChange={(keys) => reported.push(keys)}
            />,
        );
        fireEvent.click(byId('column-menu-trigger'));
        await settle();
        expect(document.querySelector('[data-testid="column-menu-option-id"]')).toBeNull();
        fireEvent.click(byId('column-menu-option-bike'));
        await settle();
        expect(reported).toEqual([['id', 'due']]);
    });
});
