import type { DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DataTable, type DataTableProps } from './DataTable';
import {
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_START,
    PINNED_CELL_WASH,
} from './pinned';

// A column pinned to the start (`pinned: 'start'`, issue #333): it, the box and the caret before it
// stay at the start edge of a flush table, on the end pin's opaque fills. The Vue package's
// `DataTable.pins.test.ts` holds the same cases by name. jsdom lays nothing out, so the insets are
// read as written and the layers as classes.

installDomShims();

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

interface Job {
    id: number;
    bike: string;
    bay: string;
    hours: number;
}
const rows: Job[] = [
    { id: 1, bike: 'Gravel, Ines', bay: 'A', hours: 3 },
    { id: 2, bike: 'Cargo, Ruth', bay: 'B', hours: 2 },
];
const columns: DataTableColumn[] = [
    { key: 'bike', label: 'Bike', pinned: 'start' },
    { key: 'bay', label: 'Bay' },
    { key: 'hours', label: 'Hours', align: 'right' },
];

function draw(props: Partial<DataTableProps<Job>>): void {
    render(
        <DataTable<Job>
            flush
            aria-label="Jobs"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            cells={{ bike: ({ row }) => row.bike, bay: ({ row }) => row.bay }}
            {...props}
        />,
    );
}
function mark(row: Element): void {
    act(() => {
        fireEvent.dragOver(row, { dataTransfer: { types: ['Files'], dropEffect: 'none' } });
    });
}

/** The start-pinned cells of the head, a body row or the totals, by their place in the row. */
const pins = (row: string): number[] =>
    [...document.querySelector(row)!.children].flatMap((cell, at) =>
        cell.getAttribute('data-pinned') === 'start' ? [at] : [],
    );
const inset = (row: string, at: number): string =>
    (document.querySelector(row)!.children[at] as HTMLElement).style.getPropertyValue(
        'inset-inline-start',
    );
const HEAD = 'thead > tr';
const ROW = '[data-testid="data-table-row"]';
const TOTALS = '[data-testid="data-table-totals"]';
const classes = (row: string, at: number): string[] => [
    ...document.querySelector(row)!.children[at]!.classList,
];

