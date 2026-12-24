import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import CalendarView from './CalendarView.vue';
import {
    CALENDAR_BLOCK_NOTE,
    CALENDAR_BLOCK_TIME,
    monthWeekTracks,
    CALENDAR_ROW_DETAIL,
} from './calendarClasses';
import type { CalendarEvent, CalendarEventScope } from './calendarEvent';

const NOW = '2026-12-09T10:40:00Z';
const at = (day: string, time: string) => `2026-12-${day}T${time}:00Z`;

const events: CalendarEvent[] = [
    {
        id: 'bleed',
        title: 'Brake bleed #1045',
        detail: 'Bench 2',
        start: at('09', '09:00'),
        end: at('09', '10:00'),
    },
    { id: 'wheel', title: 'Wheel build', start: at('09', '11:00'), end: at('09', '12:00') },
    { id: 'fit', title: 'Fitting, Ida Roth', start: at('09', '13:00'), end: at('09', '14:00') },
    { id: 'pick', title: 'Pick-up #1042', start: at('09', '15:00') },
    { id: 'rack', title: 'Rack sale', start: '2026-12-10', allDay: true },
];

/** The note a job carries, which the slot draws on the third line. */
const NOTES: Record<string, string> = { bleed: 'Customer waits', wheel: 'Spokes on order' };

let wrapper: VueWrapper | undefined;
let scopes: CalendarEventScope[] = [];

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    scopes = [];
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, slot = true) {
    wrapper = mount(CalendarView, {
        props: { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09', ...props },
        slots: slot
            ? {
                  'event-content': (scope: CalendarEventScope) => {
                      scopes.push(scope);
                      return h(
                          'span',
                          scope.area === 'note'
                              ? (NOTES[String(scope.event.id)] ?? '')
                              : `Job: ${scope.event.title}`,
                      );
                  },
              }
            : {},
        attachTo: document.body,
    });
    return wrapper;
}

const eventOf = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-event"][data-event="${id}"]`)!;
const cell = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;

describe('eventLines 3', () => {
    it('draws a month row on three lanes: title, time and detail, and the note', () => {
        draw({ eventLines: 3 });
        const bleed = eventOf('bleed');
        expect(bleed.getAttribute('data-lines')).toBe('3');
        expect(bleed.style.gridRow).toBe('2 / span 3');
        expect(bleed.className).toContain('row-span-3');
        const lines = [...bleed.children].slice(1);
        expect(lines.map((line) => line.textContent)).toEqual([
            'Brake bleed #1045',
            '09:00–10:00 · Bench 2',
            'Customer waits',
        ]);
        expect(lines[0]!.className).toContain('font-medium');
        expect(lines[1]!.className).toBe(CALENDAR_ROW_DETAIL);
        expect(lines[2]!.className).toBe(CALENDAR_ROW_DETAIL);
        expect(scopes.some((scope) => scope.area === 'note' && scope.kind === 'timed')).toBe(true);
        // The title is the event's own: no timed row or block asks the content for it.
        expect(
            scopes.filter(
                (scope) =>
                    (scope.kind === 'timed' || scope.kind === 'block') && scope.area === undefined,
            ),
        ).toEqual([]);
    });

    it('grows the month cell to every row, with no "+n more"', () => {
        draw({ eventLines: 3 });
        // Every lane of the fullest day is an explicit track of the week row: a subgrid has none
        // of its own. Pick-up stands in lanes 11 to 13 (rows 10 to 12 under the head).
        const week = cell('2026-12-09').closest<HTMLElement>('[data-slot="calendar-view-week"]')!;
        expect(week.style.gridTemplateRows).toBe(monthWeekTracks(12));
        expect(cell('2026-12-09').className).toContain('row-span-full grid-rows-subgrid');
        expect(cell('2026-12-09').querySelector('[data-slot="calendar-view-more"]')).toBeNull();
        expect(eventOf('pick').style.gridRow).toBe('11 / span 3');
        expect(
            document.querySelector('[data-slot="calendar-view"]')!.getAttribute('data-lines'),
        ).toBe('3');
    });

    it('keeps a bar on one lane with its title from the slot', () => {
        draw({ eventLines: 3 });
        const rack = eventOf('rack');
        expect(rack.style.gridRow).toBe('2');
        expect(rack.hasAttribute('data-lines')).toBe(false);
        expect(rack.textContent).toBe('Job: Rack sale');
    });

    it('takes three lanes and leaves the third line out with no slot', () => {
        draw({ eventLines: 3 }, false);
        const bleed = eventOf('bleed');
        expect(bleed.style.gridRow).toBe('2 / span 3');
        expect([...bleed.children].slice(1).map((line) => line.textContent)).toEqual([
            'Brake bleed #1045',
            '09:00–10:00 · Bench 2',
        ]);
    });

    it('draws a block on the lines its height holds, the note in the tone ink', () => {
        const block = (id: string, minutes: number): CalendarEvent => ({
            id,
            title: id,
            detail: 'Bench 2',
            start: at('08', '09:00'),
            end: new Date(Date.parse(at('08', '09:00')) + minutes * 60_000).toISOString(),
        });
        NOTES.tall = 'Customer waits';
        NOTES.two = 'Customer waits';
        draw({
            view: 'week',
            eventLines: 3,
            date: '2026-12-08',
            events: [block('short', 48), block('two', 58), block('tall', 155)],
        });
        const texts = (id: string) => [...eventOf(id).children].map((line) => line.textContent);
        expect(texts('short')).toEqual(['short']);
        expect(texts('two')).toEqual(['two', '09:00–09:58 · Bench 2']);
        expect(texts('tall')).toEqual(['tall', '09:00–11:35 · Bench 2', 'Customer waits']);
        const tall = [...eventOf('tall').children];
        expect(tall[0]!.className).toContain('font-medium');
        expect(tall[0]!.className).not.toContain('font-bold');
        expect(tall[1]!.className).toBe(CALENDAR_BLOCK_TIME);
        expect(tall[2]!.className).toBe(CALENDAR_BLOCK_NOTE);
        expect(eventOf('tall').getAttribute('data-lines')).toBe('3');
        expect(scopes.filter((scope) => scope.area === undefined)).toEqual([]);
        delete NOTES.tall;
        delete NOTES.two;
    });

    it('leaves the agenda as on one line, the slot in the title', () => {
        draw({ view: 'agenda', eventLines: 3 });
        expect(eventOf('bleed').textContent).toContain('Job: Brake bleed #1045');
        expect(eventOf('bleed').textContent).not.toContain('Customer waits');
        expect(scopes.every((scope) => scope.area === undefined)).toBe(true);
    });

    it('keeps one and two lines as they were: the slot in the title, no area', () => {
        draw({ eventLines: 2 });
        expect(eventOf('bleed').textContent).toContain('Job: Brake bleed #1045');
        expect(scopes.every((scope) => scope.area === undefined)).toBe(true);
    });
});
