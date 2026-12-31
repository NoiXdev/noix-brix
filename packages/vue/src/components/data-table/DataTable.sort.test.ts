import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DataTableColumn, TableSort } from '@noix-dev/brix-core';
import DataTable from './DataTable.vue';
import SortableHead from './SortableHead.vue';

// What a column says about its own sort: its first direction (`sortFirst`)
// and the words of its directions (`sortLabels`). The React package's
// `DataTable.sort.test.tsx` holds the same cases by name.

const columns: DataTableColumn[] = [
    { key: 'job', label: 'Job', sortable: true },
    { key: 'hours', label: 'Hours', sortable: true, sortFirst: 'desc' },
    {
        key: 'dates',
        label: 'Dates',
        sortChoices: [
            { column: 'received', label: 'Received' },
            { column: 'due', label: 'Due' },
        ],
    },
    // Hidden, as a column a sort menu names usually is.
    { key: 'received', label: 'Received', sortable: true, defaultVisible: false },
    { key: 'due', label: 'Due', sortable: true, sortFirst: 'desc', defaultVisible: false },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

/** Every media query holds, so `cardsBelow` draws the cards. */
function stubPhone(): void {
    vi.stubGlobal('matchMedia', (media: string) => ({
        matches: true,
        media,
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
}

/** A table that writes each sort back, as a caller does, and keeps every sort it asked for. */
function mountTable(props: Record<string, unknown> = {}) {
    const asked: TableSort[] = [];
    const wrapper: VueWrapper = mount(DataTable, {
        props: {
            columns,
            rows: [{ id: 1042 }],
            rowKey: (row: { id: number }) => row.id,
            'aria-label': 'Jobs',
            sort: null,
            'onUpdate:sort': (sort: TableSort) => {
                asked.push(sort);
                void wrapper.setProps({ sort } as never);
            },
            ...props,
        } as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return { wrapper, asked };
}

const head = (key: string) =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="sortable-head-button"]')].find((el) =>
        el.textContent?.trim().startsWith(key),
    )!;

async function press(el: HTMLElement): Promise<void> {
    el.click();
    await flushPromises();
}

/** The menu's entries by test id, without its Clear sort. */
const entries = (prefix: string) =>
    [...document.querySelectorAll(`[data-testid^="${prefix}"][role="menuitem"]`)]
        .map((el) => el.getAttribute('data-testid')!.slice(prefix.length))
        .filter((id) => id !== 'none');

const sortControl = () =>
    document.querySelector<HTMLElement>('[data-testid="data-table-sort-control"]')!;

describe('DataTable, the first sort direction of a column', () => {
    // Fails if: the head stops passing the column's own first direction to the cycle.
    it('cycles a descending-first head descending, ascending, none', async () => {
        const { asked } = mountTable();
        for (let i = 0; i < 3; i++) await press(head('Hours'));
        expect(asked).toEqual([
            { column: 'hours', direction: 'desc' },
            { column: 'hours', direction: 'asc' },
            null,
        ]);
    });

    it('cycles it without none under asc-desc', async () => {
        const { asked } = mountTable({ sortCycle: 'asc-desc' });
        for (let i = 0; i < 3; i++) await press(head('Hours'));
        expect(asked.map((sort) => sort?.direction)).toEqual(['desc', 'asc', 'desc']);
    });

    it('keeps a column that says nothing ascending first', async () => {
        const { asked } = mountTable({ sort: { column: 'hours', direction: 'desc' } });
        await press(head('Job'));
        expect(asked).toEqual([{ column: 'job', direction: 'asc' }]);
    });

    // Fails if: the menu reads its own column only, or only the drawn ones: `due` is hidden.
    it("lists the first direction of a choice's own column first in the sort menu", async () => {
        const { asked } = mountTable();
        await press(head('Dates'));
        expect(entries('sortable-head-choice-')).toEqual([
            'received-asc',
            'received-desc',
            'due-desc',
            'due-asc',
        ]);
        await press(document.querySelector('[data-testid="sortable-head-choice-due-desc"]')!);
        expect(asked).toEqual([{ column: 'due', direction: 'desc' }]);
    });

    it("lists it first in the cards' sort menu", async () => {
        stubPhone();
        mountTable({ cardsBelow: '(min-width: 0px)' });
        await flushPromises();
        await press(sortControl());
        expect(entries('data-table-sort-')).toEqual([
            'job-asc',
            'job-desc',
            'hours-desc',
            'hours-asc',
            'received-asc',
            'received-desc',
            'due-desc',
            'due-asc',
        ]);
    });
});

describe('DataTable, the direction words of a column', () => {
    const sortLabels = { asc: 'oldest first', desc: 'newest first' };
    const worded = columns.map((column) =>
        column.key === 'due' ? { ...column, sortLabels } : column,
    );
    const words = (id: string) =>
        document.querySelector(`[data-testid="${id}"]`)!.textContent!.replace(/\s+/g, ' ').trim();

    // Fails if: the head's menu keeps the table-wide words, or `due`, which is hidden, is missed.
    it("writes them in a head's sort menu, and the table's own beside them", async () => {
        mountTable({ columns: worded });
        await press(head('Dates'));
        expect(words('sortable-head-choice-due-asc')).toBe('Due oldest first↑');
        expect(words('sortable-head-choice-due-desc')).toBe('Due newest first↓');
        expect(words('sortable-head-choice-received-asc')).toBe('Received A–Z↑');
        expect(words('sortable-head-choice-received-desc')).toBe('Received Z–A↓');
    });

    // Fails if: the control's text, its name or its menu keeps the table-wide words.
    it("writes them on the cards' sort control, in its name and in its menu", async () => {
        stubPhone();
        mountTable({
            columns: worded,
            cardsBelow: '(min-width: 0px)',
            sort: { column: 'due', direction: 'desc' },
        });
        await flushPromises();
        expect(sortControl().textContent?.trim()).toBe('Due · newest first');
        expect(sortControl().getAttribute('aria-label')).toBe('Sort by: Due, newest first');
        await press(sortControl());
        expect(words('data-table-sort-due-asc')).toBe('Due oldest first↑');
        expect(words('data-table-sort-job-asc')).toBe('Job A–Z↑');
    });

    // Fails if: the words are looked up among the drawn columns or the menu's entries only.
    it('writes them for a sort by a hidden column no menu lists', async () => {
        stubPhone();
        mountTable({
            columns: worded.filter((column) => column.key !== 'dates'),
            cardsBelow: '(min-width: 0px)',
            sort: { column: 'due', direction: 'asc' },
        });
        await flushPromises();
        expect(sortControl().textContent?.trim()).toBe('Due · oldest first');
    });

    it('leaves aria-sort in its own two words', () => {
        mountTable({ columns: worded, sort: { column: 'due', direction: 'desc' } });
        expect(head('Dates').closest('th')!.getAttribute('aria-sort')).toBe('descending');
    });
});

describe('SortableHead, a menu on its own', () => {
    async function openHead(props: { column: DataTableColumn; columns?: DataTableColumn[] }) {
        const row = document.createElement('tr');
        document.body.appendChild(document.createElement('table')).appendChild(row);
        const wrapper = mount(SortableHead, { props: { sort: null, ...props }, attachTo: row });
        mounted.push(wrapper);
        await press(head('Dates'));
        return wrapper;
    }

    it('takes the first direction from the columns it is given, and keeps them off the cell', async () => {
        const wrapper = await openHead({ column: columns[2]!, columns });
        expect(entries('sortable-head-choice-').slice(2)).toEqual(['due-desc', 'due-asc']);
        expect(wrapper.attributes('columns')).toBeUndefined();
    });

    it('takes its own without them', async () => {
        await openHead({ column: { ...columns[2]!, sortFirst: 'desc' } });
        expect(entries('sortable-head-choice-')).toEqual([
            'received-desc',
            'received-asc',
            'due-desc',
            'due-asc',
        ]);
    });
});

// `sort` left out (issue #336).
describe('DataTable, no sort given', () => {
    const plain: DataTableColumn[] = [
        { key: 'job', label: 'Job' },
        { key: 'hours', label: 'Hours' },
    ];
    const bare = (given: DataTableColumn[]) => {
        const wrapper = mount(DataTable, {
            props: {
                columns: given,
                rows: [{ id: 1042 }],
                rowKey: (row: { id: number }) => row.id,
                'aria-label': 'Jobs',
            } as never,
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return wrapper;
    };

    // Fails if: a table that does not sort has to be told so, or draws anything else for it.
    it('is unsorted, as with null, and says nothing', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const without = bare(plain).html().replace(/v-\d+/g, '');
        document.body.innerHTML = '';
        const { wrapper } = mountTable({ columns: plain });
        expect(without).toBe(wrapper.html().replace(/v-\d+/g, ''));
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    // Fails if: a column that sorts without `sort` throws, keeps a sort the rows do not have, or
    // goes unsaid.
    it('asks for a sort it never shows, with one warning', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = bare(columns);
        await press(head('Job'));
        await press(head('Job'));
        expect(wrapper.emitted('update:sort')).toEqual([
            [{ column: 'job', direction: 'asc' }],
            [{ column: 'job', direction: 'asc' }],
        ]);
        expect(head('Job').closest('th')!.getAttribute('aria-sort')).toBe('none');
        await wrapper.setProps({ rows: [{ id: 1043 }] });
        const said = warn.mock.calls.filter(([text]) => String(text).includes('no `sort`'));
        expect(said).toHaveLength(1);
        warn.mockRestore();
    });
});
