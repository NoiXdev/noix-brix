import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import AvailabilityGrid from './AvailabilityGrid.vue';
import {
    AVAILABILITY_BLOCK_TENTATIVE,
    AVAILABILITY_DAY_CELL_ENTRIES,
    AVAILABILITY_DAY_ENTRY_LABEL,
    AVAILABILITY_DAY_ENTRY_LABELLED,
} from './availabilityGridClasses';
import type { AvailabilityRow } from './types';

// The day columns' labels, places and marks (#264).

const at = (time: string, day = '2026-12-10') => `${day}T${time}:00+01:00`;
const ZONE = 'Europe/Berlin';

/** Bench 1: four bookings on the 9th, one on the 10th, and one that runs from the 10th into the 11th. */
const bench: AvailabilityRow = {
    id: 'bench-1',
    name: 'Bench 1',
    workingHours: [
        { start: at('08:00', '2026-12-09'), end: at('18:00', '2026-12-09') },
        { start: at('08:00'), end: at('18:00') },
        { start: at('08:00', '2026-12-11'), end: at('18:00', '2026-12-11') },
    ],
    blocks: [
        {
            id: 'a',
            start: at('08:00', '2026-12-09'),
            end: at('09:00', '2026-12-09'),
            title: 'Brake bleed #1045',
        },
        {
            id: 'b',
            start: at('09:00', '2026-12-09'),
            end: at('10:00', '2026-12-09'),
            title: 'Chain and cassette #1050',
        },
        {
            id: 'c',
            start: at('10:00', '2026-12-09'),
            end: at('11:00', '2026-12-09'),
            kind: 'tentative',
            title: 'Wheel truing',
        },
        {
            id: 'd',
            start: at('13:00', '2026-12-09'),
            end: at('14:00', '2026-12-09'),
            title: 'E-bike service #1052',
        },
        {
            id: 'e',
            start: at('16:00'),
            end: at('10:00', '2026-12-11'),
            title: 'Frame repaint #1060',
        },
    ],
    dayMarks: [
        { day: '2026-12-10', label: 'Parts delivery', tone: 'info' },
        { day: '2026-12-10', label: 'Inspection due', tone: 'danger' },
        { day: '2026-12-10', label: '   ' },
    ],
};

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
    document.body.innerHTML = '';
});

function month(props: Record<string, unknown> = {}) {
    wrapper = mount(AvailabilityGrid, {
        props: {
            rows: [bench],
            scale: 'days',
            date: '2026-12-10',
            timeZone: ZONE,
            locale: 'en-GB',
            layout: 'full',
            ...props,
        } as never,
        attachTo: document.body,
    });
    return wrapper;
}

const $ = (selector: string) => document.querySelector<HTMLElement>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const day = (column: number) => $$('[role="gridcell"]')[column]!;
const entries = (cell: HTMLElement) => [
    ...cell.querySelectorAll<HTMLElement>(
        '[data-slot="availability-grid-day-entry"], [data-slot="availability-grid-day-line"]',
    ),
];
const printed = (cell: HTMLElement) =>
    entries(cell).map(
        (entry) =>
            entry.querySelector<HTMLElement>(`.${AVAILABILITY_DAY_ENTRY_LABEL.split(' ')[0]}`)
                ?.textContent ?? null,
    );
const more = (cell: HTMLElement) =>
    cell.querySelector<HTMLElement>('[data-slot="availability-grid-day-more"]');
const has = (element: Element, value: string) =>
    value.split(' ').every((token) => element.classList.contains(token));
