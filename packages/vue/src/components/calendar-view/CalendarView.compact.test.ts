import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { h, nextTick } from 'vue';
import { colourToneClasses, customToneClasses } from '../badge';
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
        id: 'jan',
        title: 'Service, Jan Vogt',
        start: '2026-12-10T10:00:00Z',
        end: '2026-12-10T11:00:00Z',
    },
];

/** A `window.matchMedia` whose answer a case sets, with `change` listeners it can fire. */
function viewport(initial: boolean) {
    let wide = initial;
    const asked: string[] = [];
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', (media: string) => {
        asked.push(media);
        return {
            get matches() {
                return wide;
            },
            media,
            onchange: null,
            addEventListener: (_: string, listener: () => void) => listeners.add(listener),
            removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        };
    });
    return {
        asked,
        set(next: boolean) {
            wide = next;
            for (const listener of [...listeners]) listener();
        },
    };
}

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    wrapper = mount(CalendarView, {
        props: {
            events,
            now: NOW,
            timeZone: 'UTC',
            locale: 'en-GB',
            date: '2026-12-10',
            layout: 'compact',
            ...props,
        },
        slots: slots as never,
        attachTo: document.body,
    });
    return wrapper;
}

const layout = (w: VueWrapper) => w.get('[data-slot="calendar-view"]').attributes('data-layout');
const stripDay = (w: VueWrapper, day: string) =>
    w.get(`[data-slot="calendar-view-strip-day"][data-day="${day}"]`);
const pressedDay = (w: VueWrapper) =>
    w.get('[data-slot="calendar-view-strip-day"][aria-pressed="true"]').attributes('data-day');
const rows = (w: VueWrapper) =>
    w.findAll('[data-slot="calendar-view-day-list"] [data-slot="calendar-view-event"]');
const button = (w: VueWrapper, name: string) =>
    w.findAll('button').find((b) => b.attributes('aria-label') === name || b.text() === name)!;
const settle = async () => {
    await nextTick();
    await nextTick();
};
/** Follows `update:date` into the `date` prop, as a parent with `v-model:date` does. */
async function follow(w: VueWrapper) {
    const asked = w.emitted('update:date')?.at(-1)?.[0];
    if (asked !== undefined) await w.setProps({ date: asked });
    await settle();
}

