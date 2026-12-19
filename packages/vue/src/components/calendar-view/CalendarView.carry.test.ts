import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import CalendarView from './CalendarView.vue';
import type { CalendarEvent } from './calendarEvent';

const NOW = '2026-12-09T07:00:00Z';

const events: CalendarEvent[] = [
    {
        id: 'fit',
        title: 'Fitting, Ida Roth',
        start: '2026-12-09T09:00:00Z',
        end: '2026-12-09T10:00:00Z',
    },
    {
        id: 'still',
        title: 'Brake bleed #1045',
        start: '2026-12-10T14:00:00Z',
        end: '2026-12-10T15:00:00Z',
        editable: false,
    },
];

let wrapper: VueWrapper | undefined;
let host: HTMLElement | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    host?.remove();
    host = undefined;
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, dir?: 'rtl') {
    host = document.createElement('div');
    if (dir) host.setAttribute('dir', dir);
    document.body.append(host);
    wrapper = mount(CalendarView, {
        props: {
            events,
            now: NOW,
            timeZone: 'UTC',
            locale: 'en-GB',
            date: '2026-12-09',
            view: 'workweek',
            editable: true,
            ...props,
        },
        attachTo: host,
    });
    return wrapper;
}

const block = (id: string) =>
    document.querySelector<HTMLElement>(
        `[data-slot="calendar-view-event"][data-kind="block"][data-event="${id}"]`,
    )!;
const dayOf = (element: Element) =>
    element.closest('[data-slot="calendar-view-day"]')!.getAttribute('data-day');
const status = () =>
    document
        .querySelector('[data-slot="calendar-view-status"]')!
        .textContent!.replace(/\u200B/g, '');
const hint = () => document.querySelector('[data-slot="calendar-view-hint"]');

/** A key on the element that holds the focus, as a reader's keyboard sends it. */
async function key(name: string, init: KeyboardEventInit = {}) {
    const target = (document.activeElement as HTMLElement | null) ?? document.body;
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    await flushPromises();
    return event;
}
async function lift(id = 'fit') {
    block(id).focus();
    await flushPromises();
    return key(' ');
}

