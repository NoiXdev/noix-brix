import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { h } from 'vue';
import CalendarView from './CalendarView.vue';
import {
    CALENDAR_HOUR,
    CALENDAR_HOURS_BODY,
    calendarHourHeight,
    CALENDAR_HOURS_BODY_TALL,
    CALENDAR_HOUR_TALL,
    CALENDAR_PLATE,
} from './calendarClasses';
import type { CalendarEvent, CalendarEventScope } from './calendarEvent';

const NOW = '2026-12-09T07:30:00Z';
const DAYS = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];

/** One hour, 09:00 to 10:00 on Wednesday. */
const events: CalendarEvent[] = [
    {
        id: 'fit',
        title: 'Fitting, Ida Roth',
        detail: 'Bench 2',
        start: '2026-12-09T09:00:00Z',
        end: '2026-12-09T10:00:00Z',
    },
];

const rect = (left: number, top: number, width: number, height: number) =>
    ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;

let layout: MockInstance;

/**
 * jsdom lays nothing out: a work week of five 100px columns from the left edge, each column's hours
 * body and each block as tall as its inline style says.
 */
beforeEach(() => {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const element = this as HTMLElement;
        const height = parseFloat(element.style?.height) || 0;
        const cell = element.closest<HTMLElement>('[data-slot="calendar-view-day"]');
        const column = cell ? DAYS.indexOf(cell.dataset.day ?? '') : -1;
        if (element.dataset.slot === 'calendar-view-event' && column >= 0) {
            return rect(column * 100 + 3, parseFloat(element.style.top), 94, height);
        }
        if (cell && element.parentElement === cell && element !== cell.firstElementChild) {
            return rect(column * 100, 0, 100, height);
        }
        if (element.dataset.slot === 'calendar-view-grid') return rect(0, 0, 500, 1344);
        return rect(0, 0, 0, 0);
    });
});

let wrapper: VueWrapper | undefined;
function clear() {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
}
afterEach(() => {
    clear();
    layout.mockRestore();
});

const base = {
    events,
    now: NOW,
    timeZone: 'UTC',
    locale: 'en-GB',
    date: '2026-12-09',
    view: 'workweek' as const,
};
/** Draws the calendar; `note` fills `event-content`. */
function draw(props: Record<string, unknown> = {}, note?: (scope: CalendarEventScope) => string) {
    wrapper = mount(CalendarView, {
        props: { ...base, ...props },
        slots: note
            ? { 'event-content': (scope: CalendarEventScope) => h('span', note(scope)) }
            : {},
        attachTo: document.body,
    });
    const drawn = wrapper;
    return {
        set: (more: Record<string, unknown>) => drawn.setProps(more),
        changes: () => (drawn.emitted('event-change') ?? []).map(([change]) => change),
        ranges: () => (drawn.emitted('range-select') ?? []).map(([range]) => range),
    };
}
const act = (run: () => void) => run();

async function pointer(target: EventTarget, type: string, x: number, y: number) {
    act(() => {
        target.dispatchEvent(
            new PointerEvent(type, {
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
            }),
        );
    });
    await flushPromises();
}
async function drag(target: Element, from: [number, number], to: [number, number]) {
    await pointer(target, 'pointerdown', ...from);
    await pointer(window, 'pointermove', ...to);
}

const root = () => document.querySelector<HTMLElement>('[data-slot="calendar-view"]')!;
const block = (id = 'fit') =>
    document.querySelector<HTMLElement>(
        `[data-slot="calendar-view-event"][data-kind="block"][data-event="${id}"]`,
    )!;
const lines = (id?: string) =>
    [...block(id).children]
        .filter((line) => line.getAttribute('data-slot') !== 'calendar-view-grip')
        .map((line) => line.textContent);
/** The hours body of a day: the day cell's second child. */
const hours = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!
        .children[1] as HTMLElement;
/** The scroller: the grid's parent, whose first child is the hour column. */
const scroller = () =>
    document.querySelector<HTMLElement>('[data-slot="calendar-view-grid"]')!.parentElement!;
