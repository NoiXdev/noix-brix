import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import type { CalendarEvent } from './calendarEvent';

afterEach(cleanup);

const NOW = '2026-12-09T10:40:00Z';

const events: CalendarEvent[] = [
    { id: 'first', title: 'Stocktake', start: '2026-12-01T08:00:00Z' },
    { id: 'wheel', title: 'Wheel build', start: '2026-12-09T09:00:00Z' },
    { id: 'bleed', title: 'Brake bleed #1045', start: '2026-12-22T14:00:00Z' },
    { id: 'next', title: 'Spring tune-up', start: '2027-01-04T09:00:00Z' },
];

const base: CalendarViewProps = {
    events,
    now: NOW,
    timeZone: 'UTC',
    locale: 'en-GB',
    date: '2026-12-09',
    layout: 'full',
};
const draw = (props: Partial<CalendarViewProps> = {}) =>
    render(<CalendarView {...base} {...props} />);

const agendaDays = () =>
    [...document.querySelectorAll('[data-slot="calendar-view-agenda-day"]')].map((d) =>
        d.getAttribute('data-day'),
    );
const title = () => document.querySelector('[data-slot="calendar-view-title"]')!.textContent;

describe('CalendarView, the agenda over a month', () => {
    it('keeps the week by default', () => {
        const onRangeChange = vi.fn();
        draw({ view: 'agenda', onRangeChange });
        expect(agendaDays()).toEqual(['2026-12-09']);
        expect(onRangeChange).toHaveBeenLastCalledWith({
            view: 'agenda',
            start: '2026-12-07',
            end: '2026-12-13',
            layout: 'full',
        });
    });

    it("lists the month's days that have events, titled by the month", () => {
        const onRangeChange = vi.fn();
        draw({ view: 'agenda', agendaRange: 'month', onRangeChange });
        expect(agendaDays()).toEqual(['2026-12-01', '2026-12-09', '2026-12-22']);
        expect(title()).toBe('December 2026');
        expect(onRangeChange).toHaveBeenLastCalledWith({
            view: 'agenda',
            start: '2026-12-01',
            end: '2026-12-31',
            layout: 'full',
        });
    });

    it('moves a month at a time, with the month words', () => {
        const onDateChange = vi.fn();
        draw({ view: 'agenda', agendaRange: 'month', weekNumbers: true, onDateChange });
        // A month has no one week to number.
        expect(
            document.querySelector('[data-slot="calendar-view-toolbar"]')!.textContent,
        ).not.toMatch(/Week \d/);
        act(() => {
            fireEvent.click(document.querySelector('[aria-label="Next month"]')!);
        });
        expect(onDateChange).toHaveBeenLastCalledWith('2027-01-09');
        act(() => {
            fireEvent.click(document.querySelector('[aria-label="Previous month"]')!);
        });
        expect(onDateChange).toHaveBeenLastCalledWith('2026-11-09');
    });

    it('says the month when it is empty', () => {
        draw({ view: 'agenda', agendaRange: 'month', date: '2026-11-15' });
        expect(document.body.textContent).toMatch(
            /There are no events between 1 November and 30 November\./,
        );
    });

    it('keeps the week strip in the compact presentation', () => {
        const onRangeChange = vi.fn();
        draw({ view: 'agenda', agendaRange: 'month', layout: 'compact', onRangeChange });
        expect(onRangeChange).toHaveBeenLastCalledWith({
            view: 'agenda',
            start: '2026-12-07',
            end: '2026-12-13',
            layout: 'compact',
        });
    });
});

const crowded: CalendarEvent[] = [
    { id: 'm1', title: 'Service, Mara Linden', start: '2026-12-09T08:00:00Z' },
    { id: 'm2', title: 'Wheel build #1042', start: '2026-12-09T09:00:00Z' },
    { id: 'm3', title: 'Fitting, Ida Roth', start: '2026-12-09T10:00:00Z' },
    { id: 'm4', title: 'Pick-up #1042', start: '2026-12-09T16:00:00Z' },
];

