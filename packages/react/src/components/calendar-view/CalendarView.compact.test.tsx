import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { colourToneClasses, customToneClasses } from '../badge';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import type { CalendarEvent, CalendarRange } from './calendarEvent';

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
            act(() => {
                for (const listener of [...listeners]) listener();
            });
        },
    };
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const base: CalendarViewProps = {
    events,
    now: NOW,
    timeZone: 'UTC',
    locale: 'en-GB',
    layout: 'compact',
};

/** The calendar with `date` held by a parent, as `date` and `onDateChange` together hold it. */
function draw(props: Partial<CalendarViewProps> = {}, start = '2026-12-10') {
    const onDateChange = vi.fn();
    const onRangeChange = vi.fn<(range: CalendarRange) => void>();
    let setLayout: (next: CalendarViewProps['layout']) => void = () => {};
    function Host() {
        const [date, setDate] = useState(start);
        const [layout, setOwnLayout] = useState(props.layout ?? base.layout);
        setLayout = setOwnLayout;
        return (
            <CalendarView
                {...base}
                {...props}
                layout={layout}
                date={date}
                onDateChange={(next) => {
                    onDateChange(next);
                    setDate(next);
                }}
                onRangeChange={onRangeChange}
            />
        );
    }
    const view = render(<Host />);
    return {
        view,
        onDateChange,
        onRangeChange,
        layoutTo: (next: CalendarViewProps['layout']) => act(() => setLayout(next)),
    };
}

const root = () => document.querySelector<HTMLElement>('[data-slot="calendar-view"]')!;
const layout = () => root().getAttribute('data-layout');
const stripDay = (day: string) =>
    document.querySelector<HTMLElement>(
        `[data-slot="calendar-view-strip-day"][data-day="${day}"]`,
    )!;
const pressedDay = () =>
    document
        .querySelector('[data-slot="calendar-view-strip-day"][aria-pressed="true"]')!
        .getAttribute('data-day');
const rows = () => [
    ...document.querySelectorAll<HTMLElement>(
        '[data-slot="calendar-view-day-list"] [data-slot="calendar-view-event"]',
    ),
];
const button = (name: string) =>
    [...document.querySelectorAll<HTMLElement>('button')].find(
        (b) => b.getAttribute('aria-label') === name || b.textContent === name,
    )!;
const status = () => document.querySelector('[data-slot="calendar-view-status"]')!.textContent;

