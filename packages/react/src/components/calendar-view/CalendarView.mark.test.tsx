import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import { CALENDAR_MARK } from './calendarClasses';
import type { CalendarEvent } from './calendarEvent';

const NOW = '2026-12-09T07:00:00Z';
const DAYS = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];

const events: CalendarEvent[] = [
    {
        id: 'fit',
        title: 'Fitting, Ida Roth',
        start: '2026-12-09T09:00:00Z',
        end: '2026-12-09T10:00:00Z',
    },
    {
        id: 'pick',
        title: 'Pick-up #1042',
        start: '2026-12-08T11:00:00Z',
        end: '2026-12-08T11:30:00Z',
        state: 'cancelled',
    },
    {
        id: 'still',
        title: 'Brake bleed #1045',
        start: '2026-12-10T14:00:00Z',
        end: '2026-12-10T15:00:00Z',
        editable: false,
    },
];

const rect = (left: number, top: number, width: number, height: number) =>
    ({
        left,
        top,
        width,
        height,
        right: left + width,
        bottom: top + height,
        x: left,
        y: top,
        toJSON: () => ({}),
    }) as DOMRect;

let layout: MockInstance;

/**
 * jsdom lays nothing out: a work week of five 100px columns from the left edge, each column's
 * hours body from the top at 40px an hour, and each block where its inline style puts it.
 */
beforeEach(() => {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const element = this as HTMLElement;
        const cell = element.closest<HTMLElement>('[data-slot="calendar-view-day"]');
        const column = cell ? DAYS.indexOf(cell.dataset.day ?? '') : -1;
        if (element.dataset.slot === 'calendar-view-event' && column >= 0) {
            const top = parseFloat(element.style.top);
            return rect(column * 100 + 3, top, 94, parseFloat(element.style.height));
        }
        if (cell && element.parentElement === cell && element !== cell.firstElementChild) {
            return rect(column * 100, 0, 100, 960);
        }
        if (element.dataset.slot === 'calendar-view-grid') return rect(0, 0, 500, 960);
        return rect(0, 0, 0, 0);
    });
});

afterEach(() => {
    cleanup();
    layout.mockRestore();
});

/** Lets React draw; under fake timers a microtask, since a timer would never run. */
const flushPromises = () =>
    vi.isFakeTimers()
        ? act(async () => {
              await Promise.resolve();
          })
        : act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

function draw(props: Partial<CalendarViewProps> = {}) {
    const selected: unknown[] = [];
    const base: CalendarViewProps = {
        events,
        now: NOW,
        timeZone: 'UTC',
        locale: 'en-GB',
        date: '2026-12-09',
        view: 'workweek',
        selectable: true,
        onRangeSelect: (range) => selected.push(range),
    };
    const drawn = render(<CalendarView {...base} {...props} />);
    return {
        selected,
        rerender: (more: Partial<CalendarViewProps>) =>
            drawn.rerender(<CalendarView {...base} {...props} {...more} />),
    };
}

function pointer(type: string, x: number, y: number, pointerType = 'mouse') {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType,
        // jsdom's default is false, and the engine takes only a primary pointer (ADR 0028).
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });
}
async function pressAt(target: Element, x: number, y: number, pointerType = 'mouse') {
    act(() => {
        target.dispatchEvent(pointer('pointerdown', x, y, pointerType));
    });
    await flushPromises();
}
async function moveTo(x: number, y: number, pointerType = 'mouse') {
    act(() => {
        window.dispatchEvent(pointer('pointermove', x, y, pointerType));
    });
    await flushPromises();
}
async function releaseAt(x: number, y: number, pointerType = 'mouse') {
    act(() => {
        window.dispatchEvent(pointer('pointerup', x, y, pointerType));
    });
    await flushPromises();
}

const block = (id: string) =>
    document.querySelector<HTMLElement>(
        `[data-slot="calendar-view-event"][data-kind="block"][data-event="${id}"]`,
    )!;
/** The hours body of a day: the day cell's second child. */
const hours = (day: string) =>
    document.querySelector(`[data-slot="calendar-view-day"][data-day="${day}"]`)!.children[1]!;
