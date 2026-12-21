import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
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
