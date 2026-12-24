import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import CalendarView from './CalendarView.vue';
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
    warn.mockClear();
    vi.useRealTimers();
});

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    return mount(CalendarView, {
        props: {
            events,
            view: 'week',
            layout: 'wall',
            now: NOW,
            timeZone: zone,
            locale: 'en-GB',
            ...props,
        },
        slots: slots as never,
        attachTo: document.body,
    });
}

describe('CalendarView, the wall', () => {
    it('draws the week as seven read-only columns under the title, with nothing to press', () => {
        const wall = draw();
        const root = wall.get('[data-slot="calendar-view"]');
        expect(root.attributes('data-layout')).toBe('wall');
        expect(wall.find('[data-slot="calendar-view-toolbar"]').exists()).toBe(false);
        expect(wall.find('[data-slot="calendar-view-status"]').exists()).toBe(false);
        expect(wall.find('[role="grid"]').exists()).toBe(false);
        expect(wall.findAll('button, a, [tabindex]')).toHaveLength(0);
        // The language's own spaces around the dash.
        expect(wall.get('h2[data-slot="calendar-view-title"]').text().replace(/\s/g, ' ')).toBe(
            '7 – 13 December 2026',
        );
        const days = wall.findAll('[data-slot="calendar-view-wall-day"]');
        expect(days.map((day) => day.attributes('data-day'))).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
            '2026-12-12',
            '2026-12-13',
        ]);
        const box = wall.get('[data-slot="calendar-view-wall-days"]');
        expect(box.classes().join(' ')).toBe(`${CALENDAR_WALL_DAYS} @max-[63em]:grid-cols-1`);
        expect((box.element as HTMLElement).style.getPropertyValue('--brix-calendar-days')).toBe(
            '7',
        );
        // A section per day, named by its heading one level below the title.
        const thursday = days[3]!;
        const heading = thursday.get('h3');
        expect(thursday.element.tagName).toBe('SECTION');
        expect(thursday.attributes('aria-labelledby')).toBe(heading.attributes('id'));
        expect(heading.text()).toBe('Thursday 10 Dec Today');
        expect(days[0]!.get('h3').text()).toBe('Monday 7 Dec');
        expect(days[6]!.text()).toContain('Nothing planned');
    });

    it('lists each entry as its time over its title and detail, its tone an edge', () => {
        const wall = draw();
        const thursday = wall.get('[data-day="2026-12-10"]');
        const items = thursday.findAll('[data-slot="calendar-view-event"]');
        expect(items.map((item) => item.attributes('data-event'))).toEqual([
            'check',
            'course',
            'motor',
        ]);
        const course = items[1]!;
        expect(course.element.tagName).toBe('LI');
        expect(course.attributes('data-kind')).toBe('wall');
        expect(course.classes().join(' ')).toBe(CALENDAR_WALL_ITEM);
        expect((course.element as HTMLElement).style.getPropertyValue('--brix-tone-edge')).toBe(
            'var(--info, var(--primary))',
        );
        expect(course.get('time').text()).toBe('10:00–12:00');
        expect(course.get('time').attributes('datetime')).toBe('2026-12-10T09:00:00.000Z');
        expect(course.text()).toContain('Wheel truing course');
        expect(course.text()).toContain('Bench 2');
        expect(course.get('.sr-only').text()).toBe('Booked');
        expect(wall.get('[data-event="fitting"] time').text()).toBe('All day');
        const call = wall.get('[data-event="call"]');
        expect(call.classes()).toContain(CALENDAR_WALL_TENTATIVE);
        expect(call.get('.sr-only').text()).toBe('tentative');
        expect(wall.get('[data-event="tyres"]').find('.line-through').exists()).toBe(true);
    });

    it('marks today, the ended event and the one under way', () => {
        const wall = draw();
        const thursday = wall.get('[data-day="2026-12-10"]');
        expect(thursday.attributes('data-today')).toBe('');
        expect(thursday.classes().join(' ')).toBe(
            `${CALENDAR_WALL_DAY} ${calendarWallStack(7).day} ${CALENDAR_WALL_TODAY}`,
        );
        expect(thursday.get('h3').classes()).toContain(CALENDAR_WALL_HEADING_TODAY);
        expect(wall.findAll('[data-today]')).toHaveLength(1);
        const check = wall.get('[data-event="check"]');
        expect(check.attributes('data-now')).toBe('ended');
        expect(check.get('.line-clamp-2').classes()).toContain(CALENDAR_WALL_ENDED);
        const course = wall.get('[data-event="course"]');
        expect(course.attributes('data-now')).toBe('now');
        expect(course.get('[data-slot="badge"]').text()).toBe('Now');
        expect(wall.get('[data-event="motor"]').attributes('data-now')).toBeUndefined();
    });

    it('draws the work week, a span of days and one day as their own columns', async () => {
        const wall = draw({ view: 'workweek' });
        expect(wall.findAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(5);
        await wall.setProps({ view: 'days', days: 3, date: '2026-12-09' });
        expect(
            wall
                .findAll('[data-slot="calendar-view-wall-day"]')
                .map((d) => d.attributes('data-day')),
        ).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
        await wall.setProps({ view: 'day' });
        expect(wall.findAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(1);
        await wall.setProps({ view: 'month' });
        expect(wall.findAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(7);
    });

    it('stacks its days under 9em of its width a day, by their count, and never one day', async () => {
        const wall = draw({ view: 'workweek' });
        const box = () => wall.get('[data-slot="calendar-view-wall-days"]');
        const first = () => wall.get('[data-slot="calendar-view-wall-day"]');
        expect(box().classes()).toContain('@max-[45em]:grid-cols-1');
        expect(first().classes()).toContain('@max-[45em]:border-t');
        await wall.setProps({ view: 'days', days: 3, date: '2026-12-09' });
        expect(box().classes()).toContain('@max-[27em]:grid-cols-1');
        expect(first().classes()).toContain('@max-[27em]:border-t');
        await wall.setProps({ view: 'day' });
        expect(box().classes().join(' ')).toBe(CALENDAR_WALL_DAYS);
        expect(
            first()
                .classes()
                .some((name) => name.startsWith('@max-')),
        ).toBe(false);
    });

    it('reports the range with layout wall and never asks for a view or a date', async () => {
        const wall = draw({ view: 'workweek' });
        const said = wall.emitted('range-change') as [CalendarRange][];
        expect(said.at(-1)![0]).toEqual({
            view: 'workweek',
            start: '2026-12-07',
            end: '2026-12-11',
            layout: 'wall',
        });
        await nextTick();
        expect(wall.emitted('update:view')).toBeUndefined();
        expect(wall.emitted('update:date')).toBeUndefined();
    });

    it('follows today without a date, into the next week on its first day', async () => {
        vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
        vi.setSystemTime(new Date('2026-12-13T23:59:30+01:00'));
        const wall = draw({ now: undefined });
        await nextTick();
        expect(wall.get('[data-today]').attributes('data-day')).toBe('2026-12-13');
        vi.setSystemTime(new Date('2026-12-14T00:00:30+01:00'));
        vi.advanceTimersByTime(60_000);
        await nextTick();
        expect(wall.get('[data-today]').attributes('data-day')).toBe('2026-12-14');
        const said = wall.emitted('range-change') as [CalendarRange][];
        expect(said.at(-1)![0]).toMatchObject({ start: '2026-12-14', end: '2026-12-20' });
    });

    it("draws a day's header as a line of its own beneath its heading, which it describes", async () => {
        const wall = draw(
            {},
            {
                'day-header': ({ day }: { day: string }) =>
                    day === '2026-12-09' ? 'Closed from 15:00' : null,
            },
        );
        await nextTick();
        await nextTick();
        const box = wall.get('[data-day="2026-12-09"] [data-slot="calendar-view-day-header"]');
        expect(box.classes().join(' ')).toBe(CALENDAR_WALL_HEADER);
        expect(box.attributes('data-kind')).toBe('heading');
        const heading = box.element.previousElementSibling!;
        expect(heading.tagName).toBe('H3');
        expect(heading.getAttribute('aria-describedby')).toBe(box.attributes('id'));
        expect(
            wall.get('[data-day="2026-12-10"] h3').attributes('aria-describedby'),
        ).toBeUndefined();
    });

    it('hands event-content the wall kind and puts event-status after the time', () => {
        const wall = draw(
            {},
            {
                'event-content': ({ event, kind }: { event: CalendarEvent; kind: string }) =>
                    `${kind}: ${event.title}`,
                'event-status': () => h('i', 'status'),
            },
        );
        const course = wall.get('[data-event="course"]');
        expect(course.text()).toContain('wall: Wheel truing course');
        expect(course.get('i').element.parentElement!.firstElementChild!.tagName).toBe('TIME');
    });

    it('says once in development what it does not draw', async () => {
        const wall = draw({
            editable: true,
            selectable: true,
            eventHref: () => '/jobs/1',
            onEventOpen: () => {},
            onDayOpen: () => {},
        });
        await wall.setProps({ view: 'workweek' });
        const said = warn.mock.calls.map((call) => String(call[0]));
        for (const name of ['event-open', 'day-open', 'eventHref', 'editable', 'selectable'])
            expect(said.filter((line) => line.includes(`\`${name}\``))).toHaveLength(1);
        expect(wall.find('a, button, [tabindex]').exists()).toBe(false);
    });

    it('marks no today before mount, nor in the day header, unless now is given', async () => {
        const { renderToString } = await import('vue/server-renderer');
        const { createSSRApp } = await import('vue');
        const serve = (now?: string) =>
            renderToString(
                createSSRApp({
                    render: () =>
                        h(
                            CalendarView,
                            {
                                events,
                                view: 'week',
                                layout: 'wall',
                                date: '2026-12-10',
                                now,
                                timeZone: zone,
                                locale: 'en-GB',
                            },
                            {
                                'day-header': ({ today }: { today: boolean }) =>
                                    today ? 'Open late today' : null,
                            },
                        ),
                }),
            );
        const markup = await serve();
        expect(markup).toContain('data-slot="calendar-view-wall"');
        expect(markup).not.toContain('data-today');
        expect(markup).not.toContain('Open late today');
        const given = await serve(NOW);
        expect(given).toContain('data-today');
        expect(given).toContain('Open late today');
    });
});
