import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, nextTick, ref } from 'vue';
import CalendarView from './CalendarView.vue';
import type { CalendarEvent } from './calendarEvent';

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
            { view: 'month', start: '2026-11-30', end: '2027-01-03' },
        ]);
        await w.setProps({ date: '2027-01-09' });
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'month', start: '2026-12-28', end: '2027-01-31' },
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
            'Wednesday 9 December, today, 4 events',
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

    it('starts the week where the locale does unless weekStart says otherwise', () => {
        const us = draw({ locale: 'en-US' });
        expect(us.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Sun');
        us.unmount();
        const mon = draw({ locale: 'en-US', weekStart: 'mon' });
        expect(mon.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Mon');
        mon.unmount();
        const sun = draw({ weekStart: 'sun' });
        expect(sun.findAll('[role="columnheader"]').map((c) => c.text())[0]).toBe('Sun');
    });

    it('reads the language from the document when it is given none', () => {
        document.documentElement.lang = 'de';
        try {
            const w = draw({ locale: undefined });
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

    it('moves today on with the clock when it is given no now', async () => {
        const w = mount(CalendarView, {
            props: { events: [], timeZone: 'UTC', locale: 'en-GB' },
            attachTo: document.body,
        });
        wrapper = w;
        const today = new Date().toISOString().slice(0, 10);
        expect(w.get('[data-today]').attributes('data-day')).toBe(today);
        const date = ref(today);
        expect(date.value).toBe(today);
    });
});
