import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import {
    CALENDAR_BLOCK_EDITABLE,
    CALENDAR_BLOCK_GHOST,
    CALENDAR_BLOCK_OPEN,
    CALENDAR_GRIP,
    CALENDAR_GRIP_BAR,
    CALENDAR_LIFTED,
} from './calendarClasses';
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
/** How far the hours are scrolled, in px. */
let scrolled = 0;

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
            const top = parseFloat(element.style.top) - scrolled;
            return rect(column * 100 + 3, top, 94, parseFloat(element.style.height));
        }
        if (cell && element.parentElement === cell && element !== cell.firstElementChild) {
            return rect(column * 100, -scrolled, 100, 960);
        }
        if (element.dataset.slot === 'calendar-view-grid') return rect(0, 0, 500, 960);
        return rect(0, 0, 0, 0);
    });
});

afterEach(() => {
    cleanup();
    layout.mockRestore();
    scrolled = 0;
});

const flushPromises = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

function draw(props: Partial<CalendarViewProps> = {}) {
    const changes: unknown[] = [];
    const base = {
        events,
        now: NOW,
        timeZone: 'UTC',
        locale: 'en-GB',
        date: '2026-12-09',
        view: 'workweek' as const,
        editable: true,
        onEventChange: (change: unknown) => changes.push(change),
    };
    const drawn = render(<CalendarView {...base} {...props} />);
    return {
        changes,
        rerender: (more: Partial<CalendarViewProps>) =>
            drawn.rerender(<CalendarView {...base} {...props} {...more} />),
    };
}

function pointer(type: string, x: number, y: number) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        // jsdom's default is false, and the engine takes only a primary pointer (ADR 0028).
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });
}
async function pressAt(target: Element, x: number, y: number) {
    act(() => {
        target.dispatchEvent(pointer('pointerdown', x, y));
    });
    await flushPromises();
}
async function moveTo(x: number, y: number) {
    act(() => {
        window.dispatchEvent(pointer('pointermove', x, y));
    });
    await flushPromises();
}
async function releaseAt(x: number, y: number) {
    act(() => {
        window.dispatchEvent(pointer('pointerup', x, y));
    });
    await flushPromises();
}

const block = (id: string) =>
    document.querySelector<HTMLElement>(
        `[data-slot="calendar-view-event"][data-kind="block"][data-event="${id}"]`,
    )!;
const copy = () => document.querySelector<HTMLElement>('[data-slot="calendar-view-copy"]');
const has = (element: Element, value: string) =>
    value.split(' ').every((token) => element.classList.contains(token));

