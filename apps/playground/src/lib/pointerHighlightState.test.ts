import { afterEach, describe, expect, test, vi } from 'vitest';
import { pointerHighlightWith, timerTicks } from './pointerHighlightState';

/**
 * The framework-free half: the three events, the wait that is handed in, and the throw. The Vue
 * wrapper's own suite pins the same behaviour through `nextTick`; this one pins that the wait is
 * a parameter, and that the default is a plain timer rather than a frame.
 */
const rows: HTMLElement[] = [];

function row(listen?: { on: string; mark: string; late?: boolean }): HTMLElement {
    const el = document.createElement('li');
    document.body.append(el);
    rows.push(el);
    if (listen) {
        el.addEventListener(listen.on, () => {
            if (listen.late === true) setTimeout(() => el.setAttribute(listen.mark, ''), 0);
            else el.setAttribute(listen.mark, '');
        });
    }

    return el;
}

afterEach(() => {
    for (const el of rows.splice(0)) el.remove();
    vi.useRealTimers();
});

describe('pointerHighlightWith', () => {
    test('waits with the function it is given, once per call, before it looks', async () => {
        const el = row({ on: 'pointermove', mark: 'data-highlighted' });
        const wait = vi.fn(() => Promise.resolve());
        await pointerHighlightWith(el, 'data-highlighted', 'the row', undefined, wait);
        expect(wait).toHaveBeenCalledTimes(1);
    });

    test('its default wait is a timer, so it settles with no frame and no framework', async () => {
        // A row that lights a macrotask later is only seen by a wait that is a macrotask too.
        const el = row({ on: 'mousemove', mark: 'data-active', late: true });
        await expect(pointerHighlightWith(el, 'data-active', 'the row')).resolves.toBeUndefined();
    });

    test('a timer wait does not need requestAnimationFrame', async () => {
        const frame = vi.spyOn(window, 'requestAnimationFrame');
        await timerTicks();
        expect(frame).not.toHaveBeenCalled();
        frame.mockRestore();
    });

    test('throws when the row stays dark, with the caller’s note', async () => {
        await expect(
            pointerHighlightWith(row(), 'data-highlighted', 'the first row', 'a note'),
        ).rejects.toThrow(
            /the pointer over the first row left no data-highlighted: the highlighted surface was not measured \(a note\)$/,
        );
    });
});