const mark = () => document.querySelector<HTMLElement>('[data-slot="calendar-view-mark"]');
function click(target: Element, x: number, y: number) {
    act(() => {
        target.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y }),
        );
    });
    return flushPromises();
}

describe('CalendarView, marking empty time', () => {
    it('marks a dragged range in one column and emits it', async () => {
        const w = draw();
        // Monday 11:00 is 440px down; the pointer drags to 12:20 and into Tuesday's column.
        await pressAt(hours('2026-12-07'), 50, 445);
        await moveTo(50, 480);
        expect(mark()).not.toBeNull();
        await moveTo(150, 493);
        const drawn = mark()!;
        expect(drawn.closest('[data-slot="calendar-view-day"]')!.getAttribute('data-day')).toBe(
            '2026-12-07',
        );
        expect(drawn.classList.contains(CALENDAR_MARK.split(' ')[0]!)).toBe(true);
        expect(drawn.getAttribute('aria-hidden')).toBe('true');
        expect(drawn.textContent).toContain('11:00–12:30');
        expect(drawn.textContent).toContain('New event');
        await releaseAt(150, 493);
        expect(w.selected).toEqual([
            {
                start: '2026-12-07T11:00:00+00:00',
                end: '2026-12-07T12:30:00+00:00',
                day: '2026-12-07',
                by: 'drag',
            },
        ]);
        // Upward from the press marks upward, the press's own step kept.
        await pressAt(hours('2026-12-08'), 150, 445);
        await moveTo(150, 405);
        await releaseAt(150, 405);
        expect(w.selected[1]).toMatchObject({
            start: '2026-12-08T10:00:00+00:00',
            end: '2026-12-08T11:15:00+00:00',
        });
    });

    it('emits one step for a click at 09:38 (09:30–09:45)', async () => {
        const w = draw();
        // 09:38 is 385.3px down.
        await click(hours('2026-12-10'), 350, 385.3);
        expect(w.selected).toEqual([
            {
                start: '2026-12-10T09:30:00+00:00',
                end: '2026-12-10T09:45:00+00:00',
                day: '2026-12-10',
                by: 'click',
            },
        ]);
        expect(mark()!.textContent).toContain('09:30–09:45');
        // A press on an event marks nothing.
        await click(block('fit'), 250, 370);
        expect(w.selected).toHaveLength(1);
    });

    it('keeps the mark until a new events array', async () => {
        const w = draw();
        await click(hours('2026-12-10'), 350, 385);
        w.rerender({ hours: [0, 24] });
        await flushPromises();
        expect(mark()).not.toBeNull();
        w.rerender({ events: [...events] });
        await flushPromises();
        expect(mark()).toBeNull();
        // The next press takes it away too.
        await click(hours('2026-12-10'), 350, 385);
        expect(mark()).not.toBeNull();
        await pressAt(block('fit'), 250, 370);
        await releaseAt(250, 370);
        expect(mark()).toBeNull();
    });

    it('does nothing without selectable', async () => {
        const w = draw({ selectable: false });
        await pressAt(hours('2026-12-07'), 50, 445);
        await moveTo(50, 493);
        await releaseAt(50, 493);
        await click(hours('2026-12-07'), 50, 445);
        expect(mark()).toBeNull();
        expect(w.selected).toEqual([]);
    });

    it('a touch press must hold 250ms before it marks', async () => {
        vi.useFakeTimers();
        try {
            const w = draw();
            // A finger that moves at once scrolls the hours.
            await pressAt(hours('2026-12-07'), 50, 445, 'touch');
            await moveTo(50, 493, 'touch');
            expect(mark()).toBeNull();
            await releaseAt(50, 493, 'touch');
            expect(w.selected).toEqual([]);
            // One held still for 250ms marks.
            await pressAt(hours('2026-12-07'), 50, 445, 'touch');
            act(() => vi.advanceTimersByTime(249));
            await moveTo(50, 446, 'touch');
            expect(mark()).toBeNull();
            act(() => vi.advanceTimersByTime(1));
            await flushPromises();
            await moveTo(50, 493, 'touch');
            expect(mark()!.textContent).toContain('11:00–12:30');
            await releaseAt(50, 493, 'touch');
            expect(w.selected[0]).toMatchObject({ by: 'drag' });
        } finally {
            vi.useRealTimers();
        }
    });
});
