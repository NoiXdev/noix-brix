import {
    pointerHighlightWith,
    timerTicks,
} from '../../../playground/src/lib/pointerHighlightState';

/**
 * Putting a highlight on a row from the measurement, by pointer, in the React reference: the
 * Vue helper's rule (`apps/playground/src/lib/pointerHighlight.ts` says why the pointer and not
 * focus, and why a dark row throws) with React's listeners in mind.
 *
 * The three events the shared helper sends reach `onPointerMove` and `onMouseMove`, which React
 * attaches to the root and hears as the native events bubble. They do **not** reach
 * `onMouseEnter`: React has no `mouseenter` listener at all and derives that handler from
 * `mouseover`, which a real pointer fires and the shared helper does not. So the over pair is
 * sent here first. `mouseover` carries no `relatedTarget`, which React reads as a pointer
 * arriving from outside the window, and that enters the row and every ancestor, as a real
 * arrival does.
 *
 * The wait is two short timers rather than a framework tick: React commits the state a handler
 * sets after the event returns, and a timer is the one wait that is also right in a hidden pane.
 */
export function pointerHighlight(
    row: Element,
    mark: string,
    what: string,
    note?: string,
): Promise<void> {
    row.dispatchEvent(new PointerEvent('pointerover', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

    return pointerHighlightWith(row, mark, what, note, timerTicks);
}
