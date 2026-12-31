import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { DataTableColumn, TableSort } from '@noix-dev/brix-core';
import { installDomShims } from '../../test/dom';
import { DataTable, type DataTableProps } from './DataTable';
import { SortableHead } from './SortableHead';

// What a column says about its own sort: its first direction (`sortFirst`)
// and the words of its directions (`sortLabels`). The Vue package's
// `DataTable.sort.test.ts` holds the same cases by name.

installDomShims();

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

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
    document.body.removeAttribute('style');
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

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

interface Job {
    id: number;
}

/** A table that writes each sort back, as a caller does, and keeps every sort it asked for. */
function mountTable({ sort: initial = null, ...props }: Partial<DataTableProps<Job>> = {}) {
    const asked: TableSort[] = [];
    function Host() {
        const [sort, setSort] = useState<TableSort>(initial);
        return (
            <DataTable<Job>
                columns={columns}
                rows={[{ id: 1042 }]}
                rowKey={(row) => row.id}
                aria-label="Jobs"
                sort={sort}
                onSortChange={(next) => {
                    asked.push(next);
                    setSort(next);
                }}
                {...props}
            />
        );
    }
    render(<Host />);
    return { asked };
}

const head = (key: string) =>
    [...document.querySelectorAll<HTMLElement>('[data-testid="sortable-head-button"]')].find((el) =>
        el.textContent?.trim().startsWith(key),
    )!;

/** A menu opens on the pointer going down; every other control answers the click. */
async function press(el: HTMLElement): Promise<void> {
    fireEvent.pointerDown(el, { button: 0, pointerType: 'mouse' });
    fireEvent.click(el);
    await settle();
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
        await settle();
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
        await settle();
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
        await settle();
        expect(sortControl().textContent?.trim()).toBe('Due · oldest first');
    });

    it('leaves aria-sort in its own two words', () => {
        mountTable({ columns: worded, sort: { column: 'due', direction: 'desc' } });
        expect(head('Dates').closest('th')!.getAttribute('aria-sort')).toBe('descending');
    });
});

describe('SortableHead, a menu on its own', () => {
    async function openHead(props: { column: DataTableColumn; columns?: DataTableColumn[] }) {
        render(
            <table>
                <thead>
                    <tr>
                        <SortableHead sort={null} {...props} />
                    </tr>
                </thead>
            </table>,
        );
        await press(head('Dates'));
    }

    it('takes the first direction from the columns it is given, and keeps them off the cell', async () => {
        await openHead({ column: columns[2]!, columns });
        expect(entries('sortable-head-choice-').slice(2)).toEqual(['due-desc', 'due-asc']);
        expect(document.querySelector('th')!.hasAttribute('columns')).toBe(false);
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
    const bare = (given: DataTableColumn[], props: Partial<DataTableProps<Job>> = {}) => (
        <DataTable<Job>
            columns={given}
            rows={[{ id: 1042 }]}
            rowKey={(row) => row.id}
            aria-label="Jobs"
            {...props}
        />
    );

    // Fails if: a table that does not sort has to be told so, or draws anything else for it.
    it('is unsorted, as with null, and says nothing', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const drawn = (props: Partial<DataTableProps<Job>>) => {
            const { container, unmount } = render(bare(plain, props));
            const out = container.innerHTML.replace(/"(radix-)?[«_:]?r[^" ]*"/g, '');
            unmount();
            return out;
        };
        expect(drawn({})).toBe(drawn({ sort: null, onSortChange: () => {} }));
        expect(warn).not.toHaveBeenCalled();
        warn.mockRestore();
    });

    // Fails if: a column that sorts without `sort` throws, keeps a sort the rows do not have, or
    // goes unsaid.
    it('asks for a sort it never shows, with one warning', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const asked: TableSort[] = [];
        const props = { onSortChange: (next: TableSort) => void asked.push(next) };
        const { rerender } = render(bare(columns, props));
        fireEvent.click(head('Job'));
        fireEvent.click(head('Job'));
        expect(asked).toEqual([
            { column: 'job', direction: 'asc' },
            { column: 'job', direction: 'asc' },
        ]);
        expect(head('Job').closest('th')!.getAttribute('aria-sort')).toBe('none');
        rerender(bare(columns, { ...props, rows: [{ id: 1043 }] }));
        const said = warn.mock.calls.filter(([text]) => String(text).includes('no `sort`'));
        expect(said).toHaveLength(1);
        warn.mockRestore();
    });
});