describe('DataTable, a column pinned to the start', () => {
    // Fails if: the box or the caret is left out and the column slides over them, a cell pins
    // where another does, or the totals or the head scroll away from under the names.
    it('pins the box, the caret and the column, each after the last', () => {
        draw({
            selectedKeys: [],
            expandedKeys: [],
            expanded: () => 'Notes',
            footerCells: { bike: () => 'Total' },
        });
        for (const row of [HEAD, ROW, TOTALS]) {
            expect(pins(row)).toEqual([0, 1, 2]);
            expect([0, 1, 2].map((at) => inset(row, at))).toEqual([
                'var(--brix-table-pin-0, 0px)',
                'var(--brix-table-pin-1, 0px)',
                'var(--brix-table-pin-2, 0px)',
            ]);
            expect(classes(row, 2)).toEqual(expect.arrayContaining(['sticky', 'start-0', 'z-10']));
        }
        expect(classes(HEAD, 2)).toContain(PINNED_CELL_WASH);
        expect(classes(TOTALS, 2)).toContain(PINNED_CELL_WASH);
        expect(classes(ROW, 2)).toEqual(
            expect.arrayContaining([
                ...PINNED_CELL_START.split(' '),
                PINNED_CELL_HOVER_WASH,
                PINNED_CELL_SELECTED_WASH,
            ]),
        );
        const box = document.querySelector('[data-slot="table-container"]')!;
        expect(box.classList.contains('isolate')).toBe(true);
    });

    // Fails if: a pinned column is moved, or one hidden in the menu still holds the box.
    it('keeps the order, and pins nothing once the column is hidden', () => {
        draw({ visibleKeys: ['bay', 'bike'], columnOrder: 'visibleKeys' });
        expect(document.querySelector(HEAD)!.textContent).toBe('BayBike');
        expect(pins(ROW)).toEqual([1]);
        cleanup();
        draw({ visibleKeys: ['bay', 'hours'], selectedKeys: [] });
        expect(document.querySelector('[data-pinned]')).toBeNull();
        expect(document.querySelector('.isolate')).toBeNull();
    });

    // Fails if: a page table draws a card's fill, or says nothing about the pin it left out.
    it('is ignored without flush, with one warning, and on the cards', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        draw({ flush: false });
        expect(document.querySelector('[data-pinned]')).toBeNull();
        expect(warn.mock.calls.filter(([text]) => String(text).includes('`pinned`'))).toHaveLength(
            1,
        );
        cleanup();
        warn.mockClear();
        vi.stubGlobal('matchMedia', (media: string) => ({
            matches: true,
            media,
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
        draw({ cardsBelow: 'sm' });
        expect(document.querySelector('[data-slot="data-table-card"]')).not.toBeNull();
        expect(document.querySelector('[data-pinned]')).toBeNull();
        expect(warn).not.toHaveBeenCalled();
    });

    // Fails if: the drop mark's `relative` unpins a cell mid-drag.
    it('stays pinned under the drop mark', () => {
        draw({ selectedKeys: [], canDrop: () => true });
        mark(document.querySelector(ROW)!);
        for (const at of [0, 1]) {
            expect(classes(ROW, at)).toEqual(expect.arrayContaining(['sticky', 'text-foreground']));
            expect(classes(ROW, at)).not.toContain('relative');
        }
        expect(classes(ROW, 2)).toContain('relative');
    });

    // Fails if: a pinned body cell paints over the stuck head, or a scrolled head over the corner.
    it('layers a stuck head over the pins, and its corner over both', () => {
        draw({ virtual: true });
        expect(classes(HEAD, 0)).toEqual(expect.arrayContaining(['sticky', 'top-0', 'z-30']));
        expect(classes(HEAD, 1)).toContain('z-20');
        expect(classes(HEAD, 1)).not.toContain('z-10');
        expect(classes(ROW, 0)).toContain('z-10');
    });

    // Fails if: the insets are not measured, are kept after the pin goes, or the actions cell is
    // left out of what a narrow box has room for.
    it('measures the insets on the box, and lets go when there is no room', () => {
        const reports: ((entries: unknown[]) => void)[] = [];
        const seen: Element[][] = [];
        vi.stubGlobal(
            'ResizeObserver',
            class {
                own: Element[] = [];
                constructor(callback: (entries: unknown[]) => void) {
                    reports.push(callback);
                    seen.push(this.own);
                }
                observe(el: Element) {
                    this.own.push(el);
                }
                unobserve() {}
                disconnect() {}
            },
        );
        draw({ selectedKeys: [], actions: () => 'Close' });
        const mine = seen.findIndex((own) => own.some((el) => el.hasAttribute('data-pinned')));
        expect(seen[mine]!.slice(1).map((el) => el.getAttribute('data-pinned'))).toEqual([
            'start',
            'start',
            'end',
        ]);
        const box = seen[mine]![0] as HTMLElement;
        const size = (width: number): void => {
            Object.defineProperty(box, 'clientWidth', { value: width, configurable: true });
            reports[mine]!(
                seen[mine]!.map((target, i) => ({
                    target,
                    borderBoxSize: [{ inlineSize: [width, 40, 160, 60][i] }],
                })),
            );
        };
        size(600);
        expect(box.style.getPropertyValue('--brix-table-pin-1')).toBe('40px');
        expect(box.style.getPropertyValue('--brix-table-pins')).toBe('200px');
        size(389);
        expect(box.style.getPropertyValue('--brix-table-pin-1')).toBe('auto');
        expect(box.style.getPropertyValue('--brix-table-pins')).toBe('0px');
    });
});
