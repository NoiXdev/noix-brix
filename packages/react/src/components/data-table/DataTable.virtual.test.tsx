import {
    pageRows,
    scrollTopFor,
    virtualWindow,
    type DataTableColumn,
    type SelectionKey,
} from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RowMenuAction } from '../row-actions/rowAction';
import { DataTable, type DataTableProps } from './DataTable';
import { PINNED_CELL_WASH } from './pinned';

installDomShims();

// The windowed table (`virtual`): a parts catalogue of 20,000 rows, of which only the rows in view
// are drawn. jsdom has no layout, so the box's height, the rows' and the head's boxes are stubbed:
// the box is 640px tall, the head 33px, a row 32px, and the first row starts 40px into the box.

interface Part {
    id: string;
    name: string;
    shelf: string;
    stock: number;
}

const pad = (n: number) => String(n).padStart(5, '0');
const part = (n: number): Part => ({
    id: `part-${pad(n)}`,
    name: `Brake pad #${pad(n)}`,
    shelf: `Shelf ${(n % 40) + 1}`,
    stock: n % 17,
});
const parts = (count: number, from = 1): Part[] =>
    Array.from({ length: count }, (_, i) => part(from + i));
const ALL = parts(20000);

const columns: DataTableColumn[] = [
    { key: 'name', label: 'Name' },
    { key: 'shelf', label: 'Shelf' },
    { key: 'stock', label: 'Stock' },
];

const cells: DataTableProps<Part>['cells'] = {
    name: ({ row }) => row.name,
    shelf: ({ row }) => row.shelf,
    stock: ({ row }) => String(row.stock),
};

const geometry = {
    rowHeight: 32,
    head: 33,
    offset: 40,
    viewport: 640,
    widths: [] as number[],
    /** Each row's own height by its index, for rows that differ; the rows then stack as drawn. */
    own: null as null | ((index: number) => number),
};
const observers: { callback: () => void; targets: Element[] }[] = [];

function box(): HTMLElement {
    return document.querySelector<HTMLElement>('[data-slot="table-container"]')!;
}

function stubLayout(): void {
    const isBox = (el: Element) => el.getAttribute('data-slot') === 'table-container';
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isBox(this) ? geometry.viewport : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isBox(this) ? 800 : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return isBox(this) ? 10_000_000 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rect = (top: number, width: number, height: number) =>
            ({ top, left: 0, width, height, bottom: top + height, right: width }) as DOMRect;
        const key = this.getAttribute('data-row-key');
        if (this.tagName === 'TR' && key !== null) {
            const index = Number(key.replace(/^part-/, '')) - 1;
            const scrolled = (this.closest('[data-slot="table-container"]') as HTMLElement)
                .scrollTop;
            if (geometry.own !== null) {
                let top = geometry.offset - scrolled;
                for (let el = this.previousElementSibling; el; el = el.previousElementSibling) {
                    const at = el.getAttribute('data-row-key');
                    top +=
                        at === null
                            ? parseFloat(el.querySelector('td')?.style.height || '0')
                            : geometry.own(Number(at.replace(/^part-/, '')) - 1);
                }
                return rect(top, 800, geometry.own(index));
            }
            return rect(
                geometry.offset + index * geometry.rowHeight - scrolled,
                800,
                geometry.rowHeight,
            );
        }
        if (this.tagName === 'THEAD') {
            return rect(0, 800, geometry.head);
        }
        if (this.tagName === 'TH') {
            const at = Array.from(this.parentElement!.children).indexOf(this);
            return rect(0, geometry.widths[at] ?? 0, geometry.head);
        }
        // A control in a row moves with its row.
        const row = this.closest('tr[data-row-key]');
        if (row !== null && row !== this) {
            return row.getBoundingClientRect();
        }
        return rect(0, 0, 0);
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            record: { callback: () => void; targets: Element[] };
            constructor(callback: () => void) {
                this.record = { callback, targets: [] };
                observers.push(this.record);
            }
            observe(el: Element): void {
                this.record.targets.push(el);
            }
            unobserve(): void {}
            disconnect(): void {}
        },
    );
}

beforeEach(() => {
    geometry.rowHeight = 32;
    geometry.viewport = 640;
    geometry.widths = [];
    geometry.own = null;
    observers.length = 0;
});