describe('CalendarView, the keyboard carry', () => {
    it('lifts with Space and opens with Enter', async () => {
        const w = draw();
        block('fit').focus();
        const enter = await key('Enter');
        expect(enter.defaultPrevented).toBe(false);
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        block('fit').click();
        expect(w.emitted('event-open')).toEqual([[events[0]]]);
        const space = await key(' ');
        expect(space.defaultPrevented).toBe(true);
        expect(block('fit').hasAttribute('data-lifted')).toBe(true);
        expect(block('fit').style.insetInlineStart).toBe('calc(3px + 0 * (100% - 6px))');
        expect(hint()).not.toBeNull();
        expect(hint()!.getAttribute('aria-hidden')).toBe('true');
        expect(hint()!.textContent).toContain('move');
        expect(hint()!.textContent).toContain('day');
        expect(hint()!.textContent).toContain('end');
    });

    it('moves a step with ArrowDown and a day with ArrowRight in reading direction', async () => {
        draw();
        await lift();
        await key('ArrowDown');
        expect(block('fit').textContent).toContain('09:15');
        expect(block('fit').style.top).toBe('370px');
        await key('ArrowRight');
        expect(dayOf(block('fit'))).toBe('2026-12-10');
        expect(document.activeElement).toBe(block('fit'));
        await key('ArrowUp');
        await key('ArrowUp');
        expect(block('fit').textContent).toContain('08:45');
        wrapper!.unmount();
        wrapper = undefined;
        host!.remove();
        draw({}, 'rtl');
        await lift();
        await key('ArrowRight');
        expect(dayOf(block('fit'))).toBe('2026-12-08');
        // Clamped at the first shown day.
        await key('ArrowRight');
        await key('ArrowRight');
        await key('ArrowRight');
        expect(dayOf(block('fit'))).toBe('2026-12-07');
    });

    it('changes the end with Shift+ArrowDown', async () => {
        const w = draw();
        await lift();
        await key('ArrowDown', { shiftKey: true });
        expect(block('fit').textContent).toContain('10:15');
        expect(block('fit').style.height).toBe('48px');
        await key(' ');
        expect(w.emitted('event-change')).toEqual([
            [
                {
                    event: events[0],
                    start: '2026-12-09T09:00:00+00:00',
                    end: '2026-12-09T10:15:00+00:00',
                    kind: 'resize',
                    by: 'key',
                },
            ],
        ]);
    });

    it('drops with Space and emits by key', async () => {
        const w = draw();
        await lift();
        await key('ArrowDown');
        await key('ArrowDown');
        await key('ArrowRight');
        await key(' ');
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        expect(hint()).toBeNull();
        expect(document.activeElement).toBe(block('fit'));
        expect(w.emitted('event-change')).toEqual([
            [
                {
                    event: events[0],
                    start: '2026-12-10T09:30:00+00:00',
                    end: '2026-12-10T10:30:00+00:00',
                    kind: 'move',
                    by: 'key',
                },
            ],
        ]);
    });

    it('drops on Tab', async () => {
        const w = draw();
        await lift();
        await key('ArrowDown');
        const tab = await key('Tab');
        expect(tab.defaultPrevented).toBe(false);
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        expect(w.emitted('event-change')?.[0]?.[0]).toMatchObject({
            start: '2026-12-09T09:15:00+00:00',
            by: 'key',
        });
    });

    it('restores on Escape and keeps a surrounding dialog open', async () => {
        const w = draw();
        let closed = 0;
        const dialog = (event: KeyboardEvent) => {
            if (event.key === 'Escape') closed += 1;
        };
        document.addEventListener('keydown', dialog);
        await lift();
        await key('ArrowRight');
        await key('Escape');
        expect(closed).toBe(0);
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        expect(dayOf(block('fit'))).toBe('2026-12-09');
        expect(document.activeElement).toBe(block('fit'));
        expect(status()).toBe(
            'Cancelled. Fitting, Ida Roth is back on Wednesday 9 December, 09:00–10:00.',
        );
        // The next Escape is the dialog's.
        await key('Escape');
        expect(closed).toBe(1);
        document.removeEventListener('keydown', dialog);
        expect(w.emitted('event-change')).toBeUndefined();
    });

    it('cancels when focus leaves', async () => {
        const w = draw();
        const outside = document.createElement('button');
        document.body.append(outside);
        await lift();
        await key('ArrowDown');
        outside.focus();
        await new Promise((resolve) => setTimeout(resolve, 5));
        await flushPromises();
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        expect(block('fit').style.top).toBe('360px');
        expect(w.emitted('event-change')).toBeUndefined();
    });

    it('acts once for a held Space', async () => {
        const w = draw();
        await lift();
        const held = await key(' ', { repeat: true });
        expect(held.defaultPrevented).toBe(true);
        expect(block('fit').hasAttribute('data-lifted')).toBe(true);
        await key('ArrowDown');
        await key(' ', { repeat: true });
        expect(block('fit').hasAttribute('data-lifted')).toBe(true);
        expect(w.emitted('event-change')).toBeUndefined();
    });

    it('announces each step', async () => {
        draw();
        await lift();
        expect(status()).toBe('Fitting, Ida Roth picked up, Wednesday 9 December, 09:00–10:00.');
        await key('ArrowDown');
        expect(status()).toBe('Wednesday 9 December, 09:15–10:15.');
        await key('ArrowRight');
        expect(status()).toBe('Thursday 10 December, 09:15–10:15.');
        await key(' ');
        expect(status()).toBe('Fitting, Ida Roth dropped on Thursday 10 December, 09:15–10:15.');
    });

    it('describes editable events by the instructions', () => {
        draw();
        const id = block('fit').getAttribute('aria-describedby')!;
        expect(document.getElementById(id)!.textContent).toBe(
            'Press Space to pick up. Arrow keys move, Shift with Up or Down changes the end. Space drops. Escape cancels. Enter opens.',
        );
        expect(block('still').hasAttribute('aria-describedby')).toBe(false);
        wrapper!.unmount();
        wrapper = undefined;
        draw({ editable: false });
        expect(block('fit').hasAttribute('aria-describedby')).toBe(false);
        expect(document.getElementById(id)).toBeNull();
    });

    it('keeps the carry across a new events array', async () => {
        const w = draw();
        await lift();
        await key('ArrowDown');
        const fresh = events.map((event) => ({ ...event }));
        await w.setProps({ events: fresh });
        expect(block('fit').hasAttribute('data-lifted')).toBe(true);
        expect(block('fit').textContent).toContain('09:15');
        await key(' ');
        expect(w.emitted('event-change')?.[0]?.[0]).toMatchObject({
            event: fresh[0],
            start: '2026-12-09T09:15:00+00:00',
        });
        // The event leaving the events ends a carry, said as a cancel.
        await lift();
        await w.setProps({ events: [fresh[1]] });
        expect(hint()).toBeNull();
        expect(status()).toBe(
            'Cancelled. Fitting, Ida Roth is back on Wednesday 9 December, 09:00–10:00.',
        );
    });
});