const labelOf = (element: HTMLElement) =>
    (element.getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ')
        .trim();
const gridStyle = () => $('[data-slot="availability-grid-table"]')!.style;

describe('AvailabilityGrid, labels on the day columns', () => {
    it("prints each entry's start on a 24-hour clock, and cont. on a day after its start", () => {
        month({ dayLabel: 'start', dayEntries: 6, onBlockPress: vi.fn() });
        expect(printed(day(8))).toEqual(['08:00', '09:00', '10:00', '13:00']);
        expect(printed(day(9))).toEqual(['16:00']);
        expect(printed(day(10))).toEqual(['cont.']);
        // What it prints is in its name (label in name): "cont." leads it, as a caller's label does.
        expect(labelOf(entries(day(10))[0]!)).toBe(
            'Bench 1, cont.: Friday 11 December: Busy 16:00 to 10:00, Frame repaint #1060',
        );
        // The label is drawn in the titled look, and is not part of the name.
        const [first] = entries(day(8));
        expect(has(first!, AVAILABILITY_DAY_ENTRY_LABELLED)).toBe(true);
        expect(labelOf(first!)).toBe(
            'Bench 1, Wednesday 9 December: Busy 08:00 to 09:00, Brake bleed #1045',
        );
        expect(has(entries(day(8))[2]!, AVAILABILITY_BLOCK_TENTATIVE)).toBe(true);
    });

    it('prints the start on a 12-hour clock where the language writes one, in a wider column', () => {
        month({ dayLabel: 'start', locale: 'en-US', onBlockPress: vi.fn() });
        expect(printed(day(9))[0]).toMatch(/^04:00\sPM$/);
        expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('4.5rem');
    });

    it("prints the title, or the kind's word, and a caller's string that leads the name", () => {
        month({ dayLabel: 'title', onBlockPress: vi.fn() });
        expect(printed(day(9))).toEqual(['Frame repaint #1060']);
        wrapper!.unmount();
        document.body.innerHTML = '';
        month({ dayLabel: (block: { id?: string }) => `R${block.id}`, onBlockPress: vi.fn() });
        const [entry] = entries(day(9));
        expect(printed(day(9))).toEqual(['Re']);
        expect(labelOf(entry!)).toBe(
            'Bench 1, Re: Thursday 10 December: Busy 16:00 to 10:00, Frame repaint #1060',
        );
    });

    it('prints nothing under 42px a column, and truncates what it prints', () => {
        month({ dayLabel: 'start', dayWidth: 41, onBlockPress: vi.fn() });
        expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('2.5625rem');
        expect(printed(day(9))).toEqual([null]);
        expect(has(entries(day(9))[0]!, AVAILABILITY_DAY_ENTRY_LABELLED)).toBe(false);
        wrapper!.unmount();
        document.body.innerHTML = '';
        month({ dayLabel: 'title', dayWidth: 42, onBlockPress: vi.fn() });
        const label = entries(day(9))[0]!.querySelector('span[aria-hidden="true"]')!;
        expect(has(label, 'truncate min-w-0')).toBe(true);
        // The whole text stays in the name, which the tooltip shows.
        expect(labelOf(entries(day(9))[0]!)).toContain('Frame repaint #1060');
    });

    it('takes 36px a column by default, 56px with a label, and no less than 36px', () => {
        month();
        expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('2.25rem');
        wrapper!.unmount();
        month({ dayLabel: 'start' });
        expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('3.5rem');
        wrapper!.unmount();
        month({ dayWidth: 20 });
        expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('2.25rem');
    });
});

describe('AvailabilityGrid, places on the day columns', () => {
    it('draws two places by default: one entry and +n on a crowded day', () => {
        month({ onBlockPress: vi.fn() });
        expect(gridStyle().getPropertyValue('--brix-availability-row')).toBe('3rem');
        expect(entries(day(8))).toHaveLength(1);
        expect(more(day(8))!.textContent!.trim()).toBe('+3');
        expect(more(day(8))!.style.top).toBe('1.25rem');
    });

    it.each([
        [3, 2, '+2', '2.25rem'],
        [4, 4, null, null],
        [5, 4, null, null],
        [6, 4, null, null],
    ])('with %i places draws %i entries and %s', (places, drawn, word, top) => {
        month({ dayEntries: places, onBlockPress: vi.fn() });
        expect(gridStyle().getPropertyValue('--brix-availability-row')).toBe(
            `${(16 + 16 * places) / 16}rem`,
        );
        expect(entries(day(8))).toHaveLength(drawn);
        expect(entries(day(8)).map((entry) => entry.style.top)).toEqual(
            Array.from({ length: drawn }, (_, place) => `${(4 + 16 * place) / 16}rem`),
        );
        expect(more(day(8))?.textContent?.trim() ?? null).toBe(word);
        expect(more(day(8))?.style.top ?? null).toBe(top);
    });

    it('clamps the places to 2 and 6', () => {
        month({ dayEntries: 9, onBlockPress: vi.fn() });
        expect(gridStyle().getPropertyValue('--brix-availability-row')).toBe('7rem');
        wrapper!.unmount();
        month({ dayEntries: 1, onBlockPress: vi.fn() });
        expect(gridStyle().getPropertyValue('--brix-availability-row')).toBe('3rem');
    });
});

describe('AvailabilityGrid, marks on the day columns', () => {
    it("draws one dot in the most urgent tone, and says the marks after the day's words", () => {
        month();
        const marks = $$('[data-slot="availability-grid-day-mark"]');
        expect(marks).toHaveLength(1);
        expect(marks[0]!.dataset.tone).toBe('danger');
        expect(marks[0]!.getAttribute('aria-hidden')).toBe('true');
        expect(day(9).contains(marks[0]!)).toBe(true);
        expect(day(9).textContent).toContain(
            'Thursday 10 December: Partly busy, 2 hours of 10 hours. Parts delivery. Inspection due',
        );
        // The mark is no tab stop.
        expect(marks[0]!.hasAttribute('tabindex')).toBe(false);
    });

    it('shows the marks in a tooltip on hover', async () => {
        vi.useFakeTimers();
        month();
        const mark = $('[data-slot="availability-grid-day-mark"]')!;
        mark.dispatchEvent(
            new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }),
        );
        mark.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
        await vi.advanceTimersByTimeAsync(1000);
        vi.useRealTimers();
        await flushPromises();
        expect(document.querySelector('[data-slot="tooltip"]')?.textContent).toContain(
            'Parts delivery. Inspection due',
        );
    });

    it('lists the marks under the heading of the day list', async () => {
        const row = {
            ...bench,
            dayMarks: [{ day: '2026-12-09', label: 'Inspection due', tone: 'warning' as const }],
        };
        month({ rows: [row], onBlockPress: vi.fn() });
        more(day(8))!.click();
        await flushPromises();
        const lines = $$('[data-slot="availability-grid-day-mark-line"]');
        expect(lines.map((line) => line.textContent!.trim())).toEqual(['Inspection due']);
        expect(has(lines[0]!.querySelector('span')!, 'bg-warning')).toBe(true);
    });

    it('draws no mark on a row that does not show its calendar', () => {
        month({ rows: [{ ...bench, access: 'no-permission' }] });
        expect($$('[data-slot="availability-grid-day-mark"]')).toHaveLength(0);
    });
});

