/**
 * Holds the whole document still under one panel: what a screen that blocks the application
 * needs (the blocking screen's overlay, layer 70). Framework-free, so both component packages
 * draw the same hold.
 *
 * While it holds:
 * - every other child of `body` is `inert` (one that already was is left alone), and so is any
 *   child that arrives later, such as a toast's viewport, so nothing under the panel can be
 *   reached by a press, the keyboard or a screen reader. Where the panel's layer is not itself a
 *   child of `body` (an overlay portalled into a target inside the page, or drawn in place), the
 *   same holds one level at a time: every sibling of the layer and of each of its ancestors is
 *   inert, and so is one that arrives beside them later;
 * - Escape is taken in the capture phase on `window`, before a dialog or a menu under the panel
 *   could close on it, and Tab and Shift+Tab wrap inside the panel;
 * - focus that lands outside the panel is moved back into it;
 * - presses, keys and focus events from inside the panel stop at the body child that holds it,
 *   so an "outside" listener on the document (a popover's, an application's shortcut) never
 *   hears them, while a listener on that child or inside it still does.
 *
 * On `release` the attributes it wrote are taken off, the listeners go, and focus returns to the
 * element that had it when the hold began, if that element is still in the document and can take
 * the focus (without scrolling it into view); otherwise the focus is left where it is.
 *
 * **Holds stack.** A second hold over the first (a sign-in screen over a lost connection) is the
 * one on top: the first hold's layer is inert under it, and only the top hold takes the keyboard
 * and the focus. The page stays inert until the last hold is released, in whichever order they
 * are; releasing the top one gives the one under it its layer back. Lifted in either order, two
 * holds end with the focus where it was before the first: a hold lifted from under a later one
 * hands the later one its own return point, when the later one's came from its layer.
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

interface Hold {
    /** The panel's layer: what stays reachable, with its ancestors. */
    top: HTMLElement;
    /** The layer and its ancestors below `body`, innermost first. */
    path: readonly HTMLElement[];
    keep: readonly Element[];
    /** Where the focus goes back to when this hold lifts on top. */
    previous: HTMLElement | null;
}

/** One document's holds, the last on top, and the `inert` attributes the holds wrote there. */
interface Held {
    holds: Hold[];
    written: Set<Element>;
    arrivals: MutationObserver;
}
const held = new WeakMap<Document, Held>();

/**
 * Writes and takes off `inert` so the page matches the holds as they are now: under the hold on
 * top, every sibling of its layer and of each of the layer's ancestors below `body` is inert.
 */
function settle(state: Held): void {
    const on = state.holds[state.holds.length - 1];
    const spared = (element: Element) =>
        state.holds.some((hold) =>
            hold.keep.some((kept) => kept === element || element.contains(kept)),
        );
    const wanted = new Set<Element>();
    for (const step of on?.path ?? []) {
        for (const sibling of Array.from(step.parentElement?.children ?? [])) {
            if (sibling !== step && !spared(sibling)) wanted.add(sibling);
        }
    }
    for (const element of wanted) {
        // One that was inert before any hold is not the holds' to give back.
        if (state.written.has(element) || element.hasAttribute('inert')) continue;
        element.setAttribute('inert', '');
        state.written.add(element);
    }
    for (const element of Array.from(state.written)) {
        if (wanted.has(element) && element.isConnected) continue;
        if (element.isConnected) element.removeAttribute('inert');
        state.written.delete(element);
    }
}

/** Still in the document, not the body, not disabled and not under an `inert` ancestor. */
function canTakeFocus(element: HTMLElement, body: HTMLElement): boolean {
    return (
        element.isConnected &&
        element !== body &&
        !(element as HTMLElement & { disabled?: boolean }).disabled &&
        element.closest('[inert]') === null
    );
}