describe('CalendarView, moving and resizing by pointer', () => {
    it('does nothing without editable', async () => {
        const w = draw({ editable: false });
        expect(block('fit').hasAttribute('data-editable')).toBe(false);
        expect(document.querySelector('[data-slot="calendar-view-grip"]')).toBeNull();
        await pressAt(block('fit'), 250, 370);
        await moveTo(450, 370);
        await releaseAt(450, 370);
        expect(copy()).toBeNull();
        expect(w.changes).toEqual([]);
    });

    it('ghosts the block and draws a snapped copy while dragging', async () => {
        draw();
        await pressAt(block('fit'), 250, 370);
        await moveTo(450, 390);
        expect(block('fit').hasAttribute('data-ghost')).toBe(true);
        expect(has(block('fit'), CALENDAR_BLOCK_GHOST)).toBe(true);
        const drawn = copy()!;
        expect(drawn.closest('[data-slot="calendar-view-day"]')!.getAttribute('data-day')).toBe(
            '2026-12-11',
        );
        expect(has(drawn, CALENDAR_LIFTED)).toBe(true);
        // 20px down is 30 minutes: 09:30, 380px from the top, 38px high.
        expect(drawn.style.top).toBe('380px');
        expect(drawn.style.height).toBe('38px');
        expect(drawn.textContent).toContain('Fitting, Ida Roth');
        expect(drawn.textContent).toContain('09:30');
        expect(drawn.querySelector('[data-slot="calendar-view-grip"]')).toBeNull();
        await releaseAt(450, 390);
        expect(copy()).toBeNull();
    });

    it('emits a move to Friday 09:00 with the duration kept', async () => {
        const w = draw();
        await pressAt(block('fit'), 250, 370);
        await moveTo(450, 372);
        await releaseAt(450, 372);
        expect(w.changes).toEqual([
            {
                event: events[0],
                start: '2026-12-11T09:00:00+00:00',
                end: '2026-12-11T10:00:00+00:00',
                kind: 'move',
                by: 'pointer',
            },
        ]);
    });

    it('emits a resize from the grip', async () => {
        const w = draw();
        const grip = block('fit').querySelector('[data-slot="calendar-view-grip"]')!;
        await pressAt(grip, 250, 396);
        // 60px down: the end goes from 10:00 to 11:30.
        await moveTo(250, 456);
        await releaseAt(250, 456);
        expect(w.changes).toEqual([
            {
                event: events[0],
                start: '2026-12-09T09:00:00+00:00',
                end: '2026-12-09T11:30:00+00:00',
                kind: 'resize',
                by: 'pointer',
            },
        ]);
    });

    it('clamps a move to the shown hours', async () => {
        const w = draw({ hours: [8, 18] });
        // The hours start at 08:00, so the block's top is 40px; far above it is 08:00.
        await pressAt(block('fit'), 250, 50);
        await moveTo(250, -300);
        await releaseAt(250, -300);
        expect(w.changes[0]).toMatchObject({
            start: '2026-12-09T08:00:00+00:00',
            end: '2026-12-09T09:00:00+00:00',
        });
        // Far below, the end stops at 18:00.
        await pressAt(block('fit'), 250, 50);
        await moveTo(250, 2000);
        await releaseAt(250, 2000);
        expect(w.changes[1]).toMatchObject({
            start: '2026-12-09T17:00:00+00:00',
            end: '2026-12-09T18:00:00+00:00',
        });
    });

    it('emits nothing for a drop in place', async () => {
        const w = draw();
        await pressAt(block('fit'), 250, 370);
        await moveTo(256, 374);
        await releaseAt(256, 374);
        expect(w.changes).toEqual([]);
    });

    it('cancels on Escape with no emit', async () => {
        const w = draw();
        await pressAt(block('fit'), 250, 370);
        await moveTo(450, 370);
        expect(copy()).not.toBeNull();
        act(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
        await flushPromises();
        expect(copy()).toBeNull();
        expect(block('fit').hasAttribute('data-ghost')).toBe(false);
        await releaseAt(450, 370);
        expect(w.changes).toEqual([]);
    });

    it('never drags a cancelled or editable:false event', async () => {
        const w = draw();
        for (const [id, x, y] of [
            ['pick', 150, 450],
            ['still', 350, 570],
        ] as const) {
            expect(block(id).hasAttribute('data-editable')).toBe(false);
            await pressAt(block(id), x, y);
            await moveTo(x + 100, y);
            await releaseAt(x + 100, y);
        }
        expect(copy()).toBeNull();
        expect(w.changes).toEqual([]);
    });

    it('gives the grip its pointer-coarse tokens and every editable block group/event', () => {
        draw();
        // jsdom applies no media variant, so the tokens are what is held.
        expect(CALENDAR_GRIP.split(' ')).toEqual(
            expect.arrayContaining([
                'pointer-coarse:hidden',
                'pointer-coarse:group-data-active/event:grid',
                'pointer-coarse:-bottom-3',
                'pointer-coarse:h-6',
                'pointer-coarse:items-start',
                'pointer-coarse:pt-1.5',
            ]),
        );
        expect(CALENDAR_GRIP_BAR.split(' ')).toEqual(
            expect.arrayContaining(['pointer-coarse:h-1', 'pointer-coarse:w-5']),
        );
        expect(CALENDAR_BLOCK_EDITABLE.split(' ')).toContain('group/event');
        expect(has(block('fit'), CALENDAR_BLOCK_EDITABLE)).toBe(true);
        expect(has(block('pick'), CALENDAR_BLOCK_EDITABLE)).toBe(false);
        const grip = block('fit').querySelector('[data-slot="calendar-view-grip"]')!;
        expect(has(grip, CALENDAR_GRIP)).toBe(true);
        expect(grip.getAttribute('aria-hidden')).toBe('true');
    });

    it("opens the active editable block's overflow", async () => {
        draw();
        expect(block('fit').hasAttribute('data-active')).toBe(false);
        expect(block('fit').classList.contains(CALENDAR_BLOCK_OPEN)).toBe(false);
        act(() => block('fit').focus());
        await flushPromises();
        expect(block('fit').hasAttribute('data-active')).toBe(true);
        expect(block('fit').classList.contains(CALENDAR_BLOCK_OPEN)).toBe(true);
    });

    it('warns once for a step of 7 and uses 15', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const w = draw({ step: 7 });
        await pressAt(block('fit'), 250, 370);
        // 14px down is 21 minutes: 09:21 by a step of 7, 09:15 by 15.
        await moveTo(250, 384);
        await releaseAt(250, 384);
        w.rerender({ hours: [0, 23] });
        await flushPromises();
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('step 7');
        expect(w.changes[0]).toMatchObject({
            start: '2026-12-09T09:15:00+00:00',
        });
        warn.mockRestore();
    });
});

