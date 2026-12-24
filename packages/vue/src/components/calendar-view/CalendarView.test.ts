import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import * as Vue from 'vue';
import { defineComponent, h, isReactive, nextTick, ref, shallowRef } from 'vue';
import { compileTemplate } from 'vue/compiler-sfc';
import { createLinkDoor } from '../../linkDoor';
import CalendarView from './CalendarView.vue';
import {
    CALENDAR_AGENDA_DOT,
    CALENDAR_BLOCK_TITLE,
    monthWeekTracks,
    CALENDAR_DOT,
    CALENDAR_EDGE,
    CALENDAR_LABEL,
    CALENDAR_RUN_ON_TITLE,
    blockLines,
    hoursHeadHeight,
    runOnBox,
    toneParts,
    type CalendarTone,
} from './calendarClasses';
import { colourToneClasses, type StateTone } from '../badge';
import { resetToneColourForTests } from '../../lib/toneColour';
import type { CalendarEvent, CalendarEventScope, CalendarViewName } from './calendarEvent';

const NOW = '2026-12-09T10:40:00Z';

const events: CalendarEvent[] = [
    {
        id: 'service',
        title: 'Service, Mara Linden',
        start: '2026-12-09T09:00:00Z',
        end: '2026-12-09T10:30:00Z',
        tone: 'success',
        status: 'Done',
    },
    {
        id: 'wheel',
        title: 'Wheel build',
        start: '2026-12-09T11:30:00Z',
        end: '2026-12-09T13:00:00Z',
        tone: 'info',
        status: 'On the bench',
    },
    {
        id: 'fitting',
        title: 'Fitting, Ida Roth',
        start: '2026-12-09T12:00:00Z',
        end: '2026-12-09T13:30:00Z',
    },
    { id: 'pick-up', title: 'Pick-up #1042', start: '2026-12-09T16:30:00Z' },
    { id: 'visit', title: 'Supplier visit', start: '2026-12-11', allDay: true, tone: 'info' },
    {
        id: 'bench',
        title: 'Bench 2 out of use',
        start: '2026-12-12',
        end: '2026-12-15',
        allDay: true,
        tone: 'warning',
    },
    {
        id: 'jan',
        title: 'Service, Jan Vogt',
        start: '2026-12-10T10:00:00Z',
        end: '2026-12-10T11:00:00Z',
    },
];

/**
 * A week's lane-sized lengths at the normal size: `var(--brix-calendar-lane, 20px)` takes its
 * fallback (and the day head, `var(--brix-calendar-head, 36px)`, its own), as it does with no touch size, and the `calc()` and `max()` around it are worked out,
 * so a figure can be held to the pixel value the component drew before the lane was a property.
 * The lengths are sums of products (`calc(40px + 2 * 20px)`) and a `max()` of such sums, nested
 * in a `calc()` or not; this reads exactly those, by hand, and fails on anything else.
 */
