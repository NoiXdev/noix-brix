import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { createPortalTarget } from '../../portalTarget';
import CalendarView from './CalendarView.vue';
import type { CalendarEvent } from './calendarEvent';

const NOW = '2026-12-09T10:40:00Z';

const events: CalendarEvent[] = [
    { id: 'first', title: 'Stocktake', start: '2026-12-01T08:00:00Z' },
    { id: 'wheel', title: 'Wheel build', start: '2026-12-09T09:00:00Z' },
    { id: 'bleed', title: 'Brake bleed #1045', start: '2026-12-22T14:00:00Z' },
    { id: 'next', title: 'Spring tune-up', start: '2027-01-04T09:00:00Z' },
];

let wrapper: VueWrapper | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}) {
    wrapper = mount(CalendarView, {
        props: {
            events,
            now: NOW,
            timeZone: 'UTC',
            locale: 'en-GB',
            date: '2026-12-09',
            layout: 'full',
            ...props,
        },
        attachTo: document.body,
    });
    return wrapper;
}

const agendaDays = (w: VueWrapper) =>
    w.findAll('[data-slot="calendar-view-agenda-day"]').map((d) => d.attributes('data-day'));
const title = (w: VueWrapper) => w.get('[data-slot="calendar-view-title"]').text();

describe('CalendarView, the agenda over a month', () => {
    it('keeps the week by default', () => {
        const w = draw({ view: 'agenda' });
        expect(agendaDays(w)).toEqual(['2026-12-09']);
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'agenda', start: '2026-12-07', end: '2026-12-13', layout: 'full' },
        ]);
    });

    it("lists the month's days that have events, titled by the month", () => {
        const w = draw({ view: 'agenda', agendaRange: 'month' });
        expect(agendaDays(w)).toEqual(['2026-12-01', '2026-12-09', '2026-12-22']);
        expect(title(w)).toBe('December 2026');
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'agenda', start: '2026-12-01', end: '2026-12-31', layout: 'full' },
        ]);
    });

    it('moves a month at a time, with the month words', async () => {
        const w = draw({ view: 'agenda', agendaRange: 'month', weekNumbers: true });
        // A month has no one week to number.
        expect(w.get('[data-slot="calendar-view-toolbar"]').text()).not.toMatch(/Week \d/);
        const previous = w.get('[aria-label="Previous month"]');
        const next = w.get('[aria-label="Next month"]');
        await next.trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2027-01-09']);
        await previous.trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-11-09']);
    });

    it('says the month when it is empty', () => {
        const w = draw({ view: 'agenda', agendaRange: 'month', date: '2026-11-15' });
        expect(w.text()).toMatch(/There are no events between 1 November and 30 November\./);
    });

    it('keeps the week strip in the compact presentation', () => {
        const w = draw({ view: 'agenda', agendaRange: 'month', layout: 'compact' });
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'agenda', start: '2026-12-07', end: '2026-12-13', layout: 'compact' },
        ]);
    });
});

const crowded: CalendarEvent[] = [
    { id: 'm1', title: 'Service, Mara Linden', start: '2026-12-09T08:00:00Z' },
    { id: 'm2', title: 'Wheel build #1042', start: '2026-12-09T09:00:00Z' },
    { id: 'm3', title: 'Fitting, Ida Roth', start: '2026-12-09T10:00:00Z' },
    { id: 'm4', title: 'Pick-up #1042', start: '2026-12-09T16:00:00Z' },
];

