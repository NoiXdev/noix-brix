/**
 * Which layer a press outside a dialog belongs to, shared by the dialog surfaces of both component
 * packages; framework-free, so the Vue and React packages hold one copy.
 *
 * THE CASE. A picker inside a dialog holds its list or its panel open, and the person presses the
 * scrim. Both overlay engines tell every layer about a press outside it, not only the topmost (an
 * Escape they give to the topmost alone), and the scrim is outside the picker's panel and outside
 * the dialog's: so both closed, and what was typed in the dialog was lost. A press on another
 * field inside the dialog closed the picker alone, because it is inside the dialog's layer. The
 * rule is the same for the scrim: the topmost layer takes the press, so the picker closes and the
 * dialog stays; the next press on the scrim closes the dialog. A modal layer above the dialog (the
 * engine's select list, a second dialog) already kept the dialog from hearing the press, and is
 * not changed.
 *
 * WHAT COUNTS AS AN OPEN POPUP. A control inside the dialog's panel that says it holds one:
 * `aria-expanded="true"` on an element that is a `combobox` or that names a popup with
 * `aria-haspopup` (any value but `false`). That is how both engines mark the trigger of a popover,
 * a menu or a select, and how the package's own lists drawn inside a field (a search select, a
 * multi select, a tag input) mark their field, so one rule covers a popup wherever it is drawn,
 * portalled or in place, and whichever engine draws it. A disclosure (`aria-expanded` with no
 * popup) is not one, nor is a tooltip, which names no popup. A control outside the panel is not
 * counted.
 *
 * WHETHER THE POPUP TOOK THE PRESS. A control can say it is expanded and still not close on a press
 * outside: a command window's field is a combobox over results that are the window's own content.
 * So the surface does not decide on the state alone. It holds itself open for the press, and once
 * the press is over (the pointer up, and the task after it, where a list that closes on the click
 * has closed) it looks again: if one of the controls that were expanded has shut, the popup took
 * the press and the surface stays; if every one is still expanded, nothing took it, and the
 * surface closes, as the engine would have closed it. A control that left the page during the
 * press counts as shut: the rule fails safe, and the surface stays open for that one press.
 *
 * ONE PRESS PER POINTER. Each press is the pointer's that put it down (`pointerId`; a mouse event
 * without one is the mouse's), and only that pointer's up or cancel ends it, so a second finger
 * cannot end or settle the first one's press. A pointer that goes down again before its earlier
 * press ended gives that press up, and its `close` is never called.
 *
 * LOW LEVEL. Both helpers are the dialog surfaces' machinery, exported so that the Vue and the
 * React surface share one copy; an application has no need to call them.
 *
 * WHEN IT IS READ. The controls are read as the pointer goes down, in the document's capture
 * phase, before either engine's own listener runs: the engines close the picker from the same
 * press, and one of them does it synchronously, so by the time the dialog hears the press the
 * picker may already say it is shut. `watchOutsidePresses` records them against the press, and
 * the surface's outside handler hands it the press it was given.
 */

const POPUP_OWNER =
    '[aria-expanded="true"][role="combobox"], [aria-expanded="true"][aria-haspopup]';

/**
 * Low level, for the dialog surfaces. The controls inside `panel` that say they hold an open
 * popup: `aria-expanded="true"` on a `combobox`, or on an element whose `aria-haspopup` is
 * anything but `false`. A disclosure, which expands without a popup, is not one.
 */
export function openPopupOwners(panel: Element): Element[] {
    return [...panel.querySelectorAll(POPUP_OWNER)].filter(
        (owner) =>
            owner.getAttribute('role') === 'combobox' ||
            owner.getAttribute('aria-haspopup') !== 'false',
    );
}

/** What `watchOutsidePresses` returns. */
export interface OutsidePresses {
    /**
     * Holds the surface open for the press `event` when it went down while a control inside the
     * panel held an open popup, and returns `true`: once that pointer's press is over, `close` is
     * called unless one of those controls has shut or left the page (which fails safe: open).
     * Returns `false` and holds nothing for any other press. `event` is the native `pointerdown`
     * the engine hands its outside event as `detail.originalEvent`; anything else is `false`.
     */
    hold(event: unknown, close: () => void): boolean;
    /** Removes the listeners and drops a press still held, whose `close` is then never called. */
    stop(): void;
}

/**
 * Low level, for the dialog surfaces. Listens to every `pointerdown` on `document` in the capture
 * phase, ahead of the overlay engines' own listeners, and records the controls inside `panel()`
 * that hold an open popup (`openPopupOwners`) against each press. A dialog surface starts it while
 * it is open and stops it as it closes, and hands a press it would close for to `hold`.
 */
export function watchOutsidePresses(
    document: Document,
    panel: () => Element | null | undefined,
): OutsidePresses {
    /** One press: its pointer, the controls open as it went down, and what was asked of it. */
    interface Press {
        owners: Element[];
        ended: boolean;
        close: (() => void) | null;
        timer: ReturnType<typeof setTimeout> | undefined;
    }
    const recorded = new WeakMap<Event, Press>();
    // The press each pointer last put down, so that a second finger, or a press whose end never
    // came, never ends or settles another pointer's press.
    const current = new Map<unknown, Press>();
    const view = document.defaultView ?? globalThis;
    // A mouse event has no `pointerId`: every such press is one pointer's.
    const pointerOf = (event: Event): unknown => (event as PointerEvent).pointerId ?? 'mouse';

    const drop = (press: Press): void => {
        view.clearTimeout(press.timer);
        press.close = null;
    };
    const settle = (press: Press): void => {
        view.clearTimeout(press.timer);
        press.timer = view.setTimeout(() => {
            const close = press.close;
            press.close = null;
            const untaken = press.owners.every(
                (owner) => owner.isConnected && owner.getAttribute('aria-expanded') === 'true',
            );
            if (close && untaken) close();
        }, 0);
    };
    const onPointerDown = (event: Event): void => {
        const pointer = pointerOf(event);
        const before = current.get(pointer);
        // The same pointer down again: its earlier press never ended, and is given up.
        if (before && !before.ended) drop(before);
        const element = panel();
        const press: Press = {
            owners: element ? openPopupOwners(element) : [],
            ended: false,
            close: null,
            timer: undefined,
        };
        current.set(pointer, press);
        if (press.owners.length > 0) recorded.set(event, press);
    };
    const onPointerEnd = (event: Event): void => {
        const press = current.get(pointerOf(event));
        if (press === undefined || press.ended) return;
        press.ended = true;
        if (press.close) settle(press);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('pointerup', onPointerEnd, true);
    document.addEventListener('pointercancel', onPointerEnd, true);
    return {
        hold(event, close) {
            const press = recorded.get(event as Event);
            if (press === undefined) return false;
            press.close = close;
            // An engine that waits for a touch press's click hands the press over after its end.
            if (press.ended) settle(press);
            return true;
        },
        stop() {
            current.forEach(drop);
            current.clear();
            document.removeEventListener('pointerdown', onPointerDown, true);
            document.removeEventListener('pointerup', onPointerEnd, true);
            document.removeEventListener('pointercancel', onPointerEnd, true);
        },
    };
}