function atNormalLane(value: string): number {
    const source = value
        .replaceAll('var(--brix-calendar-lane, 20px)', '20px')
        .replaceAll('var(--brix-calendar-head, 36px)', '36px')
        .replaceAll('var(--brix-calendar-days, 7)', '7');
    const tokens = source.match(/calc\(|max\(|\d+(?:\.\d+)?(?:px)?|[+*(),]/g) ?? [];
    expect(tokens.join('')).toBe(source.replaceAll(' ', ''));
    let at = 0;
    const sum = (): number => {
        let total = product();
        while (tokens[at] === '+') {
            at += 1;
            total += product();
        }
        return total;
    };
    const product = (): number => {
        let total = term();
        while (tokens[at] === '*') {
            at += 1;
            total *= term();
        }
        return total;
    };
    const term = (): number => {
        const token = tokens[at++];
        if (token === 'calc(' || token === '(') {
            const inner = sum();
            expect(tokens[at++]).toBe(')');
            return inner;
        }
        if (token === 'max(') {
            const values = [sum()];
            while (tokens[at] === ',') {
                at += 1;
                values.push(sum());
            }
            expect(tokens[at++]).toBe(')');
            return Math.max(...values);
        }
        expect(token).toMatch(/^\d/);
        return Number.parseFloat(token!);
    };
    const result = sum();
    expect(at).toBe(tokens.length);
    return result;
}

let wrapper: VueWrapper | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    wrapper = mount(CalendarView, {
        props: { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    return wrapper;
}

const cell = (w: VueWrapper, day: string) =>
    w.get(`[data-slot="calendar-view-day"][data-day="${day}"]`);
const eventsOf = (w: VueWrapper, id: string) =>
    w.findAll(`[data-slot="calendar-view-event"][data-event="${id}"]`);
const key = async (w: VueWrapper, day: string, k: string, extra: Record<string, unknown> = {}) => {
    await cell(w, day).trigger('keydown', { key: k, ...extra });
    await nextTick();
    await nextTick();
};
const todayButton = (w: VueWrapper) => w.findAll('button').find((b) => b.text() === 'Today')!;
const active = (w: VueWrapper) =>
    w
        .findAll('[data-slot="calendar-view-day"]')
        .filter((c) => c.attributes('tabindex') === '0')
        .map((c) => c.attributes('data-day'));

describe('CalendarView', () => {
    it('draws a month with today ringed', () => {
        const w = draw();
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('month');
        expect(w.get('[data-slot="calendar-view-title"]').text()).toBe('December 2026');
        const today = cell(w, '2026-12-09');
        expect(today.attributes('data-today')).toBe('');
        expect(today.attributes('aria-current')).toBe('date');
        expect(today.get('span').classes()).toContain(
            'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]',
        );
        expect(cell(w, '2026-11-30').attributes('data-outside')).toBe('');
        expect(cell(w, '2026-12-10').attributes('aria-current')).toBeUndefined();
        expect(w.findAll('[data-slot="calendar-view-day"]')).toHaveLength(35);
        expect(w.find('[role="grid"]').exists()).toBe(true);
    });

    it('draws timed events as rows and spans as bars', () => {
        const w = draw();
        const jan = eventsOf(w, 'jan');
        expect(jan).toHaveLength(1);
        expect(jan[0]!.attributes('data-kind')).toBe('timed');
        expect(jan[0]!.text()).toContain('10:00');
        const bench = eventsOf(w, 'bench');
        expect(bench.map((b) => b.attributes('data-kind'))).toEqual(['bar', 'bar', 'bar', 'bar']);
        expect(bench.map((b) => b.attributes('data-tone'))).toEqual([
            'warning',
            'warning',
            'warning',
            'warning',
        ]);
        // The start edge on the first day, the title on the first piece of each week.
        expect(bench[0]!.classes()).toContain('border-s-(color:--brix-tone-edge)');
        expect(bench[2]!.classes()).not.toContain('border-s-(color:--brix-tone-edge)');
        expect(bench[0]!.text()).toBe('Bench 2 out of use');
        expect(bench[1]!.text()).toBe('');
        expect(bench[2]!.text()).toBe('Bench 2 out of use');
    });

    it('cuts a crowded day to "+2 more" and opens the rest', async () => {
        const w = draw();
        const more = cell(w, '2026-12-09').get('[data-slot="calendar-view-more"]');
        expect(more.text()).toBe('+2 more');
        expect(eventsOf(w, 'service')).toHaveLength(1);
        expect(eventsOf(w, 'fitting')).toHaveLength(0);
        (more.element as HTMLElement).focus();
        (more.element as HTMLElement).click();
        await flushPromises();
        const panel = document.body.querySelector('[data-slot="popover-panel"]');
        expect(panel).not.toBeNull();
        expect(
            [...panel!.querySelectorAll('[data-slot="calendar-view-event"]')].map((b) =>
                b.getAttribute('data-event'),
            ),
        ).toEqual(['service', 'wheel', 'fitting', 'pick-up']);
        panel!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        expect(document.body.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(document.activeElement).toBe(more.element);
    });

    it('walks days with the arrow keys', async () => {
        const w = draw();
        expect(active(w)).toEqual(['2026-12-09']);
        await key(w, '2026-12-09', 'ArrowRight');
        expect(active(w)).toEqual(['2026-12-10']);
        expect(document.activeElement).toBe(cell(w, '2026-12-10').element);
        await key(w, '2026-12-10', 'ArrowDown');
        expect(active(w)).toEqual(['2026-12-17']);
        await key(w, '2026-12-17', 'Home');
        expect(active(w)).toEqual(['2026-12-14']);
        await key(w, '2026-12-14', 'End');
        expect(active(w)).toEqual(['2026-12-20']);
        await key(w, '2026-12-20', 'ArrowUp');
        expect(active(w)).toEqual(['2026-12-13']);
        await key(w, '2026-12-13', 'ArrowLeft');
        expect(active(w)).toEqual(['2026-12-12']);
        await key(w, '2026-12-12', 'Home', { ctrlKey: true });
        expect(active(w)).toEqual(['2026-11-30']);
        await key(w, '2026-11-30', 'End', { ctrlKey: true });
        expect(active(w)).toEqual(['2027-01-03']);
    });

    it('follows the reading direction', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const w = draw();
            await key(w, '2026-12-09', 'ArrowLeft');
            expect(active(w)).toEqual(['2026-12-10']);
            await key(w, '2026-12-10', 'ArrowRight');
            expect(active(w)).toEqual(['2026-12-09']);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('asks for the next range on PageDown and on Next', async () => {
        const w = draw();
        await key(w, '2026-12-09', 'PageDown');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2027-01-09']);
        expect(w.emitted('range-change')?.at(0)).toEqual([
            { view: 'month', start: '2026-11-30', end: '2027-01-03', layout: 'full' },
        ]);
        await w.setProps({ date: '2027-01-09' });
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'month', start: '2026-12-28', end: '2027-01-31', layout: 'full' },
        ]);
        await w.get('[aria-label="Next month"]').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2027-02-09']);
        await w.get('[aria-label="Previous month"]').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-09']);
    });

    it('tabs from the active day into its events and out', () => {
        const w = draw();
        const tabbable = (id: string) => eventsOf(w, id).map((e) => e.attributes('tabindex'));
        expect(tabbable('service')).toEqual(['0']);
        expect(tabbable('wheel')).toEqual(['0']);
        expect(
            cell(w, '2026-12-09').get('[data-slot="calendar-view-more"]').attributes('tabindex'),
        ).toBe('0');
        expect(tabbable('jan')).toEqual(['-1']);
        expect(tabbable('bench')).toEqual(['-1', '-1', '-1', '-1']);
    });

    it('opens an event, and returns to its day on Escape', async () => {
        const w = draw();
        const row = eventsOf(w, 'wheel')[0]!;
        await row.trigger('click');
        expect(w.emitted('event-open')?.[0]?.[0]).toMatchObject({ id: 'wheel' });
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: 'Escape' });
        expect(document.activeElement).toBe(cell(w, '2026-12-09').element);
    });

    it('opens a day only with a listener', async () => {
        const w = draw();
        await key(w, '2026-12-09', 'Enter');
        expect(w.emitted('day-open')).toBeUndefined();
        w.unmount();
        const opened: string[] = [];
        const v = draw({ onDayOpen: (day: string) => opened.push(day) });
        await key(v, '2026-12-09', 'Enter');
        await key(v, '2026-12-09', 'Enter', { repeat: true });
        expect(opened).toEqual(['2026-12-09']);
    });

    it('names days and events', () => {
        const w = draw();
        expect(cell(w, '2026-12-09').attributes('aria-label')).toBe(
            'Wednesday 9 December, today, events: 4',
        );
        expect(cell(w, '2026-12-10').attributes('aria-label')).toBe(
            'Thursday 10 December, 1 event',
        );
        expect(cell(w, '2026-12-08').attributes('aria-label')).toBe('Tuesday 8 December');
        expect(eventsOf(w, 'wheel')[0]!.attributes('aria-label')).toBe(
            '11:30, Wheel build, On the bench',
        );
        expect(eventsOf(w, 'visit')[0]!.attributes('aria-label')).toBe('All day, Supplier visit');
    });

    it('writes a title as text, never as markup', () => {
        const w = draw({
            events: [{ id: 'x', title: '<b>bold</b>', start: '2026-12-10T09:00:00Z' }],
        });
        const row = eventsOf(w, 'x')[0]!;
        expect(row.find('b').exists()).toBe(false);
        expect(row.text()).toContain('<b>bold</b>');
    });

    it('draws week numbers', () => {
        const w = draw({ weekNumbers: true });
        expect(w.findAll('[data-slot="calendar-view-week-number"]').map((n) => n.text())).toEqual([
            '49',
            '50',
            '51',
            '52',
            '53',
        ]);
    });

    it('draws a week with overlaps side by side and the now line only this week', async () => {
        const w = draw({ view: 'week', hours: [8, 15] });
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('week');
        expect(w.findAll('[data-slot="calendar-view-day"]')).toHaveLength(7);
        const wheel = eventsOf(w, 'wheel')[0]!;
        const fitting = eventsOf(w, 'fitting')[0]!;
        expect(wheel.attributes('data-kind')).toBe('block');
        // 11:30 is 3.5 hours after 08:00, at 40px an hour.
        expect((wheel.element as HTMLElement).style.top).toBe('140px');
        expect((wheel.element as HTMLElement).style.width).toBe(
            (fitting.element as HTMLElement).style.width,
        );
        expect((wheel.element as HTMLElement).style.insetInlineStart).not.toBe(
            (fitting.element as HTMLElement).style.insetInlineStart,
        );
        expect(eventsOf(w, 'visit')[0]!.attributes('data-kind')).toBe('bar');
        const now = w.get('[data-slot="calendar-view-now"]');
        expect((now.element as HTMLElement).style.top).toBe('107px');
        expect(w.get('[data-slot="calendar-view-title"]').text()).toMatch(
            /7\s*–\s*13 December 2026/,
        );
        await w.setProps({ date: '2026-12-16' });
        expect(w.find('[data-slot="calendar-view-now"]').exists()).toBe(false);
        // Arrows up and down do nothing in a week.
        await key(w, '2026-12-14', 'ArrowDown');
        expect(active(w)).toEqual(['2026-12-14']);
    });

    it('draws the agenda with day headings and the status slot', () => {
        const w = draw(
            { view: 'agenda' },
            { 'event-status': ({ event }: { event: CalendarEvent }) => h('i', event.status ?? '') },
        );
        const days = w.findAll('[data-slot="calendar-view-agenda-day"]');
        expect(days.map((d) => d.get('h3').text())).toEqual([
            'Wednesday 9 DecemberToday',
            'Thursday 10 December',
            'Friday 11 December',
            'Saturday 12 December',
            'Sunday 13 December',
        ]);
        expect(w.find('[role="grid"]').exists()).toBe(false);
        const row = eventsOf(w, 'wheel')[0]!;
        expect(row.element.tagName).toBe('BUTTON');
        expect(row.text()).toContain('11:30–13:00');
        expect(row.get('i').text()).toBe('On the bench');
        expect(eventsOf(w, 'visit')[0]!.text()).toContain('All day');
    });

    it('says when the agenda range is empty', () => {
        const w = draw({ view: 'agenda', date: '2026-12-23', events: [] });
        expect(w.text()).toContain('Nothing planned');
        expect(w.text()).toMatch(/There are no events between 21 December and 27 December\./);
    });

    it('switches the view, controlled and uncontrolled', async () => {
        const w = mount(CalendarView, {
            props: { events, now: NOW, timeZone: 'UTC', locale: 'en-GB' },
            attachTo: document.body,
        });
        wrapper = w;
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('month');
        await w.get('[data-testid="calendar-view-switch-week"]').trigger('click');
        expect(w.emitted('update:view')?.at(-1)).toEqual(['week']);
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('week');
        await w.setProps({ view: 'agenda' });
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('agenda');
        await w.get('[data-testid="calendar-view-switch-month"]').trigger('click');
        expect(w.emitted('update:view')?.at(-1)).toEqual(['month']);
        // Controlled: the parent did not take the change.
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('agenda');
    });

    it('starts the week where the date fields do unless weekStart says otherwise', () => {
        // The date defaults' week start, as a date picker on the same page reads it: Monday.
        const us = draw({ locale: 'en-US' });
        expect(us.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Mon');
        us.unmount();
        const local = draw({ locale: 'en-US', weekStart: 'locale' });
        expect(local.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Sun');
        local.unmount();
        const mon = draw({ locale: 'en-US', weekStart: 'mon' });
        expect(mon.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Mon');
        mon.unmount();
        const sun = draw({ weekStart: 'sun' });
        expect(sun.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Sun');
    });

    it('reads the language from the document when it is given none', async () => {
        document.documentElement.lang = 'de';
        try {
            const w = draw({ locale: undefined });
            // Read once the calendar has mounted, in the update after it.
            await nextTick();
            expect(w.get('[data-slot="calendar-view-title"]').text()).toBe('Dezember 2026');
        } finally {
            document.documentElement.lang = '';
        }
    });

    it('draws instants in the given time zone', () => {
        const late = [{ id: 'late', title: 'Late drop-off', start: '2026-12-09T23:30:00Z' }];
        const utc = draw({ events: late });
        expect(cell(utc, '2026-12-09').findAll('[data-event="late"]')).toHaveLength(1);
        utc.unmount();
        const berlin = draw({ events: late, timeZone: 'Europe/Berlin' });
        expect(cell(berlin, '2026-12-10').findAll('[data-event="late"]')).toHaveLength(1);
        expect(cell(berlin, '2026-12-10').text()).toContain('00:30');
    });

    it('announces the range title on change, and again when it repeats', async () => {
        const w = draw();
        const status = () => w.get('[data-slot="calendar-view-status"]');
        expect(status().attributes('role')).toBe('status');
        expect(status().text()).toBe('');
        await w.get('[aria-label="Next month"]').trigger('click');
        await w.setProps({ date: '2027-01-09' });
        expect(status().text()).toBe('January 2027');
        await todayButton(w).trigger('click');
        await w.setProps({ date: '2026-12-09' });
        const first = status().text();
        expect(first.replace('\u200B', '')).toBe('December 2026');
        await todayButton(w).trigger('click');
        await nextTick();
        expect(status().text()).not.toBe(first);
        expect(status().text().replace('\u200B', '')).toBe('December 2026');
    });

    it('keeps the ring inset inside the grid, and every button is a plain button', () => {
        const w = draw();
        expect(cell(w, '2026-12-09').classes()).toContain('focus-visible:ring-inset');
        expect(eventsOf(w, 'wheel')[0]!.classes()).toContain('focus-visible:ring-inset');
        for (const button of w.findAll('button')) expect(button.attributes('type')).toBe('button');
    });

    it('does not draw an unchanged event again when one changes', async () => {
        const many: CalendarEvent[] = Array.from({ length: 2000 }, (_, i) => ({
            id: `e${i}`,
            title: `Job ${i}`,
            start: Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9)),
        }));
        let updates = 0;
        wrapper = mount(CalendarView, {
            props: { events: many, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' },
            attachTo: document.body,
            global: {
                mixins: [
                    {
                        updated(this: { $options: { __name?: string } }) {
                            if (this.$options.__name === 'CalendarEventButton') updates += 1;
                        },
                    },
                ],
            },
        });
        const drawn = wrapper.findAll('[data-slot="calendar-view-event"]');
        const changed = drawn[0]!.attributes('data-event')!;
        const kept = drawn[1]!;
        const at = many.findIndex((e) => e.id === changed);
        const next = many.slice();
        next[at] = { ...many[at]!, title: 'Moved job' };
        await wrapper.setProps({ events: next });
        expect(wrapper.get(`[data-event="${changed}"]`).text()).toContain('Moved job');
        expect(wrapper.get(`[data-event="${kept.attributes('data-event')}"]`).element).toBe(
            kept.element,
        );
        // The changed one is drawn again, and only it: the counter is seen to count.
        expect(updates).toBe(1);
    });

    it('moves today on with the clock when it is given no now, and stops it on unmount', async () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(new Date('2026-12-09T23:59:30Z'));
            const w = mount(CalendarView, {
                props: { events: [], timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' },
                attachTo: document.body,
            });
            expect(w.get('[data-today]').attributes('data-day')).toBe('2026-12-09');
            expect(vi.getTimerCount()).toBe(1);
            await vi.advanceTimersByTimeAsync(60_000);
            expect(w.get('[data-today]').attributes('data-day')).toBe('2026-12-10');
            w.unmount();
            expect(vi.getTimerCount()).toBe(0);
            // With `now` given there is no clock to read.
            const fixed = mount(CalendarView, {
                props: { events: [], now: NOW, timeZone: 'UTC', locale: 'en-GB' },
                attachTo: document.body,
            });
            expect(vi.getTimerCount()).toBe(0);
            fixed.unmount();
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('CalendarView, after the review', () => {
    afterEach(() => vi.restoreAllMocks());

    it('puts the now line at the clock when the view, the zone or now changes', async () => {
        vi.useFakeTimers();
        try {
            vi.setSystemTime(new Date('2026-12-09T09:00:00Z'));
            const w = mount(CalendarView, {
                props: {
                    events: [],
                    view: 'month',
                    timeZone: 'UTC',
                    locale: 'en-GB',
                    date: '2026-12-09',
                },
                attachTo: document.body,
            });
            const line = () =>
                (w.get('[data-slot="calendar-view-now"]').element as HTMLElement).style.top;
            await vi.advanceTimersByTimeAsync(6 * 60 * 60_000);
            await w.setProps({ view: 'week' });
            expect(line()).toBe('600px');
            await w.setProps({ view: 'agenda' });
            await vi.advanceTimersByTimeAsync(60 * 60_000 + 30_000);
            await w.setProps({ view: 'week' });
            expect(line()).toBe('640px');
            await w.setProps({ view: 'month' });
            await vi.advanceTimersByTimeAsync(30 * 60_000);
            await w.setProps({ view: 'week', timeZone: 'Europe/Berlin' });
            expect(line()).toBe('700px');
            await w.setProps({ timeZone: 'UTC', now: NOW });
            expect(line()).toBe('427px');
            await vi.advanceTimersByTimeAsync(30 * 60_000);
            await w.setProps({ now: undefined });
            expect(line()).toBe('680px');
            w.unmount();
        } finally {
            vi.useRealTimers();
        }
    });

    it('draws today for a date it cannot read, and says so once in development', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const date of ['09.12.2026', 'garbage']) {
            const w = draw({ date });
            expect(w.get('[data-slot="calendar-view-title"]').text()).toBe('December 2026');
            expect(w.findAll('[data-slot="calendar-view-day"]')).toHaveLength(35);
            await w.setProps({ events: events.slice() });
            w.unmount();
        }
        expect(warn).toHaveBeenCalledTimes(2);
        expect(String(warn.mock.calls[0]![0])).toContain('09.12.2026');
        const w = draw({ date: '2026-12-09T10:00:00Z', timeZone: 'Mars/Olympus' });
        expect(w.get('[data-slot="calendar-view-title"]').text()).toBe('December 2026');
        expect(warn).toHaveBeenCalledTimes(3);
        expect(String(warn.mock.calls[2]![0])).toContain('Mars/Olympus');
    });

    it('needs a new events array: an array changed in place is drawn by no view', async () => {
        const list = ref<CalendarEvent[]>([events[0]!]);
        const added: CalendarEvent = {
            id: 'added',
            title: 'Added job',
            start: '2026-12-10T08:00:00Z',
        };
        for (const view of ['month', 'week', 'agenda'] as const) {
            list.value = [events[0]!];
            const Host = defineComponent(
                () => () =>
                    h(CalendarView, {
                        events: list.value,
                        view,
                        now: NOW,
                        timeZone: 'UTC',
                        locale: 'en-GB',
                        date: '2026-12-09',
                    }),
            );
            const w = mount(Host, { attachTo: document.body });
            list.value.push(added);
            await nextTick();
            expect(w.findAll('[data-event="added"]'), view).toHaveLength(0);
            list.value = [...list.value];
            await nextTick();
            expect(w.findAll('[data-event="added"]'), view).toHaveLength(1);
            w.unmount();
        }
    });

    it("opens with the caller's own event object, and does not redraw one changed in place", async () => {
        const list = ref<CalendarEvent[]>(events.map((e) => ({ ...e })));
        for (const view of ['month', 'week', 'agenda'] as const) {
            const opened: CalendarEvent[] = [];
            const Host = defineComponent(
                () => () =>
                    h(CalendarView, {
                        events: list.value,
                        view,
                        now: NOW,
                        timeZone: 'UTC',
                        locale: 'en-GB',
                        date: '2026-12-09',
                        onEventOpen: (e: CalendarEvent) => opened.push(e),
                    }),
            );
            const w = mount(Host, { attachTo: document.body });
            await w.get('[data-event="service"]').trigger('click');
            expect(opened[0], view).toBe(list.value[0]);
            expect(isReactive(opened[0]), view).toBe(true);
            // Changed in place, the event is not drawn again: layout does not follow it.
            list.value[0]!.title = 'Renamed';
            await nextTick();
            expect(w.get('[data-event="service"]').attributes('aria-label'), view).not.toContain(
                'Renamed',
            );
            list.value[0]!.title = events[0]!.title;
            w.unmount();
        }
    });

    it('keeps one tab stop when the parent does not move a controlled date', async () => {
        const w = draw();
        await key(w, '2026-12-31', 'PageDown');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2027-01-31']);
        expect(active(w)).toHaveLength(1);
    });

    it('announces only the range the parent draws, however late it answers', async () => {
        const said: string[] = [];
        const date = ref('2026-12-09');
        const Host = defineComponent(
            () => () =>
                h(CalendarView, {
                    events,
                    now: NOW,
                    timeZone: 'UTC',
                    locale: 'en-GB',
                    date: date.value,
                    'onUpdate:date': (next: string) => setTimeout(() => (date.value = next), 0),
                }),
        );
        const w = mount(Host, { attachTo: document.body });
        const status = () => w.get('[data-slot="calendar-view-status"]').text();
        await w.get('[aria-label="Next month"]').trigger('click');
        said.push(status());
        await new Promise((done) => setTimeout(done, 5));
        await nextTick();
        said.push(status());
        w.unmount();
        expect(said.filter((s) => s !== '')).toEqual(['January 2027']);
    });

    it('leaves Home and End with Alt or Meta to the browser, Ctrl with them too', async () => {
        const w = draw();
        const modifiers: Record<string, boolean>[] = [
            { altKey: true },
            { metaKey: true },
            { ctrlKey: true, altKey: true },
            { ctrlKey: true, metaKey: true },
        ];
        for (const mods of modifiers) {
            for (const k of ['Home', 'End']) {
                const event = new KeyboardEvent('keydown', {
                    key: k,
                    ...mods,
                    bubbles: true,
                    cancelable: true,
                });
                cell(w, '2026-12-09').element.dispatchEvent(event);
                await nextTick();
                expect(event.defaultPrevented, `${k} ${Object.keys(mods).join('+')}`).toBe(false);
                expect(active(w)).toEqual(['2026-12-09']);
            }
        }
    });

    it('leaves an arrow with Alt, Ctrl or Meta to the browser, and Up and Down in a week', async () => {
        const w = draw();
        for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowLeft',
                [mod]: true,
                bubbles: true,
                cancelable: true,
            });
            cell(w, '2026-12-09').element.dispatchEvent(event);
            await nextTick();
            expect(event.defaultPrevented, mod).toBe(false);
            expect(active(w)).toEqual(['2026-12-09']);
        }
        await w.setProps({ view: 'week' });
        const down = new KeyboardEvent('keydown', {
            key: 'ArrowDown',
            bubbles: true,
            cancelable: true,
        });
        cell(w, '2026-12-09').element.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(false);
    });

    it('makes the day of a focused event the active day', async () => {
        const w = draw();
        (eventsOf(w, 'jan')[0]!.element as HTMLElement).focus();
        await nextTick();
        expect(active(w)).toEqual(['2026-12-10']);
        expect(eventsOf(w, 'jan')[0]!.attributes('tabindex')).toBe('0');
    });

    it('names a span by its days, a later piece as continued, "+n more" by its day', () => {
        const w = draw({ weekNumbers: true });
        const bench = eventsOf(w, 'bench');
        expect(bench[0]!.attributes('aria-label')).toBe(
            'All day, Bench 2 out of use, 12 December to 15 December',
        );
        expect(bench[1]!.attributes('aria-label')).toBe(
            'All day, Bench 2 out of use, 12 December to 15 December, continued',
        );
        expect(
            cell(w, '2026-12-09').get('[data-slot="calendar-view-more"]').attributes('aria-label'),
        ).toBe('2 more on Wednesday 9 December');
        expect(
            w.findAll('[data-slot="calendar-view-week-number"]')[1]!.attributes('aria-label'),
        ).toBe('Week 50');
    });

    it('draws a bar title across the pieces it joins, later pieces carrying no text', () => {
        const w = draw();
        const bench = eventsOf(w, 'bench');
        const label = bench[0]!.get('span').element as HTMLElement;
        expect(label.style.width).toBe('calc(200% + 13px)');
        expect(bench[1]!.text()).toBe('');
        expect(bench[1]!.classes()).toContain('static');
        expect(bench[0]!.classes()).not.toContain('static');
        expect(bench[0]!.classes()).toContain('ps-[3px]');
    });

    it('runs a bar title over its pieces in the week, in a layer above every column head', () => {
        const w = draw({ view: 'week' });
        const bench = eventsOf(w, 'bench');
        expect(bench).toHaveLength(2);
        // The pieces carry no title of their own; a layer after the seven columns draws it.
        expect(bench[0]!.text()).toBe('');
        expect(bench[1]!.text()).toBe('');
        const layer = w.get('[data-slot="calendar-view-grid"] > [aria-hidden="true"]');
        expect(layer.classes()).toEqual(
            expect.arrayContaining(['pointer-events-none', 'sticky', 'top-0', 'z-10', 'h-0']),
        );
        const columns = w.findAll('[data-slot="calendar-view-day"]');
        expect(
            columns.every(
                (c) =>
                    c.element.compareDocumentPosition(layer.element) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ),
        ).toBe(true);
        expect((columns[6]!.element as HTMLElement).style.gridColumn).toBe('7');
        const title = layer.get('span');
        expect(title.text()).toBe('Bench 2 out of use');
        expect(title.classes()).toContain('truncate');
        const style = (title.element as HTMLElement).style;
        // Five columns in, two wide (jsdom folds the sum: 5/7 and 2/7 of the grid).
        // Seven columns unless the grid writes `--brix-calendar-days`: 5/7 and 2/7 of the layer.
        expect(style.insetInlineStart).toBe('calc(5 * 100% / var(--brix-calendar-days, 7) + 11px)');
        expect(style.width).toBe('calc(2 * 100% / var(--brix-calendar-days, 7) - 21px)');
        // Lane 0: 40px at the normal lane, and the lane a property the touch size can set.
        expect(style.top).toContain('var(--brix-calendar-lane, 20px)');
        expect(atNormalLane(style.top)).toBe(40);
        // A one-day bar keeps its title in its own piece.
        expect(eventsOf(w, 'visit')[0]!.text()).toBe('Supplier visit');
    });

    it('lets a press on a later piece reach that piece, in the month and in the week', async () => {
        for (const view of ['month', 'week']) {
            const opened: unknown[] = [];
            const w = draw({ view, onEventOpen: (e: unknown) => opened.push(e) });
            const bench = eventsOf(w, 'bench');
            // The title box runs over the later piece and takes no pointer events.
            for (const span of w.findAll('[data-kind="bar"] span')) {
                expect(span.classes()).toContain('pointer-events-none');
            }
            const later = bench[1]!.element as HTMLElement;
            let target: EventTarget | null = null;
            later.addEventListener('click', (e) => (target = e.target), { once: true });
            later.focus();
            later.click();
            await nextTick();
            expect(target).toBe(later);
            expect(opened).toHaveLength(1);
            expect(
                w
                    .findAll('[data-slot="calendar-view-day"][tabindex="0"]')[0]!
                    .attributes('data-day'),
            ).toBe('2026-12-13');
            w.unmount();
            wrapper = undefined;
        }
    });

    it('splits a short night job at midnight in the week, named by its real times', () => {
        const night: CalendarEvent = {
            id: 'night',
            title: 'Night job',
            start: '2026-12-09T22:30:00Z',
            end: '2026-12-09T23:15:00Z',
        };
        const w = draw({ view: 'week', events: [night], timeZone: 'Europe/Berlin' });
        const pieces = eventsOf(w, 'night');
        expect(pieces.map((p) => p.attributes('data-kind'))).toEqual(['block', 'block']);
        expect(pieces.map((p) => p.attributes('aria-label'))).toEqual([
            '23:30–00:15, Night job',
            '23:30–00:15, Night job, continued',
        ]);
        expect(pieces[1]!.classes()).not.toContain('border-s-(color:--brix-tone-edge)');
        w.unmount();
        const month = draw({ events: [night], timeZone: 'Europe/Berlin' });
        expect(eventsOf(month, 'night')).toHaveLength(1);
        expect(eventsOf(month, 'night')[0]!.attributes('data-kind')).toBe('timed');
    });

    it('keeps a block outside the hours inside the hour box', () => {
        const w = draw({
            view: 'week',
            hours: [8, 15],
            events: [
                { id: 'early', title: 'Early', start: '2026-12-09T06:00:00Z' },
                { id: 'late', title: 'Late', start: '2026-12-09T18:00:00Z' },
            ],
        });
        const top = (id: string) =>
            parseInt((eventsOf(w, id)[0]!.element as HTMLElement).style.top);
        const height = (id: string) =>
            parseInt((eventsOf(w, id)[0]!.element as HTMLElement).style.height);
        expect(top('early')).toBe(0);
        expect(top('late') + height('late')).toBeLessThanOrEqual(7 * 40);
    });

    it('does not shift the first hour under the head', () => {
        const w = draw({ view: 'week', hours: [8, 10] });
        const hours = w.findAll('[aria-hidden="true"] > div').slice(1);
        expect(hours[0]!.classes()).toContain('translate-y-0');
        expect(hours[1]!.classes()).not.toContain('translate-y-0');
    });

    it('writes the Gregorian month and the day numbers in the language', () => {
        const digits = new Intl.NumberFormat('fa-IR', { useGrouping: false });
        const w = draw({ locale: 'fa-IR' });
        expect(w.get('[data-slot="calendar-view-title"]').text()).toContain(digits.format(2026));
        expect(cell(w, '2026-12-09').get('span').text()).toBe(digits.format(9));
    });

    it('draws the bare day number in CJK languages, and keeps the full date in the name', () => {
        for (const locale of ['ja-JP', 'zh-CN', 'ko-KR']) {
            const w = draw({ locale });
            expect(cell(w, '2026-12-09').get('span').text()).toBe('9');
            expect(cell(w, '2026-12-31').get('span').text()).toBe('31');
            const full = new Intl.DateTimeFormat(locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                calendar: 'gregory',
                timeZone: 'UTC',
            }).format(Date.UTC(2026, 11, 9));
            expect(cell(w, '2026-12-09').attributes('aria-label')).toContain(full);
            w.unmount();
            wrapper = undefined;
        }
    });

    it('draws no status holder when the slot is not given', () => {
        const w = draw({ view: 'agenda' });
        expect(eventsOf(w, 'wheel')[0]!.findAll('span')).toHaveLength(3);
    });

    describe('CalendarView week geometry at the normal lane', () => {
        // Fails if: the all-day row, its lanes, the hour column's head or a run-on title's top moves
        // by a pixel at the normal size now that the lane is `--brix-calendar-lane`.
        it('draws the all-day row, its lanes and the hour head as it did, lane by lane', async () => {
            const allDay = (n: number) =>
                Array.from({ length: n }, (_, i) => ({
                    id: `long-${i}`,
                    title: `Bench ${i + 1} out of use`,
                    start: '2026-12-07',
                    end: '2026-12-10',
                    allDay: true,
                }));
            for (const lanes of [0, 1, 2, 3]) {
                const w = draw({ view: 'week', events: allDay(lanes) });
                await flushPromises();
                const row = w.get('[data-slot="calendar-view-day"]').element.firstElementChild!
                    .lastElementChild as HTMLElement;
                const before = Math.max(26, lanes * 20 + 6);
                expect(row.style.height).toContain('var(--brix-calendar-lane, 20px)');
                expect(atNormalLane(row.style.height)).toBe(before);
                expect(row.style.gridTemplateRows).toBe(
                    `repeat(${Math.max(1, lanes)}, var(--brix-calendar-lane, 20px))`,
                );
                const head = (w.element as HTMLElement).querySelector<HTMLElement>(
                    '[aria-hidden="true"] > div',
                )!;
                expect(atNormalLane(head.style.height)).toBe(36 + before);
                const titles = w.findAll('[data-slot="calendar-view-run-on"]');
                expect(titles).toHaveLength(lanes);
                for (const [lane, title] of titles.entries())
                    expect(atNormalLane((title.element as HTMLElement).style.top)).toBe(
                        40 + 20 * lane,
                    );
                w.unmount();
                wrapper = undefined;
            }
        });
    });
});

describe('CalendarView, every event of a day', () => {
    const rack: CalendarEvent = {
        id: 'rack',
        title: 'Rack rebuild',
        start: '2026-12-09',
        end: '2026-12-10',
        allDay: true,
    };

    it('lists every event of a crowded day with showAllEvents, and draws no "+n more"', () => {
        const w = draw({ showAllEvents: true });
        const day = cell(w, '2026-12-09');
        expect(
            day.findAll('[data-slot="calendar-view-event"]').map((e) => e.attributes('data-event')),
        ).toEqual(['service', 'wheel', 'fitting', 'pick-up']);
        expect(w.find('[data-slot="calendar-view-more"]').exists()).toBe(false);
        // The week row holds a lane for every row of its fullest day, as its own tracks.
        const row = day.element.closest<HTMLElement>('[data-slot="calendar-view-week"]')!;
        expect(row.style.gridTemplateRows).toBe(monthWeekTracks(4));
    });

    it('walks every event of the active day with Tab when all are shown', () => {
        const w = draw({ showAllEvents: true });
        for (const id of ['service', 'wheel', 'fitting', 'pick-up'])
            expect(eventsOf(w, id).map((e) => e.attributes('tabindex'))).toEqual(['0']);
        expect(eventsOf(w, 'jan').map((e) => e.attributes('tabindex'))).toEqual(['-1']);
    });

    it("keeps a bar's pieces in one row across days when all are shown", () => {
        const w = draw({ showAllEvents: true, events: [...events, rack] });
        const pieces = eventsOf(w, 'rack');
        expect(pieces).toHaveLength(2);
        const rows = pieces.map((p) => (p.element as HTMLElement).style.gridRow);
        expect(rows[0]).not.toBe('');
        expect(rows[1]).toBe(rows[0]);
        expect(cell(w, '2026-12-09').findAll('[data-slot="calendar-view-event"]')).toHaveLength(5);
    });

    it('keeps a bar in lane 3 in one row past the explicit rows, which three rows do not', () => {
        // Three bars hold lanes 0 to 2 on the 8th and 9th; the stand bar starts on the 9th, so it
        // takes lane 3, and on the 10th it is alone.
        const stacked: CalendarEvent[] = [
            ...['frame', 'fork', 'wheel'].map((id) => ({
                id,
                title: id,
                start: '2026-12-08',
                end: '2026-12-09',
                allDay: true,
            })),
            { id: 'stand', title: 'Stand', start: '2026-12-09', end: '2026-12-10', allDay: true },
        ];
        const rowsOf = (w: VueWrapper) =>
            eventsOf(w, 'stand').map((p) => (p.element as HTMLElement).style.gridRow);
        const all = draw({ showAllEvents: true, events: stacked });
        const rows = rowsOf(all);
        expect(rows).toHaveLength(2);
        expect(rows[1]).toBe(rows[0]);
        // The day number is row 1 and three rows follow; lane 3 is a fourth lane the week row
        // holds as an explicit track, so both pieces stand in it.
        expect(rows[0]).toBe('5');
        const week = eventsOf(all, 'stand')[0]!.element.closest<HTMLElement>(
            '[data-slot="calendar-view-week"]',
        )!;
        expect(week.style.gridTemplateRows).toBe(monthWeekTracks(4));
        all.unmount();
        const folded = rowsOf(draw({ events: stacked }));
        expect(folded).toHaveLength(1);
        expect(folded[0]).not.toBe(rows[0]);
    });

    it('draws the fold exactly as before without showAllEvents', () => {
        const w = draw();
        const day = cell(w, '2026-12-09');
        expect(day.find('[data-slot="calendar-view-more"]').exists()).toBe(true);
        const row = day.element.closest<HTMLElement>('[data-slot="calendar-view-week"]')!;
        expect(row.style.gridTemplateRows).toBe('');
    });
});

describe('CalendarView, event content', () => {
    const content = {
        'event-content': ({ kind, event, day }: CalendarEventScope) =>
            `${kind}:${event.title}:${day}`,
    };
    /** The element of a row that holds its title: the one whose class is the label's alone. */
    const labelOf = (row: { element: Element }) =>
        [...row.element.children].find((c) => c.className === CALENDAR_LABEL)!;

    it('draws event-content in place of the title in the month, with its scope', () => {
        const w = draw({}, content);
        const wheel = eventsOf(w, 'wheel')[0]!;
        expect(labelOf(wheel).textContent).toBe('timed:Wheel build:2026-12-09');
        const [dot, time] = [...wheel.element.children];
        expect(dot!.className).toContain(CALENDAR_DOT);
        expect(time!.textContent).toBe('11:30');
        const bench = eventsOf(w, 'bench');
        expect(bench[0]!.text()).toBe('bar:Bench 2 out of use:2026-12-12');
        expect(bench[1]!.text()).toBe('');
        expect(bench[2]!.text()).toBe('bar:Bench 2 out of use:2026-12-14');
    });

    it("draws event-content in the week's blocks and run-on titles, and nowhere on a titleless piece", () => {
        const w = draw({ view: 'week' }, content);
        const block = eventsOf(w, 'wheel')[0]!;
        expect(block.element.querySelector(`[class="${CALENDAR_BLOCK_TITLE}"]`)!.textContent).toBe(
            'block:Wheel build:2026-12-09',
        );
        expect(w.get('[data-slot="calendar-view-run-on"]').text()).toBe(
            'bar:Bench 2 out of use:2026-12-12',
        );
        expect(eventsOf(w, 'bench').map((b) => b.text())).toEqual(['', '']);
        expect(eventsOf(w, 'visit')[0]!.text()).toBe('bar:Supplier visit:2026-12-11');
    });

    it('draws event-content in the agenda row and in the "+n more" list', async () => {
        const w = draw(
            { view: 'agenda' },
            {
                ...content,
                'event-status': ({ event }: { event: CalendarEvent }) => h('i', event.status ?? ''),
            },
        );
        const row = eventsOf(w, 'wheel')[0]!;
        const label = labelOf(row);
        expect(label.textContent).toBe('agenda:Wheel build:2026-12-09');
        expect(label.nextElementSibling!.querySelector('i')!.textContent).toBe('On the bench');
        w.unmount();
        const m = draw({}, content);
        (m.get('[data-slot="calendar-view-more"]').element as HTMLElement).click();
        await flushPromises();
        const rows = [
            ...document.body.querySelectorAll(
                '[data-slot="popover-panel"] [data-slot="calendar-view-event"]',
            ),
        ];
        expect(rows.map((r) => labelOf({ element: r }).textContent)).toEqual([
            'timed:Service, Mara Linden:2026-12-09',
            'timed:Wheel build:2026-12-09',
            'timed:Fitting, Ida Roth:2026-12-09',
            'timed:Pick-up #1042:2026-12-09',
        ]);
    });

    it("keeps the built name and the title's classes with event-content", () => {
        for (const view of ['month', 'week', 'agenda']) {
            const plain = draw({ view });
            const names = plain
                .findAll('[data-slot="calendar-view-event"]')
                .map((e) => [e.attributes('aria-label'), e.classes(), labelOf(e)?.className]);
            plain.unmount();
            const given = draw({ view }, content);
            expect(
                given
                    .findAll('[data-slot="calendar-view-event"]')
                    .map((e) => [e.attributes('aria-label'), e.classes(), labelOf(e)?.className]),
            ).toEqual(names);
            given.unmount();
            wrapper = undefined;
        }
    });

    it('writes the title as before with no event-content', () => {
        const w = draw({
            events: [{ id: 'x', title: '<b>bold</b>', start: '2026-12-10T09:00:00Z' }],
        });
        const row = eventsOf(w, 'x')[0]!;
        expect(labelOf(row).textContent).toBe('<b>bold</b>');
        expect(row.find('b').exists()).toBe(false);
    });

    it("draws event-content again when the caller's state it reads changes", async () => {
        const suffix = ref('');
        const Host = defineComponent({
            setup: () => () =>
                h(
                    CalendarView,
                    { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' },
                    {
                        'event-content': ({ event }: CalendarEventScope) =>
                            `${event.title}${suffix.value}`,
                    },
                ),
        });
        wrapper = mount(Host, { attachTo: document.body });
        expect(labelOf(eventsOf(wrapper, 'jan')[0]!).textContent).toBe('Service, Jan Vogt');
        suffix.value = ' · bench 2';
        await nextTick();
        expect(labelOf(eventsOf(wrapper, 'jan')[0]!).textContent).toBe(
            'Service, Jan Vogt · bench 2',
        );
    });

    it('draws every event again when the slot function is replaced', async () => {
        const prefix = ref('');
        const shut = ref(false);
        const Host = defineComponent({
            setup: () => () => {
                // A render function's closure over a value read here: a new slot function each time.
                const p = prefix.value;
                return h(
                    CalendarView,
                    { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' },
                    shut.value
                        ? { 'event-content': ({ event }: CalendarEventScope) => `[${event.title}]` }
                        : {
                              'event-content': ({ event }: CalendarEventScope) =>
                                  `${p}${event.title}`,
                          },
                );
            },
        });
        wrapper = mount(Host, { attachTo: document.body });
        const jan = () => labelOf(eventsOf(wrapper!, 'jan')[0]!).textContent;
        expect(jan()).toBe('Service, Jan Vogt');
        prefix.value = 'Bench 2: ';
        await nextTick();
        expect(jan()).toBe('Bench 2: Service, Jan Vogt');
        shut.value = true;
        await nextTick();
        expect(jan()).toBe('[Service, Jan Vogt]');
        expect(eventsOf(wrapper, 'bench')[0]!.text()).toBe('[Bench 2 out of use]');
    });

    it("does not draw an unchanged event's content again under a compiled template", async () => {
        // A template compiled as an application's would be: its slot is stable, so the calendar
        // keeps one function and only the changed event draws its content again.
        const { code } = compileTemplate({
            source: `<CalendarView :events="list" :now="now" time-zone="UTC" locale="en-GB"
                date="2026-12-09"><template #event-content="{ event }">{{ draw(event) }}</template>
                </CalendarView>`,
            id: 'calendar-compiled',
            filename: 'CalendarCompiled.vue',
            compilerOptions: { mode: 'function' },
        });
        const render = new Function('Vue', code)(Vue) as () => unknown;
        const many: CalendarEvent[] = Array.from({ length: 120 }, (_, i) => ({
            id: `e${i}`,
            title: `Job ${i}`,
            start: Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9)),
        }));
        const list = shallowRef(many);
        let drawn = 0;
        const Host = defineComponent({
            components: { CalendarView },
            setup: () => ({
                list,
                now: NOW,
                draw: (event: CalendarEvent) => {
                    drawn += 1;
                    return `#${event.title}`;
                },
            }),
            render,
        });
        wrapper = mount(Host, { attachTo: document.body });
        const changed = wrapper
            .findAll('[data-slot="calendar-view-event"]')[0]!
            .attributes('data-event')!;
        const at = many.findIndex((e) => e.id === changed);
        drawn = 0;
        const next = many.slice();
        next[at] = { ...many[at]!, title: 'Moved job' };
        list.value = next;
        await nextTick();
        expect(wrapper.get(`[data-event="${changed}"]`).text()).toContain('#Moved job');
        expect(drawn).toBe(1);
    });

    it('does not draw an unchanged event again when one changes, with event-content given', async () => {
        const many: CalendarEvent[] = Array.from({ length: 400 }, (_, i) => ({
            id: `e${i}`,
            title: `Job ${i}`,
            start: Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9)),
        }));
        let updates = 0;
        let drawnContent = 0;
        wrapper = mount(CalendarView, {
            props: { events: many, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' },
            slots: {
                'event-content': ({ event }: CalendarEventScope) => {
                    drawnContent += 1;
                    return `#${event.title}`;
                },
            },
            attachTo: document.body,
            global: {
                mixins: [
                    {
                        updated(this: { $options: { __name?: string } }) {
                            if (this.$options.__name === 'CalendarEventButton') updates += 1;
                        },
                    },
                ],
            },
        });
        const drawn = wrapper.findAll('[data-slot="calendar-view-event"]');
        const changed = drawn[0]!.attributes('data-event')!;
        const kept = drawn[1]!;
        const at = many.findIndex((e) => e.id === changed);
        drawnContent = 0;
        const next = many.slice();
        next[at] = { ...many[at]!, title: 'Moved job' };
        await wrapper.setProps({ events: next });
        expect(wrapper.get(`[data-event="${changed}"]`).text()).toContain('#Moved job');
        expect(wrapper.get(`[data-event="${kept.attributes('data-event')}"]`).element).toBe(
            kept.element,
        );
        expect(updates).toBe(1);
        // The mounting library hands a new slot function on every render, so each event's content is
        // drawn again (its button is not); a compiled template's stable slot is the case above.
        expect(drawnContent).toBeGreaterThan(1);
    });
});

describe('CalendarView, event names', () => {
    const bench2 = ({ name }: { name: string }) => `${name}, bench 2`;
    const names = (w: VueWrapper, id: string) =>
        eventsOf(w, id).map((e) => e.attributes('aria-label')!);

    it("extends an event's name with eventLabel in every view", async () => {
        const built = draw();
        const month = { wheel: names(built, 'wheel'), bench: names(built, 'bench') };
        built.unmount();
        const w = draw({ eventLabel: bench2 });
        expect(names(w, 'wheel')).toEqual(month.wheel.map((n) => `${n}, bench 2`));
        expect(names(w, 'bench')).toEqual(month.bench.map((n) => `${n}, bench 2`));
        (w.get('[data-slot="calendar-view-more"]').element as HTMLElement).click();
        await flushPromises();
        const listed = [
            ...document.body.querySelectorAll(
                '[data-slot="popover-panel"] [data-slot="calendar-view-event"]',
            ),
        ];
        expect(listed).toHaveLength(4);
        for (const row of listed) expect(row.getAttribute('aria-label')).toMatch(/, bench 2$/);
        expect(listed[1]!.getAttribute('aria-label')).toBe(`${month.wheel[0]}, bench 2`);
        for (const view of ['week', 'agenda']) {
            const plain = draw({ view });
            const before = names(plain, 'wheel');
            plain.unmount();
            const given = draw({ view, eventLabel: bench2 });
            expect(names(given, 'wheel')).toEqual(before.map((n) => `${n}, bench 2`));
            given.unmount();
            wrapper = undefined;
        }
    });

    it('hands eventLabel the day the piece is drawn on', () => {
        const calls: { id: string | number; day: string; name: string }[] = [];
        draw({
            eventLabel: ({
                event,
                day,
                name,
            }: {
                event: CalendarEvent;
                day: string;
                name: string;
            }) => {
                calls.push({ id: event.id, day, name });
                return name;
            },
        });
        const bench = calls.filter((c) => c.id === 'bench');
        expect(bench.map((c) => c.day)).toEqual([
            '2026-12-12',
            '2026-12-13',
            '2026-12-14',
            '2026-12-15',
        ]);
        expect(bench[0]!.name).not.toContain('continued');
        expect(bench[1]!.name).toContain('continued');
    });

    it('keeps the built name when eventLabel returns nothing usable', () => {
        const built = names(draw(), 'wheel');
        for (const result of ['', undefined as never, 7 as never]) {
            wrapper!.unmount();
            const w = draw({ eventLabel: () => result });
            expect(names(w, 'wheel')).toEqual(built);
        }
    });

    it("leaves the day's name alone", () => {
        const w = draw({ eventLabel: bench2 });
        expect(cell(w, '2026-12-09').attributes('aria-label')).toBe(
            'Wednesday 9 December, today, events: 4',
        );
    });
});

describe('CalendarView, event links', () => {
    const toW1042 = () => '#w-1042';
    const look = (e: Element) =>
        [
            'data-slot',
            'data-kind',
            'data-event',
            'data-tone',
            'aria-label',
            'tabindex',
            'class',
            'style',
        ].map((name) => e.getAttribute(name));
    const allEvents = () => [
        ...document.body.querySelectorAll('[data-slot="calendar-view-event"]'),
    ];
    const press = (element: Element, init: MouseEventInit = {}) => {
        const event = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            button: 0,
            ...init,
        });
        element.dispatchEvent(event);
        return event;
    };
    const RouterLink = defineComponent({
        props: { to: { type: String, required: true } },
        setup(props, { slots }) {
            return () => h('a', { href: props.to, 'data-router': '' }, slots.default?.());
        },
    });
    function mountRouted(view: CalendarViewName, global: Record<string, unknown>) {
        wrapper = mount(CalendarView, {
            props: {
                events,
                now: NOW,
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                view,
                eventHref: () => '/jobs/w-1042',
            },
            attachTo: document.body,
            global,
        });
        return wrapper;
    }
    async function openMore(w: VueWrapper): Promise<Element[]> {
        (w.get('[data-slot="calendar-view-more"]').element as HTMLElement).click();
        await flushPromises();
        return [
            ...document.body.querySelectorAll(
                '[data-slot="popover-panel"] [data-slot="calendar-view-event"]',
            ),
        ];
    }

    it("draws a linked event as an anchor with the button's look, in every view", async () => {
        for (const view of ['month', 'week', 'agenda']) {
            const plain = draw({ view });
            const before = allEvents().map(look);
            plain.unmount();
            const w = draw({ view, eventHref: toW1042 });
            const linked = allEvents();
            expect(linked.map(look)).toEqual(before);
            for (const e of linked) {
                expect(e.tagName).toBe('A');
                expect(e.getAttribute('href')).toBe('#w-1042');
                expect(e.hasAttribute('type')).toBe(false);
            }
            w.unmount();
            wrapper = undefined;
        }
        const plain = draw();
        const before = (await openMore(plain)).map(look);
        plain.unmount();
        document.body.innerHTML = '';
        const w = draw({ eventHref: toW1042 });
        const rows = await openMore(w);
        expect(rows.map(look)).toEqual(before);
        expect(rows.map((r) => r.tagName)).toEqual(['A', 'A', 'A', 'A']);
    });

    it('emits no event-open for a linked event, and still does for the others', async () => {
        const w = draw({ eventHref: (e: CalendarEvent) => (e.id === 'wheel' ? '#w-1042' : '') });
        await eventsOf(w, 'wheel')[0]!.trigger('click');
        await eventsOf(w, 'jan')[0]!.trigger('click');
        expect(w.emitted('event-open')).toHaveLength(1);
        expect(w.emitted('event-open')![0]![0]).toMatchObject({ id: 'jan' });
    });

    it('hands an in-app path to the link door', () => {
        const navigate = vi.fn();
        wrapper = mount(CalendarView, {
            props: {
                events,
                now: NOW,
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                eventHref: () => '/jobs/w-1042',
            },
            attachTo: document.body,
            global: { plugins: [createLinkDoor({ navigate, href: (to) => String(to) })] },
        });
        const row = eventsOf(wrapper, 'wheel')[0]!;
        expect(row.attributes('href')).toBe('/jobs/w-1042');
        const press = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        row.element.dispatchEvent(press);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/jobs/w-1042');
        expect(press.defaultPrevented).toBe(true);
        expect(wrapper.emitted('event-open')).toBeUndefined();
    });

    it('draws the registered RouterLink for an in-app path with no door', () => {
        const seen: string[] = [];
        const RouterLink = defineComponent({
            props: { to: { type: String, required: true } },
            setup(props, { slots }) {
                return () => {
                    seen.push(props.to);
                    return h('a', { href: props.to, 'data-router': '' }, slots.default?.());
                };
            },
        });
        wrapper = mount(CalendarView, {
            props: {
                events,
                now: NOW,
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                eventHref: () => '/jobs/w-1042',
            },
            attachTo: document.body,
            global: { components: { RouterLink } },
        });
        const row = eventsOf(wrapper, 'wheel')[0]!;
        expect(row.attributes('data-router')).toBe('');
        expect(row.attributes('aria-label')).toBe('11:30, Wheel build, On the bench');
        expect(seen).toContain('/jobs/w-1042');
    });

    it('returns to the day on Escape from a linked event, and acts once on a held Enter', async () => {
        const w = draw({ eventHref: toW1042 });
        const row = eventsOf(w, 'wheel')[0]!;
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: 'Escape' });
        expect(document.activeElement).toBe(cell(w, '2026-12-09').element);
        const held = new KeyboardEvent('keydown', {
            key: 'Enter',
            repeat: true,
            bubbles: true,
            cancelable: true,
        });
        row.element.dispatchEvent(held);
        expect(held.defaultPrevented).toBe(true);
    });

    it('closes the "+n more" panel when a linked row is pressed', async () => {
        const w = draw({ eventHref: toW1042 });
        const rows = await openMore(w);
        (rows[2] as HTMLElement).click();
        await flushPromises();
        expect(document.body.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(w.emitted('event-open')).toBeUndefined();
    });

    it('keeps the "+n more" panel open on a modified press of a linked row', async () => {
        const w = draw({ eventHref: toW1042 });
        const rows = await openMore(w);
        for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
            press(rows[2]!, init);
            await flushPromises();
            expect(document.body.querySelector('[data-slot="popover-panel"]')).not.toBeNull();
        }
        (rows[2] as HTMLElement).click();
        await flushPromises();
        expect(document.body.querySelector('[data-slot="popover-panel"]')).toBeNull();
    });

    it('hands an agenda row and a "+n more" row to the link door, and emits no event-open', async () => {
        const navigate = vi.fn();
        const door = { plugins: [createLinkDoor({ navigate, href: (to) => String(to) })] };
        const agenda = mountRouted('agenda', door);
        const row = eventsOf(agenda, 'wheel')[0]!;
        expect(row.element.tagName).toBe('A');
        expect(press(row.element).defaultPrevented).toBe(true);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(agenda.emitted('event-open')).toBeUndefined();
        agenda.unmount();
        const month = mountRouted('month', door);
        const rows = await openMore(month);
        expect(press(rows[1]!).defaultPrevented).toBe(true);
        expect(navigate).toHaveBeenCalledTimes(2);
        expect(navigate.mock.calls[1]![0]).toBe('/jobs/w-1042');
        await flushPromises();
        expect(document.body.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(month.emitted('event-open')).toBeUndefined();
    });

    it('draws an agenda row and a "+n more" row as the registered RouterLink', async () => {
        const routed = { components: { RouterLink } };
        const agenda = mountRouted('agenda', routed);
        const row = eventsOf(agenda, 'wheel')[0]!;
        expect(row.attributes('data-router')).toBe('');
        expect(row.attributes('href')).toBe('/jobs/w-1042');
        agenda.unmount();
        const month = mountRouted('month', routed);
        const rows = await openMore(month);
        expect(rows.map((r) => r.hasAttribute('data-router'))).toEqual([true, true, true, true]);
    });

    it('treats an empty address as no link', async () => {
        const w = draw({ eventHref: () => '' });
        const row = eventsOf(w, 'wheel')[0]!;
        expect(row.element.tagName).toBe('BUTTON');
        expect(row.attributes('type')).toBe('button');
        await row.trigger('click');
        expect(w.emitted('event-open')).toHaveLength(1);
    });
});