describe('AvailabilityGrid, labelled entries without a listener', () => {
    it('shows a row of the list whole in a tooltip while it is cut', async () => {
        const wide = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
        const narrow = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(240);
        month({ dayLabel: 'start', onBlockPress: vi.fn() });
        more(day(8))!.click();
        await flushPromises();
        const row = $('[data-slot="availability-grid-day-row"]')!;
        expect(row.classList).toContain('truncate');
        expect(row.parentElement!.parentElement!.className).toContain('grid-cols-[minmax(0,1fr)]');
        // The whole line is the row's name, read once.
        const named = row.getAttribute('aria-labelledby')!.split(' ');
        const words = named.map((id) => document.getElementById(id)?.textContent).join(' ');
        expect(words.trim()).toBe(row.getAttribute('aria-label'));
        wide.mockRestore();
        narrow.mockRestore();
    });

    it('draws them as hidden lines whose words the cell says, +n still a button', async () => {
        const onSlotPress = vi.fn();
        month({ dayLabel: 'start', onSlotPress });
        const lines = entries(day(8));
        expect(lines).toHaveLength(1);
        expect(lines[0]!.tagName).toBe('SPAN');
        expect(lines[0]!.dataset.slot).toBe('availability-grid-day-line');
        expect(lines[0]!.getAttribute('aria-hidden')).toBe('true');
        expect(printed(day(8))).toEqual(['08:00']);
        expect(day(8).textContent).toContain('Busy 08:00 to 09:00, Brake bleed #1045.');
        expect(day(8).querySelector('[data-slot="availability-grid-day-fill"]')).toBeNull();
        // The cell keeps a focused +n, lifted to layer 10, inside it.
        expect(has(day(8), AVAILABILITY_DAY_CELL_ENTRIES)).toBe(true);
        // A press on a line presses the day.
        lines[0]!.click();
        expect(onSlotPress).toHaveBeenCalledTimes(1);
        const button = more(day(8))!;
        expect(button.tagName).toBe('BUTTON');
        button.click();
        await flushPromises();
        const rows = $$('[data-slot="availability-grid-day-row"]');
        expect(rows).toHaveLength(4);
        expect(rows.every((each) => each.tagName === 'SPAN')).toBe(true);
        expect(onSlotPress).toHaveBeenCalledTimes(1);
    });
});

