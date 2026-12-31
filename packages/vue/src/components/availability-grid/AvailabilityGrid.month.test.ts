import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import AvailabilityGrid from './AvailabilityGrid.vue';
import {
    AVAILABILITY_BOX_STACKED,
    AVAILABILITY_CELL_STACKED,
    AVAILABILITY_DAY_CELL_OFF,
    AVAILABILITY_DAY_CELL_TODAY,
    AVAILABILITY_DAY_CELL_WEEKEND,
    AVAILABILITY_DAY_HEAD_TODAY,
    AVAILABILITY_DAY_HEAD_WEEKEND,
    AVAILABILITY_NAME_STACKED,
    AVAILABILITY_ROW_STACKED,
} from './availabilityGridClasses';
import type { AvailabilityRow } from './types';

// Today, the weekend, low rows (#318), a second line and a phone's name line (#320).

const at = (time: string, day = '2026-12-10') => `${day}T${time}:00+01:00`;
const NOW = at('09:30');
const booked = (day: string, count: number) =>
    Array.from({ length: count }, (_, i) => ({
        id: `${day}-${i}`,
        start: at(`${String(8 + i).padStart(2, '0')}:00`, day),
        end: at(`${String(9 + i).padStart(2, '0')}:00`, day),
        title: `Job ${i + 1}`,
    }));
const hours = (days: number[]) =>
    days.map((day) => {
        const on = `2026-12-${String(day).padStart(2, '0')}`;
        return { start: at('08:00', on), end: at('18:00', on) };
    });
/** Bench 1 rests at the weekend (12 and 13 December), the booth never says its hours. */
const rows: AvailabilityRow[] = [
    {
        id: 'bench',
        name: 'Bench 1',
        secondary: 'Drivetrain',
        workingHours: hours([10, 11, 14]),
        blocks: booked('2026-12-11', 5),
    },
    { id: 'booth', name: 'Paint booth', kind: 'resource', blocks: booked('2026-12-10', 1) },
    { id: 'shut', name: 'Frame jig', access: 'no-permission' },
];
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const heads = () => $$('[data-slot="availability-grid-day-head"]');
const cell = (row: number, column: number) =>
    document.querySelector<HTMLElement>(`[data-row="${row}"][data-column="${column}"]`)!;
const has = (element: Element, value: string) =>
    value.split(' ').every((token) => element.classList.contains(token));
const rowsDrawn = () => $$('[data-slot="availability-grid-row"]');
const height = (row: HTMLElement) => row.style.getPropertyValue('--brix-availability-row');
const root = () => $$('[data-slot="availability-grid"]')[0]!;

let wrapper: VueWrapper | undefined;
beforeEach(() =>
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe(): void {}
            unobserve(): void {}
            disconnect(): void {}
        },
    ),
);
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.unstubAllGlobals();
});
const given = {
    rows,
    scale: 'days',
    date: '2026-12-10',
    dayColumns: 5,
    timeZone: 'Europe/Berlin',
    locale: 'en-GB',
    layout: 'full',
};
function month(props: Record<string, unknown> = {}) {
    wrapper?.unmount();
    wrapper = mount(AvailabilityGrid, {
        props: { ...given, now: NOW, ...props } as never,
        attachTo: document.body,
    });
}