describe('CalendarView colour tones', () => {
    let warn: ReturnType<typeof vi.spyOn>;
    beforeEach(() => {
        resetToneColourForTests();
        warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    });
    afterEach(() => {
        warn.mockRestore();
    });
    const GREEN = { colour: '#00c737' };
    const green = toneFromColour('#00c737', { grounds: toneGrounds() });
    const MARKS = {
        '--brix-tone-mark': green.light.mark,
        '--brix-tone-mark-dark': green.dark.mark,
    };
    const styleOf = (el: Element) => (el as HTMLElement).style;
    const expectMarks = (el: Element) => {
        for (const [name, value] of Object.entries(MARKS)) {
            expect(styleOf(el).getPropertyValue(name)).toBe(value);
        }
    };
    /** The first element under `root` whose class list holds `token`. */
    const classed = (root: Element, token: string): Element => {
        const found = [...root.querySelectorAll('*')].find((el) => el.classList.contains(token));
        expect(found).toBeDefined();
        return found!;
    };
    const expectTokens = (el: Element, classes: string) => {
        for (const cls of classes.split(' ')) expect(el.classList).toContain(cls);
    };
    const coloured = (tones: Record<string, unknown>): CalendarEvent[] => [
        ...events.map((event) =>
            event.id in tones ? { ...event, tone: tones[event.id] as CalendarTone } : event,
        ),
        {
            id: 'rental',
            title: 'Rental bikes out',
            start: '2026-12-16',
            end: '2026-12-17',
            allDay: true,
            tone: GREEN,
        },
    ];

    it('writes both edge properties for every kind of tone', () => {
        const EDGE: Record<StateTone, string> = {
            neutral: 'var(--muted-foreground)',
            info: 'var(--info, var(--primary))',
            success: 'var(--success)',
            warning: 'var(--warning)',
            danger: 'var(--destructive)',
        };
        for (const [name, role] of Object.entries(EDGE)) {
            const style = toneParts(name as StateTone).style;
            expect(style['--brix-tone-edge']).toBe(role);
            expect(style['--brix-tone-edge-dark']).toBe(role);
        }
        const pair = toneParts({ wash: '--rental', ink: '--rental-on-wash' }).style;
        expect(pair['--brix-tone-edge']).toBe('var(--rental)');
        expect(pair['--brix-tone-edge-dark']).toBe('var(--rental)');
        const nearBlack = toneFromColour('#14161a', { grounds: toneGrounds() });
        const colour = toneParts({ colour: '#14161a' }).style;
        expect(colour['--brix-tone-edge']).toBe(nearBlack.light.mark);
        expect(colour['--brix-tone-edge-dark']).toBe(nearBlack.dark.mark);
        expect(nearBlack.dark.mark).not.toBe(nearBlack.light.mark);
        const derived = toneParts(nearBlack).style;
        expect(derived['--brix-tone-edge-dark']).toBe(nearBlack.dark.mark);
        for (const none of [undefined, 'bogus']) {
            const style = toneParts(none as CalendarTone | undefined).style;
            expect(style['--brix-tone-edge']).toBe(EDGE.neutral);
            expect(style['--brix-tone-edge-dark']).toBe(EDGE.neutral);
        }
    });

    it('draws a colour bar with its wash, its ink in both modes and its edge', () => {
        const w = draw({ events: coloured({}) });
        const pieces = eventsOf(w, 'rental');
        expect(pieces).toHaveLength(2);
        expect(pieces.map((p) => p.attributes('data-tone'))).toEqual(['colour', 'colour']);
        expectTokens(pieces[0]!.element, CALENDAR_EDGE);
        expectTokens(pieces[0]!.element, colourToneClasses.tone);
        expect(pieces[1]!.classes()).not.toContain('border-s-(color:--brix-tone-edge)');
        const style = styleOf(pieces[0]!.element);
        expect(style.getPropertyValue('--brix-tone-edge')).toBe(green.light.mark);
        expect(style.getPropertyValue('--brix-tone-edge-dark')).toBe(green.dark.mark);
        expect(style.getPropertyValue('--brix-tone-ink')).toBe(green.light.ink);
        expect(style.getPropertyValue('--brix-tone-ink-dark')).toBe(green.dark.ink);
        expect(warn).not.toHaveBeenCalled();
    });

    it('colours a timed row\'s dot, a "+n more" row\'s dot and an agenda dot from a colour tone', async () => {
        const w = draw({ events: coloured({ service: GREEN, fitting: GREEN }) });
        const rowDot = classed(eventsOf(w, 'service')[0]!.element, 'size-[7px]');
        expectTokens(rowDot, `${CALENDAR_DOT} ${colourToneClasses.dot}`);
        expectMarks(rowDot);
        // A state tone's dot at the same site carries no style of its own.
        const stateDot = classed(eventsOf(w, 'jan')[0]!.element, 'size-[7px]');
        expect(stateDot.getAttribute('style')).toBeNull();
        const more = cell(w, '2026-12-09').get('[data-slot="calendar-view-more"]');
        (more.element as HTMLElement).click();
        await flushPromises();
        const panel = document.body.querySelector('[data-slot="popover-panel"]')!;
        const moreDot = classed(panel.querySelector('[data-event="fitting"]')!, 'size-[7px]');
        expectTokens(moreDot, colourToneClasses.dot);
        expectMarks(moreDot);
        const wheelDot = classed(panel.querySelector('[data-event="wheel"]')!, 'size-[7px]');
        expect(wheelDot.getAttribute('style')).toBeNull();
        wrapper?.unmount();
        const agenda = draw({ view: 'agenda', events: coloured({ wheel: GREEN }) });
        const dotToken = CALENDAR_AGENDA_DOT.split(' ')[0]!;
        const agendaDot = classed(eventsOf(agenda, 'wheel')[0]!.element, dotToken);
        expectTokens(agendaDot, colourToneClasses.dot);
        expectMarks(agendaDot);
        const visitDot = classed(eventsOf(agenda, 'visit')[0]!.element, dotToken);
        expect(visitDot.getAttribute('style')).toBeNull();
    });

    it('draws a colour week block with the ink in its title and time', () => {
        const w = draw({ view: 'week', hours: [8, 15], events: coloured({ wheel: GREEN }) });
        const block = eventsOf(w, 'wheel')[0]!;
        expect(block.attributes('data-kind')).toBe('block');
        expectTokens(block.element, colourToneClasses.tone);
        expect(styleOf(block.element).getPropertyValue('--brix-tone-ink')).toBe(green.light.ink);
        expect(styleOf(block.element).getPropertyValue('--brix-tone-ink-dark')).toBe(
            green.dark.ink,
        );
        // The title and the time set no ink of their own: they take the block's, in both modes.
        expect(classed(block.element, 'font-bold').getAttribute('class')).toBe(
            CALENDAR_BLOCK_TITLE,
        );
        wrapper?.unmount();
        // A run-on bar title in the week draws both inks.
        const next = draw({ view: 'week', date: '2026-12-16', events: coloured({}) });
        const runOn = next
            .findAll('span')
            .find(
                (span) =>
                    span.classes().includes(CALENDAR_RUN_ON_TITLE.split(' ')[0]!) &&
                    span.text() === 'Rental bikes out',
            );
        expect(runOn).toBeDefined();
        expect(runOn!.classes()).toContain('text-(color:--brix-tone-ink)');
        expect(runOn!.classes()).toContain('dark:text-(color:--brix-tone-ink-dark)');
        expect(styleOf(runOn!.element).getPropertyValue('--brix-tone-ink-dark')).toBe(
            green.dark.ink,
        );
    });

    it('warns once for a refused tone and draws neutral', () => {
        const refused: [unknown, string][] = [
            [
                { colour: '#fde68a80' },
                '[brix] CalendarView: the tone colour "#fde68a80" was not used: it is ' +
                    'translucent, and a tone is derived from an opaque colour. The event is drawn ' +
                    'in the neutral tone.',
            ],
            [
                { wash: 'service', ink: '--x' },
                '[brix] CalendarView: the tone { wash: "service", ink: "--x" } was not used: a ' +
                    'consumer pair names two custom properties starting with "--". The event is ' +
                    'drawn in the neutral tone.',
            ],
        ];
        for (const [tone, message] of refused) {
            warn.mockClear();
            const w = draw({ events: coloured({ jan: tone }) });
            expect(eventsOf(w, 'jan')[0]!.attributes('data-tone')).toBe('neutral');
            wrapper?.unmount();
            draw({ events: coloured({ jan: tone }) });
            const calls = warn.mock.calls.filter((call: unknown[]) =>
                String(call[0]).includes('CalendarView'),
            );
            expect(calls).toHaveLength(1);
            expect(calls[0]![0]).toBe(message);
        }
    });
});

