import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, nextTick } from 'vue';
import CalendarStrip from './CalendarStrip.vue';
import type { CalendarStripDay } from './calendarEvent';
import {
    CALENDAR_STRIP_DAY,
    CALENDAR_STRIP_NUMBER_CHOSEN,
    CALENDAR_STRIP_NUMBER_CHOSEN_TODAY,
    CALENDAR_TODAY_RING,
} from './calendarClasses';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** The week of 7 to 13 December 2026, today the 9th, `chosen` pressed. */
function week(chosen: string, first = '2026-12-07', today = '2026-12-09'): CalendarStripDay[] {
    return WEEKDAYS.map((weekday, i) => {
        const at = new Date(`${first}T00:00:00Z`);
        at.setUTCDate(at.getUTCDate() + i);
        const day = at.toISOString().slice(0, 10);
        return {
            day,
            weekday,
            number: String(at.getUTCDate()),
            name: `${weekday} ${at.getUTCDate()}`,
            today: day === today,
            chosen: day === chosen,
            dots: day === '2026-12-09' ? [{ key: 'a', dot: 'bg-success' }] : [],
        };
    });
}

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(chosen = '2026-12-10', dir?: 'rtl') {
    const props = { label: '7–13 December 2026', days: week(chosen) };
    wrapper = mount(
        dir ? { render: () => h('div', { dir }, h(CalendarStrip, props)) } : CalendarStrip,
        { props: dir ? {} : props, attachTo: document.body },
    );
    return wrapper;
}

const dayButton = (day: string) =>
    document.querySelector<HTMLElement>(
        `[data-slot="calendar-view-strip-day"][data-day="${day}"]`,
    )!;
/** Presses a key on a day; whether the strip took it. */
function press(day: string, key: string, extra: KeyboardEventInit = {}): boolean {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...extra,
    });
    dayButton(day).dispatchEvent(event);
    return event.defaultPrevented;
}
const focusedDay = () => (document.activeElement as HTMLElement).getAttribute('data-day');
const tokens = (classes: string) => classes.split(' ');

