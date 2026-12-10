/**
 * Holds the whole document still under one panel: what a screen that blocks the application
 * needs (the blocking screen's overlay, layer 70). Framework-free, so both component packages
 * draw the same hold.
 *
 * While it holds:
 * - every other child of `body` is `inert` (one that already was is left alone), and so is any
 *   child that arrives later, such as a toast's viewport, so nothing under the panel can be
 *   reached by a press, the keyboard or a screen reader;
 * - Escape is taken in the capture phase on `window`, before a dialog or a menu under the panel
 *   could close on it, and Tab and Shift+Tab wrap inside the panel;
 * - focus that lands outside the panel is moved back into it;
 * - presses, keys and focus events from inside the panel stop at the body child that holds it,
 *   so an "outside" listener on the document (a popover's, an application's shortcut) never
 *   hears them, while a listener on that child or inside it still does.
 *
 * On `release` the attributes it wrote are taken off, the listeners go, and focus returns to the
 * element that had it when the hold began, if that element is still in the document (without
 * scrolling it into view).
 *
 * **Holds stack.** A second hold over the first (a sign-in screen over a lost connection) is the
 * one on top: the first hold's layer is inert under it, and only the top hold takes the keyboard
 * and the focus. The page stays inert until the last hold is released, in whichever order they
 * are; releasing the top one gives the one under it its layer back.
 */

export interface BlockedDocument {
    /** Ends the hold. Calling it twice is harmless. */
    release(): void;
    /** Focuses the panel's first control, or the panel itself when it has none. */
    focusInside(): void;
}

const FOCUSABLE = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled]):not([type="hidden"])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(',');

/** The events that stop at the panel's body child, so nothing outside it hears them. */
const CONTAINED = [
    'pointerdown',
    'mousedown',
    'touchstart',
    'click',
    'contextmenu',
    'keydown',
    'focusin',
] as const;

/**
 * Hold the document under `panel`, which must already be in it, inside a direct child of `body`
 * (a portal's container or the layer itself). `keep` names further children of `body` that stay
 * reachable, such as a live region that has to outlive the panel. The panel should carry
 * `tabindex="-1"`, so it can take the focus when it holds no control.
 */
interface Hold {
    top: HTMLElement;
    keep: readonly Element[];
}

/** One document's holds, the last on top, and the `inert` attributes the holds wrote there. */
interface Held {
    holds: Hold[];
    written: Set<Element>;
    arrivals: MutationObserver;
}
const held = new WeakMap<Document, Held>();

/** Writes and takes off `inert` on the body's children so they match the holds as they are now. */
function settle(document: Document, state: Held): void {
    const on = state.holds[state.holds.length - 1];
    const spared = (element: Element) =>
        element === on?.top ||
        state.holds.some((hold) =>
            hold.keep.some((kept) => kept === element || element.contains(kept)),
        );
    for (const child of Array.from(document.body.children)) {
        if (on && !spared(child)) {
            // One that was inert before any hold is not the holds' to give back.
            if (child.hasAttribute('inert')) continue;
            child.setAttribute('inert', '');
            state.written.add(child);
        } else if (state.written.has(child)) {
            child.removeAttribute('inert');
            state.written.delete(child);
        }
    }
    for (const element of Array.from(state.written)) {
        if (!element.isConnected) state.written.delete(element);
    }
}

export function blockDocument(panel: HTMLElement, keep: readonly Element[] = []): BlockedDocument {
    const document = panel.ownerDocument;
    const body = document.body;
    const view = document.defaultView ?? window;
    const previous = document.activeElement as HTMLElement | null;
    let top: HTMLElement = panel;
    while (top.parentElement && top.parentElement !== body) top = top.parentElement;
    const hold: Hold = { top, keep };
    let holding = true;

    let state = held.get(document);
    if (!state) {
        const created: Held = {
            holds: [],
            written: new Set(),
            arrivals: new MutationObserver(() => settle(document, created)),
        };
        created.arrivals.observe(body, { childList: true });
        held.set(document, created);
        state = created;
    }
    const mine = state;
    mine.holds.push(hold);
    settle(document, mine);

    const onTop = () => holding && mine.holds[mine.holds.length - 1] === hold;
    const focusables = () =>
        Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (element) => !element.closest('[inert]'),
        );
    function focusInside(): void {
        if (!onTop()) return;
        (focusables()[0] ?? panel).focus();
    }

    function onKeydown(event: KeyboardEvent): void {
        if (!onTop()) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        if (event.key !== 'Tab') return;
        const items = focusables();
        const active = document.activeElement;
        if (items.length === 0) {
            event.preventDefault();
            panel.focus();
            return;
        }
        const first = items[0]!;
        const last = items[items.length - 1]!;
        const inside = active instanceof Node && panel.contains(active);
        if (event.shiftKey && (!inside || active === first || active === panel)) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && (!inside || active === last)) {
            event.preventDefault();
            first.focus();
        }
    }
    function onFocusin(event: FocusEvent): void {
        if (onTop() && event.target instanceof Node && !top.contains(event.target)) focusInside();
    }
    const contain = (event: Event) => event.stopPropagation();

    view.addEventListener('keydown', onKeydown, true);
    view.addEventListener('focusin', onFocusin, true);
    for (const type of CONTAINED) top.addEventListener(type, contain);
    focusInside();

    return {
        release() {
            if (!holding) return;
            const wasOnTop = onTop();
            holding = false;
            view.removeEventListener('keydown', onKeydown, true);
            view.removeEventListener('focusin', onFocusin, true);
            for (const type of CONTAINED) top.removeEventListener(type, contain);
            mine.holds.splice(mine.holds.indexOf(hold), 1);
            settle(document, mine);
            if (mine.holds.length === 0) {
                mine.arrivals.disconnect();
                held.delete(document);
            }
            // Under a hold that is still on top, the focus is that hold's, not this one's.
            if (wasOnTop && previous?.isConnected && previous !== body) {
                previous.focus({ preventScroll: true });
            }
        },
        focusInside,
    };
}