describe('AvailabilityGrid, today and the weekend', () => {
    it("marks today's head and its cells, and says it to a screen reader", () => {
        month();
        const [thu, fri] = heads();
        expect(thu!.getAttribute('aria-current')).toBe('date');
        expect(has(thu!, AVAILABILITY_DAY_HEAD_TODAY)).toBe(true);
        expect(fri!.hasAttribute('aria-current')).toBe(false);
        expect(has(fri!, AVAILABILITY_DAY_HEAD_TODAY)).toBe(false);
        expect(has(cell(0, 0), AVAILABILITY_DAY_CELL_TODAY)).toBe(true);
        expect(has(cell(1, 0), AVAILABILITY_DAY_CELL_TODAY)).toBe(true);
        expect(has(cell(0, 1), AVAILABILITY_DAY_CELL_TODAY)).toBe(false);
    });

    it('greys the weekend by half, and keeps the full grey for a day with no working hours', () => {
        month();
        expect(heads().map((head) => has(head, AVAILABILITY_DAY_HEAD_WEEKEND))).toEqual([
            false,
            false,
            true,
            true,
            false,
        ]);
        expect(has(cell(1, 2), AVAILABILITY_DAY_CELL_WEEKEND)).toBe(true);
        expect(has(cell(1, 2), AVAILABILITY_DAY_CELL_OFF)).toBe(false);
        expect(has(cell(0, 2), AVAILABILITY_DAY_CELL_OFF)).toBe(true);
        expect(has(cell(0, 2), AVAILABILITY_DAY_CELL_WEEKEND)).toBe(false);
    });

    it('takes the weekend from the language: Friday and Saturday in Hebrew', () => {
        month({ locale: 'he' });
        expect(heads().map((head) => has(head, AVAILABILITY_DAY_HEAD_WEEKEND))).toEqual([
            false,
            true,
            true,
            false,
            false,
        ]);
    });

    it("lets today's wash win on a weekend, under the bar and the grey head", () => {
        month({ now: at('09:30', '2026-12-12') });
        expect(has(cell(1, 2), AVAILABILITY_DAY_CELL_TODAY)).toBe(true);
        expect(has(cell(1, 2), AVAILABILITY_DAY_CELL_WEEKEND)).toBe(false);
        expect(has(cell(0, 2), AVAILABILITY_DAY_CELL_OFF)).toBe(true);
        expect(has(heads()[2]!, AVAILABILITY_DAY_HEAD_TODAY)).toBe(true);
        expect(has(heads()[2]!, AVAILABILITY_DAY_HEAD_WEEKEND)).toBe(true);
    });

    it('draws neither on a row that shows its calendar to no one', () => {
        month();
        for (const column of [0, 2]) {
            expect(has(cell(2, column), AVAILABILITY_DAY_CELL_TODAY)).toBe(false);
            expect(has(cell(2, column), AVAILABILITY_DAY_CELL_WEEKEND)).toBe(false);
        }
    });
});

describe('AvailabilityGrid, fitDayRows', () => {
    it('is off by default: every row has the places asked for', () => {
        month({ dayEntries: 6, onBlockPress: vi.fn() });
        expect(rowsDrawn().map(height)).toEqual(['', '', '']);
    });

    it('makes a row as tall as its fullest shown day, at least two places and at most dayEntries', () => {
        month({ dayEntries: 6, fitDayRows: true, onBlockPress: vi.fn() });
        expect(rowsDrawn().map(height)).toEqual(['6rem', '3rem', '3rem']);
        month({ dayEntries: 4, fitDayRows: true, onBlockPress: vi.fn() });
        expect(rowsDrawn().map(height)).toEqual(['5rem', '3rem', '3rem']);
        expect($$('[data-slot="availability-grid-day-more"]')).toHaveLength(1);
    });

    it('keeps a row of share bars at two places', () => {
        month({ dayEntries: 6, fitDayRows: true });
        expect(rowsDrawn().map(height)).toEqual(['3rem', '3rem', '3rem']);
    });
});