describe('CalendarView, compact', () => {
    it('draws the compact presentation with layout="compact"', () => {
        draw();
        expect(layout()).toBe('compact');
        expect(document.querySelector('[data-slot="calendar-view-grid"]')).toBeNull();
        expect(document.querySelector('[role="radiogroup"]')).toBeNull();
        expect(button('Previous week')).toBeDefined();
        expect(button('Next week')).toBeDefined();
        expect(document.querySelector('[data-slot="calendar-view-title"]')!.textContent).toBe(
            'December 2026',
        );
        expect(document.querySelectorAll('[data-slot="calendar-view-strip"]')).toHaveLength(1);
        expect(document.querySelectorAll('[data-slot="calendar-view-strip-day"]')).toHaveLength(7);
        expect(document.querySelectorAll('[data-slot="calendar-view-day-list"]')).toHaveLength(1);
    });

    it('turns compact below sm by itself and full again at sm and wider', () => {
        const screen = viewport(false);
        draw({ layout: 'auto' });
        expect(screen.asked).toContain('(min-width: 640px)');
        expect(layout()).toBe('compact');
        screen.set(true);
        expect(layout()).toBe('full');
        expect(root().getAttribute('data-view')).toBe('month');
    });

    it('reads compactBelow as a name or as a media query stating the wide side', () => {
        const screen = viewport(false);
        draw({ layout: 'auto', compactBelow: 'md' });
        expect(screen.asked).toContain('(min-width: 768px)');
        expect(layout()).toBe('compact');
        cleanup();
        draw({ layout: 'auto', compactBelow: '(min-width: 500px)' });
        expect(screen.asked).toContain('(min-width: 500px)');
        expect(layout()).toBe('compact');
        screen.set(true);
        expect(layout()).toBe('full');
    });

    it('draws full without matchMedia, and with layout="full" whatever the viewport', () => {
        draw({ layout: 'auto' });
        expect(layout()).toBe('full');
        cleanup();
        viewport(false);
        draw({ layout: 'full' });
        expect(layout()).toBe('full');
    });

    it('chooses a day from the strip as the date model and redraws its list', () => {
        const { onDateChange } = draw({}, '2026-12-09');
        fireEvent.click(stripDay('2026-12-10'));
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-10');
        expect(document.querySelector('[data-slot="calendar-view-day-list"] h3')!.textContent).toBe(
            'Thursday 10 December',
        );
        expect(pressedDay()).toBe('2026-12-10');
    });

    it('moves a week on Next, Previous and the page keys, on the same weekday', () => {
        const { onDateChange } = draw();
        fireEvent.click(button('Next week'));
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-17');
        fireEvent.click(button('Previous week'));
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-10');
        stripDay('2026-12-10').focus();
        fireEvent.keyDown(stripDay('2026-12-10'), { key: 'PageUp' });
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-03');
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-03');
    });

    it('makes the chosen day the stop again after a week turn', () => {
        draw({}, '2026-12-09');
        act(() => stripDay('2026-12-09').focus());
        fireEvent.keyDown(stripDay('2026-12-09'), { key: 'ArrowRight' });
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-10');
        expect(stripDay('2026-12-10').getAttribute('tabindex')).toBe('0');
        fireEvent.keyDown(stripDay('2026-12-10'), { key: 'PageDown' });
        fireEvent.keyDown(stripDay('2026-12-16'), { key: 'PageUp' });
        // The arrows left the 10th focused in this week; the chosen 9th takes the stop back.
        expect(pressedDay()).toBe('2026-12-09');
        const stops = [
            ...document.querySelectorAll('[data-slot="calendar-view-strip-day"][tabindex="0"]'),
        ];
        expect(stops.map((d) => d.getAttribute('data-day'))).toEqual(['2026-12-09']);
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it('goes to today with Today', () => {
        const { onDateChange } = draw({}, '2026-12-17');
        fireEvent.click(button('Today'));
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-09');
    });

    it("reports the strip's week with layout compact, and the view's range with layout full", () => {
        const { onRangeChange, layoutTo } = draw();
        expect(onRangeChange).toHaveBeenLastCalledWith({
            view: 'month',
            start: '2026-12-07',
            end: '2026-12-13',
            layout: 'compact',
        });
        layoutTo('full');
        expect(onRangeChange).toHaveBeenLastCalledWith({
            view: 'month',
            start: '2026-11-30',
            end: '2027-01-03',
            layout: 'full',
        });
    });

    it('never asks for a view or opens a day in compact', () => {
        const onDayOpen = vi.fn();
        const onViewChange = vi.fn();
        draw({ onDayOpen, onViewChange });
        stripDay('2026-12-10').focus();
        fireEvent.keyDown(stripDay('2026-12-10'), { key: 'Enter' });
        fireEvent.click(stripDay('2026-12-10'));
        expect(onDayOpen).not.toHaveBeenCalled();
        expect(onViewChange).not.toHaveBeenCalled();
    });

    it("says the week's title when the week turns, also inside one month", () => {
        draw({}, '2026-12-03');
        fireEvent.click(button('Next week'));
        const label = document
            .querySelector('[data-slot="calendar-view-strip"]')!
            .getAttribute('aria-label');
        expect(status()).toBe(label);
        expect(label).toMatch(/^7\s–\s13 December 2026$/u);
    });

    it('says nothing more when a day of the same week is chosen', () => {
        draw();
        fireEvent.click(stripDay('2026-12-11'));
        expect(pressedDay()).toBe('2026-12-11');
        expect(status()).toBe('');
    });

    it('lists a multi-day job from 00:00 and until 24:00 on the chosen day, and names its part', () => {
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
        draw({ events: long }, '2026-12-08');
        const time = () => rows().map((r) => r.querySelectorAll('span')[2]!.textContent);
        expect(time()).toEqual(['14:00–24:00']);
        fireEvent.click(stripDay('2026-12-09'));
        expect(time()).toEqual(['All day']);
        expect(rows()[0]!.getAttribute('aria-label')).toContain('continued');
        fireEvent.click(stripDay('2026-12-10'));
        expect(time()).toEqual(['00:00–11:00', '22:00–24:00']);
        fireEvent.click(stripDay('2026-12-11'));
        expect(time()).toEqual(['00:00–02:00']);
    });

    it("draws up to three dots per day, in list order, and counts every event in the day's name", () => {
        const extra: CalendarEvent = {
            id: 'late',
            title: 'Late check',
            start: '2026-12-09T18:00:00Z',
        };
        draw({ events: [...events, extra] });
        const day = stripDay('2026-12-09');
        const dots = day.querySelectorAll('[data-slot="calendar-view-strip-dot"]');
        expect(dots).toHaveLength(3);
        // In list order: the service (success), the wheel build (info), the fitting (neutral).
        expect(dots[0]!.classList).toContain('bg-success');
        expect(dots[1]!.classList).toContain('bg-info');
        expect(dots[2]!.classList).toContain('bg-muted-foreground');
        expect(day.getAttribute('aria-label')).toMatch(/, events: 5$/);
    });

    it("draws a colour tone's and a pair's dot in the strip and in a compact row", () => {
        const green = toneFromColour('#00c737', { grounds: toneGrounds() });
        const toned: CalendarEvent[] = events.map((event) =>
            event.id === 'service'
                ? { ...event, tone: { colour: '#00c737' } }
                : event.id === 'wheel'
                  ? { ...event, tone: { wash: '--rental', ink: '--rental-on-wash' } }
                  : event,
        );
        draw({ events: toned }, '2026-12-09');
        const dots = stripDay('2026-12-09').querySelectorAll<HTMLElement>(
            '[data-slot="calendar-view-strip-dot"]',
        );
        for (const cls of colourToneClasses.dot.split(' '))
            expect(dots[0]!.classList).toContain(cls);
        expect(dots[0]!.style.getPropertyValue('--brix-tone-mark')).toBe(green.light.mark);
        expect(dots[0]!.style.getPropertyValue('--brix-tone-mark-dark')).toBe(green.dark.mark);
        for (const cls of customToneClasses.dot.split(' '))
            expect(dots[1]!.classList).toContain(cls);
        expect(dots[1]!.style.getPropertyValue('--brix-tone-wash')).toBe('var(--rental)');
        const [service, wheel] = rows();
        expect(service!.getAttribute('data-tone')).toBe('colour');
        expect(wheel!.getAttribute('data-tone')).toBe('custom');
        expect(service!.querySelector('span')!.style.getPropertyValue('--brix-tone-mark')).toBe(
            green.light.mark,
        );
        expect(wheel!.querySelector('span')!.style.getPropertyValue('--brix-tone-wash')).toBe(
            'var(--rental)',
        );
    });

    it("draws the status slot in a compact row and opens the caller's own event", () => {
        const onEventOpen = vi.fn();
        draw({ onEventOpen, eventStatus: ({ event }) => <i>{event.status}</i> }, '2026-12-09');
        const wheel = rows().find((r) => r.getAttribute('data-event') === 'wheel')!;
        expect(wheel.querySelector('i')!.textContent).toBe('On the bench');
        fireEvent.click(wheel);
        expect(onEventOpen).toHaveBeenLastCalledWith(events[1]);
    });

    it('returns focus to the chosen day on Escape from a row', () => {
        draw({}, '2026-12-09');
        const row = rows()[0]!;
        row.focus();
        fireEvent.keyDown(row, { key: 'Escape' });
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it("keeps the reader's place when the layout changes", () => {
        const { layoutTo } = draw({}, '2026-12-09');
        const wheel = () =>
            document.querySelector<HTMLElement>(
                '[data-slot="calendar-view-event"][data-event="wheel"]',
            )!;
        act(() => wheel().focus());
        layoutTo('full');
        expect(document.activeElement).toBe(wheel());
        expect(document.activeElement?.getAttribute('data-kind')).toBe('timed');
        layoutTo('compact');
        expect(document.activeElement).toBe(wheel());
        expect(document.activeElement?.getAttribute('data-kind')).toBe('day');
        // Focus outside the view is never taken.
        const outside = document.createElement('button');
        document.body.append(outside);
        act(() => outside.focus());
        layoutTo('full');
        expect(document.activeElement).toBe(outside);
    });

    it('says nothing when the layout crosses, after mount or later', () => {
        const screen = viewport(true);
        const { layoutTo } = draw({ layout: 'auto' });
        expect(layout()).toBe('full');
        screen.set(false);
        expect(layout()).toBe('compact');
        expect(status()).toBe('');
        screen.set(true);
        expect(layout()).toBe('full');
        expect(status()).toBe('');
        layoutTo('compact');
        expect(status()).toBe('');
    });

    it('moves focus from the view switch to the chosen day when the layout turns compact', () => {
        const { layoutTo } = draw({ layout: 'full' }, '2026-12-09');
        act(() =>
            document
                .querySelector<HTMLElement>('[data-testid="calendar-view-switch-month"]')!
                .focus(),
        );
        layoutTo('compact');
        expect(document.activeElement?.getAttribute('data-slot')).toBe('calendar-view-strip-day');
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it('clears its pending blur check when it unmounts', () => {
        vi.useFakeTimers();
        try {
            const { view } = draw({}, '2026-12-09');
            const day = stripDay('2026-12-09');
            act(() => day.focus());
            const before = vi.getTimerCount();
            act(() => day.blur());
            const armed = vi.getTimerCount();
            expect(armed).toBeGreaterThan(before);
            view.unmount();
            // The view's own check is the one timer its unmount takes away.
            expect(vi.getTimerCount()).toBe(armed - 1);
        } finally {
            vi.useRealTimers();
        }
    });

    it("draws event-content in a compact row's title, with kind day", () => {
        const scopes: unknown[] = [];
        draw(
            {
                view: 'week',
                eventContent: (scope) => {
                    scopes.push(scope);
                    return <b>#{String(scope.event.id)}</b>;
                },
            },
            '2026-12-09',
        );
        const wheel = rows().find((r) => r.getAttribute('data-event') === 'wheel')!;
        expect(wheel.querySelector('b')!.textContent).toBe('#wheel');
        expect(wheel.textContent).not.toContain('Wheel build');
        expect(scopes).toContainEqual({
            event: events[1],
            view: 'week',
            day: '2026-12-09',
            kind: 'day',
        });
    });

    it("extends a compact row's name with eventLabel", () => {
        draw({ eventLabel: ({ name, day }) => `${name} (${day})` }, '2026-12-09');
        const wheel = rows().find((r) => r.getAttribute('data-event') === 'wheel')!;
        expect(wheel.getAttribute('aria-label')).toMatch(/On the bench \(2026-12-09\)$/);
    });

    it("draws a linked compact row as an anchor with the row's look, and emits no event-open", () => {
        const onEventOpen = vi.fn();
        draw(
            {
                onEventOpen,
                eventHref: (event) => (event.id === 'wheel' ? '#w-1042' : undefined),
            },
            '2026-12-09',
        );
        const wheel = rows().find((r) => r.getAttribute('data-event') === 'wheel')!;
        const plain = rows().find((r) => r.getAttribute('data-event') === 'service')!;
        expect(wheel.tagName).toBe('A');
        expect(wheel.getAttribute('href')).toBe('#w-1042');
        expect(wheel.hasAttribute('type')).toBe(false);
        expect(wheel.getAttribute('data-kind')).toBe('day');
        expect(wheel.className).toBe(plain.className);
        fireEvent.click(wheel);
        expect(onEventOpen).not.toHaveBeenCalled();
    });

    it('returns to the chosen day on Escape from a linked row', () => {
        draw({ eventHref: () => '#w-1042' }, '2026-12-09');
        const row = rows()[0]!;
        expect(row.tagName).toBe('A');
        row.focus();
        fireEvent.keyDown(row, { key: 'Escape' });
        expect(document.activeElement?.getAttribute('data-day')).toBe('2026-12-09');
    });

    it('shows the week number beside the title in compact with weekNumbers', () => {
        draw({ weekNumbers: true });
        expect(root().textContent).toContain('Week 50');
    });
});
