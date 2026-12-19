import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn } from '@noix-dev/brix-core';
import { createUiLanguage } from '../../language';
import DataTable from './DataTable.vue';

// The parts a long list adds beyond the windowed rows (stage 13's approved page): the selected
// count and its status line, and the cards' loading line. The React package's
// `DataTable.long.test.tsx` holds the same cases by name.

interface Part {
    id: string;
    name: string;
    shelf: string;
}

const pad = (n: number) => String(n).padStart(5, '0');
const parts = (count: number, from = 1): Part[] =>
    Array.from({ length: count }, (_, i) => ({
        id: `part-${pad(from + i)}`,
        name: `Brake pad #${pad(from + i)}`,
        shelf: `Shelf ${((from + i) % 40) + 1}`,
    }));

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'shelf', label: 'Shelf' },
];

const cells = {
    'cell:name': ({ row }: { row: Part }) => row.name,
    'cell:shelf': ({ row }: { row: Part }) => row.shelf,
};

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** A `matchMedia` that always matches, so a table with `cardsBelow` draws its cards. */
function stubCards(): void {
    vi.stubGlobal('matchMedia', (media: string) => ({
        media,
        matches: true,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
    }));
}

function mountTable(props: Record<string, unknown> = {}, global: Record<string, unknown> = {}) {
    const wrapper: VueWrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: {
            'aria-label': 'Parts',
            columns,
            rows: parts(1000),
            rowKey: (row: Part) => row.id,
            sort: null,
            columnMenu: false,
            selectedKeys: [],
            'onUpdate:selectedKeys': (keys: string[]) => wrapper.setProps({ selectedKeys: keys }),
            ...props,
        } as never,
        slots: cells as never,
        global,
    });
    mounted.push(wrapper);
    return wrapper;
}

/** The toolbar's children, by their slot or test id, the spacer and the group's own children. */
function toolbarParts(wrapper: VueWrapper): string[] {
    const bar = wrapper.get('[data-testid="data-table-toolbar"]').element;
    return Array.from(bar.children).map((el) => {
        if (el.classList.contains('flex-1')) return 'spacer';
        const name = el.getAttribute('data-slot') ?? '';
        if (name === 'data-table-selection') {
            const inner = Array.from(el.children).map(
                (child) => child.getAttribute('data-testid') ?? child.getAttribute('data-slot'),
            );
            return `selection(${inner.join(',')})`;
        }
        return el.getAttribute('data-testid') ?? name;
    });
}

const countLine = (wrapper: VueWrapper) => wrapper.find('[data-slot="data-table-selection-count"]');
const status = (wrapper: VueWrapper) => wrapper.find('[data-slot="data-table-status"]');