describe("AvailabilityGrid, a block's detail", () => {
    const detailed: AvailabilityRow[] = [
        {
            id: 'bench',
            name: 'Bench 1',
            blocks: [
                {
                    start: at('08:00'),
                    end: at('11:00'),
                    title: 'Frame respray',
                    detail: 'With Mara',
                },
                { start: at('12:00'), end: at('12:15'), title: 'Short', detail: 'Too narrow' },
                { start: at('13:00'), end: at('15:00'), title: 'Plain', detail: ' ' },
            ],
        },
    ];
    const details = () => $$('[data-slot="availability-grid-block-detail"]');

    it("stands under the title where the title fits, and is in the cell's words everywhere", () => {
        month({ rows: detailed, scale: 'hours' });
        expect(details().map((line) => line.textContent)).toEqual(['With Mara']);
        const words = $$('[role="cell"]')[0]!.textContent!;
        expect(words).toContain('Frame respray, With Mara');
        expect(words).toContain('Short, Too narrow');
        expect(words).not.toContain('Plain, ');
    });

    it("is in a block button's name", () => {
        month({ rows: detailed, scale: 'hours', onBlockPress: vi.fn() });
        const block = $$('[data-slot="availability-grid-block"]')[0]!;
        const name = block
            .getAttribute('aria-labelledby')!
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent)
            .join(' ');
        expect(name).toContain('Frame respray, With Mara');
    });

    it("follows the title in a day's list", async () => {
        month({ rows: detailed, onBlockPress: vi.fn() });
        $$('[data-slot="availability-grid-day-more"]')[0]!.click();
        await flushPromises();
        expect(
            $$('[data-slot="availability-grid-day-row"]').map((row) => row.textContent!.trim()),
        ).toEqual([
            '08:00–11:00Frame respray · With Mara',
            '12:00–12:15Short · Too narrow',
            '13:00–15:00Plain',
        ]);
    });
});

describe('AvailabilityGrid, compactLayout', () => {
    it('keeps the bars by default', () => {
        month({ scale: 'hours', layout: 'compact' });
        expect(root().dataset.layout).toBe('compact');
        expect($$('[data-slot="availability-grid-bar"]').length).toBeGreaterThan(0);
    });

    it('stacked keeps the hours, each name on a line above its row', () => {
        month({ scale: 'hours', layout: 'compact', compactLayout: 'stacked', days: 2 });
        expect(root().dataset.layout).toBe('stacked');
        expect($$('[data-slot="availability-grid-bar"]')).toHaveLength(0);
        expect($$('[data-slot="availability-grid-block"]').length).toBeGreaterThan(0);
        const name = $$('[data-slot="availability-grid-name"]')[0]!;
        expect(name.getAttribute('role')).toBe('rowheader');
        expect(name.textContent).toContain('Bench 1');
        expect(has(name, AVAILABILITY_NAME_STACKED)).toBe(true);
        expect(has(rowsDrawn()[0]!, AVAILABILITY_ROW_STACKED)).toBe(true);
        expect(rowsDrawn()[0]!.classList.contains('h-12')).toBe(false);
        expect(name.closest(`.\\${AVAILABILITY_BOX_STACKED}`)).not.toBeNull();
        // The name column's header is still there for a screen reader.
        expect($$('[role="columnheader"]')[0]!.className).toBe('sr-only');
    });

    it('stacked keeps the day columns too, with their rows and their presses', async () => {
        const onSlotPress = vi.fn();
        month({ layout: 'compact', compactLayout: 'stacked', onSlotPress });
        expect(heads()).toHaveLength(5);
        expect(has(cell(1, 1), AVAILABILITY_CELL_STACKED)).toBe(true);
        expect(cell(1, 1).classList.contains('h-full')).toBe(false);
        cell(1, 1).click();
        await flushPromises();
        expect(onSlotPress).toHaveBeenCalledWith(
            expect.objectContaining({ rowId: 'booth', day: '2026-12-11' }),
        );
    });

    it('does nothing on the full layout', () => {
        month({ layout: 'full', compactLayout: 'stacked' });
        expect(root().dataset.layout).toBe('full');
        expect($$('.\\' + AVAILABILITY_BOX_STACKED)).toHaveLength(0);
    });
});

describe('AvailabilityGrid, today on a server', () => {
    it('is marked only where the caller says what now is', async () => {
        const server = (props: object) =>
            renderToString(h(AvailabilityGrid, { ...given, ...props } as never));
        expect(await server({})).not.toContain('aria-current');
        expect(await server({ now: NOW })).toContain('aria-current="date"');
    });
});