describe('CalendarView, a press on a month day', () => {
    const cell = (w: VueWrapper, day: string) =>
        w.get(`[data-slot="calendar-view-day"][data-day="${day}"]`);

    it("calls day-open for a press on a cell's empty area, its number or its header", async () => {
        const w = mount(CalendarView, {
            props: {
                events: crowded,
                now: NOW,
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                layout: 'full',
                onDayOpen: () => {},
            },
            slots: {
                'day-header': ({ day }: { day: string }) =>
                    day === '2026-12-10' ? 'Parts day' : '',
            },
            attachTo: document.body,
        });
        wrapper = w;
        await cell(w, '2026-12-14').trigger('click');
        expect(w.emitted('day-open')).toEqual([['2026-12-14']]);
        await cell(w, '2026-12-15').get('[aria-hidden="true"]').trigger('click');
        expect(w.emitted('day-open')?.at(-1)).toEqual(['2026-12-15']);
        await cell(w, '2026-12-10').get('[data-slot="calendar-view-day-header"]').trigger('click');
        expect(w.emitted('day-open')?.at(-1)).toEqual(['2026-12-10']);
        // An outside day is a day as well.
        await cell(w, '2027-01-02').trigger('click');
        expect(w.emitted('day-open')?.at(-1)).toEqual(['2027-01-02']);
        expect(w.emitted('day-open')).toHaveLength(4);
    });

    it('keeps a press on an event and on "+n more" their own', async () => {
        const w = mount(CalendarView, {
            props: {
                events: crowded,
                now: NOW,
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                layout: 'full',
                onDayOpen: () => {},
            },
            global: { plugins: [createPortalTarget(null)] },
            attachTo: document.body,
        });
        wrapper = w;
        await cell(w, '2026-12-09').get('[data-event="m1"]').trigger('click');
        expect(w.emitted('event-open')).toHaveLength(1);
        await cell(w, '2026-12-09').get('[data-slot="calendar-view-more"]').trigger('click');
        await flushPromises();
        // Drawn in place, the panel sits inside the cell; a press on its rows opens the event.
        const panelRow = cell(w, '2026-12-09')
            .findAll('[data-slot="calendar-view-event"][data-event="m4"]')
            .at(-1)!;
        await panelRow.trigger('click');
        expect(w.emitted('event-open')).toHaveLength(2);
        expect(w.emitted('day-open')).toBeUndefined();
    });

    it('does nothing for a press with no listener', async () => {
        const w = draw({ events: crowded });
        await cell(w, '2026-12-14').trigger('click');
        expect(w.emitted('day-open')).toBeUndefined();
    });
});

describe('CalendarView, a span of days', () => {
    const columns = () =>
        [...document.querySelectorAll<HTMLElement>('[data-slot="calendar-view-day"]')].map(
            (column) => column.getAttribute('data-day'),
        );
    const press = async (w: VueWrapper, day: string, key: string, init: object = {}) => {
        await w
            .get(`[data-slot="calendar-view-day"][data-day="${day}"]`)
            .trigger('keydown', { key, ...init });
    };

    it('draws N columns of hours from the date, whatever the week start', () => {
        const w = draw({ view: 'days', days: 3, weekStart: 'sun' });
        expect(columns()).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
        const grid = document.querySelector<HTMLElement>('[data-slot="calendar-view-grid"]')!;
        expect(grid.style.getPropertyValue('--brix-calendar-days')).toBe('3');
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'days', start: '2026-12-09', end: '2026-12-11', layout: 'full' },
        ]);
        expect(w.get('[data-slot="calendar-view-title"]').text()).toMatch(
            /^9\s*–\s*11 December 2026$/,
        );
    });

    it('takes 3 days when none is given, and clamps the count to 1 to 14', async () => {
        const w = draw({ view: 'days' });
        expect(columns()).toHaveLength(3);
        await w.setProps({ days: 30 });
        expect(columns()).toHaveLength(14);
        await w.setProps({ days: 0 });
        expect(columns()).toEqual(['2026-12-09']);
        expect(w.find('[aria-label="Next day"]').exists()).toBe(true);
    });

    it('moves by its count, with the days words', async () => {
        const w = draw({ view: 'days', days: 3 });
        await w.get('[aria-label="Next days"]').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-12']);
        await w.get('[aria-label="Previous days"]').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-06']);
    });

    it('turns the span at its ends by its count, and keeps Home and End inside it', async () => {
        const w = draw({ view: 'days', days: 3 });
        await press(w, '2026-12-11', 'ArrowRight');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-12']);
        await press(w, '2026-12-09', 'ArrowLeft');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-06']);
        await press(w, '2026-12-10', 'PageDown');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-12']);
        const asked = w.emitted('update:date')!.length;
        await press(w, '2026-12-10', 'End');
        await press(w, '2026-12-10', 'Home');
        expect(w.emitted('update:date')).toHaveLength(asked);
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