const hourLabels = () => [...scroller().firstElementChild!.children].slice(1);
const part = (slot: string) => document.querySelector<HTMLElement>(`[data-slot="${slot}"]`)!;
/** The root's markup without the ids, which differ from one mount to the next. */
const markup = () =>
    root().outerHTML.replace(/(id|aria-describedby|aria-labelledby|aria-controls)="[^"]*"/g, '$1');

describe('CalendarView, the height of an hour', () => {
    it('is 40 when not given, and never less', () => {
        expect(calendarHourHeight(undefined)).toBe(40);
        expect(calendarHourHeight(56)).toBe(56);
        for (const less of [39.9, 0, -56, Number.NaN, Infinity, -Infinity]) {
            expect(calendarHourHeight(less), String(less)).toBe(40);
        }
    });

    it('draws the markup of before without it, at 40 and under it', () => {
        draw({ editable: true });
        const before = markup();
        expect(before).not.toContain('--brix-calendar-hour');
        expect(scroller().hasAttribute('style')).toBe(false);
        expect(hours('2026-12-09').className).toBe(CALENDAR_HOURS_BODY);
        expect(hours('2026-12-09').style.height).toBe('960px');
        expect(hourLabels()[1]!.className).toBe(CALENDAR_HOUR);
        expect([block().style.top, block().style.height]).toEqual(['360px', '38px']);
        expect(part('calendar-view-now').style.top).toBe('300px');
        for (const same of [40, 20, Number.NaN, Infinity]) {
            clear();
            draw({ editable: true, hourHeight: same });
            expect(markup(), String(same)).toBe(before);
        }
    });

    it.each(['week', 'workweek', 'day', 'days'] as const)(
        'draws the %s at 56: the labels, the lines, the block and the now line',
        (view) => {
            draw({ view, hourHeight: 56 });
            expect(scroller().style.getPropertyValue('--brix-calendar-hour')).toBe('56px');
            expect(hourLabels()).toHaveLength(24);
            for (const label of hourLabels()) {
                expect(label.classList.contains(CALENDAR_HOUR_TALL)).toBe(true);
                expect(label.classList.contains('h-10')).toBe(false);
            }
            const body = hours('2026-12-09');
            expect(body.style.height).toBe('1344px');
            // The taller lines replace the 40px ones rather than stand beside them.
            expect(body.className).toBe(`relative ${CALENDAR_HOURS_BODY_TALL}`);
            expect([block().style.top, block().style.height]).toEqual(['504px', '54px']);
            expect(part('calendar-view-now').style.top).toBe('420px');
        },
    );

    it('counts from the first shown hour', () => {
        draw({ hourHeight: 56, hours: [7, 17] });
        expect(hours('2026-12-09').style.height).toBe('560px');
        expect(block().style.top).toBe('112px');
        expect(part('calendar-view-now').style.top).toBe('28px');
    });

    it("gives a one-hour block's detail its line at 56", () => {
        draw();
        expect(lines()).toEqual(['Fitting, Ida Roth', '09:00–10:00']);
        clear();
        draw({ hourHeight: 56 });
        expect(lines()).toEqual(['Fitting, Ida Roth', '09:00–10:00', 'Bench 2']);
    });

    it('lays an opaque plate under each block at 56, so no hour line strikes its time', () => {
        draw();
        expect(part('calendar-view-plate')).toBeNull();
        clear();
        draw({ hourHeight: 56 });
        const plate = part('calendar-view-plate');
        expect(plate.className).toBe(CALENDAR_PLATE);
        expect(plate.getAttribute('aria-hidden')).toBe('true');
        expect(plate.parentElement).toBe(block().parentElement);
        expect(
            plate.compareDocumentPosition(block()) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        for (const side of ['top', 'height', 'width', 'insetInlineStart'] as const) {
            expect(plate.style[side], side).toBe(block().style[side]);
        }
    });

    it('gives a one-hour block of three lines its note at 56', () => {
        const note = (scope: CalendarEventScope) =>
            scope.area === 'note' ? 'Customer waits' : 'title';
        draw({ eventLines: 3 }, note);
        expect(lines()).toEqual(['Fitting, Ida Roth', '09:00–10:00 · Bench 2']);
        clear();
        draw({ eventLines: 3, hourHeight: 56 }, note);
        expect(lines()).toEqual(['Fitting, Ida Roth', '09:00–10:00 · Bench 2', 'Customer waits']);
    });

    it('drops a dragged block where the taller hours put it', async () => {
        const w = draw({ editable: true, hourHeight: 56 });
        // 112px down is two hours, where 40px an hour would make it 2:45.
        await drag(block(), [250, 514], [450, 626]);
        const copy = part('calendar-view-copy');
        expect([copy.style.top, copy.style.height]).toEqual(['616px', '54px']);
        await pointer(window, 'pointerup', 450, 626);
        expect(w.changes()).toEqual([
            {
                event: events[0],
                start: '2026-12-11T11:00:00+00:00',
                end: '2026-12-11T12:00:00+00:00',
                kind: 'move',
                by: 'pointer',
            },
        ]);
    });

    it('resizes from the grip by the taller hours', async () => {
        const w = draw({ editable: true, hourHeight: 56 });
        const grip = block().querySelector('[data-slot="calendar-view-grip"]')!;
        await drag(grip, [250, 556], [250, 640]);
        await pointer(window, 'pointerup', 250, 640);
        // 84px down is an hour and a half, where 40px an hour would make it two.
        expect(w.changes()).toEqual([
            {
                event: events[0],
                start: '2026-12-09T09:00:00+00:00',
                end: '2026-12-09T11:30:00+00:00',
                kind: 'resize',
                by: 'pointer',
            },
        ]);
    });

    it('marks a range and presses a step by the taller hours', async () => {
        const w = draw({ selectable: true, hourHeight: 56 });
        const body = hours('2026-12-07');
        // 11:00 is 616px down, and 12:20 is 691.
        await drag(body, [50, 620], [50, 691]);
        const mark = part('calendar-view-mark');
        expect([mark.style.top, mark.style.height]).toEqual(['616px', '82px']);
        await pointer(window, 'pointerup', 50, 691);
        act(() => {
            body.dispatchEvent(
                new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 14 * 56 + 30 }),
            );
        });
        await flushPromises();
        const day = '2026-12-07';
        expect(w.ranges()[0]).toEqual({
            start: `${day}T11:00:00+00:00`,
            end: `${day}T12:30:00+00:00`,
            day,
            by: 'drag',
        });
        expect(w.ranges().at(-1)).toEqual({
            start: `${day}T14:30:00+00:00`,
            end: `${day}T14:45:00+00:00`,
            day,
            by: 'click',
        });
    });

    it('keeps the hour at the top of the hours when the height changes', async () => {
        const w = draw({ hourHeight: 56 });
        const box = scroller();
        // jsdom scrolls nothing: a 480px box that clamps to its hours, as a browser does.
        let top = 0;
        const most = () => parseFloat(hours('2026-12-09').style.height) - 480;
        Object.defineProperty(box, 'scrollTop', {
            get: () => (top = Math.min(top, most())),
            set: (next: number) => (top = Math.max(0, Math.min(next, most()))),
        });
        act(() => {
            box.scrollTop = 12 * 56;
            box.dispatchEvent(new Event('scroll'));
        });
        await w.set({ hourHeight: 40 });
        await flushPromises();
        // 12:00 stays at the top, though the shorter hours clamped the old scroll first.
        expect(box.scrollTop).toBe(12 * 40);
        await w.set({ hourHeight: 60 });
        await flushPromises();
        expect(box.scrollTop).toBe(12 * 60);
    });

    it.each([
        ['the month', { view: 'month' }],
        ['the agenda', { view: 'agenda' }],
        ['the wall', { layout: 'wall' }],
        ['the compact presentation', { layout: 'compact' }],
    ] as const)('leaves %s as it was', (_name, props) => {
        draw(props);
        const before = markup();
        clear();
        draw({ ...props, hourHeight: 56 });
        expect(markup()).toBe(before);
    });
});
