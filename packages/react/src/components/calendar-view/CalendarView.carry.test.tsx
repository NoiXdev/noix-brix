import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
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

let host: HTMLElement | undefined;

afterEach(() => {
    cleanup();
    host?.remove();
    host = undefined;
    document.body.innerHTML = '';
});

const flushPromises = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

function draw(props: Partial<CalendarViewProps> = {}, dir?: 'rtl') {
    host = document.createElement('div');
    if (dir) host.setAttribute('dir', dir);
    document.body.append(host);
    const changes: unknown[] = [];
    const opened: unknown[] = [];
    const base: CalendarViewProps = {
        events,
        now: NOW,
        timeZone: 'UTC',
        locale: 'en-GB',
        date: '2026-12-09',
        view: 'workweek',
        editable: true,
        onEventChange: (change) => changes.push(change),
        onEventOpen: (event) => opened.push(event),
    };
    const drawn = render(<CalendarView {...base} {...props} />, { container: host });
    return {
        changes,
        opened,
        rerender: (more: Partial<CalendarViewProps>) =>
            drawn.rerender(<CalendarView {...base} {...props} {...more} />),
        unmount: () => drawn.unmount(),
    };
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
    act(() => {
        target.dispatchEvent(event);
    });
    await flushPromises();
    return event;
}
async function lift(id = 'fit') {
    act(() => block(id).focus());
    await flushPromises();
    return key(' ');
}

describe('CalendarView, the keyboard carry', () => {
    it('lifts with Space and opens with Enter', async () => {
        const w = draw();
        act(() => block('fit').focus());
        const enter = await key('Enter');
        expect(enter.defaultPrevented).toBe(false);
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        act(() => block('fit').click());
        expect(w.opened).toEqual([events[0]]);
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
        cleanup();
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
        expect(w.changes).toEqual([
            {
                event: events[0],
                start: '2026-12-09T09:00:00+00:00',
                end: '2026-12-09T10:15:00+00:00',
                kind: 'resize',
                by: 'key',
            },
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
        expect(w.changes).toEqual([
            {
                event: events[0],
                start: '2026-12-10T09:30:00+00:00',
                end: '2026-12-10T10:30:00+00:00',
                kind: 'move',
                by: 'key',
            },
        ]);
    });

    it('drops on Tab', async () => {
        const w = draw();
        await lift();
        await key('ArrowDown');
        const tab = await key('Tab');
        expect(tab.defaultPrevented).toBe(false);
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        expect(w.changes[0]).toMatchObject({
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
        expect(w.changes).toEqual([]);
    });

    it('cancels when focus leaves', async () => {
        const w = draw();
        const outside = document.createElement('button');
        document.body.append(outside);
        await lift();
        await key('ArrowDown');
        act(() => outside.focus());
        await new Promise((resolve) => setTimeout(resolve, 5));
        await flushPromises();
        expect(block('fit').hasAttribute('data-lifted')).toBe(false);
        expect(block('fit').style.top).toBe('360px');
        expect(w.changes).toEqual([]);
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
        expect(w.changes).toEqual([]);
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
        cleanup();
        draw({ editable: false });
        expect(block('fit').hasAttribute('aria-describedby')).toBe(false);
        expect(document.getElementById(id)).toBeNull();
    });

    it('keeps the carry across a new events array', async () => {
        const w = draw();
        await lift();
        await key('ArrowDown');
        const fresh = events.map((event) => ({ ...event }));
        w.rerender({ events: fresh });
        await flushPromises();
        expect(block('fit').hasAttribute('data-lifted')).toBe(true);
        expect(block('fit').textContent).toContain('09:15');
        await key(' ');
        expect(w.changes[0]).toMatchObject({
            event: fresh[0],
            start: '2026-12-09T09:15:00+00:00',
        });
        // The event leaving the events ends a carry, said as a cancel.
        await lift();
        w.rerender({ events: [fresh[1]!] });
        await flushPromises();
        expect(hint()).toBeNull();
        expect(status()).toBe(
            'Cancelled. Fitting, Ida Roth is back on Wednesday 9 December, 09:00–10:00.',
        );
    });
});
