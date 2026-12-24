import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';
import { LinkDoorProvider } from '../../linkDoor';
import { CalendarView, type CalendarViewProps } from './CalendarView';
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
import type { CalendarEvent, CalendarEventScope } from './calendarEvent';

afterEach(cleanup);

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

const base = { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' };
const draw = (props: Partial<CalendarViewProps> = {}) =>
    render(<CalendarView {...base} {...props} />);

const cell = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;
const eventsOf = (id: string) => [
    ...document.querySelectorAll<HTMLElement>(
        `[data-slot="calendar-view-event"][data-event="${id}"]`,
    ),
];
const active = () =>
    [...document.querySelectorAll('[data-slot="calendar-view-day"]')]
        .filter((c) => c.getAttribute('tabindex') === '0')
        .map((c) => c.getAttribute('data-day'));
const key = (day: string, k: string, extra: Record<string, unknown> = {}) =>
    act(() => {
        fireEvent.keyDown(cell(day), { key: k, ...extra });
    });
const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`)!;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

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

describe('CalendarView', () => {
    it('draws a month with today ringed', () => {
        draw();
        expect(slot('calendar-view').getAttribute('data-view')).toBe('month');
        expect(slot('calendar-view-title').textContent).toBe('December 2026');
        const today = cell('2026-12-09');
        expect(today.hasAttribute('data-today')).toBe(true);
        expect(today.getAttribute('aria-current')).toBe('date');
        expect(today.querySelector('span')!.className).toContain(
            'shadow-[inset_0_0_0_1.5px_var(--brand-alt)]',
        );
        expect(cell('2026-11-30').hasAttribute('data-outside')).toBe(true);
        expect(cell('2026-12-10').hasAttribute('aria-current')).toBe(false);
        expect(document.querySelectorAll('[data-slot="calendar-view-day"]')).toHaveLength(35);
        expect(document.querySelector('[role="grid"]')).not.toBeNull();
    });

    it('draws timed events as rows and spans as bars', () => {
        draw();
        const jan = eventsOf('jan');
        expect(jan).toHaveLength(1);
        expect(jan[0]!.getAttribute('data-kind')).toBe('timed');
        expect(jan[0]!.textContent).toContain('10:00');
        const bench = eventsOf('bench');
        expect(bench.map((b) => b.getAttribute('data-kind'))).toEqual(['bar', 'bar', 'bar', 'bar']);
        expect(bench.map((b) => b.getAttribute('data-tone'))).toEqual([
            'warning',
            'warning',
            'warning',
            'warning',
        ]);
        expect(bench[0]!.className).toContain('border-s-(color:--brix-tone-edge)');
        expect(bench[2]!.className).not.toContain('border-s-(color:--brix-tone-edge)');
        expect(bench[0]!.textContent).toBe('Bench 2 out of use');
        expect(bench[1]!.textContent).toBe('');
        expect(bench[2]!.textContent).toBe('Bench 2 out of use');
    });

    it('cuts a crowded day to "+2 more" and opens the rest', async () => {
        draw();
        const more = cell('2026-12-09').querySelector<HTMLElement>(
            '[data-slot="calendar-view-more"]',
        )!;
        expect(more.textContent).toBe('+2 more');
        expect(eventsOf('service')).toHaveLength(1);
        expect(eventsOf('fitting')).toHaveLength(0);
        act(() => more.focus());
        fireEvent.click(more);
        await settle();
        const panel = document.querySelector('[data-slot="popover-panel"]');
        expect(panel).not.toBeNull();
        expect(
            [...panel!.querySelectorAll('[data-slot="calendar-view-event"]')].map((b) =>
                b.getAttribute('data-event'),
            ),
        ).toEqual(['service', 'wheel', 'fitting', 'pick-up']);
        fireEvent.keyDown(panel!, { key: 'Escape' });
        await settle();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(document.activeElement).toBe(more);
    });

    it('walks days with the arrow keys', () => {
        draw();
        expect(active()).toEqual(['2026-12-09']);
        key('2026-12-09', 'ArrowRight');
        expect(active()).toEqual(['2026-12-10']);
        expect(document.activeElement).toBe(cell('2026-12-10'));
        key('2026-12-10', 'ArrowDown');
        expect(active()).toEqual(['2026-12-17']);
        key('2026-12-17', 'Home');
        expect(active()).toEqual(['2026-12-14']);
        key('2026-12-14', 'End');
        expect(active()).toEqual(['2026-12-20']);
        key('2026-12-20', 'ArrowUp');
        expect(active()).toEqual(['2026-12-13']);
        key('2026-12-13', 'ArrowLeft');
        expect(active()).toEqual(['2026-12-12']);
        key('2026-12-12', 'Home', { ctrlKey: true });
        expect(active()).toEqual(['2026-11-30']);
        key('2026-11-30', 'End', { ctrlKey: true });
        expect(active()).toEqual(['2027-01-03']);
    });

    it('follows the reading direction', () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            draw();
            key('2026-12-09', 'ArrowLeft');
            expect(active()).toEqual(['2026-12-10']);
            key('2026-12-10', 'ArrowRight');
            expect(active()).toEqual(['2026-12-09']);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    it('asks for the next range on PageDown and on Next', () => {
        const dates: string[] = [];
        const ranges: unknown[] = [];
        const view = draw({
            onDateChange: (d) => dates.push(d),
            onRangeChange: (r) => ranges.push(r),
        });
        key('2026-12-09', 'PageDown');
        expect(dates.at(-1)).toBe('2027-01-09');
        expect(ranges[0]).toEqual({
            view: 'month',
            start: '2026-11-30',
            end: '2027-01-03',
            layout: 'full',
        });
        view.rerender(
            <CalendarView
                {...base}
                date="2027-01-09"
                onDateChange={(d) => dates.push(d)}
                onRangeChange={(r) => ranges.push(r)}
            />,
        );
        expect(ranges.at(-1)).toEqual({
            view: 'month',
            start: '2026-12-28',
            end: '2027-01-31',
            layout: 'full',
        });
        fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Next month"]')!);
        expect(dates.at(-1)).toBe('2027-02-09');
        fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Previous month"]')!);
        expect(dates.at(-1)).toBe('2026-12-09');
    });

    it('tabs from the active day into its events and out', () => {
        draw();
        const tabbable = (id: string) => eventsOf(id).map((e) => e.getAttribute('tabindex'));
        expect(tabbable('service')).toEqual(['0']);
        expect(tabbable('wheel')).toEqual(['0']);
        expect(
            cell('2026-12-09')
                .querySelector('[data-slot="calendar-view-more"]')!
                .getAttribute('tabindex'),
        ).toBe('0');
        expect(tabbable('jan')).toEqual(['-1']);
        expect(tabbable('bench')).toEqual(['-1', '-1', '-1', '-1']);
    });

    it("opens an event, runs the consumer's onEventOpen, and returns to its day on Escape", () => {
        const opened: string[] = [];
        draw({ onEventOpen: (e) => opened.push(String(e.id)) });
        const row = eventsOf('wheel')[0]!;
        fireEvent.click(row);
        expect(opened).toEqual(['wheel']);
        act(() => row.focus());
        fireEvent.keyDown(row, { key: 'Escape' });
        expect(document.activeElement).toBe(cell('2026-12-09'));
    });

    it('opens a day only with a listener', () => {
        const first = draw();
        key('2026-12-09', 'Enter');
        first.unmount();
        const opened: string[] = [];
        draw({ onDayOpen: (d) => opened.push(d) });
        key('2026-12-09', 'Enter');
        key('2026-12-09', 'Enter', { repeat: true });
        expect(opened).toEqual(['2026-12-09']);
    });

    it('names days and events', () => {
        draw();
        expect(cell('2026-12-09').getAttribute('aria-label')).toBe(
            'Wednesday 9 December, today, events: 4',
        );
        expect(cell('2026-12-10').getAttribute('aria-label')).toBe('Thursday 10 December, 1 event');
        expect(cell('2026-12-08').getAttribute('aria-label')).toBe('Tuesday 8 December');
        expect(eventsOf('wheel')[0]!.getAttribute('aria-label')).toBe(
            '11:30, Wheel build, On the bench',
        );
        expect(eventsOf('visit')[0]!.getAttribute('aria-label')).toBe('All day, Supplier visit');
    });

    it('writes a title as text, never as markup', () => {
        draw({ events: [{ id: 'x', title: '<b>bold</b>', start: '2026-12-10T09:00:00Z' }] });
        const row = eventsOf('x')[0]!;
        expect(row.querySelector('b')).toBeNull();
        expect(row.textContent).toContain('<b>bold</b>');
    });

    it('draws week numbers', () => {
        draw({ weekNumbers: true });
        expect(
            [...document.querySelectorAll('[data-slot="calendar-view-week-number"]')].map(
                (n) => n.textContent,
            ),
        ).toEqual(['49', '50', '51', '52', '53']);
    });

    it('draws a week with overlaps side by side and the now line only this week', () => {
        const view = draw({ view: 'week', hours: [8, 15] });
        expect(slot('calendar-view').getAttribute('data-view')).toBe('week');
        expect(document.querySelectorAll('[data-slot="calendar-view-day"]')).toHaveLength(7);
        const wheel = eventsOf('wheel')[0]!;
        const fitting = eventsOf('fitting')[0]!;
        expect(wheel.getAttribute('data-kind')).toBe('block');
        expect(wheel.style.top).toBe('140px');
        expect(wheel.style.width).toBe(fitting.style.width);
        expect(wheel.style.insetInlineStart).not.toBe(fitting.style.insetInlineStart);
        expect(eventsOf('visit')[0]!.getAttribute('data-kind')).toBe('bar');
        expect(slot('calendar-view-now').style.top).toBe('107px');
        expect(slot('calendar-view-title').textContent).toMatch(/7\s*–\s*13 December 2026/);
        view.rerender(<CalendarView {...base} view="week" hours={[8, 15]} date="2026-12-16" />);
        expect(document.querySelector('[data-slot="calendar-view-now"]')).toBeNull();
        key('2026-12-14', 'ArrowDown');
        expect(active()).toEqual(['2026-12-14']);
    });

    it('draws the agenda with day headings and the status slot', () => {
        draw({ view: 'agenda', eventStatus: ({ event }) => <i>{event.status ?? ''}</i> });
        const days = [...document.querySelectorAll('[data-slot="calendar-view-agenda-day"]')];
        expect(days.map((d) => d.querySelector('h3')!.textContent)).toEqual([
            'Wednesday 9 DecemberToday',
            'Thursday 10 December',
            'Friday 11 December',
            'Saturday 12 December',
            'Sunday 13 December',
        ]);
        expect(document.querySelector('[role="grid"]')).toBeNull();
        const row = eventsOf('wheel')[0]!;
        expect(row.tagName).toBe('BUTTON');
        expect(row.textContent).toContain('11:30–13:00');
        expect(row.querySelector('i')!.textContent).toBe('On the bench');
        expect(eventsOf('visit')[0]!.textContent).toContain('All day');
    });

    it('says when the agenda range is empty', () => {
        const { container } = draw({ view: 'agenda', date: '2026-12-23', events: [] });
        expect(container.textContent).toContain('Nothing planned');
        expect(container.textContent).toMatch(
            /There are no events between 21 December and 27 December\./,
        );
    });

    it('switches the view, controlled and uncontrolled', () => {
        const seen: string[] = [];
        const { rerender } = render(
            <CalendarView
                events={events}
                now={NOW}
                timeZone="UTC"
                locale="en-GB"
                onViewChange={(v) => seen.push(v)}
            />,
        );
        expect(slot('calendar-view').getAttribute('data-view')).toBe('month');
        fireEvent.click(document.querySelector('[data-testid="calendar-view-switch-week"]')!);
        expect(seen.at(-1)).toBe('week');
        expect(slot('calendar-view').getAttribute('data-view')).toBe('week');
        rerender(
            <CalendarView
                events={events}
                now={NOW}
                timeZone="UTC"
                locale="en-GB"
                view="agenda"
                onViewChange={(v) => seen.push(v)}
            />,
        );
        expect(slot('calendar-view').getAttribute('data-view')).toBe('agenda');
        fireEvent.click(document.querySelector('[data-testid="calendar-view-switch-month"]')!);
        expect(seen.at(-1)).toBe('month');
        expect(slot('calendar-view').getAttribute('data-view')).toBe('agenda');
    });

    it('starts the week where the date fields do unless weekStart says otherwise', () => {
        const first = () => document.querySelector('[role="columnheader"]')!.textContent;
        // The date defaults' week start, as a date picker on the same page reads it: Monday.
        const us = draw({ locale: 'en-US' });
        expect(first()).toBe('Mon');
        us.unmount();
        const local = draw({ locale: 'en-US', weekStart: 'locale' });
        expect(first()).toBe('Sun');
        local.unmount();
        const mon = draw({ locale: 'en-US', weekStart: 'mon' });
        expect(first()).toBe('Mon');
        mon.unmount();
        draw({ weekStart: 'sun' });
        expect(first()).toBe('Sun');
    });

    it('reads the language from the document when it is given none', () => {
        document.documentElement.lang = 'de';
        try {
            draw({ locale: undefined });
            expect(slot('calendar-view-title').textContent).toBe('Dezember 2026');
        } finally {
            document.documentElement.lang = '';
        }
    });

    it('draws instants in the given time zone', () => {
        const late = [{ id: 'late', title: 'Late drop-off', start: '2026-12-09T23:30:00Z' }];
        const utc = draw({ events: late });
        expect(cell('2026-12-09').querySelectorAll('[data-event="late"]')).toHaveLength(1);
        utc.unmount();
        draw({ events: late, timeZone: 'Europe/Berlin' });
        expect(cell('2026-12-10').querySelectorAll('[data-event="late"]')).toHaveLength(1);
        expect(cell('2026-12-10').textContent).toContain('00:30');
    });

    it('announces the range title on change, and again when it repeats', () => {
        const view = draw();
        const status = () => slot('calendar-view-status');
        expect(status().getAttribute('role')).toBe('status');
        expect(status().textContent).toBe('');
        fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Next month"]')!);
        view.rerender(<CalendarView {...base} date="2027-01-09" />);
        expect(status().textContent).toBe('January 2027');
        fireEvent.click(
            [...document.querySelectorAll('button')].find((b) => b.textContent === 'Today')!,
        );
        view.rerender(<CalendarView {...base} date="2026-12-09" />);
        const first = status().textContent!;
        expect(first.replace('\u200B', '')).toBe('December 2026');
        fireEvent.click(
            [...document.querySelectorAll('button')].find((b) => b.textContent === 'Today')!,
        );
        expect(status().textContent).not.toBe(first);
        expect(status().textContent!.replace('\u200B', '')).toBe('December 2026');
    });

    it('keeps the ring inset inside the grid, and every button is a plain button', () => {
        draw();
        expect(cell('2026-12-09').className).toContain('focus-visible:ring-inset');
        expect(eventsOf('wheel')[0]!.className).toContain('focus-visible:ring-inset');
        for (const button of document.querySelectorAll('button'))
            expect(button.getAttribute('type')).toBe('button');
    });

    it('keeps an unchanged event when one changes', () => {
        const many: CalendarEvent[] = Array.from({ length: 2000 }, (_, i) => ({
            id: `e${i}`,
            title: `Job ${i}`,
            start: Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9)),
        }));
        const view = draw({ events: many });
        const drawn = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="calendar-view-event"]'),
        ];
        const changed = drawn[0]!.getAttribute('data-event')!;
        const kept = drawn[1]!;
        const at = many.findIndex((e) => e.id === changed);
        const next = many.slice();
        next[at] = { ...many[at]!, title: 'Moved job' };
        view.rerender(<CalendarView {...base} events={next} />);
        expect(document.querySelector(`[data-event="${changed}"]`)!.textContent).toContain(
            'Moved job',
        );
        expect(document.querySelector(`[data-event="${kept.getAttribute('data-event')}"]`)).toBe(
            kept,
        );
    });

    it("keeps a consumer's ref and props on the root, and survives StrictMode", () => {
        const ref = createRef<HTMLDivElement>();
        render(
            <StrictMode>
                <CalendarView {...base} ref={ref} id="bench-calendar" className="mt-4" />
            </StrictMode>,
        );
        expect(ref.current).toBe(slot('calendar-view'));
        expect(ref.current!.id).toBe('bench-calendar');
        expect(ref.current!.className).toContain('mt-4');
    });

    it('moves the range in its own state when uncontrolled', () => {
        function Host() {
            const [seen, setSeen] = useState('');
            return (
                <>
                    <CalendarView
                        events={events}
                        now={NOW}
                        timeZone="UTC"
                        locale="en-GB"
                        onRangeChange={(r) => setSeen(r.start)}
                    />
                    <output>{seen}</output>
                </>
            );
        }
        render(<Host />);
        fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Next month"]')!);
        expect(slot('calendar-view-title').textContent).toBe('January 2027');
        expect(document.querySelector('output')!.textContent).toBe('2026-12-28');
    });
});

describe('CalendarView, after the review', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('keeps the focus on Today, Previous and Next after a keyboard move', () => {
        draw({ date: undefined, defaultDate: '2026-12-09' });
        act(() => cell('2026-12-09').focus());
        key('2026-12-09', 'ArrowRight');
        expect(document.activeElement).toBe(cell('2026-12-10'));
        for (const name of ['Next month', 'Previous month']) {
            const button = document.querySelector<HTMLElement>(`[aria-label="${name}"]`)!;
            act(() => button.focus());
            fireEvent.click(button);
            expect(document.activeElement, name).toBe(button);
        }
        const today = [...document.querySelectorAll('button')].find(
            (b) => b.textContent === 'Today',
        )!;
        act(() => today.focus());
        fireEvent.click(today);
        expect(document.activeElement).toBe(today);
    });

    it('draws today for a date it cannot read, and says so once in development', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const date of ['09.12.2026', 'garbage']) {
            const view = draw({ date });
            expect(slot('calendar-view-title').textContent).toBe('December 2026');
            expect(document.querySelectorAll('[data-slot="calendar-view-day"]')).toHaveLength(35);
            view.rerender(<CalendarView {...base} date={date} events={events.slice()} />);
            view.unmount();
        }
        expect(warn).toHaveBeenCalledTimes(2);
        expect(String(warn.mock.calls[0]![0])).toContain('09.12.2026');
        draw({ date: '2026-12-09T10:00:00Z', timeZone: 'Mars/Olympus' });
        expect(slot('calendar-view-title').textContent).toBe('December 2026');
        expect(warn).toHaveBeenCalledTimes(3);
        expect(String(warn.mock.calls[2]![0])).toContain('Mars/Olympus');
    });

    it('needs a new events array: an array changed in place is drawn by no view', () => {
        const added: CalendarEvent = {
            id: 'added',
            title: 'Added job',
            start: '2026-12-10T08:00:00Z',
        };
        for (const view of ['month', 'week', 'agenda'] as const) {
            const list = [events[0]!];
            const drawn = draw({ events: list, view });
            list.push(added);
            drawn.rerender(<CalendarView {...base} events={list} view={view} />);
            expect(document.querySelectorAll('[data-event="added"]'), view).toHaveLength(0);
            drawn.rerender(<CalendarView {...base} events={[...list]} view={view} />);
            expect(document.querySelectorAll('[data-event="added"]'), view).toHaveLength(1);
            drawn.unmount();
        }
    });

    it('announces only the range the parent draws, however late it answers', async () => {
        function Host() {
            const [date, setDate] = useState('2026-12-09');
            return (
                <CalendarView
                    {...base}
                    date={date}
                    onDateChange={(next) => setTimeout(() => setDate(next), 0)}
                />
            );
        }
        render(<Host />);
        const said: string[] = [];
        fireEvent.click(document.querySelector<HTMLElement>('[aria-label="Next month"]')!);
        said.push(slot('calendar-view-status').textContent!);
        await settle();
        said.push(slot('calendar-view-status').textContent!);
        expect(said.filter((s) => s !== '')).toEqual(['January 2027']);
    });

    it('leaves Home and End with Alt or Meta to the browser, Ctrl with them too', () => {
        draw();
        const modifiers: Record<string, boolean>[] = [
            { altKey: true },
            { metaKey: true },
            { ctrlKey: true, altKey: true },
            { ctrlKey: true, metaKey: true },
        ];
        for (const mods of modifiers) {
            for (const k of ['Home', 'End']) {
                const unhandled = fireEvent.keyDown(cell('2026-12-09'), { key: k, ...mods });
                expect(unhandled, `${k} ${Object.keys(mods).join('+')}`).toBe(true);
                expect(active()).toEqual(['2026-12-09']);
            }
        }
    });

    it('leaves an arrow with Alt, Ctrl or Meta to the browser, and Up and Down in a week', () => {
        const view = draw();
        for (const mod of ['altKey', 'ctrlKey', 'metaKey']) {
            const unhandled = fireEvent.keyDown(cell('2026-12-09'), {
                key: 'ArrowLeft',
                [mod]: true,
            });
            expect(unhandled, mod).toBe(true);
            expect(active()).toEqual(['2026-12-09']);
        }
        view.rerender(<CalendarView {...base} view="week" />);
        expect(fireEvent.keyDown(cell('2026-12-09'), { key: 'ArrowDown' })).toBe(true);
    });

    it('makes the day of a focused event the active day', () => {
        draw();
        act(() => eventsOf('jan')[0]!.focus());
        expect(active()).toEqual(['2026-12-10']);
        expect(eventsOf('jan')[0]!.getAttribute('tabindex')).toBe('0');
    });

    it('names a span by its days, a later piece as continued, "+n more" by its day', () => {
        draw({ weekNumbers: true });
        const bench = eventsOf('bench');
        expect(bench[0]!.getAttribute('aria-label')).toBe(
            'All day, Bench 2 out of use, 12 December to 15 December',
        );
        expect(bench[1]!.getAttribute('aria-label')).toBe(
            'All day, Bench 2 out of use, 12 December to 15 December, continued',
        );
        expect(
            cell('2026-12-09')
                .querySelector('[data-slot="calendar-view-more"]')!
                .getAttribute('aria-label'),
        ).toBe('2 more on Wednesday 9 December');
        expect(
            document
                .querySelectorAll('[data-slot="calendar-view-week-number"]')[1]!
                .getAttribute('aria-label'),
        ).toBe('Week 50');
    });

    it('draws a bar title across the pieces it joins, later pieces carrying no text', () => {
        draw();
        const bench = eventsOf('bench');
        expect(bench[0]!.querySelector('span')!.style.width).toBe('calc(200% + 13px)');
        expect(bench[1]!.textContent).toBe('');
        expect(bench[1]!.className).toContain('static');
        expect(bench[0]!.className).not.toContain('static');
        expect(bench[0]!.className).toContain('ps-[3px]');
    });

    it('runs a bar title over its pieces in the week, in a layer above every column head', () => {
        draw({ view: 'week' });
        const bench = eventsOf('bench');
        expect(bench).toHaveLength(2);
        // The pieces carry no title of their own; a layer after the seven columns draws it.
        expect(bench[0]!.textContent).toBe('');
        expect(bench[1]!.textContent).toBe('');
        const layer = document.querySelector<HTMLElement>(
            '[data-slot="calendar-view-grid"] > [aria-hidden="true"]',
        )!;
        for (const name of ['pointer-events-none', 'sticky', 'top-0', 'z-10', 'h-0']) {
            expect(layer.classList.contains(name)).toBe(true);
        }
        const columns = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="calendar-view-day"]'),
        ];
        expect(
            columns.every(
                (c) => c.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING,
            ),
        ).toBe(true);
        expect(columns[6]!.style.gridColumn).toBe('7');
        const title = layer.querySelector('span')!;
        expect(title.textContent).toBe('Bench 2 out of use');
        expect(title.className).toContain('truncate');
        // Five columns in, two wide (jsdom folds the sum: 5/7 and 2/7 of the grid).
        // Seven columns unless the grid writes `--brix-calendar-days`: 5/7 and 2/7 of the layer.
        expect(title.style.insetInlineStart).toBe(
            'calc(5 * 100% / var(--brix-calendar-days, 7) + 11px)',
        );
        expect(title.style.width).toBe('calc(2 * 100% / var(--brix-calendar-days, 7) - 21px)');
        // Lane 0: 40px at the normal lane, and the lane a property the touch size can set.
        expect(title.style.top).toContain('var(--brix-calendar-lane, 20px)');
        expect(atNormalLane(title.style.top)).toBe(40);
        // A one-day bar keeps its title in its own piece.
        expect(eventsOf('visit')[0]!.textContent).toBe('Supplier visit');
    });

    it('lets a press on a later piece reach that piece, in the month and in the week', () => {
        for (const view of ['month', 'week'] as const) {
            const opened: CalendarEvent[] = [];
            const drawn = draw({ view, onEventOpen: (e) => opened.push(e) });
            // The title box runs over the later piece and takes no pointer events.
            for (const span of document.querySelectorAll('[data-kind="bar"] span')) {
                expect(span.className).toContain('pointer-events-none');
            }
            const later = eventsOf('bench')[1]!;
            let target: EventTarget | null = null;
            later.addEventListener('click', (e) => (target = e.target), { once: true });
            act(() => {
                later.focus();
                later.click();
            });
            expect(target).toBe(later);
            expect(opened).toEqual([events.find((e) => e.id === 'bench')]);
            expect(opened[0]).toBe(events.find((e) => e.id === 'bench'));
            expect(active()).toEqual(['2026-12-13']);
            drawn.unmount();
        }
    });

    it('splits a short night job at midnight in the week, named by its real times', () => {
        const night: CalendarEvent = {
            id: 'night',
            title: 'Night job',
            start: '2026-12-09T22:30:00Z',
            end: '2026-12-09T23:15:00Z',
        };
        const view = draw({ view: 'week', events: [night], timeZone: 'Europe/Berlin' });
        const pieces = eventsOf('night');
        expect(pieces.map((p) => p.getAttribute('data-kind'))).toEqual(['block', 'block']);
        expect(pieces.map((p) => p.getAttribute('aria-label'))).toEqual([
            '23:30–00:15, Night job',
            '23:30–00:15, Night job, continued',
        ]);
        expect(pieces[1]!.className).not.toContain('border-s-(color:--brix-tone-edge)');
        view.unmount();
        draw({ events: [night], timeZone: 'Europe/Berlin' });
        expect(eventsOf('night')).toHaveLength(1);
        expect(eventsOf('night')[0]!.getAttribute('data-kind')).toBe('timed');
    });

    it('keeps a block outside the hours inside the hour box', () => {
        draw({
            view: 'week',
            hours: [8, 15],
            events: [
                { id: 'early', title: 'Early', start: '2026-12-09T06:00:00Z' },
                { id: 'late', title: 'Late', start: '2026-12-09T18:00:00Z' },
            ],
        });
        const top = (id: string) => parseInt(eventsOf(id)[0]!.style.top);
        const height = (id: string) => parseInt(eventsOf(id)[0]!.style.height);
        expect(top('early')).toBe(0);
        expect(top('late') + height('late')).toBeLessThanOrEqual(7 * 40);
    });

    it('does not shift the first hour under the head', () => {
        draw({ view: 'week', hours: [8, 10] });
        const hours = [...document.querySelectorAll('[aria-hidden="true"] > div')].slice(1);
        expect(hours[0]!.className).toContain('translate-y-0');
        expect(hours[1]!.className).not.toContain('translate-y-0');
    });

    it('writes the Gregorian month and the day numbers in the language', () => {
        const digits = new Intl.NumberFormat('fa-IR', { useGrouping: false });
        draw({ locale: 'fa-IR' });
        expect(slot('calendar-view-title').textContent).toContain(digits.format(2026));
        expect(cell('2026-12-09').querySelector('span')!.textContent).toBe(digits.format(9));
    });

    it('draws the bare day number in CJK languages, and keeps the full date in the name', () => {
        for (const locale of ['ja-JP', 'zh-CN', 'ko-KR']) {
            const view = draw({ locale });
            expect(cell('2026-12-09').querySelector('span')!.textContent).toBe('9');
            expect(cell('2026-12-31').querySelector('span')!.textContent).toBe('31');
            const full = new Intl.DateTimeFormat(locale, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                calendar: 'gregory',
                timeZone: 'UTC',
            }).format(Date.UTC(2026, 11, 9));
            expect(cell('2026-12-09').getAttribute('aria-label')).toContain(full);
            view.unmount();
        }
    });

    it('draws no status holder when eventStatus is not given', () => {
        draw({ view: 'agenda' });
        expect(eventsOf('wheel')[0]!.querySelectorAll('span')).toHaveLength(3);
    });

    it('puts the now line at the clock at once when the view, the zone or now changes', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-09T09:00:00Z'));
        const props = { events: [], locale: 'en-GB', date: '2026-12-09' };
        const view = render(<CalendarView {...props} view="month" timeZone="UTC" />);
        const line = () => slot('calendar-view-now').style.top;
        act(() => {
            vi.advanceTimersByTime(6 * 60 * 60_000);
        });
        // Month to week: 15:00, read as the view changes, not at the next tick.
        view.rerender(<CalendarView {...props} view="week" timeZone="UTC" />);
        expect(line()).toBe('600px');
        view.rerender(<CalendarView {...props} view="agenda" timeZone="UTC" />);
        act(() => {
            vi.advanceTimersByTime(60 * 60_000 + 30_000);
        });
        // Agenda to week: 16:00.
        view.rerender(<CalendarView {...props} view="week" timeZone="UTC" />);
        expect(line()).toBe('640px');
        view.rerender(<CalendarView {...props} view="month" timeZone="UTC" />);
        act(() => {
            vi.advanceTimersByTime(30 * 60_000);
        });
        // A new zone with the view: 16:30 UTC is 17:30 in Berlin.
        view.rerender(<CalendarView {...props} view="week" timeZone="Europe/Berlin" />);
        expect(line()).toBe('700px');
        // A given now, then none: the clock again, not the clock at mount.
        view.rerender(<CalendarView {...props} view="week" timeZone="UTC" now={NOW} />);
        expect(line()).toBe('427px');
        act(() => {
            vi.advanceTimersByTime(30 * 60_000);
        });
        view.rerender(<CalendarView {...props} view="week" timeZone="UTC" />);
        expect(line()).toBe('680px');
        view.unmount();
        vi.useRealTimers();
    });

    it('moves today on with the clock without now, one interval under StrictMode, none after', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-12-09T23:59:30Z'));
        const view = render(
            <StrictMode>
                <CalendarView events={[]} timeZone="UTC" locale="en-GB" date="2026-12-09" />
            </StrictMode>,
        );
        expect(document.querySelector('[data-today]')!.getAttribute('data-day')).toBe('2026-12-09');
        expect(vi.getTimerCount()).toBe(1);
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(document.querySelector('[data-today]')!.getAttribute('data-day')).toBe('2026-12-10');
        view.unmount();
        expect(vi.getTimerCount()).toBe(0);
        render(<CalendarView events={[]} now={NOW} timeZone="UTC" locale="en-GB" />);
        expect(vi.getTimerCount()).toBe(0);
    });
});

describe('toneParts', () => {
    // Fails if: a state tone's start edge stops naming its role, or info loses its fallback.
    it('draws each state tone edge in its role, info with the primary as fallback', () => {
        const edge = (tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger') =>
            toneParts(tone).style['--brix-tone-edge'];
        expect(edge('neutral')).toBe('var(--muted-foreground)');
        expect(edge('info')).toBe('var(--info, var(--primary))');
        expect(edge('success')).toBe('var(--success)');
        expect(edge('warning')).toBe('var(--warning)');
        expect(edge('danger')).toBe('var(--destructive)');
    });

    describe('CalendarView week geometry at the normal lane', () => {
        // Fails if: the all-day row, its lanes, the hour column's head or a run-on title's top moves
        // by a pixel at the normal size now that the lane is `--brix-calendar-lane`.
        it('draws the all-day row, its lanes and the hour head as it did, lane by lane', () => {
            const allDay = (n: number): CalendarEvent[] =>
                Array.from({ length: n }, (_, i) => ({
                    id: `long-${i}`,
                    title: `Bench ${i + 1} out of use`,
                    start: '2026-12-07',
                    end: '2026-12-10',
                    allDay: true,
                }));
            for (const lanes of [0, 1, 2, 3]) {
                const { container, unmount } = draw({ view: 'week', events: allDay(lanes) });
                const row = container.querySelector('[data-slot="calendar-view-day"]')!
                    .firstElementChild!.lastElementChild as HTMLElement;
                const before = Math.max(26, lanes * 20 + 6);
                expect(row.style.height).toContain('var(--brix-calendar-lane, 20px)');
                expect(atNormalLane(row.style.height)).toBe(before);
                expect(row.style.gridTemplateRows).toBe(
                    `repeat(${Math.max(1, lanes)}, var(--brix-calendar-lane, 20px))`,
                );
                const head = container.querySelector<HTMLElement>('[aria-hidden="true"] > div')!;
                expect(atNormalLane(head.style.height)).toBe(36 + before);
                const titles = container.querySelectorAll<HTMLElement>(
                    '[data-slot="calendar-view-run-on"]',
                );
                expect(titles).toHaveLength(lanes);
                for (const [lane, title] of [...titles].entries())
                    expect(atNormalLane(title.style.top)).toBe(40 + 20 * lane);
                unmount();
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
    const classesOf = (element: Element) => element.className.split(/\s+/);

    it('lists every event of a crowded day with showAllEvents, and draws no "+n more"', () => {
        draw({ showAllEvents: true });
        const day = cell('2026-12-09');
        expect(
            [...day.querySelectorAll('[data-slot="calendar-view-event"]')].map((e) =>
                e.getAttribute('data-event'),
            ),
        ).toEqual(['service', 'wheel', 'fitting', 'pick-up']);
        expect(document.querySelector('[data-slot="calendar-view-more"]')).toBeNull();
        // The week row holds a lane for every row of its fullest day, as its own tracks.
        expect(
            day.closest<HTMLElement>('[data-slot="calendar-view-week"]')!.style.gridTemplateRows,
        ).toBe(monthWeekTracks(4));
        expect(classesOf(day)).toEqual(
            expect.arrayContaining(['row-span-full', 'grid-rows-subgrid']),
        );
    });

    it('walks every event of the active day with Tab when all are shown', () => {
        draw({ showAllEvents: true });
        for (const id of ['service', 'wheel', 'fitting', 'pick-up'])
            expect(eventsOf(id).map((e) => e.getAttribute('tabindex'))).toEqual(['0']);
        expect(eventsOf('jan').map((e) => e.getAttribute('tabindex'))).toEqual(['-1']);
    });

    it("keeps a bar's pieces in one row across days when all are shown", () => {
        draw({ showAllEvents: true, events: [...events, rack] });
        const pieces = eventsOf('rack');
        expect(pieces).toHaveLength(2);
        const rows = pieces.map((p) => p.style.gridRow);
        expect(rows[0]).not.toBe('');
        expect(rows[1]).toBe(rows[0]);
        expect(
            cell('2026-12-09').querySelectorAll('[data-slot="calendar-view-event"]'),
        ).toHaveLength(5);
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
        const rowsOf = () => eventsOf('stand').map((p) => p.style.gridRow);
        const all = draw({ showAllEvents: true, events: stacked });
        const rows = rowsOf();
        expect(rows).toHaveLength(2);
        expect(rows[1]).toBe(rows[0]);
        // The day number is row 1 and three rows follow; lane 3 is a fourth lane the week row
        // holds as an explicit track, so both pieces stand in it.
        expect(rows[0]).toBe('5');
        expect(
            eventsOf('stand')[0]!.closest<HTMLElement>('[data-slot="calendar-view-week"]')!.style
                .gridTemplateRows,
        ).toBe(monthWeekTracks(4));
        all.unmount();
        draw({ events: stacked });
        const folded = rowsOf();
        expect(folded).toHaveLength(1);
        expect(folded[0]).not.toBe(rows[0]);
    });

    it('draws the fold exactly as before without showAllEvents', () => {
        draw();
        const day = cell('2026-12-09');
        expect(day.querySelector('[data-slot="calendar-view-more"]')).not.toBeNull();
        expect(
            day.closest<HTMLElement>('[data-slot="calendar-view-week"]')!.style.gridTemplateRows,
        ).toBe('');
    });
});

describe('CalendarView, event content', () => {
    const eventContent = ({ kind, event, day }: CalendarEventScope) =>
        `${kind}:${event.title}:${day}`;
    /** The element of a row that holds its title: the one whose class is the label's alone. */
    const labelOf = (row: Element) =>
        [...row.children].find((c) => c.className === CALENDAR_LABEL)!;

    it('draws event-content in place of the title in the month, with its scope', () => {
        draw({ eventContent });
        const wheel = eventsOf('wheel')[0]!;
        expect(labelOf(wheel).textContent).toBe('timed:Wheel build:2026-12-09');
        const [dot, time] = [...wheel.children];
        expect(dot!.className).toContain(CALENDAR_DOT);
        expect(time!.textContent).toBe('11:30');
        const bench = eventsOf('bench');
        expect(bench[0]!.textContent).toBe('bar:Bench 2 out of use:2026-12-12');
        expect(bench[1]!.textContent).toBe('');
        expect(bench[2]!.textContent).toBe('bar:Bench 2 out of use:2026-12-14');
    });

    it("draws event-content in the week's blocks and run-on titles, and nowhere on a titleless piece", () => {
        draw({ view: 'week', eventContent });
        const block = eventsOf('wheel')[0]!;
        expect(block.querySelector(`[class="${CALENDAR_BLOCK_TITLE}"]`)!.textContent).toBe(
            'block:Wheel build:2026-12-09',
        );
        expect(slot('calendar-view-run-on').textContent).toBe('bar:Bench 2 out of use:2026-12-12');
        expect(eventsOf('bench').map((b) => b.textContent)).toEqual(['', '']);
        expect(eventsOf('visit')[0]!.textContent).toBe('bar:Supplier visit:2026-12-11');
    });

    it('draws event-content in the agenda row and in the "+n more" list', async () => {
        const view = draw({
            view: 'agenda',
            eventContent,
            eventStatus: ({ event }) => <i>{event.status ?? ''}</i>,
        });
        const label = labelOf(eventsOf('wheel')[0]!);
        expect(label.textContent).toBe('agenda:Wheel build:2026-12-09');
        expect(label.nextElementSibling!.querySelector('i')!.textContent).toBe('On the bench');
        view.unmount();
        draw({ eventContent });
        const more = slot('calendar-view-more');
        act(() => more.focus());
        fireEvent.click(more);
        await settle();
        const rows = [
            ...document.querySelectorAll(
                '[data-slot="popover-panel"] [data-slot="calendar-view-event"]',
            ),
        ];
        expect(rows.map((r) => labelOf(r).textContent)).toEqual([
            'timed:Service, Mara Linden:2026-12-09',
            'timed:Wheel build:2026-12-09',
            'timed:Fitting, Ida Roth:2026-12-09',
            'timed:Pick-up #1042:2026-12-09',
        ]);
    });

    it("keeps the built name and the title's classes with event-content", () => {
        const read = () =>
            [...document.querySelectorAll('[data-slot="calendar-view-event"]')].map((e) => [
                e.getAttribute('aria-label'),
                e.className,
                labelOf(e)?.className,
            ]);
        for (const view of ['month', 'week', 'agenda'] as const) {
            const plain = draw({ view });
            const names = read();
            plain.unmount();
            const given = draw({ view, eventContent });
            expect(read()).toEqual(names);
            given.unmount();
        }
    });

    it('writes the title as before with no event-content', () => {
        draw({ events: [{ id: 'x', title: '<b>bold</b>', start: '2026-12-10T09:00:00Z' }] });
        const row = eventsOf('x')[0]!;
        expect(labelOf(row).textContent).toBe('<b>bold</b>');
        expect(row.querySelector('b')).toBeNull();
    });
});

describe('CalendarView, event names', () => {
    const bench2 = ({ name }: { name: string }) => `${name}, bench 2`;
    const names = (id: string) => eventsOf(id).map((e) => e.getAttribute('aria-label')!);

    it("extends an event's name with eventLabel in every view", async () => {
        const built = draw();
        const month = { wheel: names('wheel'), bench: names('bench') };
        built.unmount();
        draw({ eventLabel: bench2 });
        expect(names('wheel')).toEqual(month.wheel.map((n) => `${n}, bench 2`));
        expect(names('bench')).toEqual(month.bench.map((n) => `${n}, bench 2`));
        const more = slot('calendar-view-more');
        act(() => more.focus());
        fireEvent.click(more);
        await settle();
        const listed = [
            ...document.querySelectorAll(
                '[data-slot="popover-panel"] [data-slot="calendar-view-event"]',
            ),
        ];
        expect(listed).toHaveLength(4);
        for (const row of listed) expect(row.getAttribute('aria-label')).toMatch(/, bench 2$/);
        expect(listed[1]!.getAttribute('aria-label')).toBe(`${month.wheel[0]}, bench 2`);
        cleanup();
        for (const view of ['week', 'agenda'] as const) {
            const plain = draw({ view });
            const before = names('wheel');
            plain.unmount();
            const given = draw({ view, eventLabel: bench2 });
            expect(names('wheel')).toEqual(before.map((n) => `${n}, bench 2`));
            given.unmount();
        }
    });

    it('hands eventLabel the day the piece is drawn on', () => {
        const calls: { id: string | number; day: string; name: string }[] = [];
        draw({
            eventLabel: ({ event, day, name }) => {
                calls.push({ id: event.id, day, name });
                return name;
            },
        });
        const bench = calls.filter((c) => c.id === 'bench');
        expect([...new Set(bench.map((c) => c.day))]).toEqual([
            '2026-12-12',
            '2026-12-13',
            '2026-12-14',
            '2026-12-15',
        ]);
        expect(bench.find((c) => c.day === '2026-12-12')!.name).not.toContain('continued');
        expect(bench.find((c) => c.day === '2026-12-13')!.name).toContain('continued');
    });

    it('keeps the built name when eventLabel returns nothing usable', () => {
        const built = draw();
        const before = names('wheel');
        built.unmount();
        for (const result of ['', undefined as never, 7 as never]) {
            const w = draw({ eventLabel: () => result });
            expect(names('wheel')).toEqual(before);
            w.unmount();
        }
    });

    it("leaves the day's name alone", () => {
        draw({ eventLabel: bench2 });
        expect(cell('2026-12-09').getAttribute('aria-label')).toBe(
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
    const allEvents = () => [...document.querySelectorAll('[data-slot="calendar-view-event"]')];
    async function openMore(): Promise<Element[]> {
        const more = slot('calendar-view-more');
        act(() => more.focus());
        fireEvent.click(more);
        await settle();
        return [
            ...document.querySelectorAll(
                '[data-slot="popover-panel"] [data-slot="calendar-view-event"]',
            ),
        ];
    }
    const press = (element: Element, init: MouseEventInit = {}) => {
        const event = new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            button: 0,
            ...init,
        });
        act(() => {
            element.dispatchEvent(event);
        });
        return event;
    };

    it("draws a linked event as an anchor with the button's look, in every view", async () => {
        for (const view of ['month', 'week', 'agenda'] as const) {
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
        }
        const plain = draw();
        const before = (await openMore()).map(look);
        plain.unmount();
        cleanup();
        draw({ eventHref: toW1042 });
        const rows = await openMore();
        expect(rows.map(look)).toEqual(before);
        expect(rows.map((r) => r.tagName)).toEqual(['A', 'A', 'A', 'A']);
    });

    it('emits no event-open for a linked event, and still does for the others', () => {
        const onEventOpen = vi.fn();
        draw({
            onEventOpen,
            eventHref: (e) => (e.id === 'wheel' ? '#w-1042' : ''),
        });
        fireEvent.click(eventsOf('wheel')[0]!);
        fireEvent.click(eventsOf('jan')[0]!);
        expect(onEventOpen).toHaveBeenCalledTimes(1);
        expect(onEventOpen.mock.calls[0]![0]).toMatchObject({ id: 'jan' });
    });

    it('hands an in-app path to the link door', () => {
        const navigate = vi.fn();
        const onEventOpen = vi.fn();
        render(
            <LinkDoorProvider door={{ navigate }}>
                <CalendarView
                    {...base}
                    eventHref={() => '/jobs/w-1042'}
                    onEventOpen={onEventOpen}
                />
            </LinkDoorProvider>,
        );
        const row = eventsOf('wheel')[0]!;
        expect(row.getAttribute('href')).toBe('/jobs/w-1042');
        const event = press(row);
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/jobs/w-1042');
        expect(event.defaultPrevented).toBe(true);
        expect(onEventOpen).not.toHaveBeenCalled();
    });

    it('hands a plain press on an in-app path to onNavigate, over the door', () => {
        const navigate = vi.fn();
        const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
            event.preventDefault(),
        );
        render(
            <LinkDoorProvider door={{ navigate }}>
                <CalendarView {...base} eventHref={() => '/jobs/w-1042'} onNavigate={onNavigate} />
            </LinkDoorProvider>,
        );
        const row = eventsOf('wheel')[0]!;
        // jsdom cannot open a new tab, and would report a navigation it does not implement.
        row.addEventListener('click', (e) => e.preventDefault(), { once: true });
        press(row, { ctrlKey: true });
        expect(onNavigate).not.toHaveBeenCalled();
        expect(navigate).not.toHaveBeenCalled();
        const event = press(row);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs/w-1042');
        expect(event.defaultPrevented).toBe(true);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('returns to the day on Escape from a linked event, and acts once on a held Enter', () => {
        draw({ eventHref: toW1042 });
        const row = eventsOf('wheel')[0]!;
        act(() => row.focus());
        fireEvent.keyDown(row, { key: 'Escape' });
        expect(document.activeElement).toBe(cell('2026-12-09'));
        const held = new KeyboardEvent('keydown', {
            key: 'Enter',
            repeat: true,
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            row.dispatchEvent(held);
        });
        expect(held.defaultPrevented).toBe(true);
    });

    it('closes the "+n more" panel when a linked row is pressed', async () => {
        const onEventOpen = vi.fn();
        draw({ eventHref: toW1042, onEventOpen });
        const rows = await openMore();
        fireEvent.click(rows[2]!);
        await settle();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(onEventOpen).not.toHaveBeenCalled();
    });

    it('keeps the "+n more" panel open on a modified press of a linked row', async () => {
        draw({ eventHref: toW1042 });
        const rows = await openMore();
        for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }]) {
            press(rows[2]!, init);
            await settle();
            expect(document.querySelector('[data-slot="popover-panel"]')).not.toBeNull();
        }
        press(rows[2]!);
        await settle();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
    });

    it('hands an agenda row and a "+n more" row to onNavigate, and opens nothing', async () => {
        const onEventOpen = vi.fn();
        const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
            event.preventDefault(),
        );
        const props = { eventHref: () => '/jobs/w-1042', onNavigate, onEventOpen };
        const agenda = draw({ ...props, view: 'agenda' });
        const row = eventsOf('wheel')[0]!;
        expect(row.tagName).toBe('A');
        expect(press(row).defaultPrevented).toBe(true);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        agenda.unmount();
        draw(props);
        const rows = await openMore();
        expect(press(rows[1]!).defaultPrevented).toBe(true);
        expect(onNavigate).toHaveBeenCalledTimes(2);
        expect(onNavigate.mock.calls[1]![0]).toBe('/jobs/w-1042');
        await settle();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
        expect(onEventOpen).not.toHaveBeenCalled();
    });

    it('hands an agenda row and a "+n more" row to the link door', async () => {
        const navigate = vi.fn();
        const onEventOpen = vi.fn();
        const drawDoor = (view: 'agenda' | 'month') =>
            render(
                <LinkDoorProvider door={{ navigate }}>
                    <CalendarView
                        {...base}
                        view={view}
                        eventHref={() => '/jobs/w-1042'}
                        onEventOpen={onEventOpen}
                    />
                </LinkDoorProvider>,
            );
        const agenda = drawDoor('agenda');
        expect(press(eventsOf('wheel')[0]!).defaultPrevented).toBe(true);
        expect(navigate).toHaveBeenCalledTimes(1);
        agenda.unmount();
        drawDoor('month');
        const rows = await openMore();
        expect(press(rows[1]!).defaultPrevented).toBe(true);
        expect(navigate).toHaveBeenCalledTimes(2);
        expect(onEventOpen).not.toHaveBeenCalled();
    });

    it('treats an empty address as no link', () => {
        const onEventOpen = vi.fn();
        draw({ eventHref: () => '', onEventOpen });
        const row = eventsOf('wheel')[0]!;
        expect(row.tagName).toBe('BUTTON');
        expect(row.getAttribute('type')).toBe('button');
        fireEvent.click(row);
        expect(onEventOpen).toHaveBeenCalledTimes(1);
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
        draw({ events: coloured({}) });
        const pieces = eventsOf('rental');
        expect(pieces).toHaveLength(2);
        expect(pieces.map((p) => p.getAttribute('data-tone'))).toEqual(['colour', 'colour']);
        expectTokens(pieces[0]!, CALENDAR_EDGE);
        expectTokens(pieces[0]!, colourToneClasses.tone);
        expect(pieces[1]!.classList).not.toContain('border-s-(color:--brix-tone-edge)');
        const style = styleOf(pieces[0]!);
        expect(style.getPropertyValue('--brix-tone-edge')).toBe(green.light.mark);
        expect(style.getPropertyValue('--brix-tone-edge-dark')).toBe(green.dark.mark);
        expect(style.getPropertyValue('--brix-tone-ink')).toBe(green.light.ink);
        expect(style.getPropertyValue('--brix-tone-ink-dark')).toBe(green.dark.ink);
        expect(warn).not.toHaveBeenCalled();
    });

    it('colours a timed row\'s dot, a "+n more" row\'s dot and an agenda dot from a colour tone', async () => {
        draw({ events: coloured({ service: GREEN, fitting: GREEN }) });
        const rowDot = classed(eventsOf('service')[0]!, 'size-[7px]');
        expectTokens(rowDot, `${CALENDAR_DOT} ${colourToneClasses.dot}`);
        expectMarks(rowDot);
        // A state tone's dot at the same site carries no style of its own.
        expect(classed(eventsOf('jan')[0]!, 'size-[7px]').getAttribute('style')).toBeNull();
        const more = cell('2026-12-09').querySelector<HTMLElement>(
            '[data-slot="calendar-view-more"]',
        )!;
        act(() => more.focus());
        fireEvent.click(more);
        await settle();
        const panel = document.querySelector('[data-slot="popover-panel"]')!;
        const moreDot = classed(panel.querySelector('[data-event="fitting"]')!, 'size-[7px]');
        expectTokens(moreDot, colourToneClasses.dot);
        expectMarks(moreDot);
        const wheelDot = classed(panel.querySelector('[data-event="wheel"]')!, 'size-[7px]');
        expect(wheelDot.getAttribute('style')).toBeNull();
        cleanup();
        draw({ view: 'agenda', events: coloured({ wheel: GREEN }) });
        const dotToken = CALENDAR_AGENDA_DOT.split(' ')[0]!;
        const agendaDot = classed(eventsOf('wheel')[0]!, dotToken);
        expectTokens(agendaDot, colourToneClasses.dot);
        expectMarks(agendaDot);
        expect(classed(eventsOf('visit')[0]!, dotToken).getAttribute('style')).toBeNull();
    });

    it('draws a colour week block with the ink in its title and time', () => {
        draw({ view: 'week', hours: [8, 15], events: coloured({ wheel: GREEN }) });
        const block = eventsOf('wheel')[0]!;
        expect(block.getAttribute('data-kind')).toBe('block');
        expectTokens(block, colourToneClasses.tone);
        expect(styleOf(block).getPropertyValue('--brix-tone-ink')).toBe(green.light.ink);
        expect(styleOf(block).getPropertyValue('--brix-tone-ink-dark')).toBe(green.dark.ink);
        // The title and the time set no ink of their own: they take the block's, in both modes.
        expect(classed(block, 'font-bold').getAttribute('class')).toBe(CALENDAR_BLOCK_TITLE);
        cleanup();
        // A run-on bar title in the week draws both inks.
        draw({ view: 'week', date: '2026-12-16', events: coloured({}) });
        const runOn = [...document.querySelectorAll('span')].find(
            (span) =>
                span.classList.contains(CALENDAR_RUN_ON_TITLE.split(' ')[0]!) &&
                span.textContent === 'Rental bikes out',
        );
        expect(runOn).toBeDefined();
        expect(runOn!.classList).toContain('text-(color:--brix-tone-ink)');
        expect(runOn!.classList).toContain('dark:text-(color:--brix-tone-ink-dark)');
        expect(styleOf(runOn!).getPropertyValue('--brix-tone-ink-dark')).toBe(green.dark.ink);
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
            draw({ events: coloured({ jan: tone }) });
            expect(eventsOf('jan')[0]!.getAttribute('data-tone')).toBe('neutral');
            cleanup();
            draw({ events: coloured({ jan: tone }) });
            cleanup();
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
    const rowsOn = (day: string) => [
        ...document.querySelectorAll<HTMLElement>(
            `[data-slot="calendar-view-agenda-day"][data-day="${day}"] [data-slot="calendar-view-event"]`,
        ),
    ];
    const timeOf = (row: HTMLElement) => row.querySelector('span')!.textContent;

    it("prints each day's part of a multi-day job in the agenda", () => {
        draw({ view: 'agenda', events: [respray], timeZone: 'Europe/Berlin' });
        const rows = ['2026-12-08', '2026-12-09', '2026-12-10'].map((day) => rowsOn(day)[0]!);
        expect(rows.map(timeOf)).toEqual(['14:00–24:00', 'All day', '00:00–11:00']);
        expect(rows.map((row) => row.getAttribute('aria-label'))).toEqual([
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
        draw({ view: 'agenda', events: [night], timeZone: 'Europe/Berlin' });
        expect(timeOf(rowsOn('2026-12-09')[0]!)).toBe('23:30–24:00');
        expect(timeOf(rowsOn('2026-12-10')[0]!)).toBe('00:00–00:15');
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
        draw({ view: 'agenda', events: [respray, bleed, truing], timeZone: 'Europe/Berlin' });
        const ids = (day: string) => rowsOn(day).map((row) => row.getAttribute('data-event'));
        // On its first day the respray starts at 14:00, after the 10:00 bleed; on its last day
        // its part starts at 00:00, ahead of the 09:00 truing.
        expect(ids('2026-12-08')).toEqual(['bleed', 'respray']);
        expect(ids('2026-12-10')).toEqual(['respray', 'truing']);
    });

    it("keeps the agenda's all-day rows first and its other rows as before", () => {
        draw({ view: 'agenda' });
        expect(rowsOn('2026-12-09').map((row) => row.getAttribute('data-event'))).toEqual([
            'service',
            'wheel',
            'fitting',
            'pick-up',
        ]);
        expect(timeOf(rowsOn('2026-12-09')[1]!)).toBe('11:30–13:00');
        expect(rowsOn('2026-12-12').map((row) => row.getAttribute('data-event'))).toEqual([
            'bench',
        ]);
        expect(timeOf(rowsOn('2026-12-11')[0]!)).toBe('All day');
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
