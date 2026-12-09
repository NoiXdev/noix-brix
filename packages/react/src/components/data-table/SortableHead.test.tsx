import { DEFAULT_UI_LABELS, type DataTableColumn, type TableSort } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { SortableHead } from './SortableHead';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const sortableColumn: DataTableColumn = { key: 'name', label: 'Name', sortable: true };

// The head is a `<th>`, so it gets a table around it.
function mountHead(
    column: DataTableColumn,
    sort: TableSort = null,
    extra: Record<string, unknown> = {},
) {
    const draw = (s: TableSort, c: DataTableColumn) => (
        <table>
            <thead>
                <tr>
                    <SortableHead column={c} sort={s} {...extra} />
                </tr>
            </thead>
        </table>
    );
    const result = render(draw(sort, column));
    return {
        ...result,
        th: () => result.container.querySelector('th') as HTMLElement,
        rerenderWith: (s: TableSort, c: DataTableColumn = column) => result.rerender(draw(s, c)),
    };
}

const button = (c: HTMLElement) =>
    c.querySelector('[data-testid="sortable-head-button"]') as HTMLElement;
const indicator = (c: HTMLElement) =>
    c.querySelector('[data-testid="sortable-head-indicator"]') as HTMLElement;

describe('SortableHead', () => {
    // Fails if: the click stops emitting `cycle` or emits something other than the column key.
    it('calls onCycle with the column key when a sortable header is clicked', () => {
        const onCycle = vi.fn();
        const { container } = mountHead(sortableColumn, null, { onCycle });
        fireEvent.click(button(container));
        expect(onCycle.mock.calls).toEqual([['name']]);
    });

    // Fails if: the cycle carries `sortKey` instead of `key`.
    it('carries the column key and never its sortKey', () => {
        const onCycle = vi.fn();
        const { container } = mountHead({ ...sortableColumn, sortKey: 'full_name' }, null, {
            onCycle,
        });
        fireEvent.click(button(container));
        expect(onCycle.mock.calls).toEqual([['name']]);
    });

    it('shows the label inside the button', () => {
        const { container } = mountHead(sortableColumn);
        expect(button(container).textContent).toContain('Name');
    });

    it('shows an up arrow when sorted ascending by this column', () => {
        const { container, th } = mountHead(sortableColumn, { column: 'name', direction: 'asc' });
        expect(container.textContent).toContain('▲');
        expect(container.textContent).not.toContain('▼');
        expect(th().getAttribute('aria-sort')).toBe('ascending');
    });

    it('shows a down arrow when sorted descending by this column', () => {
        const { container, th } = mountHead(sortableColumn, { column: 'name', direction: 'desc' });
        expect(container.textContent).toContain('▼');
        expect(container.textContent).not.toContain('▲');
        expect(th().getAttribute('aria-sort')).toBe('descending');
    });

    it('shows a neutral indicator when no sort is active', () => {
        const { container, th } = mountHead(sortableColumn, null);
        expect(container.textContent).not.toContain('▲');
        expect(container.textContent).not.toContain('▼');
        expect(indicator(container).getAttribute('data-direction')).toBe('none');
        expect(th().getAttribute('aria-sort')).toBe('none');
    });

    it('shows a neutral indicator when another column is sorted', () => {
        const { container } = mountHead(sortableColumn, { column: 'email', direction: 'asc' });
        expect(container.textContent).not.toContain('▲');
        expect(container.textContent).not.toContain('▼');
        expect(indicator(container).getAttribute('data-direction')).toBe('none');
    });

    // Fails if: a head with no `sortable` grows a button, an arrow or an aria-sort.
    it('renders a plain head without button or arrow when not sortable', () => {
        const onCycle = vi.fn();
        const { container, th } = mountHead(
            { key: 'actions', label: 'Actions' },
            { column: 'actions', direction: 'asc' },
            { onCycle },
        );
        expect(container.textContent).toBe('Actions');
        expect(container.querySelector('button')).toBeNull();
        expect(indicator(container)).toBeNull();
        expect(th().hasAttribute('aria-sort')).toBe(false);
        fireEvent.click(th());
        expect(onCycle).not.toHaveBeenCalled();
    });

    it('makes the whole header cell the sort control, not just the label', () => {
        const { container, th } = mountHead(sortableColumn);
        const control = button(container);
        // The button fills the cell (full width + the row height) and carries the cell
        // padding, so a click anywhere in the <th> — not only on the text — sorts.
        expect(control.classList.contains('w-full')).toBe(true);
        expect(control.classList.contains('h-8')).toBe(true);
        // Padding moved off the <th> onto the button so the button covers the whole cell.
        expect(th().classList.contains('px-0')).toBe(true);
    });

    it('draws the inset focus ring and no offset', () => {
        const { container } = mountHead(sortableColumn);
        const classes = button(container).className.split(/\s+/);
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-inset');
        expect(classes).not.toContain('focus-visible:ring-offset-2');
    });

    it('aligns the fill button to the right edge for a right-aligned column', () => {
        const { container } = mountHead({ ...sortableColumn, align: 'right' });
        expect(button(container).classList.contains('justify-end')).toBe(true);
    });

    it('right-aligns the head when align is right', () => {
        const sortable = mountHead({ ...sortableColumn, align: 'right' });
        expect(sortable.th().classList.contains('text-right')).toBe(true);
        const plain = mountHead({ key: 'total', label: 'Total', align: 'right' });
        expect(plain.th().classList.contains('text-right')).toBe(true);
    });

    it('keeps left alignment by default', () => {
        const { th } = mountHead(sortableColumn);
        expect(th().classList.contains('text-right')).toBe(false);
    });

    it('follows the sort when it is rerendered', () => {
        const { th, rerenderWith } = mountHead(sortableColumn, null);
        expect(th().getAttribute('aria-sort')).toBe('none');
        rerenderWith({ column: 'name', direction: 'desc' });
        expect(th().getAttribute('aria-sort')).toBe('descending');
    });

    // The standard added cases.
    // Fails if: a consumer className replaces the head's classes instead of joining them.
    it('keeps its own classes beside a consumer className', () => {
        const { th } = mountHead(sortableColumn, null, { className: 'extra-class' });
        expect(th().classList.contains('extra-class')).toBe(true);
        expect(th().classList.contains('px-0')).toBe(true);
    });

    // Fails if: a data attribute stops landing on the th, where the Vue fallthrough puts it.
    it('lets a data attribute land on the th', () => {
        const { th } = mountHead(sortableColumn, null, { 'data-extra': 'y' });
        expect(th().getAttribute('data-extra')).toBe('y');
    });

    // Fails if: `{...rest}` moves after the head's own state, so a consumer value (or an
    // undefined one) replaces aria-sort or the slot.
    it('keeps its aria-sort and data-slot against a consumer value, even undefined', () => {
        const hostile = { 'aria-sort': undefined, 'data-slot': undefined, className: undefined };
        const { th } = mountHead(sortableColumn, { column: 'name', direction: 'asc' }, hostile);
        expect(th().getAttribute('aria-sort')).toBe('ascending');
        expect(th().getAttribute('data-slot')).toBe('table-head');
        expect(th().classList.contains('px-0')).toBe(true);
    });

    describe('a column with sort choices', () => {
        const nameColumn: DataTableColumn = {
            key: 'name',
            label: 'Name',
            sortChoices: [
                { column: 'surname', label: 'Surname' },
                { column: 'forename', label: 'Forename' },
            ],
        };

        async function openMenu(container: HTMLElement): Promise<void> {
            fireEvent.pointerDown(button(container), {
                button: 0,
                ctrlKey: false,
                pointerType: 'mouse',
            });
            await settle();
        }

        function item(testid: string): HTMLElement | null {
            return document.body.querySelector<HTMLElement>(
                `[data-testid="sortable-head-choice-${testid}"]`,
            );
        }

        const rowLabels = () =>
            [...document.body.querySelectorAll('[role="menuitem"]')].map((el) =>
                el.textContent?.replace(/\s+/g, ' ').trim(),
            );

        // Where this package differs from the Vue head: the menu engine opens on the pointer
        // going down, so a click on its own opens nothing and does not cycle either.
        // Fails if: a bare click opens the menu or cycles the sort.
        it('opens on the press of the pointer, and not on a bare click', async () => {
            const onCycle = vi.fn();
            const { container } = mountHead(nameColumn, null, { onCycle });
            fireEvent.click(button(container));
            await settle();
            expect(item('surname-asc')).toBeNull();
            expect(document.body.querySelector('[role="menuitem"]')).toBeNull();
            expect(onCycle).not.toHaveBeenCalled();
            await openMenu(container);
            expect(document.body.querySelector('[role="menuitem"]')).not.toBeNull();
        });

        // Fails if: the head cycles instead of opening a menu, or an entry or its order is lost.
        it('opens a menu with both directions per choice instead of cycling', async () => {
            const onCycle = vi.fn();
            const { container } = mountHead(nameColumn, null, { onCycle });
            await openMenu(container);

            expect(onCycle).not.toHaveBeenCalled();
            const { tableSortAscending: asc, tableSortDescending: desc } = DEFAULT_UI_LABELS;
            expect(rowLabels()).toEqual([
                `Surname ${asc}↑`,
                `Surname ${desc}↓`,
                `Forename ${asc}↑`,
                `Forename ${desc}↓`,
                DEFAULT_UI_LABELS.tableSortClear,
            ]);
            expect(document.body.textContent).toContain(DEFAULT_UI_LABELS.tableSortBy);
        });

        // Fails if: a label stops being read through the contract in force.
        it('takes the menu heading, the directions and the clear entry from the contract in force', async () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{
                        tableSortBy: 'Order by',
                        tableSortAscending: 'up',
                        tableSortDescending: 'down',
                        tableSortClear: 'No order',
                    }}
                >
                    <table>
                        <thead>
                            <tr>
                                <SortableHead column={nameColumn} sort={null} />
                            </tr>
                        </thead>
                    </table>
                </UiLabelsProvider>,
            );
            await openMenu(container);

            expect(rowLabels()).toEqual([
                'Surname up↑',
                'Surname down↓',
                'Forename up↑',
                'Forename down↓',
                'No order',
            ]);
            expect(document.body.textContent).toContain('Order by');
        });

        // Fails if: the choice stops carrying the column it names, or the direction.
        it('calls onChoose with the chosen sort under the column it names', async () => {
            const onChoose = vi.fn();
            const { container } = mountHead(nameColumn, null, { onChoose });
            await openMenu(container);

            fireEvent.click(item('forename-desc')!);
            await settle();

            expect(onChoose.mock.calls).toEqual([[{ column: 'forename', direction: 'desc' }]]);
        });

        // Fails if: the clear entry stops reporting null.
        it('clears the sort from the menu', async () => {
            const onChoose = vi.fn();
            const { container } = mountHead(
                nameColumn,
                { column: 'surname', direction: 'asc' },
                { onChoose },
            );
            await openMenu(container);

            fireEvent.click(item('none')!);
            await settle();

            expect(onChoose.mock.calls).toEqual([[null]]);
        });

        // Fails if: the active choice or its direction is not named, or its menu row not marked.
        it('names the active choice and its direction in the head, and marks it in the menu', async () => {
            const { container, th } = mountHead(nameColumn, {
                column: 'forename',
                direction: 'asc',
            });

            expect(
                container.querySelector('[data-testid="sortable-head-choice"]')!.textContent,
            ).toBe('· Forename');
            expect(indicator(container).getAttribute('data-direction')).toBe('asc');
            expect(th().getAttribute('aria-sort')).toBe('ascending');

            await openMenu(container);
            expect(item('forename-asc')!.dataset.active).toBe('true');
            expect(item('surname-asc')!.dataset.active).toBeUndefined();
        });

        // Fails if: another column's sort reads as this head's, or the clear entry is enabled.
        it('reads as unsorted while another column sorts, and cannot clear that sort', async () => {
            const { container } = mountHead(nameColumn, { column: 'birthday', direction: 'desc' });

            expect(container.querySelector('[data-testid="sortable-head-choice"]')).toBeNull();
            expect(indicator(container).getAttribute('data-direction')).toBe('none');

            await openMenu(container);
            expect(item('none')!.hasAttribute('data-disabled')).toBe(true);
        });

        // Fails if: the menu's own test id is lost, or the trigger stops being the head's button.
        it('keeps the kept test ids on the trigger and the panel', async () => {
            const { container } = mountHead(nameColumn);
            await openMenu(container);
            expect(
                document.body.querySelector('[data-testid="sortable-head-menu"]'),
            ).not.toBeNull();
            expect(button(container).getAttribute('aria-haspopup')).toBe('menu');
        });
    });

    // Fails if: a head that may not clear still offers "Clear sort", or its separator.
    it('draws no clear entry when not clearable', async () => {
        const { container } = mountHead(
            {
                key: 'name',
                label: 'Name',
                sortChoices: [{ column: 'surname', label: 'Surname' }],
            },
            { column: 'surname', direction: 'asc' },
            { clearable: false },
        );
        fireEvent.pointerDown(container.querySelector('[data-testid="sortable-head-button"]')!, {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();
        expect(
            document.body.querySelector('[data-testid="sortable-head-choice-surname-asc"]'),
        ).not.toBeNull();
        expect(document.body.querySelector('[data-testid="sortable-head-choice-none"]')).toBeNull();
        expect(document.body.querySelector('[role="separator"]')).toBeNull();
    });

    // Fails if: a column's width, classes or head class stop reaching its head.
    it("writes the column's width and classes on the head", () => {
        const { container } = mountHead({
            key: 'id',
            label: 'Job',
            width: '6rem',
            minWidth: '4rem',
            class: 'w-24',
            headClass: 'text-muted-foreground',
            cellClass: 'font-mono',
        });
        const th = container.querySelector<HTMLElement>('th')!;
        expect(th.style.width).toBe('6rem');
        expect(th.style.minWidth).toBe('4rem');
        expect(th.className).toContain('w-24');
        expect(th.className).toContain('text-muted-foreground');
        expect(th.className).not.toContain('font-mono');
    });

    // Fails if: a truncated column with no width stops taking the room the others leave.
    it('gives a truncated column with no width the room left', () => {
        const { container } = mountHead({ key: 'note', label: 'Notes', truncate: true });
        expect(container.querySelector<HTMLElement>('th')!.style.width).toBe('100%');
    });
});