describe('CalendarView, the pointer fix wave', () => {
    it('keeps the start of an event before the shown hours under a small upward nudge', async () => {
        const early: CalendarEvent = {
            id: 'early',
            title: 'Service, Jan Vogt',
            start: '2026-12-08T07:30:00Z',
            end: '2026-12-08T08:30:00Z',
        };
        const w = draw({ events: [...events, early], hours: [8, 18] });
        // The block's top is 20px above the body; 10px up asks for 07:15, which the hours clamp
        // to 08:00, the far side of its start.
        await pressAt(block('early'), 150, 0);
        await moveTo(150, -10);
        await releaseAt(150, -10);
        expect(w.changes).toEqual([]);
    });

    it("resizes a short event from its own end, not its drawn box's", async () => {
        const short: CalendarEvent = {
            id: 'short',
            title: 'Pick-up #1046',
            start: '2026-12-10T10:00:00Z',
            end: '2026-12-10T10:05:00Z',
        };
        const w = draw({ events: [...events, short] });
        const grip = block('short').querySelector('[data-slot="calendar-view-grip"]')!;
        await pressAt(grip, 350, 410);
        // 6px down is 9 minutes: 10:14, snapped to 10:15.
        await moveTo(350, 416);
        await releaseAt(350, 416);
        expect(w.changes[0]).toMatchObject({
            start: '2026-12-10T10:00:00+00:00',
            end: '2026-12-10T10:15:00+00:00',
            kind: 'resize',
        });
    });

    it("moves an event whose id is the mark's old id, and still marks empty time", async () => {
        for (const id of ['__mark', 'mark']) {
            const named: CalendarEvent = {
                id,
                title: 'Wheel build #1047',
                start: '2026-12-07T09:00:00Z',
                end: '2026-12-07T10:00:00Z',
            };
            const ranges: unknown[] = [];
            const w = draw({
                events: [named],
                selectable: true,
                onRangeSelect: (range) => ranges.push(range),
            });
            await pressAt(block(id), 50, 370);
            await moveTo(50, 430);
            await releaseAt(50, 430);
            expect(w.changes[0]).toMatchObject({
                event: named,
                start: '2026-12-07T10:30:00+00:00',
            });
            expect(ranges).toEqual([]);
            cleanup();
        }
    });
    it('counts a scroll of the hours while a block is dragged', async () => {
        const w = draw();
        await pressAt(block('fit'), 250, 370);
        await moveTo(250, 380);
        // The hours scroll an hour down under a still pointer: the block follows to 10:00.
        scrolled = 40;
        await moveTo(250, 381);
        await releaseAt(250, 381);
        expect(w.changes[0]).toMatchObject({
            start: '2026-12-09T10:15:00+00:00',
            end: '2026-12-09T11:15:00+00:00',
        });
    });
});