describe('DataTable selectionCount', () => {
    it('draws nothing new without selectionCount', async () => {
        const wrapper = mountTable({ selectedKeys: ['part-00001'] });
        await nextTick();
        expect(countLine(wrapper).exists()).toBe(false);
        expect(status(wrapper).exists()).toBe(false);
        expect(wrapper.find('[data-testid="data-table-toolbar"]').exists()).toBe(false);
    });

    it('draws no line and no toolbar while nothing is chosen, and the empty status line', async () => {
        const wrapper = mountTable({ selectionCount: true });
        await nextTick();
        expect(countLine(wrapper).exists()).toBe(false);
        expect(wrapper.find('[data-testid="data-table-toolbar"]').exists()).toBe(false);
        expect(status(wrapper).attributes('role')).toBe('status');
        expect(status(wrapper).classes()).toContain('sr-only');
        expect(status(wrapper).text()).toBe('');
    });

    it('prints the count of the chosen rows and the rows given, grouped', async () => {
        const wrapper = mountTable({
            selectionCount: true,
            selectedKeys: parts(12).map((part) => part.id),
        });
        await nextTick();
        expect(countLine(wrapper).text()).toBe('Selected: 12 of 1,000');
        expect(countLine(wrapper).classes()).toEqual(
            expect.arrayContaining(['text-foreground', 'text-[12.5px]', 'tabular-nums']),
        );
        expect(wrapper.get('[data-testid="data-table-clear-selection"]').text()).toBe(
            'Clear selection',
        );
    });

    it('leads the toolbar with the count and Clear in one group, then a spacer', async () => {
        const wrapper = mountTable({ selectionCount: true, selectedKeys: ['part-00001'] });
        await nextTick();
        expect(toolbarParts(wrapper)).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'spacer',
        ]);
        expect(wrapper.get('[data-slot="data-table-selection"]').classes()).toEqual([
            'inline-flex',
            'items-center',
            'gap-2',
        ]);
        const spacer = wrapper.get('[data-testid="data-table-toolbar"] > .flex-1');
        expect(spacer.attributes('aria-hidden')).toBe('true');
    });

    it('draws the column menu after the spacer', async () => {
        const wrapper = mountTable({
            selectionCount: true,
            selectedKeys: ['part-00001'],
            columnMenu: true,
        });
        await nextTick();
        expect(toolbarParts(wrapper)).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'spacer',
            'column-menu-trigger',
        ]);
    });

    it('leads the cards toolbar too, before the sort control, then the spacer and the columns', async () => {
        stubCards();
        const wrapper = mountTable({
            selectionCount: true,
            selectedKeys: ['part-00001'],
            rows: parts(3),
            cardsBelow: 'md',
            columnMenu: true,
            columns: [{ key: 'name', label: 'Name', sortable: true }, columns[1]!],
        });
        await flushPromises();
        expect(toolbarParts(wrapper)).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'data-table-sort-control',
            'spacer',
            'column-menu-trigger',
        ]);
    });

    it("groups the numbers in the language provider's language", async () => {
        const wrapper = mountTable(
            { selectionCount: true, selectedKeys: ['part-00001'], rows: parts(1500) },
            { plugins: [createUiLanguage('de')] },
        );
        await nextTick();
        expect(countLine(wrapper).text()).toBe('Selected: 1 of 1.500');
    });

    it('leads the toolbar before the toolbar slot', async () => {
        const wrapper = mountWithToolbar();
        await nextTick();
        // No spacer: the slot's own layout follows the group.
        expect(toolbarParts(wrapper)).toEqual([
            'selection(data-table-selection-count,data-table-clear-selection)',
            'bulk',
        ]);
    });

    it('announces the count once the selection has rested for 500 ms', async () => {
        vi.useFakeTimers();
        const wrapper = mountTable({ selectionCount: true });
        await nextTick();
        await wrapper.setProps({ selectedKeys: ['part-00001'] });
        vi.advanceTimersByTime(300);
        await wrapper.setProps({ selectedKeys: ['part-00001', 'part-00002'] });
        vi.advanceTimersByTime(499);
        await nextTick();
        expect(status(wrapper).text()).toBe('');
        vi.advanceTimersByTime(1);
        await nextTick();
        expect(status(wrapper).text()).toBe('Selected: 2 of 1,000');
        await wrapper.setProps({ selectedKeys: [] });
        vi.advanceTimersByTime(500);
        await nextTick();
        expect(status(wrapper).text()).toBe('');
    });

    it('Clear selection empties the selection and moves focus to the header box', async () => {
        const wrapper = mountTable({ selectionCount: true, selectedKeys: ['part-00003'] });
        await nextTick();
        const clear = wrapper.get('[data-testid="data-table-clear-selection"]');
        (clear.element as HTMLElement).focus();
        await clear.trigger('click');
        await flushPromises();
        expect(wrapper.props('selectedKeys' as never)).toEqual([]);
        expect(document.activeElement?.getAttribute('data-testid')).toBe('data-table-select-all');
        expect(countLine(wrapper).exists()).toBe(false);
    });

    it('prints the count in the cards and Clear selection focuses the select-all box', async () => {
        stubCards();
        const wrapper = mountTable({
            selectionCount: true,
            selectedKeys: ['part-00001', 'part-00002'],
            rows: parts(3),
            cardsBelow: 'md',
        });
        await flushPromises();
        expect(wrapper.find('[data-slot="data-table-cards"]').exists()).toBe(true);
        expect(countLine(wrapper).text()).toBe('Selected: 2 of 3');
        await wrapper.get('[data-testid="data-table-clear-selection"]').trigger('click');
        await flushPromises();
        expect(document.activeElement?.closest('[data-slot="data-table-select-all"]')).not.toBe(
            null,
        );
    });

    it('Clear selection passes over a disabled header box to the first sort head', async () => {
        const wrapper = mountTable({
            selectionCount: true,
            selectedKeys: ['part-00001'],
            selectable: () => false,
            columns: [{ key: 'name', label: 'Name', sortable: true }, columns[1]!],
        });
        await nextTick();
        await wrapper.get('[data-testid="data-table-clear-selection"]').trigger('click');
        expect(document.activeElement?.getAttribute('data-testid')).toBe('sortable-head-button');
    });

    it('Clear selection focuses the table box when nothing before it can take focus', async () => {
        const wrapper = mountTable({
            selectionCount: true,
            selectedKeys: ['part-00001'],
            selectable: () => false,
        });
        await nextTick();
        await wrapper.get('[data-testid="data-table-clear-selection"]').trigger('click');
        const frame = wrapper.get('[data-slot="table-container"]').element;
        expect(document.activeElement).toBe(frame);
        expect(frame.getAttribute('tabindex')).toBe('-1');
    });
    it('renders on the server with the status line empty', async () => {
        const html = await renderToString(
            createSSRApp({
                render: () =>
                    h(
                        DataTable as never,
                        {
                            'aria-label': 'Parts',
                            columns,
                            rows: parts(3),
                            rowKey: (row: Part) => row.id,
                            sort: null,
                            columnMenu: false,
                            selectedKeys: [],
                            selectionCount: true,
                        } as never,
                        cells,
                    ),
            }),
        );
        expect(html).toContain('data-slot="data-table-status"');
        expect(html).not.toContain('data-table-selection-count');
    });
});