describe('CalendarStrip', () => {
    it('draws seven pressed-state buttons in one group named by the week', () => {
        draw();
        const groups = document.querySelectorAll('[role="group"]');
        expect(groups).toHaveLength(1);
        expect(groups[0]!.getAttribute('aria-label')).toBe('7–13 December 2026');
        expect(groups[0]!.getAttribute('data-slot')).toBe('calendar-view-strip');
        const days = [...groups[0]!.querySelectorAll('button')];
        expect(days).toHaveLength(7);
        expect(days.every((d) => d.getAttribute('type') === 'button')).toBe(true);
        expect(days.map((d) => d.getAttribute('aria-pressed'))).toEqual([
            'false',
            'false',
            'false',
            'true',
            'false',
            'false',
            'false',
        ]);
        expect(days[0]!.className).toBe(CALENDAR_STRIP_DAY);
        expect(days[2]!.getAttribute('aria-label')).toBe('Wed 9');
    });

    it('keeps one tab stop, on the chosen day', async () => {
        const w = draw();
        const stops = () =>
            [...document.querySelectorAll('[data-slot="calendar-view-strip-day"]')]
                .filter((d) => d.getAttribute('tabindex') === '0')
                .map((d) => d.getAttribute('data-day'));
        expect(stops()).toEqual(['2026-12-10']);
        await w.setProps({ days: week('2026-12-12') });
        expect(stops()).toEqual(['2026-12-12']);
    });

    it("moves focus with the arrows in the reading direction and stops at the week's ends", async () => {
        for (const dir of [undefined, 'rtl'] as const) {
            draw('2026-12-10', dir);
            const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
            const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
            dayButton('2026-12-10').focus();
            expect(press('2026-12-10', forward)).toBe(true);
            await nextTick();
            expect(focusedDay()).toBe('2026-12-11');
            expect(dayButton('2026-12-11').getAttribute('tabindex')).toBe('0');
            expect(dayButton('2026-12-10').getAttribute('tabindex')).toBe('-1');
            press('2026-12-11', forward);
            press('2026-12-12', forward);
            expect(press('2026-12-13', forward)).toBe(true);
            expect(focusedDay()).toBe('2026-12-13');
            dayButton('2026-12-07').focus();
            expect(press('2026-12-07', back)).toBe(true);
            expect(focusedDay()).toBe('2026-12-07');
            wrapper!.unmount();
            wrapper = undefined;
        }
    });

    it("goes to the week's ends with Home and End", () => {
        draw();
        dayButton('2026-12-10').focus();
        expect(press('2026-12-10', 'End')).toBe(true);
        expect(focusedDay()).toBe('2026-12-13');
        expect(press('2026-12-13', 'Home')).toBe(true);
        expect(focusedDay()).toBe('2026-12-07');
    });

    it('leaves Up, Down and a modified arrow, Home or End to the browser', () => {
        draw();
        dayButton('2026-12-10').focus();
        for (const [key, extra] of [
            ['ArrowUp', {}],
            ['ArrowDown', {}],
            ['ArrowRight', { altKey: true }],
            ['ArrowLeft', { ctrlKey: true }],
            ['Home', { metaKey: true }],
            ['End', { ctrlKey: true }],
        ] as const) {
            expect(press('2026-12-10', key, extra), key).toBe(false);
            expect(focusedDay()).toBe('2026-12-10');
        }
    });

    it('chooses the focused day on a press, and focus stays on it', async () => {
        const w = draw();
        dayButton('2026-12-12').focus();
        dayButton('2026-12-12').click();
        await nextTick();
        expect(w.emitted('choose')).toEqual([['2026-12-12']]);
        expect(focusedDay()).toBe('2026-12-12');
    });

    it('turns the week with PageUp and PageDown', async () => {
        const w = draw();
        dayButton('2026-12-10').focus();
        expect(press('2026-12-10', 'PageUp')).toBe(true);
        expect(press('2026-12-10', 'PageDown')).toBe(true);
        expect(w.emitted('page')).toEqual([[-1], [1]]);
        // The parent turns the week: focus follows the chosen day into it.
        await w.setProps({ days: week('2026-12-17', '2026-12-14') });
        await nextTick();
        expect(focusedDay()).toBe('2026-12-17');
    });

    it('rings today, fills the chosen number, and draws the ring on the fill in its ink on a chosen today', async () => {
        const w = draw();
        const number = (day: string) => dayButton(day).children[1]!.classList;
        const has = (day: string, classes: string) =>
            tokens(classes).every((t) => number(day).contains(t));
        expect(has('2026-12-09', CALENDAR_TODAY_RING)).toBe(true);
        expect(has('2026-12-09', CALENDAR_STRIP_NUMBER_CHOSEN)).toBe(false);
        expect(has('2026-12-10', CALENDAR_STRIP_NUMBER_CHOSEN)).toBe(true);
        expect(has('2026-12-10', CALENDAR_TODAY_RING)).toBe(false);
        await w.setProps({ days: week('2026-12-09') });
        expect(has('2026-12-09', CALENDAR_STRIP_NUMBER_CHOSEN)).toBe(true);
        expect(has('2026-12-09', CALENDAR_STRIP_NUMBER_CHOSEN_TODAY)).toBe(true);
        expect(CALENDAR_STRIP_NUMBER_CHOSEN_TODAY).toBe(
            'shadow-[inset_0_0_0_1.5px_var(--primary-foreground)]',
        );
        expect(tokens(CALENDAR_TODAY_RING).some((t) => number('2026-12-09').contains(t))).toBe(
            false,
        );
    });

    it('draws one dot per given dot, hides them, and marks today', () => {
        draw();
        const today = dayButton('2026-12-09');
        expect(today.getAttribute('aria-current')).toBe('date');
        expect(today.getAttribute('data-today')).toBe('');
        expect(dayButton('2026-12-10').hasAttribute('aria-current')).toBe(false);
        expect(dayButton('2026-12-10').hasAttribute('data-today')).toBe(false);
        expect([...today.children].map((c) => c.getAttribute('aria-hidden'))).toEqual([
            'true',
            'true',
            'true',
        ]);
        const dots = today.querySelectorAll('[data-slot="calendar-view-strip-dot"]');
        expect(dots).toHaveLength(1);
        expect(dots[0]!.classList.contains('bg-success')).toBe(true);
        expect(dayButton('2026-12-10').querySelectorAll('[data-slot]')).toHaveLength(0);
    });
});