describe('CalendarView, compact', () => {
    it('draws the compact presentation with layout="compact"', () => {
        const w = draw();
        expect(layout(w)).toBe('compact');
        expect(w.find('[data-slot="calendar-view-grid"]').exists()).toBe(false);
        expect(w.find('[role="radiogroup"]').exists()).toBe(false);
        expect(button(w, 'Previous week').exists()).toBe(true);
        expect(button(w, 'Next week').exists()).toBe(true);
        expect(w.get('[data-slot="calendar-view-title"]').text()).toBe('December 2026');
        expect(w.findAll('[data-slot="calendar-view-strip"]')).toHaveLength(1);
        expect(w.findAll('[data-slot="calendar-view-strip-day"]')).toHaveLength(7);
        expect(w.findAll('[data-slot="calendar-view-day-list"]')).toHaveLength(1);
    });

    it('turns compact below sm by itself and full again at sm and wider', async () => {
        const screen = viewport(false);
        const w = draw({ layout: undefined });
        await settle();
        expect(screen.asked).toContain('(min-width: 640px)');
        expect(layout(w)).toBe('compact');
        screen.set(true);
        await settle();
        expect(layout(w)).toBe('full');
        expect(w.get('[data-slot="calendar-view"]').attributes('data-view')).toBe('month');
    });

    it('reads compactBelow as a name or as a media query stating the wide side', async () => {
        const screen = viewport(false);
        let w = draw({ layout: 'auto', compactBelow: 'md' });
        await settle();
        expect(screen.asked).toContain('(min-width: 768px)');
        expect(layout(w)).toBe('compact');
        w.unmount();
        w = draw({ layout: 'auto', compactBelow: '(min-width: 500px)' });
        await settle();
        expect(screen.asked).toContain('(min-width: 500px)');
        expect(layout(w)).toBe('compact');
        screen.set(true);
        await settle();
        expect(layout(w)).toBe('full');
    });

    it('draws full without matchMedia, and with layout="full" whatever the viewport', async () => {
        let w = draw({ layout: 'auto' });
        await settle();
        expect(layout(w)).toBe('full');
        w.unmount();
        viewport(false);
        w = draw({ layout: 'full' });
        await settle();
        expect(layout(w)).toBe('full');
    });

    it('chooses a day from the strip as the date model and redraws its list', async () => {
        const w = draw({ date: '2026-12-09' });
        await stripDay(w, '2026-12-10').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-10']);
        await follow(w);
        expect(w.get('[data-slot="calendar-view-day-list"] h3').text()).toBe(
            'Thursday 10 December',
        );
        expect(pressedDay(w)).toBe('2026-12-10');
    });

    it('moves a week on Next, Previous and the page keys, on the same weekday', async () => {
        const w = draw();
        await button(w, 'Next week').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-17']);
        await follow(w);
        await button(w, 'Previous week').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-10']);
        await follow(w);
        (stripDay(w, '2026-12-10').element as HTMLElement).focus();
        await stripDay(w, '2026-12-10').trigger('keydown', { key: 'PageUp' });
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-03']);
        await follow(w);
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-03');
    });

    it('makes the chosen day the stop again after a week turn', async () => {
        const w = draw({ date: '2026-12-09' });
        (stripDay(w, '2026-12-09').element as HTMLElement).focus();
        await stripDay(w, '2026-12-09').trigger('keydown', { key: 'ArrowRight' });
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-10');
        expect(stripDay(w, '2026-12-10').attributes('tabindex')).toBe('0');
        await stripDay(w, '2026-12-10').trigger('keydown', { key: 'PageDown' });
        await follow(w);
        await stripDay(w, '2026-12-16').trigger('keydown', { key: 'PageUp' });
        await follow(w);
        // The arrows left the 10th focused in this week; the chosen 9th takes the stop back.
        expect(pressedDay(w)).toBe('2026-12-09');
        const stops = w
            .findAll('[data-slot="calendar-view-strip-day"]')
            .filter((d) => d.attributes('tabindex') === '0');
        expect(stops.map((d) => d.attributes('data-day'))).toEqual(['2026-12-09']);
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it('goes to today with Today', async () => {
        const w = draw({ date: '2026-12-17' });
        await button(w, 'Today').trigger('click');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-09']);
    });

    it("reports the strip's week with layout compact, and the view's range with layout full", async () => {
        const w = draw();
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'month', start: '2026-12-07', end: '2026-12-13', layout: 'compact' },
        ]);
        await w.setProps({ layout: 'full' });
        await settle();
        expect(w.emitted('range-change')?.at(-1)).toEqual([
            { view: 'month', start: '2026-11-30', end: '2027-01-03', layout: 'full' },
        ]);
    });

    it('never asks for a view or opens a day in compact', async () => {
        const onDayOpen = vi.fn();
        const w = draw({ onDayOpen });
        (stripDay(w, '2026-12-10').element as HTMLElement).focus();
        await stripDay(w, '2026-12-10').trigger('keydown', { key: 'Enter' });
        await stripDay(w, '2026-12-10').trigger('click');
        expect(onDayOpen).not.toHaveBeenCalled();
        expect(w.emitted('day-open')).toBeUndefined();
        expect(w.emitted('update:view')).toBeUndefined();
    });

    it("says the week's title when the week turns, also inside one month", async () => {
        const w = draw({ date: '2026-12-03' });
        await button(w, 'Next week').trigger('click');
        await follow(w);
        expect(w.get('[data-slot="calendar-view-status"]').text()).toBe(
            w.get('[data-slot="calendar-view-strip"]').attributes('aria-label'),
        );
        expect(w.get('[data-slot="calendar-view-strip"]').attributes('aria-label')).toMatch(
            /^7\s–\s13 December 2026$/u,
        );
    });

    it('says nothing more when a day of the same week is chosen', async () => {
        const w = draw();
        await stripDay(w, '2026-12-11').trigger('click');
        await follow(w);
        expect(pressedDay(w)).toBe('2026-12-11');
        expect(w.get('[data-slot="calendar-view-status"]').text()).toBe('');
    });

    it('lists a multi-day job from 00:00 and until 24:00 on the chosen day, and names its part', async () => {
        const long: CalendarEvent[] = [
            {
                id: 'respray',
                title: 'Frame respray',
                start: '2026-12-08T14:00:00Z',
                end: '2026-12-10T11:00:00Z',
            },
            {
                id: 'soak',
                title: 'Soak test',
                start: '2026-12-10T22:00:00Z',
                end: '2026-12-11T02:00:00Z',
            },
        ];
        const w = draw({ events: long, date: '2026-12-08' });
        const time = () => rows(w).map((r) => r.findAll('span')[2]!.text());
        expect(time()).toEqual(['14:00–24:00']);
        await w.setProps({ date: '2026-12-09' });
        expect(time()).toEqual(['All day']);
        expect(rows(w)[0]!.attributes('aria-label')).toContain('continued');
        await w.setProps({ date: '2026-12-10' });
        expect(time()).toEqual(['00:00–11:00', '22:00–24:00']);
        await w.setProps({ date: '2026-12-11' });
        expect(time()).toEqual(['00:00–02:00']);
    });

    it("draws up to three dots per day, in list order, and counts every event in the day's name", () => {
        const extra: CalendarEvent = {
            id: 'late',
            title: 'Late check',
            start: '2026-12-09T18:00:00Z',
        };
        const w = draw({ events: [...events, extra] });
        const day = stripDay(w, '2026-12-09');
        const dots = day.findAll('[data-slot="calendar-view-strip-dot"]');
        expect(dots).toHaveLength(3);
        // In list order: the service (success), the wheel build (info), the fitting (neutral).
        expect(dots[0]!.classes()).toContain('bg-success');
        expect(dots[1]!.classes()).toContain('bg-info');
        expect(dots[2]!.classes()).toContain('bg-muted-foreground');
        expect(day.attributes('aria-label')).toMatch(/, events: 5$/);
    });

    it("draws a colour tone's and a pair's dot in the strip and in a compact row", () => {
        const green = toneFromColour('#00c737', { grounds: toneGrounds() });
        const toned = events.map((event) =>
            event.id === 'service'
                ? { ...event, tone: { colour: '#00c737' } }
                : event.id === 'wheel'
                  ? { ...event, tone: { wash: '--rental', ink: '--rental-on-wash' } }
                  : event,
        );
        const w = draw({ events: toned, date: '2026-12-09' });
        const dots = stripDay(w, '2026-12-09').findAll('[data-slot="calendar-view-strip-dot"]');
        const style = (el: Element) => (el as HTMLElement).style;
        for (const cls of colourToneClasses.dot.split(' '))
            expect(dots[0]!.classes()).toContain(cls);
        expect(style(dots[0]!.element).getPropertyValue('--brix-tone-mark')).toBe(green.light.mark);
        expect(style(dots[0]!.element).getPropertyValue('--brix-tone-mark-dark')).toBe(
            green.dark.mark,
        );
        for (const cls of customToneClasses.dot.split(' '))
            expect(dots[1]!.classes()).toContain(cls);
        expect(style(dots[1]!.element).getPropertyValue('--brix-tone-wash')).toBe('var(--rental)');
        const [service, wheel] = rows(w);
        expect(service!.attributes('data-tone')).toBe('colour');
        expect(wheel!.attributes('data-tone')).toBe('custom');
        const serviceDot = service!.element.querySelector('span')!;
        expect(style(serviceDot).getPropertyValue('--brix-tone-mark')).toBe(green.light.mark);
        const wheelDot = wheel!.element.querySelector('span')!;
        expect(style(wheelDot).getPropertyValue('--brix-tone-wash')).toBe('var(--rental)');
    });

    it("draws the status slot in a compact row and opens the caller's own event", async () => {
        const w = draw(
            { date: '2026-12-09' },
            { 'event-status': ({ event }: { event: CalendarEvent }) => h('i', event.status) },
        );
        const wheel = rows(w).find((r) => r.attributes('data-event') === 'wheel')!;
        expect(wheel.get('i').text()).toBe('On the bench');
        await wheel.trigger('click');
        expect(w.emitted('event-open')?.at(-1)?.[0]).toBe(events[1]);
    });

    it('returns focus to the chosen day on Escape from a row', async () => {
        const w = draw({ date: '2026-12-09' });
        const row = rows(w)[0]!;
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: 'Escape' });
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it("keeps the reader's place when the layout changes", async () => {
        const w = draw({ date: '2026-12-09' });
        const wheel = () =>
            w.get('[data-slot="calendar-view-event"][data-event="wheel"]').element as HTMLElement;
        wheel().focus();
        await w.setProps({ layout: 'full' });
        await settle();
        expect(document.activeElement).toBe(wheel());
        expect(document.activeElement?.getAttribute('data-kind')).toBe('timed');
        await w.setProps({ layout: 'compact' });
        await settle();
        expect(document.activeElement).toBe(wheel());
        expect(document.activeElement?.getAttribute('data-kind')).toBe('day');
        // Focus outside the view is never taken.
        const outside = document.createElement('button');
        document.body.append(outside);
        outside.focus();
        await w.setProps({ layout: 'full' });
        await settle();
        expect(document.activeElement).toBe(outside);
    });

    it('says nothing when the layout crosses, after mount or later', async () => {
        const status = (w: VueWrapper) => w.get('[data-slot="calendar-view-status"]').text();
        const screen = viewport(false);
        const w = draw({ layout: undefined });
        await settle();
        expect(layout(w)).toBe('compact');
        expect(status(w)).toBe('');
        screen.set(true);
        await settle();
        expect(layout(w)).toBe('full');
        expect(status(w)).toBe('');
        await w.setProps({ layout: 'compact' });
        await settle();
        expect(status(w)).toBe('');
    });

    it('moves focus from the view switch to the chosen day when the layout turns compact', async () => {
        const w = draw({ date: '2026-12-09', layout: 'full' });
        (w.get('[data-testid="calendar-view-switch-month"]').element as HTMLElement).focus();
        await w.setProps({ layout: 'compact' });
        await settle();
        expect(document.activeElement?.getAttribute('data-slot')).toBe('calendar-view-strip-day');
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it("draws event-content in a compact row's title, with kind day", () => {
        const scopes: unknown[] = [];
        const w = draw(
            { date: '2026-12-09', view: 'week' },
            {
                'event-content': (scope: { event: CalendarEvent }) => {
                    scopes.push(scope);
                    return h('b', `#${String(scope.event.id)}`);
                },
            },
        );
        const wheel = rows(w).find((r) => r.attributes('data-event') === 'wheel')!;
        expect(wheel.get('b').text()).toBe('#wheel');
        expect(wheel.text()).not.toContain('Wheel build');
        expect(scopes).toContainEqual({
            event: events[1],
            view: 'week',
            day: '2026-12-09',
            kind: 'day',
        });
    });

    it("extends a compact row's name with eventLabel", () => {
        const w = draw({
            date: '2026-12-09',
            eventLabel: ({ name, day }: { name: string; day: string }) => `${name} (${day})`,
        });
        const wheel = rows(w).find((r) => r.attributes('data-event') === 'wheel')!;
        expect(wheel.attributes('aria-label')).toMatch(/On the bench \(2026-12-09\)$/);
    });

    it("draws a linked compact row as an anchor with the row's look, and emits no event-open", async () => {
        const w = draw({
            date: '2026-12-09',
            eventHref: (event: CalendarEvent) => (event.id === 'wheel' ? '#w-1042' : undefined),
        });
        const wheel = rows(w).find((r) => r.attributes('data-event') === 'wheel')!;
        const plain = rows(w).find((r) => r.attributes('data-event') === 'service')!;
        expect(wheel.element.tagName).toBe('A');
        expect(wheel.attributes('href')).toBe('#w-1042');
        expect(wheel.attributes('type')).toBeUndefined();
        expect(wheel.attributes('data-kind')).toBe('day');
        expect(wheel.classes()).toEqual(plain.classes());
        await wheel.trigger('click');
        expect(w.emitted('event-open')).toBeUndefined();
    });

    it('returns to the chosen day on Escape from a linked row', async () => {
        const w = draw({ date: '2026-12-09', eventHref: () => '#w-1042' });
        const row = rows(w)[0]!;
        expect(row.element.tagName).toBe('A');
        (row.element as HTMLElement).focus();
        await row.trigger('keydown', { key: 'Escape' });
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it('shows the week number beside the title in compact with weekNumbers', () => {
        const w = draw({ weekNumbers: true });
        expect(w.text()).toContain('Week 50');
    });
});