function mountWithToolbar() {
    const wrapper: VueWrapper = mount(DataTable as never, {
        attachTo: document.body,
        props: {
            'aria-label': 'Parts',
            columns,
            rows: parts(5),
            rowKey: (row: Part) => row.id,
            sort: null,
            columnMenu: false,
            selectedKeys: ['part-00001'],
            selectionCount: true,
        } as never,
        slots: {
            ...cells,
            toolbar: () => h('button', { 'data-testid': 'bulk' }, 'Move to shelf'),
        } as never,
    });
    mounted.push(wrapper);
    return wrapper;
}

describe('DataTable cards loading more', () => {
    const more = (wrapper: VueWrapper) => wrapper.find('[data-slot="data-table-cards-more"]');

    it('draws the line after the list and before the footer while loadingMore', async () => {
        stubCards();
        const wrapper = mount(DataTable as never, {
            attachTo: document.body,
            props: {
                'aria-label': 'Parts',
                columns,
                rows: parts(3),
                rowKey: (row: Part) => row.id,
                sort: null,
                columnMenu: false,
                cardsBelow: 'md',
                loadingMore: true,
            } as never,
            slots: { ...cells, footer: () => '3 parts' } as never,
        });
        mounted.push(wrapper);
        await flushPromises();
        const line = more(wrapper);
        expect(line.attributes('role')).toBe('status');
        expect(line.text()).toBe('Loading data…');
        expect(line.classes()).toEqual(
            expect.arrayContaining(['text-muted-foreground', 'justify-center', 'py-4']),
        );
        expect(line.classes()).not.toContain('px-4');
        expect(line.get('span').attributes('aria-hidden')).toBe('true');
        expect(line.get('span').classes()).toContain('animate-spin');
        expect(line.element.previousElementSibling?.getAttribute('data-slot')).toBe(
            'data-table-cards',
        );
        expect(line.element.nextElementSibling?.getAttribute('data-slot')).toBe(
            'data-table-footer',
        );
        expect(wrapper.get('[data-slot="data-table-cards"]').attributes('aria-busy')).toBe(
            undefined,
        );
        await wrapper.setProps({ loadingText: 'Fetching parts', flush: true } as never);
        expect(more(wrapper).text()).toBe('Fetching parts');
        expect(more(wrapper).classes()).toContain('px-4');
        await wrapper.setProps({ loadingMore: false } as never);
        expect(more(wrapper).exists()).toBe(false);
    });

    it('draws no line without rows or in the table', async () => {
        stubCards();
        const empty = mountTable({ rows: [], cardsBelow: 'md', loadingMore: true });
        await flushPromises();
        expect(more(empty).exists()).toBe(false);
        vi.unstubAllGlobals();
        const table = mountTable({ rows: parts(3), loadingMore: true });
        await flushPromises();
        expect(more(table).exists()).toBe(false);
    });
});