afterEach(() => {
    cleanup();
    document.dispatchEvent(new Event('pointerdown'));
    document.body.replaceChildren();
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

/** A real timer tick, as the measuring rules ask, inside `act`. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

type Props = Partial<DataTableProps<Part>>;

/** Holds the chosen keys the table asks for, as a caller does. */
function Harness({ initial, ...props }: Props & { initial?: SelectionKey[] }) {
    const [chosen, setChosen] = useState<SelectionKey[] | undefined>(initial);
    return (
        <DataTable<Part>
            aria-label="Parts"
            columns={columns}
            rows={ALL}
            rowKey={(row) => row.id}
            sort={null}
            columnMenu={false}
            cells={cells}
            virtual
            {...props}
            selectedKeys={chosen}
            onSelectedKeysChange={(keys) => {
                props.onSelectedKeysChange?.(keys);
                setChosen(keys);
            }}
        />
    );
}

async function mountWindowed(props: Props & { initial?: SelectionKey[] } = {}, layout = true) {
    if (layout) {
        stubLayout();
    }
    const chosen = vi.fn();
    const ended = vi.fn();
    const all = { onSelectedKeysChange: chosen, onEndReached: ended, ...props };
    const view = render(<Harness {...all} />);
    await settle();
    return {
        view,
        chosen,
        ended,
        rerender: async (next: Props) => {
            view.rerender(<Harness {...all} {...next} />);
            await settle();
        },
    };
}

async function scrollTo(top: number): Promise<void> {
    const el = box();
    el.scrollTop = top;
    fireEvent.scroll(el);
    await settle();
}

const drawnKeys = () =>
    Array.from(document.querySelectorAll('[data-testid="data-table-row"]')).map((row) =>
        row.getAttribute('data-row-key'),
    );
const spacers = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="data-table-spacer"]'));
const spacerHeight = (row: HTMLElement) => Number.parseFloat(row.querySelector('td')!.style.height);
const rowEl = (n: number) => document.querySelector<HTMLElement>(`[data-row-key="part-${pad(n)}"]`);
const lastChosen = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.at(-1)![0] as string[];

function expectedWindow(scrollTop: number, keep: number[] = []) {
    return virtualWindow({
        count: 20000,
        rowHeight: geometry.rowHeight,
        scrollTop,
        viewportHeight: geometry.viewport,
        offset: geometry.offset,
        keep,
    });
}

const handler = () => {};
const menuActions = (row: Part): RowMenuAction[] => [{ label: `Open ${row.name}`, handler }];

describe('DataTable with virtual', () => {
    it('draws the first rows and one spacer before anything is measured', async () => {
        await mountWindowed({}, false);
        expect(document.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(30);
        const [spacer, ...more] = spacers();
        expect(more).toHaveLength(0);
        expect(spacerHeight(spacer!)).toBe((20000 - 30) * 32);
        expect(spacer!.getAttribute('aria-hidden')).toBe('true');
        expect(spacer!.hasAttribute('data-body-row')).toBe(false);
    });

    it('draws the window after measuring', async () => {
        await mountWindowed();
        const want = expectedWindow(0);
        expect(drawnKeys()).toEqual(ALL.slice(want.start, want.end).map((row) => row.id));
        const [spacer, ...more] = spacers();
        expect(more).toHaveLength(0);
        expect(spacerHeight(spacer!)).toBe((20000 - want.end) * 32);
        expect(spacer!.nextElementSibling).toBeNull();
    });

    it('moves the window on scroll, with both spacers', async () => {
        await mountWindowed();
        await scrollTo(320000);
        const want = expectedWindow(320000);
        expect(drawnKeys()[0]).toBe(ALL[want.start]!.id);
        const [before, after] = spacers();
        expect(spacerHeight(before!)).toBe(want.start * 32);
        expect(spacerHeight(after!)).toBe((20000 - want.end) * 32);
    });

    it('renders nothing new for a scroll inside the overscan', async () => {
        await mountWindowed();
        await scrollTo(320000);
        const keys = drawnKeys();
        const first = rowEl(Number(keys[0]!.slice(5)));
        await scrollTo(320000 + 3 * 32);
        expect(drawnKeys()).toEqual(keys);
        expect(rowEl(Number(keys[0]!.slice(5)))).toBe(first);
    });

    it('keeps the scroll height of the full list', async () => {
        await mountWindowed();
        for (const top of [0, 320000, 639000]) {
            await scrollTo(top);
            const gaps = spacers().reduce((sum, row) => sum + spacerHeight(row), 0);
            expect(gaps + drawnKeys().length * 32).toBe(20000 * 32);
        }
    });

    it("the last body row is the body's last child at the end of the list", async () => {
        await mountWindowed();
        await scrollTo(20000 * 32);
        const body = document.querySelector('tbody')!;
        expect(body.lastElementChild?.getAttribute('data-row-key')).toBe('part-20000');
    });

    it('follows a new row height', async () => {
        await mountWindowed();
        geometry.rowHeight = 22;
        await act(async () => observers.forEach((observer) => observer.callback()));
        await settle();
        const want = expectedWindow(0);
        expect(drawnKeys()).toHaveLength(want.end - want.start);
        expect(spacerHeight(spacers()[0]!)).toBe((20000 - want.end) * 22);
    });

    // #364: the first drawn row's height counts for every row, so each new height drew another
    // window, whose first row had another height, until React gave up (error 185).
    it('settles at the end of the list where the rows differ', async () => {
        geometry.own = (index) => 35 + (index % 2) * 3;
        geometry.viewport = 320;
        await mountWindowed({ rows: ALL.slice(0, 400) });
        for (const top of [400 * 21, 400 * 35 - 320, 400 * 35 - 280]) {
            await scrollTo(top);
            observers.forEach((observer) => act(() => observer.callback()));
            expect(drawnKeys().length).toBeGreaterThan(8);
        }
    });

    it('keeps the row height for a difference below one pixel', async () => {
        geometry.own = (index) => 32 + (index % 2) * 0.5;
        await mountWindowed();
        const whole =
            spacers().reduce((sum, row) => sum + spacerHeight(row), 0) + drawnKeys().length * 32;
        expect(whole).toBe(20000 * 32);
        await scrollTo(3216);
        expect(
            spacers().reduce((sum, row) => sum + spacerHeight(row), 0) + drawnKeys().length * 32,
        ).toBe(whole);
    });

    it('writes aria-rowcount and aria-rowindex', async () => {
        const { rerender } = await mountWindowed();
        const table = document.querySelector('table')!;
        expect(table.getAttribute('aria-rowcount')).toBe('20001');
        expect(box().hasAttribute('aria-rowcount')).toBe(false);
        expect(document.querySelector('thead tr')!.getAttribute('aria-rowindex')).toBe('1');
        expect(rowEl(1)!.getAttribute('aria-rowindex')).toBe('2');
        await scrollTo(40 + 9999 * 32);
        expect(rowEl(10000)!.getAttribute('aria-rowindex')).toBe('10001');
        await rerender({ rowCount: 50000 });
        expect(document.querySelector('table')!.getAttribute('aria-rowcount')).toBe('50001');
    });

    it('counts the footer and gives it the last index', async () => {
        await mountWindowed({ footer: 'Page 1' });
        expect(document.querySelector('table')!.getAttribute('aria-rowcount')).toBe('20002');
        expect(document.querySelector('tfoot tr')!.getAttribute('aria-rowindex')).toBe('20002');
    });

    // Fails if: the totals row is windowed, left out of the count, or indexed after the footer.
    it('counts the totals row before the footer, after every row and outside the window', async () => {
        await mountWindowed({ footer: 'Page 1', footerCells: { stock: () => 'Total 160000' } });
        expect(document.querySelector('table')!.getAttribute('aria-rowcount')).toBe('20003');
        const [totals, footer] = Array.from(document.querySelectorAll('tfoot tr'));
        expect(totals!.getAttribute('data-testid')).toBe('data-table-totals');
        expect(totals!.getAttribute('aria-rowindex')).toBe('20002');
        expect(footer!.getAttribute('aria-rowindex')).toBe('20003');
        expect(totals!.closest('tbody')).toBeNull();
        expect(spacers().at(-1)!.closest('tbody')).not.toBeNull();
        await scrollTo(40 + 9999 * 32);
        expect(document.querySelectorAll('[data-testid="data-table-totals"]')).toHaveLength(1);
        expect(document.querySelector('[data-footer-cell="stock"]')!.textContent).toBe(
            'Total 160000',
        );
    });

    // Fails if: the totals row takes an index of its own without a footer, or the footer's.
    it('gives the totals row the last index without a footer', async () => {
        await mountWindowed({ footerCells: { stock: () => 'Total' } });
        expect(document.querySelector('table')!.getAttribute('aria-rowcount')).toBe('20002');
        expect(
            document
                .querySelector('[data-testid="data-table-totals"]')!
                .getAttribute('aria-rowindex'),
        ).toBe('20002');
    });

    // Fails if: the row count or an index keeps what was given at mount, so a totals cell or a
    // footer that comes or goes after mount leaves the totals row on the footer's index or past
    // the count.
    it('recounts when a totals cell or the footer comes or goes after mount', async () => {
        const { rerender } = await mountWindowed({ footer: 'Page 1' });
        const table = () => document.querySelector('table')!;
        const totals = () => document.querySelector('[data-testid="data-table-totals"]');
        expect(table().getAttribute('aria-rowcount')).toBe('20002');
        expect(totals()).toBeNull();
        await rerender({ footer: 'Page 1', footerCells: { stock: () => 'Total' } });
        expect(table().getAttribute('aria-rowcount')).toBe('20003');
        expect(totals()!.getAttribute('aria-rowindex')).toBe('20002');
        expect(
            Array.from(document.querySelectorAll('tfoot tr')).at(-1)!.getAttribute('aria-rowindex'),
        ).toBe('20003');
        await rerender({ footer: undefined, footerCells: { stock: () => 'Total' } });
        expect(table().getAttribute('aria-rowcount')).toBe('20002');
        expect(totals()!.getAttribute('aria-rowindex')).toBe('20002');
        expect(document.querySelectorAll('tfoot tr')).toHaveLength(1);
        await rerender({ footer: undefined, footerCells: undefined });
        expect(table().getAttribute('aria-rowcount')).toBe('20001');
        expect(document.querySelector('tfoot')).toBeNull();
    });

    it('selects every row with the header box, drawn or not', async () => {
        const { chosen } = await mountWindowed({ initial: [] });
        fireEvent.click(document.querySelector('[data-testid="data-table-select-all"]')!);
        await settle();
        expect(lastChosen(chosen)).toEqual(ALL.map((row) => row.id));
    });

    it('Shift-press selects a range across rows that are not drawn', async () => {
        const { chosen } = await mountWindowed({ initial: [] });
        fireEvent.click(document.querySelector('[data-testid="data-table-select-part-00001"]')!);
        await settle();
        expect(lastChosen(chosen)).toEqual(['part-00001']);
        await scrollTo(40 + 14999 * 32 - 300);
        fireEvent.click(document.querySelector('[data-testid="data-table-select-part-15000"]')!, {
            shiftKey: true,
        });
        await settle();
        expect(lastChosen(chosen)).toEqual(ALL.slice(0, 15000).map((row) => row.id));
        await scrollTo(0);
        fireEvent.click(document.querySelector('[data-testid="data-table-select-part-00010"]')!, {
            shiftKey: true,
        });
        await settle();
        expect(lastChosen(chosen)).toEqual(ALL.slice(10, 15000).map((row) => row.id));
    });

    it('Shift-press without an anchor picks one row', async () => {
        const { chosen } = await mountWindowed({ initial: [] });
        fireEvent.click(document.querySelector('[data-testid="data-table-select-part-00004"]')!, {
            shiftKey: true,
        });
        await settle();
        expect(lastChosen(chosen)).toEqual(['part-00004']);
    });

    it('Shift-press does not range in a table without virtual', async () => {
        const { chosen } = await mountWindowed({ virtual: false, rows: parts(5), initial: [] });
        fireEvent.click(document.querySelector('[data-testid="data-table-select-part-00001"]')!);
        await settle();
        fireEvent.click(document.querySelector('[data-testid="data-table-select-part-00004"]')!, {
            shiftKey: true,
        });
        await settle();
        expect(lastChosen(chosen)).toEqual(['part-00001', 'part-00004']);
    });

    describe('Ctrl+A', () => {
        const press = (target: Element, init: KeyboardEventInit) =>
            !fireEvent.keyDown(target, { key: 'a', ...init });

        it('Ctrl+A on a focused row selects every page key and prevents the default', async () => {
            const { chosen } = await mountWindowed({ initial: [], rowActivatable: true });
            expect(press(rowEl(1)!, { ctrlKey: true })).toBe(true);
            expect(lastChosen(chosen)).toHaveLength(20000);
        });

        it('Meta+A does the same', async () => {
            const { chosen } = await mountWindowed({ initial: [] });
            const target = document.querySelector('[data-testid="data-table-select-part-00002"]')!;
            expect(press(target, { metaKey: true })).toBe(true);
            expect(lastChosen(chosen)).toHaveLength(20000);
        });

        it("Ctrl+A in a field inside a cell is the browser's", async () => {
            const { chosen } = await mountWindowed({
                initial: [],
                rowActivatable: true,
                cells: { ...cells, name: () => <input data-testid="field" /> },
            });
            const field = document.querySelector('[data-testid="field"]')!;
            expect(press(field, { ctrlKey: true })).toBe(false);
            expect(chosen).not.toHaveBeenCalled();
        });

        it('Ctrl+A does nothing without virtual', async () => {
            const { chosen } = await mountWindowed({
                virtual: false,
                rows: parts(5),
                initial: [],
                rowActivatable: true,
            });
            expect(press(rowEl(1)!, { ctrlKey: true })).toBe(false);
            expect(chosen).not.toHaveBeenCalled();
        });
    });

    describe('keys', () => {
        const key = (target: Element, name: string) => !fireEvent.keyDown(target, { key: name });
        const focus = async (el: HTMLElement) => {
            act(() => el.focus());
            await settle();
        };

        // Fails if: a windowed row with no row menu says nothing to the caller.
        it('hands a right-click and the ContextMenu key on a row to onRowContextmenu', async () => {
            const heard: { id: string; type: string; focused: Element | null }[] = [];
            await mountWindowed({
                rowActivatable: true,
                onRowContextmenu: (row, event) =>
                    heard.push({ id: row.id, type: event.type, focused: document.activeElement }),
            });
            const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
            act(() => void rowEl(2)!.querySelector('td')!.dispatchEvent(menu));
            expect(menu.defaultPrevented).toBe(false);
            expect(heard).toEqual([{ id: 'part-00002', type: 'contextmenu', focused: rowEl(2) }]);
            key(rowEl(2)!, 'ContextMenu');
            expect(heard.map((each) => each.type)).toEqual(['contextmenu', 'keydown']);
        });

        it('End on the first row focuses the last row, drawing it', async () => {
            await mountWindowed({ rowActivatable: true });
            await focus(rowEl(1)!);
            key(rowEl(1)!, 'End');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
            expect(box().scrollTop).toBe(
                scrollTopFor({
                    index: 19999,
                    rowHeight: 32,
                    scrollTop: 0,
                    viewportHeight: 640,
                    offset: 40,
                    stickyHeight: 0,
                }),
            );
        });

        // Fails if: a windowed table does not draw the current row and bring it into view on
        // mount, once its window is measured, or when the key changes, or moves focus doing so.
        it('draws the current row and brings it into view, on mount and on a key change', async () => {
            const { rerender } = await mountWindowed({
                rowActivatable: true,
                currentKey: 'part-05000',
            });
            expect(box().scrollTop).toBe(
                scrollTopFor({
                    index: 4999,
                    rowHeight: 32,
                    scrollTop: 0,
                    viewportHeight: 640,
                    offset: 40,
                    stickyHeight: 0,
                }),
            );
            expect(rowEl(5000)?.getAttribute('aria-current')).toBe('true');
            expect(document.activeElement).toBe(document.body);
            await rerender({ currentKey: 'part-12000' });
            expect(rowEl(12000)?.getAttribute('aria-current')).toBe('true');
            expect(rowEl(12000)?.getAttribute('tabindex')).toBe('0');
            expect(document.activeElement).toBe(document.body);
        });

        // Fails if: a table mounted before its box has a height forgets the current row once the
        // box is measured.
        it('waits for the first measurement, then brings the current row into view', async () => {
            geometry.viewport = 0;
            await mountWindowed({ currentKey: 'part-05000' });
            expect(box().scrollTop).toBe(0);
            geometry.viewport = 640;
            act(() => observers.forEach((observer) => observer.callback()));
            await settle();
            expect(box().scrollTop).toBe(
                scrollTopFor({
                    index: 4999,
                    rowHeight: 32,
                    scrollTop: 0,
                    viewportHeight: 640,
                    offset: 40,
                    stickyHeight: 0,
                }),
            );
            expect(rowEl(5000)?.getAttribute('aria-current')).toBe('true');
        });

        // Fails if: a windowed table scrolls to a row it does not mark, because the key names the
        // row by another type (a route parameter is a string), on mount or once it is measured.
        it('scrolls nothing for a key of another type than the row key', async () => {
            const byNumber = (row: Part) => Number(row.id.slice(5));
            const { rerender } = await mountWindowed({ rowKey: byNumber, currentKey: '5000' });
            expect(document.querySelector('[aria-current]')).toBeNull();
            expect(box().scrollTop).toBe(0);
            await rerender({ currentKey: 5000 });
            expect(box().scrollTop).toBeGreaterThan(0);
        });

        it('ArrowDown from the last drawn row focuses the next one', async () => {
            await mountWindowed({ rowActivatable: true });
            const last = Number(drawnKeys().at(-1)!.slice(5));
            await focus(rowEl(last)!);
            key(rowEl(last)!, 'ArrowDown');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe(
                `part-${pad(last + 1)}`,
            );
        });

        it('PageDown moves by the page and clamps', async () => {
            await mountWindowed({ rowActivatable: true });
            // The head sticks 4px down on the page, so a page is the rows under it.
            const page = pageRows(640, geometry.head + 4, 32);
            await focus(rowEl(1)!);
            expect(key(rowEl(1)!, 'PageDown')).toBe(true);
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe(
                `part-${pad(1 + page)}`,
            );
            key(rowEl(1 + page)!, 'End');
            await settle();
            key(rowEl(20000)!, 'PageDown');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
        });

        it('End on the last row, then End from the first, still reaches the last', async () => {
            await mountWindowed({ rowActivatable: true });
            await focus(rowEl(1)!);
            key(rowEl(1)!, 'End');
            await settle();
            key(rowEl(20000)!, 'End');
            await settle();
            await scrollTo(0);
            await focus(rowEl(1)!);
            key(rowEl(1)!, 'End');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
        });

        it('PageUp from the top stays on the first', async () => {
            await mountWindowed({ rowActivatable: true });
            await focus(rowEl(1)!);
            key(rowEl(1)!, 'PageUp');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00001');
        });

        it('PageDown is not taken without virtual', async () => {
            await mountWindowed({ virtual: false, rows: parts(5), rowActivatable: true });
            await focus(rowEl(1)!);
            expect(key(rowEl(1)!, 'PageDown')).toBe(false);
        });

        it('keeps the stop row drawn when it scrolls out', async () => {
            await mountWindowed({ rowActivatable: true });
            await focus(rowEl(5)!);
            await scrollTo(320000);
            const row = rowEl(5)!;
            expect(row).not.toBeNull();
            expect(row.getAttribute('tabindex')).toBe('0');
            expect(row.previousElementSibling?.getAttribute('data-slot')).toBe('data-table-spacer');
            expect(row.nextElementSibling?.getAttribute('data-slot')).toBe('data-table-spacer');
            expect(spacers()).toHaveLength(3);
        });

        it('focus moves to the row at the same position when the focused row leaves the data', async () => {
            const { rerender } = await mountWindowed({ rowActivatable: true });
            await focus(rowEl(5)!);
            await rerender({ rows: ALL.filter((row) => row.id !== 'part-00005') });
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00006');
        });

        it('a focused row scrolled far out of view that leaves hands focus to its position', async () => {
            const { rerender } = await mountWindowed({ rowActivatable: true });
            await focus(rowEl(5)!);
            await scrollTo(320000);
            expect(rowEl(5)).not.toBeNull();
            await rerender({ rows: ALL.filter((row) => row.id !== 'part-00005') });
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00006');
        });

        it('the last row that leaves hands focus to the new last row', async () => {
            const { rerender } = await mountWindowed({ rowActivatable: true });
            await focus(rowEl(1)!);
            key(rowEl(1)!, 'End');
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-20000');
            await rerender({ rows: ALL.slice(0, 19999) });
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-19999');
        });

        it('a refused row holding focus that leaves hands it to the stop at its position', async () => {
            const { rerender } = await mountWindowed({
                rowActivatable: (row: Part) => row.id !== 'part-00005',
                cells: {
                    ...cells,
                    name: ({ row }) => <button data-testid={`edit-${row.id}`}>{row.name}</button>,
                },
            });
            await focus(document.querySelector<HTMLElement>('[data-testid="edit-part-00005"]')!);
            await scrollTo(320000);
            expect(rowEl(5)).not.toBeNull();
            await rerender({ rows: ALL.filter((row) => row.id !== 'part-00005') });
            await settle();
            expect(document.activeElement?.getAttribute('data-row-key')).toBe('part-00006');
        });
    });

    it('scrolls back to a focused row before its menu opens from Shift+F10', async () => {
        await mountWindowed({ rowActions: menuActions, rowActivatable: true });
        act(() => rowEl(3)!.focus());
        await scrollTo(320000);
        fireEvent.keyDown(rowEl(3)!, { key: 'F10', shiftKey: true });
        const back = box().scrollTop;
        expect(back).toBeLessThan(200);
        // The browser reports that scroll afterwards, and the menu stays open.
        await settle();
        await scrollTo(back);
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
    });

    it('keeps the row whose menu is open drawn', async () => {
        const { rerender } = await mountWindowed({ rowActions: menuActions });
        const kebab = () =>
            document.querySelector<HTMLElement>('[data-testid="data-table-row-menu-part-00003"]');
        act(() => kebab()!.focus());
        fireEvent.pointerDown(kebab()!, { button: 0, pointerType: 'mouse' });
        await settle();
        expect(kebab()!.getAttribute('aria-expanded')).toBe('true');
        // A window that moves while the menu is open keeps its row.
        await rerender({ rows: ALL.slice(0, 19999) });
        await scrollTo(320000);
        expect(rowEl(3)).not.toBeNull();
        expect(kebab()).not.toBeNull();
        // The scroll closed the menu (as it does in every table) and focus went back to the
        // kebab, which holds the row; the row leaves once focus does.
        await settle();
        expect(kebab()!.getAttribute('aria-expanded')).not.toBe('true');
        expect(rowEl(3)).not.toBeNull();
        const outside = document.createElement('button');
        document.body.append(outside);
        act(() => outside.focus());
        await scrollTo(320000 + 32 * 100);
        expect(rowEl(3)).toBeNull();
    });

    describe('endReached', () => {
        it('emits endReached once near the end, not again until rows change', async () => {
            const { ended, rerender } = await mountWindowed({ rows: ALL.slice(0, 1000) });
            expect(ended).not.toHaveBeenCalled();
            await scrollTo(1000 * 32);
            expect(ended).toHaveBeenCalledTimes(1);
            await scrollTo(1000 * 32 - 64);
            expect(ended).toHaveBeenCalledTimes(1);
            await rerender({ rows: ALL.slice(0, 2000) });
            await scrollTo(2000 * 32);
            expect(ended).toHaveBeenCalledTimes(2);
        });

        it('does not emit endReached while loadingMore or loading', async () => {
            for (const flag of ['loadingMore', 'loading'] as const) {
                const { ended } = await mountWindowed({ rows: ALL.slice(0, 1000), [flag]: true });
                await scrollTo(1000 * 32);
                expect(ended).not.toHaveBeenCalled();
                cleanup();
                vi.restoreAllMocks();
            }
        });

        // Fails if: an error at the end keeps asking the source that just failed.
        it('asks for nothing while there is an error, and again once it is gone', async () => {
            const rows = ALL.slice(0, 1000);
            const { ended, rerender } = await mountWindowed({ rows, error: 'No answer' });
            await scrollTo(1000 * 32);
            expect(ended).not.toHaveBeenCalled();
            expect(document.querySelector('[data-slot="data-table-error"]')?.textContent).toBe(
                'No answer',
            );
            await rerender({ rows, error: undefined });
            expect(ended).toHaveBeenCalledTimes(1);
        });

        it('asks again when a load on a list too short to scroll ends after the append', async () => {
            const { ended, rerender } = await mountWindowed({ rows: ALL.slice(0, 5) });
            expect(ended).toHaveBeenCalledTimes(1);
            await rerender({ rows: ALL.slice(0, 10), loadingMore: true });
            expect(ended).toHaveBeenCalledTimes(1);
            await rerender({ rows: ALL.slice(0, 10), loadingMore: false });
            expect(ended).toHaveBeenCalledTimes(2);
        });

        it('re-arms endReached when the window leaves the end zone and comes back', async () => {
            const { ended } = await mountWindowed({ rows: ALL.slice(0, 1000) });
            await scrollTo(1000 * 32);
            expect(ended).toHaveBeenCalledTimes(1);
            await scrollTo(0);
            await scrollTo(1000 * 32);
            expect(ended).toHaveBeenCalledTimes(2);
        });
    });

    it.each([true, false])(
        'draws the loading row after the last row while loadingMore (virtual: %s)',
        async (virtual) => {
            await mountWindowed({ virtual, rows: virtual ? ALL : parts(5), loadingMore: true });
            const loading = document.querySelector('tr[data-loading-more]')!;
            expect(loading.parentElement!.lastElementChild).toBe(loading);
            expect(loading.querySelector('[role="status"]')!.textContent).toBeTruthy();
            expect(loading.getAttribute('aria-rowindex')).toBe(virtual ? '20002' : null);
            const table = document.querySelector('table')!;
            expect(table.hasAttribute('aria-busy')).toBe(false);
            if (virtual) {
                expect(table.getAttribute('aria-rowcount')).toBe('20002');
            }
        },
    );

    it.each([
        ['loading', { rows: [], loading: true }],
        ['empty', { rows: [] }],
    ] as const)('writes no row count and no header index while %s', async (_, props) => {
        await mountWindowed({ ...props, rows: [] });
        expect(document.querySelector('table')!.hasAttribute('aria-rowcount')).toBe(false);
        expect(document.querySelector('thead tr')!.hasAttribute('aria-rowindex')).toBe(false);
    });

    it('draws no loading row without rows', async () => {
        await mountWindowed({ rows: [], loadingMore: true });
        expect(document.querySelector('tr[data-loading-more]')).toBeNull();
    });

    describe('what it does not window', () => {
        const warned = (spy: ReturnType<typeof vi.spyOn>, words: string) =>
            spy.mock.calls.filter((call: unknown[]) => String(call[0]).includes(words));

        it('ignores virtual with groupKey and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { rerender } = await mountWindowed({
                rows: parts(40),
                groupKey: (row) => row.stock % 2,
            });
            expect(spacers()).toHaveLength(0);
            expect(document.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(40);
            await rerender({ rows: parts(41) });
            expect(warned(warn, 'groupKey')).toHaveLength(1);
        });

        it('ignores virtual with a tree and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            await mountWindowed({ rows: parts(40), parentKey: () => null });
            expect(spacers()).toHaveLength(0);
            expect(document.querySelector('table')!.hasAttribute('aria-rowcount')).toBe(false);
            expect(warned(warn, 'not windowed')).toHaveLength(1);
        });

        it('ignores virtual with an expanded slot and warns once', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            await mountWindowed({ rows: parts(40), expanded: () => 'Panel' });
            expect(spacers()).toHaveLength(0);
            expect(warned(warn, '`expanded` render prop')).toHaveLength(1);
        });

        it('draws the cards whole without a warning', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            vi.stubGlobal('matchMedia', (media: string) => ({
                matches: true,
                media,
                onchange: null,
                addEventListener: () => {},
                removeEventListener: () => {},
                addListener: () => {},
                removeListener: () => {},
                dispatchEvent: () => false,
            }));
            await mountWindowed({ rows: parts(40), cardsBelow: 'md' }, false);
            expect(document.querySelector('table')).toBeNull();
            expect(document.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(40);
            expect(warn).not.toHaveBeenCalled();
        });

        it('treeFlat rows are windowed', async () => {
            await mountWindowed({ parentKey: () => null, treeFlat: true });
            expect(spacers().length).toBeGreaterThan(0);
            expect(drawnKeys().length).toBeLessThan(100);
        });
    });

    it('a flush windowed header is sticky with the opaque wash', async () => {
        await mountWindowed({ flush: true, initial: [], rowActions: menuActions });
        const heads = Array.from(document.querySelectorAll('thead th'));
        expect(heads).toHaveLength(5);
        for (const head of heads) {
            for (const name of ['sticky', 'top-0', 'z-10', ...PINNED_CELL_WASH.split(' ')]) {
                expect(head.classList).toContain(name);
            }
            expect(head.classList).toContain('shadow-[inset_0_-1px_0_var(--border)]');
        }
        expect(
            document.querySelector('[data-testid="data-table-actions-head"]')!.classList,
        ).toContain('right-0');
    });

    it('a non-flush windowed header sticks on the page by default', async () => {
        await mountWindowed({ initial: [], rowActions: menuActions });
        const heads = Array.from(document.querySelectorAll('thead th'));
        expect(heads.length).toBe(5);
        for (const head of heads) {
            for (const name of ['sticky', 'top-0', 'z-10', 'bg-background']) {
                expect(head.classList).toContain(name);
            }
            expect(head.classList).toContain(
                'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background)]',
            );
            expect(head.classList).toContain(
                '[[data-stuck]_&]:shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background),0_6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]',
            );
            for (const name of PINNED_CELL_WASH.split(' ')) {
                expect(head.classList).not.toContain(name);
            }
        }
        expect(document.querySelector('thead')!.classList).toContain('[&_tr]:border-b-0');
    });

    it('a non-flush windowed header sticks on a card with stickySurface card', async () => {
        await mountWindowed({ stickySurface: 'card' });
        for (const head of Array.from(document.querySelectorAll('thead th'))) {
            expect(head.classList).toContain('bg-card');
            expect(head.classList).not.toContain('bg-background');
            expect(head.classList).toContain(
                'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--card)]',
            );
        }
    });

    it('writes data-stuck on the header row while the box is scrolled', async () => {
        await mountWindowed();
        const headRow = () => document.querySelector('thead tr')!;
        expect(headRow().hasAttribute('data-stuck')).toBe(false);
        await scrollTo(3200);
        expect(headRow().getAttribute('data-stuck')).toBe('');
        await scrollTo(0);
        expect(headRow().hasAttribute('data-stuck')).toBe(false);
    });

    it('a flush windowed header takes no surface and no data-stuck', async () => {
        await mountWindowed({ flush: true, stickySurface: 'card' });
        await scrollTo(3200);
        expect(document.querySelector('thead tr')!.hasAttribute('data-stuck')).toBe(false);
        for (const head of Array.from(document.querySelectorAll('thead th'))) {
            expect(head.classList).toContain('top-0');
            expect(head.classList).not.toContain('bg-card');
        }
    });

    it('a table without virtual ignores stickySurface', async () => {
        await mountWindowed({ virtual: false, stickySurface: 'card', rows: parts(20) });
        for (const head of Array.from(document.querySelectorAll('thead th'))) {
            expect(head.classList).not.toContain('sticky');
            expect(head.classList).not.toContain('bg-card');
        }
        expect(document.querySelector('thead')!.classList).not.toContain('[&_tr]:border-b-0');
    });

    it('freezes the column widths it measured', async () => {
        geometry.widths = [120, 80, 200];
        const { rerender } = await mountWindowed({ visibleKeys: ['name', 'shelf', 'stock'] });
        const widths = () =>
            Array.from(document.querySelectorAll<HTMLElement>('thead th')).map(
                (th) => th.style.width,
            );
        expect(document.querySelector('table')!.classList).toContain('table-fixed');
        expect(widths()).toEqual(['120px', '80px', '200px']);
        geometry.widths = [150, 250];
        await rerender({ visibleKeys: ['name', 'stock'] });
        expect(widths()).toEqual(['150px', '250px']);
    });

    it('a table without virtual renders exactly as before', async () => {
        const props = { rows: parts(5), initial: [], flush: true, rowActivatable: true };
        const off = render(<Harness {...props} virtual={false} />);
        const html = off.container.innerHTML;
        off.unmount();
        const absent = render(<Harness {...props} virtual={undefined} />);
        await settle();
        expect(absent.container.innerHTML).toBe(html);
        expect(html).not.toContain('aria-rowcount');
        expect(html).not.toContain('data-table-spacer');
        expect(html).not.toContain('table-fixed');
        expect(html).not.toContain('max-height');
    });

    it("a windowed table's first render draws its first rows and its row count", () => {
        const html = renderToString(<Harness initial={[]} />);
        expect(html.match(/data-testid="data-table-row"/g)).toHaveLength(30);
        expect(html.match(/data-slot="data-table-spacer"/g)).toHaveLength(1);
        expect(html).toMatch(/<table[^>]*aria-rowcount="20001"/);
    });
});