describe("CalendarView, a day's parts in the agenda", () => {
    const respray: CalendarEvent = {
        id: 'respray',
        title: 'Frame respray #1038',
        start: '2026-12-08T14:00:00+01:00',
        end: '2026-12-10T11:00:00+01:00',
    };
    const rowsOn = (w: VueWrapper, day: string) =>
        w
            .get(`[data-slot="calendar-view-agenda-day"][data-day="${day}"]`)
            .findAll('[data-slot="calendar-view-event"]');

    it("prints each day's part of a multi-day job in the agenda", () => {
        const w = draw({ view: 'agenda', events: [respray], timeZone: 'Europe/Berlin' });
        const days = ['2026-12-08', '2026-12-09', '2026-12-10'];
        const rows = days.map((day) => rowsOn(w, day)[0]!);
        expect(rows.map((row) => row.get('span').text())).toEqual([
            '14:00–24:00',
            'All day',
            '00:00–11:00',
        ]);
        expect(rows.map((row) => row.attributes('aria-label'))).toEqual([
            '14:00–24:00, Frame respray #1038, 8 December to 10 December',
            'All day, Frame respray #1038, 8 December to 10 December, continued',
            '00:00–11:00, Frame respray #1038, 8 December to 10 December, continued',
        ]);
    });

    it('lists a short night job on both of its days in the agenda', () => {
        const night: CalendarEvent = {
            id: 'night',
            title: 'Night soak',
            start: '2026-12-09T23:30:00+01:00',
            end: '2026-12-10T00:15:00+01:00',
        };
        const w = draw({ view: 'agenda', events: [night], timeZone: 'Europe/Berlin' });
        expect(rowsOn(w, '2026-12-09')[0]!.get('span').text()).toBe('23:30–24:00');
        expect(rowsOn(w, '2026-12-10')[0]!.get('span').text()).toBe('00:00–00:15');
    });

    it('places a timed job over several days by its time on each day, not with the all-day rows', () => {
        const bleed: CalendarEvent = {
            id: 'bleed',
            title: 'Brake bleed',
            start: '2026-12-08T10:00:00+01:00',
            end: '2026-12-08T11:00:00+01:00',
        };
        const truing: CalendarEvent = {
            id: 'truing',
            title: 'Wheel truing',
            start: '2026-12-10T09:00:00+01:00',
            end: '2026-12-10T10:00:00+01:00',
        };
        const w = draw({
            view: 'agenda',
            events: [respray, bleed, truing],
            timeZone: 'Europe/Berlin',
        });
        const ids = (day: string) => rowsOn(w, day).map((row) => row.attributes('data-event'));
        // On its first day the respray starts at 14:00, after the 10:00 bleed; on its last day
        // its part starts at 00:00, ahead of the 09:00 truing.
        expect(ids('2026-12-08')).toEqual(['bleed', 'respray']);
        expect(ids('2026-12-10')).toEqual(['respray', 'truing']);
    });

    it("keeps the agenda's all-day rows first and its other rows as before", () => {
        const w = draw({ view: 'agenda' });
        expect(rowsOn(w, '2026-12-09').map((row) => row.attributes('data-event'))).toEqual([
            'service',
            'wheel',
            'fitting',
            'pick-up',
        ]);
        expect(rowsOn(w, '2026-12-09')[1]!.get('span').text()).toBe('11:30–13:00');
        expect(rowsOn(w, '2026-12-12').map((row) => row.attributes('data-event'))).toEqual([
            'bench',
        ]);
        expect(rowsOn(w, '2026-12-11')[0]!.get('span').text()).toBe('All day');
    });
});

