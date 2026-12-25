import { act, cleanup, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import {
    CALENDAR_WALL_DAY,
    CALENDAR_WALL_DAYS,
    CALENDAR_WALL_ENDED,
    CALENDAR_WALL_HEADER,
    CALENDAR_WALL_HEADING_TODAY,
    CALENDAR_WALL_ITEM,
    CALENDAR_WALL_TENTATIVE,
    CALENDAR_WALL_TODAY,
    calendarWallStack,
} from './calendarClasses';
import type { CalendarEvent, CalendarRange } from './calendarEvent';

const zone = 'Europe/Berlin';
/** Thursday 10 December 2026, 10:30 in Berlin. */
const NOW = '2026-12-10T10:30:00+01:00';

const events: CalendarEvent[] = [
    {
        id: 'check',
        title: 'Bench check',
        start: '2026-12-10T08:00:00+01:00',
        end: '2026-12-10T09:00:00+01:00',
    },
    {
        id: 'course',
        title: 'Wheel truing course',
        detail: 'Bench 2',
        start: '2026-12-10T10:00:00+01:00',
        end: '2026-12-10T12:00:00+01:00',
        tone: 'info',
        status: 'Booked',
    },
    {
        id: 'motor',
        title: 'E-bike motor diagnosis',
        start: '2026-12-10T15:00:00+01:00',
        end: '2026-12-10T17:30:00+01:00',
        tone: 'warning',
    },
    { id: 'fitting', title: 'Fitting day', start: '2026-12-08', allDay: true, tone: 'info' },
    {
        id: 'call',
        title: 'Supplier call',
        start: '2026-12-09T09:00:00+01:00',
        end: '2026-12-09T10:00:00+01:00',
        state: 'tentative',
    },
    {
        id: 'tyres',
        title: 'Tyre swap',
        start: '2026-12-11T09:00:00+01:00',
        end: '2026-12-11T11:00:00+01:00',
        state: 'cancelled',
    },
];

const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
afterEach(() => {
    cleanup();
    warn.mockClear();
    vi.useRealTimers();
});

const base: CalendarViewProps = {
    events,
    view: 'week',
    layout: 'wall',
    now: NOW,
    timeZone: zone,
    locale: 'en-GB',
};
function draw(props: Partial<CalendarViewProps> = {}) {
    return render(<CalendarView {...base} {...props} />);
}
const get = (selector: string) => document.querySelector<HTMLElement>(selector)!;
const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

describe('CalendarView, the wall', () => {
    it('draws the week as seven read-only columns under the title, with nothing to press', () => {
        draw();
        expect(get('[data-slot="calendar-view"]').getAttribute('data-layout')).toBe('wall');
        expect(get('[data-slot="calendar-view-toolbar"]')).toBeNull();
        expect(get('[data-slot="calendar-view-status"]')).toBeNull();
        expect(get('[role="grid"]')).toBeNull();
        expect(all('button, a, [tabindex]')).toHaveLength(0);
        // The language's own spaces around the dash.
        expect(get('h2[data-slot="calendar-view-title"]').textContent!.replace(/\s/g, ' ')).toBe(
            '7 – 13 December 2026',
        );
        const days = all('[data-slot="calendar-view-wall-day"]');
        expect(days.map((day) => day.getAttribute('data-day'))).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
            '2026-12-12',
            '2026-12-13',
        ]);
        const box = get('[data-slot="calendar-view-wall-days"]');
        expect(box.className).toBe(`${CALENDAR_WALL_DAYS} @max-[63em]:grid-cols-1`);
        expect(box.style.getPropertyValue('--brix-calendar-days')).toBe('7');
        // A section per day, named by its heading one level below the title.
        const thursday = days[3]!;
        const heading = thursday.querySelector('h3')!;
        expect(thursday.tagName).toBe('SECTION');
        expect(thursday.getAttribute('aria-labelledby')).toBe(heading.id);
        expect(heading.textContent).toBe('Thursday 10 Dec Today');
        expect(days[0]!.querySelector('h3')!.textContent).toBe('Monday 7 Dec');
        expect(days[6]!.textContent).toContain('Nothing planned');
    });

    it('lists each entry as its time over its title and detail, its tone an edge', () => {
        draw();
        const items = all('[data-day="2026-12-10"] [data-slot="calendar-view-event"]');
        expect(items.map((item) => item.getAttribute('data-event'))).toEqual([
            'check',
            'course',
            'motor',
        ]);
        const course = items[1]!;
        expect(course.tagName).toBe('LI');
        expect(course.getAttribute('data-kind')).toBe('wall');
        expect(course.className).toBe(CALENDAR_WALL_ITEM);
        expect(course.style.getPropertyValue('--brix-tone-edge')).toBe(
            'var(--info, var(--primary))',
        );
        expect(course.querySelector('time')!.textContent).toBe('10:00–12:00');
        expect(course.querySelector('time')!.getAttribute('datetime')).toBe(
            '2026-12-10T09:00:00.000Z',
        );
        expect(course.textContent).toContain('Wheel truing course');
        expect(course.textContent).toContain('Bench 2');
        expect(course.querySelector('.sr-only')!.textContent).toBe('Booked');
        expect(get('[data-event="fitting"] time').textContent).toBe('All day');
        const call = get('[data-event="call"]');
        expect(call.classList).toContain(CALENDAR_WALL_TENTATIVE);
        expect(call.querySelector('.sr-only')!.textContent).toBe('tentative');
        expect(get('[data-event="tyres"] .line-through')).not.toBeNull();
    });

    it('marks today, the ended event and the one under way', () => {
        draw();
        const thursday = get('[data-day="2026-12-10"]');
        expect(thursday.getAttribute('data-today')).toBe('');
        expect(thursday.className).toBe(
            `${CALENDAR_WALL_DAY} ${calendarWallStack(7).day} ${CALENDAR_WALL_TODAY}`,
        );
        expect(thursday.querySelector('h3')!.classList).toContain(CALENDAR_WALL_HEADING_TODAY);
        expect(all('[data-today]')).toHaveLength(1);
        const check = get('[data-event="check"]');
        expect(check.getAttribute('data-now')).toBe('ended');
        expect(check.querySelector('.line-clamp-2')!.classList).toContain(CALENDAR_WALL_ENDED);
        const course = get('[data-event="course"]');
        expect(course.getAttribute('data-now')).toBe('now');
        expect(course.querySelector('[data-slot="badge"]')!.textContent).toBe('Now');
        expect(get('[data-event="motor"]').hasAttribute('data-now')).toBe(false);
    });

    it('draws the work week, a span of days and one day as their own columns', () => {
        const { rerender } = draw({ view: 'workweek' });
        expect(all('[data-slot="calendar-view-wall-day"]')).toHaveLength(5);
        rerender(<CalendarView {...base} view="days" days={3} date="2026-12-09" />);
        expect(
            all('[data-slot="calendar-view-wall-day"]').map((d) => d.getAttribute('data-day')),
        ).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
        rerender(<CalendarView {...base} view="day" date="2026-12-09" />);
        expect(all('[data-slot="calendar-view-wall-day"]')).toHaveLength(1);
        rerender(<CalendarView {...base} view="month" date="2026-12-09" />);
        expect(all('[data-slot="calendar-view-wall-day"]')).toHaveLength(7);
    });

    it('stacks its days under 9em of its width a day, by their count, and never one day', () => {
        const { rerender } = draw({ view: 'workweek' });
        const box = () => get('[data-slot="calendar-view-wall-days"]');
        const first = () => get('[data-slot="calendar-view-wall-day"]');
        expect(box().classList).toContain('@max-[45em]:grid-cols-1');
        expect(first().classList).toContain('@max-[45em]:border-t');
        rerender(<CalendarView {...base} view="days" days={3} date="2026-12-09" />);
        expect(box().classList).toContain('@max-[27em]:grid-cols-1');
        expect(first().classList).toContain('@max-[27em]:border-t');
        rerender(<CalendarView {...base} view="day" date="2026-12-09" />);
        expect(box().className).toBe(CALENDAR_WALL_DAYS);
        expect([...first().classList].some((name) => name.startsWith('@max-'))).toBe(false);
    });

    it('reports the range with layout wall and never asks for a view or a date', () => {
        const onRangeChange = vi.fn();
        const onViewChange = vi.fn();
        const onDateChange = vi.fn();
        draw({ view: 'workweek', onRangeChange, onViewChange, onDateChange });
        expect(onRangeChange.mock.lastCall![0] as CalendarRange).toEqual({
            view: 'workweek',
            start: '2026-12-07',
            end: '2026-12-11',
            layout: 'wall',
        });
        expect(onViewChange).not.toHaveBeenCalled();
        expect(onDateChange).not.toHaveBeenCalled();
    });

    it('follows today without a date, into the next week on its first day', () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        vi.setSystemTime(new Date('2026-12-13T23:59:30+01:00'));
        const onRangeChange = vi.fn();
        draw({ now: undefined, onRangeChange });
        expect(get('[data-today]').getAttribute('data-day')).toBe('2026-12-13');
        vi.setSystemTime(new Date('2026-12-14T00:00:30+01:00'));
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(get('[data-today]').getAttribute('data-day')).toBe('2026-12-14');
        expect(onRangeChange.mock.lastCall![0]).toMatchObject({
            start: '2026-12-14',
            end: '2026-12-20',
        });
    });

    it("draws a day's header as a line of its own beneath its heading, which it describes", () => {
        draw({ dayHeader: ({ day }) => (day === '2026-12-09' ? 'Closed from 15:00' : null) });
        const box = get('[data-day="2026-12-09"] [data-slot="calendar-view-day-header"]');
        expect(box.className).toBe(CALENDAR_WALL_HEADER);
        expect(box.getAttribute('data-kind')).toBe('heading');
        const heading = box.previousElementSibling!;
        expect(heading.tagName).toBe('H3');
        expect(heading.getAttribute('aria-describedby')).toBe(box.id);
        expect(get('[data-day="2026-12-10"] h3').hasAttribute('aria-describedby')).toBe(false);
    });

    it('hands eventContent the wall kind and puts eventStatus after the time', () => {
        draw({
            eventContent: ({ event, kind }) => `${kind}: ${event.title}`,
            eventStatus: () => <i>status</i>,
        });
        const course = get('[data-event="course"]');
        expect(course.textContent).toContain('wall: Wheel truing course');
        expect(course.querySelector('i')!.parentElement!.firstElementChild!.tagName).toBe('TIME');
    });

    it('says once in development what it does not draw', () => {
        const { rerender } = draw({
            editable: true,
            selectable: true,
            eventHref: () => '/jobs/1',
            onEventOpen: () => {},
            onDayOpen: () => {},
        });
        rerender(
            <CalendarView
                {...base}
                view="workweek"
                editable
                selectable
                eventHref={() => '/jobs/1'}
                onEventOpen={() => {}}
                onDayOpen={() => {}}
            />,
        );
        const said = warn.mock.calls.map((call) => String(call[0]));
        for (const name of ['onEventOpen', 'onDayOpen', 'eventHref', 'editable', 'selectable'])
            expect(said.filter((line) => line.includes(`\`${name}\``))).toHaveLength(1);
        expect(get('a, button, [tabindex]')).toBeNull();
    });

    it('marks no today on a server, nor in the day header, unless now is given', () => {
        const dayHeader: CalendarViewProps['dayHeader'] = ({ today }) =>
            today ? 'Open late today' : null;
        const markup = renderToString(
            <CalendarView {...base} now={undefined} date="2026-12-10" dayHeader={dayHeader} />,
        );
        expect(markup).toContain('data-slot="calendar-view-wall"');
        expect(markup).not.toContain('data-today');
        expect(markup).not.toContain('Open late today');
        const given = renderToString(<CalendarView {...base} dayHeader={dayHeader} />);
        expect(given).toContain('data-today');
        expect(given).toContain('Open late today');
    });
});