describe('DataTable with virtual, back to top', () => {
    const pill = () => document.querySelector<HTMLElement>('[data-slot="data-table-back-to-top"]');
    const root = () => document.querySelector<HTMLElement>('[data-testid="data-table"]')!;

    it('draws no pill and no relative root without backToTop', async () => {
        await mountWindowed();
        await scrollTo(5000);
        expect(pill()).toBe(null);
        expect(root().classList).not.toContain('relative');
    });

    it('draws the pill once the box has scrolled more than its height', async () => {
        await mountWindowed({ backToTop: true });
        expect(root().classList).toContain('relative');
        expect(pill()).toBe(null);
        await scrollTo(geometry.viewport);
        expect(pill()).toBe(null);
        await scrollTo(geometry.viewport + 1);
        const button = pill()!;
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.textContent).toBe('Back to top');
        expect(button.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
        for (const name of ['bg-foreground', 'text-background', 'absolute', 'z-10']) {
            expect(button.classList).toContain(name);
        }
        // A child of the root after the box, whose foot is the root's.
        expect(button.parentElement).toBe(root());
        expect(
            box().compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        await scrollTo(100);
        expect(pill()).toBe(null);
    });

    it('stays drawn while it holds focus', async () => {
        await mountWindowed({ backToTop: true });
        await scrollTo(2000);
        act(() => pill()!.focus());
        await scrollTo(100);
        expect(pill()).not.toBe(null);
        act(() => pill()!.blur());
        await settle();
        expect(pill()).toBe(null);
    });

    it('scrolls to the top and focuses the first row when rows are stops', async () => {
        await mountWindowed({ backToTop: true, rowActivatable: true });
        await scrollTo(20000);
        act(() => {
            fireEvent.click(pill()!);
        });
        await settle();
        expect(box().scrollTop).toBe(0);
        expect(document.activeElement).toBe(rowEl(1));
        expect(pill()).toBe(null);
    });

    it('focuses the header box without stops, and the first sort head without a box', async () => {
        const boxed = await mountWindowed({ backToTop: true, initial: [] });
        await scrollTo(20000);
        act(() => {
            fireEvent.click(pill()!);
        });
        await settle();
        expect(box().scrollTop).toBe(0);
        expect(document.activeElement?.getAttribute('data-testid')).toBe('data-table-select-all');
        boxed.view.unmount();
        vi.restoreAllMocks();

        await mountWindowed({
            backToTop: true,
            columns: [{ key: 'name', label: 'Name', sortable: true }, ...columns.slice(1)],
        });
        await scrollTo(20000);
        act(() => {
            fireEvent.click(pill()!);
        });
        await settle();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('sortable-head-button');
    });

    it('passes over a disabled header box to the first sort head, else the table box', async () => {
        const sorted = await mountWindowed({
            backToTop: true,
            initial: [],
            selectable: () => false,
            columns: [{ key: 'name', label: 'Name', sortable: true }, ...columns.slice(1)],
        });
        expect(
            document
                .querySelector('[data-testid="data-table-select-all"]')!
                .hasAttribute('disabled'),
        ).toBe(true);
        await scrollTo(20000);
        act(() => {
            fireEvent.click(pill()!);
        });
        await settle();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('sortable-head-button');
        sorted.view.unmount();
        vi.restoreAllMocks();

        await mountWindowed({ backToTop: true, initial: [], selectable: () => false });
        expect(box().hasAttribute('tabindex')).toBe(false);
        await scrollTo(20000);
        act(() => {
            fireEvent.click(pill()!);
        });
        await settle();
        expect(document.activeElement).toBe(box());
        expect(box().getAttribute('tabindex')).toBe('-1');
    });

    it('reads a box that is already scrolled as the window starts', async () => {
        vi.spyOn(Element.prototype, 'scrollTop', 'get').mockImplementation(function (
            this: Element,
        ) {
            return this.getAttribute('data-slot') === 'table-container' ? 5000 : 0;
        });
        await mountWindowed({ backToTop: true });
        expect(pill()).not.toBe(null);
        expect(document.querySelector('thead [data-stuck]')).not.toBe(null);
    });

    it('draws the pill at once when backToTop is turned on while scrolled', async () => {
        const { rerender } = await mountWindowed();
        await scrollTo(5000);
        expect(pill()).toBe(null);
        await rerender({ backToTop: true });
        expect(pill()).not.toBe(null);
        await rerender({ backToTop: false });
        expect(pill()).toBe(null);
    });

    it('ignores backToTop without virtual', async () => {
        await mountWindowed({ virtual: false, backToTop: true, rows: parts(20) });
        expect(root().classList).not.toContain('relative');
        expect(pill()).toBe(null);
    });
});

describe('DataTable with virtual, reserved rows', () => {
    const LOADED = parts(1000);
    const placeholders = () =>
        Array.from(
            document.querySelectorAll<HTMLElement>('[data-slot="data-table-placeholder-row"]'),
        );
    const bodyHeight = () =>
        spacers().reduce((sum, row) => sum + spacerHeight(row), 0) +
        (document.querySelectorAll('tbody > tr').length - spacers().length) * geometry.rowHeight;
    const table = () => document.querySelector('table')!;

    it('reserves nothing with rowCount alone', async () => {
        await mountWindowed({ rows: LOADED, rowCount: 20000 });
        await scrollTo(40 + 1100 * 32);
        expect(placeholders()).toHaveLength(0);
        expect(bodyHeight()).toBe(1000 * 32);
        expect(table().getAttribute('aria-rowcount')).toBe('20001');
    });

    it('reserves the scroll height of rowCount rows and draws the reserved rows in view', async () => {
        await mountWindowed({ rows: LOADED, rowCount: 20000, reserveRows: true });
        expect(bodyHeight()).toBe(20000 * 32);
        expect(placeholders()).toHaveLength(0);
        await scrollTo(40 + 990 * 32);
        expect(placeholders().length).toBeGreaterThan(0);
        expect(bodyHeight()).toBe(20000 * 32);
        expect(drawnKeys().at(-1)).toBe('part-01000');
        const drawn = Array.from(document.querySelectorAll('tbody > tr')).filter(
            (row) => !row.getAttribute('data-slot')?.includes('spacer'),
        );
        const firstPlaceholder = drawn.findIndex(
            (row) => row.getAttribute('data-slot') === 'data-table-placeholder-row',
        );
        expect(drawn[firstPlaceholder - 1]!.getAttribute('data-row-key')).toBe('part-01000');
        await scrollTo(40 + 15000 * 32);
        expect(drawnKeys()).toEqual([]);
        expect(placeholders().length).toBe(
            expectedWindow(40 + 15000 * 32).end - expectedWindow(40 + 15000 * 32).start,
        );
        expect(bodyHeight()).toBe(20000 * 32);
    });

    it('draws a placeholder hidden, with a skeleton line per column and empty box and actions cells', async () => {
        await mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            initial: [],
            columns: [...columns.slice(0, 2), { key: 'stock', label: 'Stock', align: 'right' }],
            actions: () => <button>Open</button>,
        });
        await scrollTo(40 + 15000 * 32);
        const row = placeholders()[0]!;
        expect(row.tagName).toBe('TR');
        expect(row.getAttribute('aria-hidden')).toBe('true');
        expect(Array.from(row.classList)).toEqual(['border-b']);
        expect(row.hasAttribute('data-body-row')).toBe(false);
        expect(row.hasAttribute('data-row-key')).toBe(false);
        expect(row.hasAttribute('aria-rowindex')).toBe(false);
        expect(row.hasAttribute('tabindex')).toBe(false);
        const cells = Array.from(row.querySelectorAll('td'));
        expect(cells).toHaveLength(5);
        expect(cells[0]!.querySelector('[data-slot="skeleton"]')).toBe(null);
        expect(cells[4]!.querySelector('[data-slot="skeleton"]')).toBe(null);
        const lines = Array.from(row.querySelectorAll<HTMLElement>('[data-slot="skeleton"]'));
        expect(lines.map((line) => line.style.width)).toEqual(['62%', '70%', '55%']);
        expect(lines.map((line) => line.classList.contains('ms-auto'))).toEqual([
            false,
            false,
            true,
        ]);
    });

    it('chooses the loaded rows only from the header box', async () => {
        const { chosen } = await mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            initial: [],
        });
        act(() => {
            fireEvent.click(document.querySelector('[data-testid="data-table-select-all"]')!);
        });
        await settle();
        expect(lastChosen(chosen)).toHaveLength(1000);
    });

    it('asks for the next page each time one lands while the window sits among placeholders', async () => {
        const { ended, rerender } = await mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
        });
        await scrollTo(40 + 15000 * 32);
        expect(ended).toHaveBeenCalledTimes(1);
        await rerender({ loadingMore: true });
        expect(ended).toHaveBeenCalledTimes(1);
        await rerender({ rows: parts(2000), loadingMore: false });
        expect(ended).toHaveBeenCalledTimes(2);
        // Without loadingMore, a page that lands asks again too.
        await rerender({ rows: parts(3000) });
        expect(ended).toHaveBeenCalledTimes(3);
    });

    it('draws no loading row and says the loading words at once in the status line', async () => {
        const { rerender } = await mountWindowed({
            rows: LOADED,
            rowCount: 20000,
            reserveRows: true,
            loadingMore: true,
        });
        await scrollTo(40 + 15000 * 32);
        expect(document.querySelector('[data-loading-more]')).toBe(null);
        expect(table().getAttribute('aria-rowcount')).toBe('20001');
        const status = () => document.querySelector('[data-slot="data-table-status"]')!;
        expect(status().getAttribute('role')).toBe('status');
        expect(status().textContent).toBe('Loading data…');
        await rerender({ loadingMore: false });
        expect(status().textContent).toBe('');
        await rerender({ loadingMore: true, loadingText: 'Fetching parts' });
        expect(status().textContent).toBe('Fetching parts');
    });

    it('draws the ordinary loading row when nothing is reserved, and says nothing in the status line', async () => {
        for (const rowCount of [undefined, 1000, 600]) {
            const { view } = await mountWindowed({
                rows: LOADED,
                rowCount,
                reserveRows: true,
                loadingMore: true,
            });
            await scrollTo(40 + 990 * 32);
            expect(placeholders()).toHaveLength(0);
            expect(document.querySelector('[data-loading-more]')).not.toBe(null);
            expect(document.querySelector('[data-slot="data-table-status"]')!.textContent).toBe('');
            // The loaded rows, the head and the loading row.
            expect(table().getAttribute('aria-rowcount')).toBe('1002');
            view.unmount();
            vi.restoreAllMocks();
        }
    });

    it('draws each placeholder at the measured row height, as the window counts it', async () => {
        geometry.rowHeight = 48;
        await mountWindowed({ rows: LOADED, rowCount: 20000, reserveRows: true });
        await scrollTo(40 + 15000 * 48);
        expect(placeholders().length).toBeGreaterThan(0);
        for (const row of placeholders()) {
            expect(row.style.height).toBe('48px');
        }
    });

    describe('the status line', () => {
        type Counting = { rows?: Part[]; loadingMore?: boolean; chosen: SelectionKey[] };
        const status = () => document.querySelector('[data-slot="data-table-status"]')!;
        async function mountCounting(first: Counting) {
            stubLayout();
            const draw = ({ rows = LOADED, loadingMore = false, chosen }: Counting) => (
                <DataTable<Part>
                    aria-label="Parts"
                    columns={columns}
                    rows={rows}
                    rowKey={(row) => row.id}
                    sort={null}
                    columnMenu={false}
                    cells={cells}
                    virtual
                    rowCount={20000}
                    reserveRows
                    selectionCount
                    loadingMore={loadingMore}
                    selectedKeys={chosen}
                    onSelectedKeysChange={() => {}}
                />
            );
            const view = render(draw(first));
            await settle();
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            return {
                show: (next: Counting) => act(() => view.rerender(draw(next))),
                wait: (ms: number) => act(() => vi.advanceTimersByTime(ms)),
            };
        }
        afterEach(() => {
            vi.useRealTimers();
        });

        it('says the count once per selection, not again when a page lands', async () => {
            const { show, wait } = await mountCounting({ chosen: [] });
            show({ chosen: ['part-00001', 'part-00002'] });
            wait(500);
            expect(status().textContent).toBe('Selected: 2 of 1,000');
            show({ chosen: ['part-00001', 'part-00002'], loadingMore: true });
            expect(status().textContent).toBe('Loading data…');
            show({ chosen: ['part-00001', 'part-00002'], rows: parts(2000) });
            // The stale count is not said again, and the new total alone says nothing.
            expect(status().textContent).toBe('');
            wait(1000);
            expect(status().textContent).toBe('');
            expect(
                document.querySelector('[data-slot="data-table-selection-count"]')!.textContent,
            ).toBe('Selected: 2 of 2,000');
            show({ chosen: ['part-00001', 'part-00002', 'part-00003'], rows: parts(2000) });
            wait(500);
            expect(status().textContent).toBe('Selected: 3 of 2,000');
        });

        it('says a count that rested while the loading words held the line once they leave', async () => {
            const { show, wait } = await mountCounting({ chosen: [], loadingMore: true });
            show({ chosen: ['part-00001'], loadingMore: true });
            wait(500);
            expect(status().textContent).toBe('Loading data…');
            show({ chosen: ['part-00001'], rows: parts(2000) });
            expect(status().textContent).toBe('Selected: 1 of 2,000');
        });
    });

    it('ignores reserveRows without virtual', async () => {
        await mountWindowed({ virtual: false, rows: parts(20), rowCount: 200, reserveRows: true });
        expect(placeholders()).toHaveLength(0);
        expect(document.querySelector('[data-slot="data-table-status"]')).toBe(null);
    });
});