describe('CalendarView, the day head and block lengths', () => {
    it('runOnBox reads the head variable', () => {
        expect(runOnBox(2, 3, 1)).toEqual({
            insetInlineStart: 'calc(2 * 100% / var(--brix-calendar-days, 7) + 11px)',
            width: 'calc(3 * 100% / var(--brix-calendar-days, 7) - 21px)',
            top: 'calc(var(--brix-calendar-head, 36px) + 4px + 1 * var(--brix-calendar-lane, 20px))',
        });
        // Unset, the top is the 40px it always was.
        expect(atNormalLane(runOnBox(0, 1, 2).top)).toBe(80);
    });

    it('hoursHeadHeight reads the head variable', () => {
        expect(hoursHeadHeight(1)).toBe(
            'calc(var(--brix-calendar-head, 36px) + max(26px, calc(1 * var(--brix-calendar-lane, 20px) + 6px)))',
        );
        expect(atNormalLane(hoursHeadHeight(2))).toBe(36 + 46);
    });

    it('blockLines counts whole 16px lines', () => {
        expect(blockLines(30)).toBe(1);
        expect(blockLines(37)).toBe(2);
        expect(blockLines(58)).toBe(3);
        // Under one line is still the title.
        expect(blockLines(14)).toBe(1);
    });
});