/**
 * Hold the document under `panel`, which must already be in it. `layer` is the element the
 * panel's overlay is drawn in (its scrim and the panel), an ancestor of `panel` or `panel`
 * itself; left out, it is the direct child of `body` that holds the panel (a portal's container
 * or the layer itself), which is all it ever was while overlays went to `body`. `keep` names
 * further elements beside the layer, or beside one of its ancestors, that stay reachable, such as
 * a live region that has to outlive the panel. The panel should carry `tabindex="-1"`, so it can
 * take the focus when it holds no control. The opening focus goes to the panel's first control,
 * or, given `opening`, to that element's first control, else to the panel.
 *
 * `opening` says where the focus goes when the hold begins, for a panel whose first control is
 * not the one to start on (a link in a note above the action): the first control inside it (or
 * itself, when it is one), and the panel when it holds none, is `null`, or is not inside the
 * panel. Left out, the opening focus is the panel's first control, or the panel. It is read once:
 * `focusInside` keeps taking the panel's first control.
 */
export function blockDocument(
    panel: HTMLElement,
    keep: readonly Element[] = [],
    layer?: HTMLElement,
    opening?: HTMLElement | null,
): BlockedDocument {
    const document = panel.ownerDocument;
    const body = document.body;
    const view = document.defaultView ?? window;
    let top: HTMLElement = panel;
    if (layer !== undefined && layer.contains(panel)) top = layer;
    else while (top.parentElement && top.parentElement !== body) top = top.parentElement;
    const path: HTMLElement[] = [];
    for (let step: HTMLElement | null = top; step && step !== body; step = step.parentElement) {
        path.push(step);
    }
    const hold: Hold = {
        top,
        path,
        keep,
        previous: document.activeElement as HTMLElement | null,
    };
    let holding = true;

    let state = held.get(document);
    if (!state) {
        const created: Held = {
            holds: [],
            written: new Set(),
            arrivals: new MutationObserver(() => settle(created)),
        };
        created.arrivals.observe(body, { childList: true });
        held.set(document, created);
        state = created;
    }
    const mine = state;
    // An arrival beside the layer or beside one of its ancestors is held too, not only in `body`.
    for (const step of path.slice(0, -1)) {
        if (step.parentElement) mine.arrivals.observe(step.parentElement, { childList: true });
    }
    mine.holds.push(hold);
    settle(mine);

    const onTop = () => holding && mine.holds[mine.holds.length - 1] === hold;
    const focusables = () =>
        Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (element) => !element.closest('[inert]'),
        );
    function focusInside(): void {
        if (!onTop()) return;
        (focusables()[0] ?? panel).focus();
    }
    /** The opening focus: `opening`'s first control, or the panel; left out, `focusInside`'s. */
    function focusOpening(): void {
        if (opening === undefined) {
            focusInside();
            return;
        }
        if (!onTop()) return;
        const within =
            opening && panel.contains(opening)
                ? [opening, ...Array.from(opening.querySelectorAll<HTMLElement>(FOCUSABLE))]
                : [];
        const first = within.find(
            (element) => element.matches(FOCUSABLE) && !element.closest('[inert]'),
        );
        (first ?? panel).focus();
        // A control that refuses the focus (hidden, or not rendered) leaves it with the panel.
        if (first && document.activeElement !== first) panel.focus();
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
    focusOpening();

    return {
        release() {
            if (!holding) return;
            const wasOnTop = onTop();
            holding = false;
            view.removeEventListener('keydown', onKeydown, true);
            view.removeEventListener('focusin', onFocusin, true);
            for (const type of CONTAINED) top.removeEventListener(type, contain);
            const index = mine.holds.indexOf(hold);
            // Lifted from under a later hold whose focus came from this one's layer: the later
            // hold returns the focus to where this one would have, so two holds lifted in either
            // order end where the focus was before the first.
            const above = mine.holds[index + 1];
            if (above?.previous && top.contains(above.previous)) above.previous = hold.previous;
            mine.holds.splice(index, 1);
            settle(mine);
            if (mine.holds.length === 0) {
                mine.arrivals.disconnect();
                held.delete(document);
            }
            // Under a hold that is still on top, the focus is that hold's, not this one's. An
            // element that left the document or cannot take the focus is left alone.
            const previous = hold.previous;
            if (wasOnTop && previous && canTakeFocus(previous, body)) {
                previous.focus({ preventScroll: true });
            }
        },
        focusInside,
    };
}
