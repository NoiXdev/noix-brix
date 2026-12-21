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