describe('CalendarView, a press on a month day', () => {
    const cell = (day: string) =>
        document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;
    const press = (element: Element) =>
        act(() => {
            fireEvent.click(element);
        });

    it("calls onDayOpen for a press on a cell's empty area, its number or its header", () => {
        const onDayOpen = vi.fn();
        draw({
            events: crowded,
            onDayOpen,
            dayHeader: ({ day }) => (day === '2026-12-10' ? 'Parts day' : null),
        });
        press(cell('2026-12-14'));
        expect(onDayOpen).toHaveBeenLastCalledWith('2026-12-14');
        press(cell('2026-12-15').querySelector('[aria-hidden="true"]')!);
        expect(onDayOpen).toHaveBeenLastCalledWith('2026-12-15');
        press(cell('2026-12-10').querySelector('[data-slot="calendar-view-day-header"]')!);
        expect(onDayOpen).toHaveBeenLastCalledWith('2026-12-10');
        // An outside day is a day as well.
        press(cell('2027-01-02'));
        expect(onDayOpen).toHaveBeenLastCalledWith('2027-01-02');
        expect(onDayOpen).toHaveBeenCalledTimes(4);
    });

    it('keeps a press on an event and on "+n more" their own', async () => {
        const onDayOpen = vi.fn();
        const onEventOpen = vi.fn();
        draw({ events: crowded, onDayOpen, onEventOpen });
        press(cell('2026-12-09').querySelector('[data-event="m1"]')!);
        expect(onEventOpen).toHaveBeenCalledTimes(1);
        press(cell('2026-12-09').querySelector('[data-slot="calendar-view-more"]')!);
        await act(async () => {});
        // The panel is portalled, and React still delivers its events through the cell.
        const rows = document.querySelectorAll(
            '[data-slot="calendar-view-event"][data-event="m4"]',
        );
        expect(rows.length).toBeGreaterThan(0);
        press(rows[rows.length - 1]!);
        expect(onEventOpen).toHaveBeenCalledTimes(2);
        expect(onDayOpen).not.toHaveBeenCalled();
    });

    it('does nothing for a press with no listener', () => {
        draw({ events: crowded });
        expect(() => press(cell('2026-12-14'))).not.toThrow();
    });
});

describe('CalendarView, a span of days', () => {
    const columns = () =>
        [...document.querySelectorAll<HTMLElement>('[data-slot="calendar-view-day"]')].map(
            (column) => column.getAttribute('data-day'),
        );
    const press = (day: string, key: string) =>
        act(() => {
            fireEvent.keyDown(
                document.querySelector(`[data-slot="calendar-view-day"][data-day="${day}"]`)!,
                { key },
            );
        });

    it('draws N columns of hours from the date, whatever the week start', () => {
        const onRangeChange = vi.fn();
        draw({ view: 'days', days: 3, weekStart: 'sun', onRangeChange });
        expect(columns()).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
        const grid = document.querySelector<HTMLElement>('[data-slot="calendar-view-grid"]')!;
        expect(grid.style.getPropertyValue('--brix-calendar-days')).toBe('3');
        expect(onRangeChange).toHaveBeenLastCalledWith({
            view: 'days',
            start: '2026-12-09',
            end: '2026-12-11',
            layout: 'full',
        });
        expect(title()).toMatch(/^9\s*–\s*11 December 2026$/);
    });

    it('takes 3 days when none is given, and clamps the count to 1 to 14', () => {
        const { rerender } = draw({ view: 'days' });
        expect(columns()).toHaveLength(3);
        rerender(<CalendarView {...base} view="days" days={30} />);
        expect(columns()).toHaveLength(14);
        rerender(<CalendarView {...base} view="days" days={0} />);
        expect(columns()).toEqual(['2026-12-09']);
        expect(document.querySelector('[aria-label="Next day"]')).not.toBeNull();
    });

    it('moves by its count, with the days words', () => {
        const onDateChange = vi.fn();
        draw({ view: 'days', days: 3, onDateChange });
        act(() => {
            fireEvent.click(document.querySelector('[aria-label="Next days"]')!);
        });
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-12');
        act(() => {
            fireEvent.click(document.querySelector('[aria-label="Previous days"]')!);
        });
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-06');
    });

    it('turns the span at its ends by its count, and keeps Home and End inside it', () => {
        const onDateChange = vi.fn();
        draw({ view: 'days', days: 3, onDateChange });
        press('2026-12-11', 'ArrowRight');
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-12');
        press('2026-12-09', 'ArrowLeft');
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-06');
        press('2026-12-10', 'PageDown');
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-12');
        const asked = onDateChange.mock.calls.length;
        press('2026-12-10', 'End');
        press('2026-12-10', 'Home');
        expect(onDateChange).toHaveBeenCalledTimes(asked);
    });

    it('is offered by the switch after the day', () => {
        draw({ view: 'days', views: ['week', 'days', 'day'] });
        expect(
            [...document.querySelectorAll('[data-testid^="calendar-view-switch-"]')].map((o) =>
                o.textContent?.trim(),
            ),
        ).toEqual(['Day', 'Days', 'Week']);
    });
});