describe('AvailabilityGrid, a mark on a phone', () => {
    it("draws the shown day's dot after the name, which says the marks", () => {
        month({ layout: 'compact' });
        const mark = $('[data-slot="availability-grid-compact-mark"]')!;
        expect(mark.dataset.tone).toBe('danger');
        expect(mark.getAttribute('aria-hidden')).toBe('true');
        const header = $('[role="rowheader"]')!;
        expect(header.contains(mark)).toBe(true);
        expect(header.textContent).toContain(', Parts delivery. Inspection due');
    });

    it('draws none on a day without a mark', () => {
        month({ layout: 'compact', date: '2026-12-09' });
        expect($('[data-slot="availability-grid-compact-mark"]')).toBeNull();
    });
});

describe('AvailabilityGrid, the day columns without the new props', () => {
    it('draws the sizes it drew before, in rem: a 2.25rem column, a 3rem row, places at 0.25rem', () => {
        month({ rows: [{ ...bench, dayMarks: undefined }], onBlockPress: vi.fn() });
        expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('2.25rem');
        expect(gridStyle().getPropertyValue('--brix-availability-row')).toBe('3rem');
        expect(entries(day(8)).map((entry) => entry.style.top)).toEqual(['0.25rem']);
        expect(more(day(8))!.style.top).toBe('1.25rem');
        expect(printed(day(8))).toEqual([null]);
        expect($$('[data-slot="availability-grid-day-mark"]')).toHaveLength(0);
    });

    it('keeps the no-permission line 2.25rem a column', () => {
        month({ rows: [{ ...bench, access: 'no-permission' }] });
        const line = day(0).querySelector<HTMLElement>('span[style*="width"]')!;
        expect(line.style.width).toBe(`${$$('[role="gridcell"]').length * 2.25}rem`);
    });
});

describe('AvailabilityGrid, the day columns from right to left', () => {
    it("puts the mark at the foot's end corner, a logical side", () => {
        document.documentElement.dir = 'rtl';
        try {
            month();
            const mark = $('[data-slot="availability-grid-day-mark"]')!;
            expect(has(mark, 'end-1 bottom-1')).toBe(true);
            expect([...mark.classList].some((token) => /^(left|right)-/.test(token))).toBe(false);
        } finally {
            document.documentElement.dir = '';
        }
    });
});

describe('AvailabilityGrid, Tab with more places', () => {
    it("makes the stop day's entries and +n its inner stops, +n in the last place", async () => {
        month({ dayEntries: 3, onBlockPress: vi.fn() });
        day(8).focus();
        await flushPromises();
        const stops = [...entries(day(8)), more(day(8))!];
        expect(stops.map((stop) => stop.tabIndex)).toEqual([0, 0, 0]);
        // In the order Tab walks them: the entries, then +n.
        expect(stops.map((stop) => stop.dataset.slot)).toEqual([
            'availability-grid-day-entry',
            'availability-grid-day-entry',
            'availability-grid-day-more',
        ]);
        expect(more(day(8))!.style.top).toBe('2.25rem');
        expect(entries(day(9)).every((entry) => entry.tabIndex === -1)).toBe(true);
    });
});

describe('AvailabilityGrid, the day list without a listener', () => {
    it('opens on +n and closes on Escape, returning to +n', async () => {
        month({ dayLabel: 'start' });
        const button = more(day(8))!;
        button.focus();
        button.click();
        await flushPromises();
        expect($$('[data-slot="availability-grid-day-row"]')).toHaveLength(4);
        (document.activeElement as HTMLElement).dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect($$('[data-slot="availability-grid-day-row"]')).toHaveLength(0);
        expect(document.activeElement).toBe(more(day(8)));
    });
});

describe('AvailabilityGrid, the column width on a server', () => {
    it("renders 56px without a language, whatever the runtime's clock, then follows it", async () => {
        const original = Intl.DateTimeFormat.prototype.resolvedOptions;
        const twelve = vi
            .spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')
            .mockImplementation(function (this: Intl.DateTimeFormat) {
                return { ...original.call(this), locale: 'en-US', hourCycle: 'h12' };
            });
        try {
            const html = await renderToString(
                h(AvailabilityGrid, {
                    rows: [bench],
                    scale: 'days',
                    date: '2026-12-10',
                    timeZone: ZONE,
                    layout: 'full',
                    dayLabel: 'start',
                }),
            );
            expect(html).toContain('--brix-availability-day:3.5rem');
            month({ locale: undefined, dayLabel: 'start' });
            await flushPromises();
            expect(gridStyle().getPropertyValue('--brix-availability-day')).toBe('4.5rem');
        } finally {
            twelve.mockRestore();
        }
    });
});
