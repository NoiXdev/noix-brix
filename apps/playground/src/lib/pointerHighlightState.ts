/**
 * The framework-free half of `pointerHighlight`: the three events, the throw when the row did
 * not light, and the wait between them, which is a **parameter** so that each application waits
 * in its own framework's terms. `pointerHighlight.ts` (Vue) hands it `nextTick`, twice; the
 * React reference hands it timers. Why the highlight is driven by pointer and not by focus, and
 * why a row that stays dark throws, is written in `pointerHighlight.ts` and is not repeated.
 */

/**
 * Two ticks on a plain timer, which is what a caller without a framework tick waits with. A
 * timer and never a frame: `requestAnimationFrame` does not fire at all in a hidden pane, so a
 * wait written as a frame never resolves while the page has in fact already done the thing.
 * A few milliseconds rather than zero, so that a state update a framework has queued behind the
 * event has been committed by the time the row is looked at.
 */
export async function timerTicks(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 8));
    await new Promise<void>((resolve) => setTimeout(resolve, 8));
}

export async function pointerHighlightWith(
    row: Element,
    mark: string,
    what: string,
    note?: string,
    wait: () => Promise<void> = timerTicks,
): Promise<void> {
    row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    // `mouseenter` does not bubble, which is exactly why it is dispatched at the row itself.
    row.dispatchEvent(new MouseEvent('mouseenter'));
    await wait();
    if (!row.hasAttribute(mark)) {
        throw new Error(
            `the pointer over ${what} left no ${mark}: the highlighted surface was not measured${
                note === undefined ? '' : ` (${note})`
            }`,
        );
    }
}