describe('CalendarView, the carry fix wave', () => {
    it("prevents the Space keyup's click on an editable block, and on no other", async () => {
        const w = draw();
        await lift();
        const up = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true });
        block('fit').dispatchEvent(up);
        expect(up.defaultPrevented).toBe(true);
        await key(' ');
        const again = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true });
        block('fit').dispatchEvent(again);
        expect(again.defaultPrevented).toBe(true);
        const still = new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true });
        block('still').dispatchEvent(still);
        expect(still.defaultPrevented).toBe(false);
        expect(w.emitted('event-open')).toBeUndefined();
    });

    it('never moves a step against its key at the ends of the shown hours', async () => {
        const early: CalendarEvent = {
            id: 'early',
            title: 'Service, Jan Vogt',
            start: '2026-12-08T07:30:00Z',
            end: '2026-12-08T08:30:00Z',
        };
        draw({ events: [...events, early], hours: [8, 18] });
        // Resized to 20:00, past 18:00, ArrowDown has nowhere to go and keeps the start.
        await lift();
        for (let i = 0; i < 40; i += 1) await key('ArrowDown', { shiftKey: true });
        expect(block('fit').textContent).toContain('09:00–20:00');
        await key('ArrowDown');
        expect(block('fit').textContent).toContain('09:00–20:00');
        await key('Escape');
        // An event that starts before 08:00 does not move down on ArrowUp.
        await lift('early');
        await key('ArrowUp');
        expect(block('early').textContent).toContain('07:30');
        // ArrowDown moves it into the hours, on its key's side.
        await key('ArrowDown');
        expect(block('early').textContent).toContain('08:00–09:00');
    });

    it("keeps Home and End inside the work week's shown days, from Monday and from Sunday", async () => {
        for (const weekStart of ['mon', 'sun'] as const) {
            const w = draw({ weekStart });
            const wed = document.querySelector<HTMLElement>(
                '[data-slot="calendar-view-day"][data-day="2026-12-09"]',
            )!;
            wed.focus();
            const home = await key('Home');
            expect(home.defaultPrevented).toBe(true);
            expect(document.activeElement!.getAttribute('data-day')).toBe('2026-12-07');
            const end = await key('End');
            expect(end.defaultPrevented).toBe(true);
            expect(document.activeElement!.getAttribute('data-day')).toBe('2026-12-11');
            // Ctrl takes the range's ends, which in the work week are its shown days too.
            await key('Home', { ctrlKey: true });
            expect(document.activeElement!.getAttribute('data-day')).toBe('2026-12-07');
            await key('End', { ctrlKey: true });
            expect(document.activeElement!.getAttribute('data-day')).toBe('2026-12-11');
            expect(w.emitted('update:date')?.flat() ?? []).not.toContain('2026-12-14');
            expect(w.emitted('update:date')?.flat() ?? []).not.toContain('2026-12-04');
            w.unmount();
            wrapper = undefined;
            host!.remove();
        }
    });

    it('leaves Home and End to the browser in the day view', async () => {
        const w = draw({ view: 'day' });
        const day = document.querySelector<HTMLElement>(
            '[data-slot="calendar-view-day"][data-day="2026-12-09"]',
        )!;
        day.focus();
        for (const name of ['Home', 'End']) {
            expect((await key(name)).defaultPrevented).toBe(false);
            expect((await key(name, { ctrlKey: true })).defaultPrevented).toBe(false);
        }
        expect(w.emitted('update:date')).toBeUndefined();
    });

    it('clears its focus-out check on unmount', async () => {
        draw();
        await lift();
        vi.useFakeTimers();
        try {
            block('fit').blur();
            block('fit').dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
            const waiting = vi.getTimerCount();
            expect(waiting).toBeGreaterThan(0);
            wrapper!.unmount();
            wrapper = undefined;
            // Unmounting clears the waiting check; the other timer is not the carry's.
            expect(vi.getTimerCount()).toBe(waiting - 1);
        } finally {
            vi.useRealTimers();
        }
    });
});
