import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CalendarEvent } from './calendarEvent';

/*
 * How much a render costs, counted rather than timed. The layouts are core's; this suite wraps
 * them to count their calls. Only an event's button reads its `tone`, so a getter on it counts the
 * buttons that are drawn again.
 */
const calls = vi.hoisted(() => ({ month: 0, week: 0 }));
vi.mock('@noix-dev/brix-core', async (original) => {
    const core = await original<typeof import('@noix-dev/brix-core')>();
    return {
        ...core,
        calendarMonth: ((...args: Parameters<typeof core.calendarMonth>) => {
            calls.month += 1;
            return core.calendarMonth(...args);
        }) as typeof core.calendarMonth,
        calendarWeek: ((...args: Parameters<typeof core.calendarWeek>) => {
            calls.week += 1;
            return core.calendarWeek(...args);
        }) as typeof core.calendarWeek,
    };
});

const { CalendarView } = await import('./CalendarView');

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const NOW = '2026-12-09T10:40:00Z';

/** 2 000 events over December, each counting the reads of its tone. */
function counted(): { events: CalendarEvent[]; reads: Map<string, number> } {
    const reads = new Map<string, number>();
    const events = Array.from({ length: 2000 }, (_, i): CalendarEvent => {
        const event = {
            id: `e${i}`,
            title: `Job ${i}`,
            start: Date.UTC(2026, 11, 1 + (i % 31), 8 + (i % 9)),
        } as CalendarEvent;
        Object.defineProperty(event, 'tone', {
            enumerable: true,
            get() {
                reads.set(event.id as string, (reads.get(event.id as string) ?? 0) + 1);
                return 'info';
            },
        });
        return event;
    });
    return { events, reads };
}

const cell = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;

/** The buttons drawn again since `reads` was cleared, other than those of `days`. */
function redrawnOutside(reads: Map<string, number>, days: string[]): string[] {
    const inDays = new Set(
        days.flatMap((day) =>
            [...cell(day).querySelectorAll('[data-event]')].map((b) =>
                b.getAttribute('data-event'),
            ),
        ),
    );
    return [...reads.keys()].filter((id) => !inDays.has(id));
}

describe('CalendarView, the cost of a render', () => {
    it('lays out once, and draws no unchanged event again on a focus, a key or a parent render', () => {
        const { events, reads } = counted();
        let rerender: (n: number) => void = () => {};
        function Host() {
            const [n, setN] = useState(0);
            rerender = setN;
            return (
                <CalendarView
                    events={events}
                    now={NOW}
                    timeZone="UTC"
                    locale="en-GB"
                    defaultDate="2026-12-09"
                    onEventOpen={() => n}
                    data-n={n}
                />
            );
        }
        render(<Host />);
        expect(calls.month).toBeGreaterThan(0);
        const laid = calls.month;
        reads.clear();
        act(() => cell('2026-12-16').focus());
        expect(redrawnOutside(reads, ['2026-12-09', '2026-12-16'])).toEqual([]);
        reads.clear();
        act(() => {
            fireEvent.keyDown(cell('2026-12-16'), { key: 'ArrowRight' });
        });
        expect(redrawnOutside(reads, ['2026-12-16', '2026-12-17'])).toEqual([]);
        reads.clear();
        act(() => rerender(1));
        expect([...reads.keys()]).toEqual([]);
        expect(calls.month).toBe(laid);
    });

    it('lays out the week once across a parent render and a minute of the clock', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(NOW));
        const { events, reads } = counted();
        let rerender: (n: number) => void = () => {};
        function Host() {
            const [n, setN] = useState(0);
            rerender = setN;
            return (
                <CalendarView
                    events={events}
                    timeZone="UTC"
                    locale="en-GB"
                    view="week"
                    date="2026-12-09"
                    data-n={n}
                />
            );
        }
        render(<Host />);
        const laid = calls.week;
        reads.clear();
        act(() => rerender(1));
        act(() => {
            vi.advanceTimersByTime(60_000);
        });
        expect(calls.week).toBe(laid);
        expect([...reads.keys()]).toEqual([]);
    });
});

describe('CalendarView, the cost of event content', () => {
    it('keeps an unchanged event when eventContent is a stable function', () => {
        const { events, reads } = counted();
        const eventContent = ({ event }: { event: CalendarEvent }) => `#${event.title}`;
        let rerender: (n: number) => void = () => {};
        function Host() {
            const [n, setN] = useState(0);
            rerender = setN;
            return (
                <CalendarView
                    events={events}
                    now={NOW}
                    timeZone="UTC"
                    locale="en-GB"
                    defaultDate="2026-12-09"
                    eventContent={eventContent}
                    data-n={n}
                />
            );
        }
        render(<Host />);
        expect(cell('2026-12-09').textContent).toContain('#Job');
        reads.clear();
        act(() => rerender(1));
        expect([...reads.keys()]).toEqual([]);
    });

    it('draws every event again for an inline eventContent, which the docblock says', () => {
        const { events, reads } = counted();
        let rerender: (n: number) => void = () => {};
        function Host() {
            const [n, setN] = useState(0);
            rerender = setN;
            return (
                <CalendarView
                    events={events}
                    now={NOW}
                    timeZone="UTC"
                    locale="en-GB"
                    defaultDate="2026-12-09"
                    eventContent={({ event }) => `#${event.title}`}
                    data-n={n}
                />
            );
        }
        render(<Host />);
        reads.clear();
        act(() => rerender(1));
        // The counter is seen to count: an inline function is a new prop for every event.
        expect(reads.size).toBeGreaterThan(0);
    });
});
