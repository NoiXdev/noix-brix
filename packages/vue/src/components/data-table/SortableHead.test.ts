import { DEFAULT_UI_LABELS, type DataTableColumn, type TableSort } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import SortableHead from './SortableHead.vue';

const sortableColumn: DataTableColumn = { key: 'name', label: 'Name', sortable: true };

function mountHead(column: DataTableColumn, sort: TableSort = null) {
    return mount(SortableHead, { props: { column, sort } });
}

describe('SortableHead', () => {
    it('emits cycle with the column key when a sortable header is clicked', async () => {
        const wrapper = mountHead(sortableColumn);
        await wrapper.get('[data-testid="sortable-head-button"]').trigger('click');
        expect(wrapper.emitted('cycle')).toEqual([['name']]);
    });

    it('shows the label inside the button', () => {
        const wrapper = mountHead(sortableColumn);
        expect(wrapper.get('[data-testid="sortable-head-button"]').text()).toContain('Name');
    });

    it('shows an up arrow when sorted ascending by this column', () => {
        const wrapper = mountHead(sortableColumn, { column: 'name', direction: 'asc' });
        const text = wrapper.text();
        expect(text).toContain('▲');
        expect(text).not.toContain('▼');
        expect(wrapper.attributes('aria-sort')).toBe('ascending');
    });

    it('shows a down arrow when sorted descending by this column', () => {
        const wrapper = mountHead(sortableColumn, { column: 'name', direction: 'desc' });
        const text = wrapper.text();
        expect(text).toContain('▼');
        expect(text).not.toContain('▲');
        expect(wrapper.attributes('aria-sort')).toBe('descending');
    });

    it('shows a neutral indicator when no sort is active', () => {
        const wrapper = mountHead(sortableColumn, null);
        expect(wrapper.text()).not.toContain('▲');
        expect(wrapper.text()).not.toContain('▼');
        expect(
            wrapper.get('[data-testid="sortable-head-indicator"]').attributes('data-direction'),
        ).toBe('none');
        expect(wrapper.attributes('aria-sort')).toBe('none');
    });

    it('shows a neutral indicator when another column is sorted', () => {
        const wrapper = mountHead(sortableColumn, { column: 'email', direction: 'asc' });
        expect(wrapper.text()).not.toContain('▲');
        expect(wrapper.text()).not.toContain('▼');
        expect(
            wrapper.get('[data-testid="sortable-head-indicator"]').attributes('data-direction'),
        ).toBe('none');
    });

    it('renders a plain head without button or arrow when not sortable', async () => {
        const wrapper = mountHead(
            { key: 'actions', label: 'Actions' },
            { column: 'actions', direction: 'asc' },
        );
        expect(wrapper.text()).toBe('Actions');
        expect(wrapper.find('button').exists()).toBe(false);
        expect(wrapper.find('[data-testid="sortable-head-indicator"]').exists()).toBe(false);
        expect(wrapper.text()).not.toContain('▲');
        await wrapper.trigger('click');
        expect(wrapper.emitted('cycle')).toBeUndefined();
    });

    it('makes the whole header cell the sort control, not just the label', () => {
        const wrapper = mountHead(sortableColumn);
        const button = wrapper.get('[data-testid="sortable-head-button"]');
        // The button fills the cell (full width + the row height) and carries the cell
        // padding, so a click anywhere in the <th> — not only on the text — sorts.
        expect(button.classes()).toContain('w-full');
        expect(button.classes()).toContain('h-8');
        // Padding moved off the <th> onto the button so the button covers the whole cell.
        expect(wrapper.classes()).toContain('px-0');
    });

    it('aligns the fill button to the right edge for a right-aligned column', () => {
        const wrapper = mountHead({ ...sortableColumn, align: 'right' });
        expect(wrapper.get('[data-testid="sortable-head-button"]').classes()).toContain(
            'justify-end',
        );
    });

    it('right-aligns the head when align is right', () => {
        const sortable = mountHead({ ...sortableColumn, align: 'right' });
        expect(sortable.classes()).toContain('text-right');
        const plain = mountHead({ key: 'total', label: 'Total', align: 'right' });
        expect(plain.classes()).toContain('text-right');
    });

    it('keeps left alignment by default', () => {
        const wrapper = mountHead(sortableColumn);
        expect(wrapper.classes()).not.toContain('text-right');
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
        const mounted: VueWrapper[] = [];

        afterEach(() => {
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';
        });

        // Attached to the document: reka-ui teleports the open menu to <body>. The head is a
        // <th>, so it gets a table around it.
        function mountChoices(sort: TableSort = null) {
            const table = document.createElement('table');
            const row = table
                .appendChild(document.createElement('thead'))
                .appendChild(document.createElement('tr'));
            document.body.appendChild(table);
            const wrapper = mount(SortableHead, {
                props: { column: nameColumn, sort },
                attachTo: row,
            });
            mounted.push(wrapper);
            return wrapper;
        }

        async function openMenu(wrapper: VueWrapper): Promise<void> {
            await wrapper.get('[data-testid="sortable-head-button"]').trigger('click');
            await flushPromises();
        }

        function item(testid: string): HTMLElement | null {
            return document.body.querySelector<HTMLElement>(
                `[data-testid="sortable-head-choice-${testid}"]`,
            );
        }

        it('opens a menu with both directions per choice instead of cycling', async () => {
            const wrapper = mountChoices();
            await openMenu(wrapper);

            expect(wrapper.emitted('cycle')).toBeUndefined();
            const labels = [...document.body.querySelectorAll('[role="menuitem"]')].map((el) =>
                el.textContent?.replace(/\s+/g, ' ').trim(),
            );
            const { tableSortAscending: asc, tableSortDescending: desc } = DEFAULT_UI_LABELS;
            expect(labels).toEqual([
                `Surname ${asc}↑`,
                `Surname ${desc}↓`,
                `Forename ${asc}↑`,
                `Forename ${desc}↓`,
                DEFAULT_UI_LABELS.tableSortClear,
            ]);
            expect(document.body.textContent).toContain(DEFAULT_UI_LABELS.tableSortBy);
        });

        it('takes the menu heading, the directions and the clear entry from the contract in force', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        tableSortBy: 'Order by',
                        tableSortAscending: 'up',
                        tableSortDescending: 'down',
                        tableSortClear: 'No order',
                    });
                    return () => h(SortableHead, { column: nameColumn, sort: null });
                },
            });
            const table = document.createElement('table');
            const row = table
                .appendChild(document.createElement('thead'))
                .appendChild(document.createElement('tr'));
            document.body.appendChild(table);
            const wrapper = mount(Host, { attachTo: row });
            mounted.push(wrapper);
            await openMenu(wrapper);

            const labels = [...document.body.querySelectorAll('[role="menuitem"]')].map((el) =>
                el.textContent?.replace(/\s+/g, ' ').trim(),
            );
            expect(labels).toEqual([
                'Surname up↑',
                'Surname down↓',
                'Forename up↑',
                'Forename down↓',
                'No order',
            ]);
            expect(document.body.textContent).toContain('Order by');
        });

        it('emits the chosen sort under the column it names', async () => {
            const wrapper = mountChoices();
            await openMenu(wrapper);

            item('forename-desc')?.click();
            await flushPromises();

            expect(wrapper.emitted('choose')).toEqual([
                [{ column: 'forename', direction: 'desc' }],
            ]);
        });

        it('clears the sort from the menu', async () => {
            const wrapper = mountChoices({ column: 'surname', direction: 'asc' });
            await openMenu(wrapper);

            item('none')?.click();
            await flushPromises();

            expect(wrapper.emitted('choose')).toEqual([[null]]);
        });

        it('names the active choice and its direction in the head, and marks it in the menu', async () => {
            const wrapper = mountChoices({ column: 'forename', direction: 'asc' });

            expect(wrapper.get('[data-testid="sortable-head-choice"]').text()).toBe('· Forename');
            expect(
                wrapper.get('[data-testid="sortable-head-indicator"]').attributes('data-direction'),
            ).toBe('asc');
            expect(wrapper.attributes('aria-sort')).toBe('ascending');

            await openMenu(wrapper);
            expect(item('forename-asc')?.dataset.active).toBe('true');
            expect(item('surname-asc')?.dataset.active).toBeUndefined();
        });

        it('reads as unsorted while another column sorts, and cannot clear that sort', async () => {
            const wrapper = mountChoices({ column: 'birthday', direction: 'desc' });

            expect(wrapper.find('[data-testid="sortable-head-choice"]').exists()).toBe(false);
            expect(
                wrapper.get('[data-testid="sortable-head-indicator"]').attributes('data-direction'),
            ).toBe('none');

            await openMenu(wrapper);
            expect(item('none')?.hasAttribute('data-disabled')).toBe(true);
        });
    });

    // Fails if: a head that may not clear still offers "Clear sort", or its separator.
    it('draws no clear entry when not clearable', async () => {
        const table = document.createElement('table');
        const row = table
            .appendChild(document.createElement('thead'))
            .appendChild(document.createElement('tr'));
        document.body.appendChild(table);
        const wrapper = mount(SortableHead, {
            props: {
                column: {
                    key: 'name',
                    label: 'Name',
                    sortChoices: [{ column: 'surname', label: 'Surname' }],
                },
                sort: { column: 'surname', direction: 'asc' },
                clearable: false,
            },
            attachTo: row,
        });
        await wrapper.get('[data-testid="sortable-head-button"]').trigger('click');
        await flushPromises();
        expect(
            document.body.querySelector('[data-testid="sortable-head-choice-surname-asc"]'),
        ).not.toBeNull();
        expect(document.body.querySelector('[data-testid="sortable-head-choice-none"]')).toBeNull();
        expect(document.body.querySelector('[role="separator"]')).toBeNull();
        wrapper.unmount();
    });

    // Fails if: a column's width, classes or head class stop reaching its head.
    it("writes the column's width and classes on the head", () => {
        const wrapper = mountHead({
            key: 'id',
            label: 'Job',
            width: '6rem',
            minWidth: '4rem',
            class: 'w-24',
            headClass: 'text-muted-foreground',
            cellClass: 'font-mono',
        });
        const th = wrapper.element as HTMLElement;
        expect(th.style.width).toBe('6rem');
        expect(th.style.minWidth).toBe('4rem');
        expect(th.className).toContain('w-24');
        expect(th.className).toContain('text-muted-foreground');
        expect(th.className).not.toContain('font-mono');
    });

    // Fails if: a truncated column with no width stops taking the room the others leave.
    it('gives a truncated column with no width the room left', () => {
        const wrapper = mountHead({ key: 'note', label: 'Notes', truncate: true });
        expect((wrapper.element as HTMLElement).style.width).toBe('100%');
    });
});