describe('DataTable with virtual, dragging rows', () => {
    it('a dragged row scrolled out of the window still ends cleanly', async () => {
        await mountWindowed({ rowDraggable: true, canDrop: () => true });
        const first = rowEl(1)!;
        expect(first.getAttribute('draggable')).toBe('true');
        const start = new Event('dragstart', { bubbles: true, cancelable: true });
        Object.defineProperty(start, 'dataTransfer', {
            value: { setData: () => {}, clearData: () => {}, setDragImage: () => {}, types: [] },
        });
        act(() => {
            first.dispatchEvent(start);
        });
        await settle();
        expect(rowEl(1)!.className).toContain('opacity-40');
        // The drag preview is not a row: it sits outside the table, beyond the spacer rows.
        const preview = document.querySelector('[data-slot="data-table-drag-preview"]')!;
        expect(preview.closest('table')).toBeNull();
        await scrollTo(5000 * 32);
        expect(rowEl(1)).toBeNull();
        act(() => {
            document.dispatchEvent(new Event('dragend'));
        });
        await scrollTo(0);
        expect(rowEl(1)!.className).not.toContain('opacity-40');
        expect(document.querySelectorAll('[data-drop-target]')).toHaveLength(0);
        expect(spacers().every((row) => !row.hasAttribute('draggable'))).toBe(true);
    });
});
