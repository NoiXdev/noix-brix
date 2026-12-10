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
 * element that had it when the hold began, if that element is still in the document.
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
export function blockDocument(panel: HTMLElement, keep: readonly Element[] = []): BlockedDocument {
    const body = panel.ownerDocument.body;
    const view = panel.ownerDocument.defaultView ?? window;
    const previous = panel.ownerDocument.activeElement as HTMLElement | null;
    let top: HTMLElement = panel;
    while (top.parentElement && top.parentElement !== body) top = top.parentElement;
    const made = new Set<Element>();
    let held = true;

    const spared = (element: Element) =>
        element === top || keep.some((kept) => kept === element || element.contains(kept));
    const makeInert = (element: Element) => {
        if (spared(element) || element.hasAttribute('inert')) return;
        element.setAttribute('inert', '');
        made.add(element);
    };
    for (const child of Array.from(body.children)) makeInert(child);

    const arrivals = new MutationObserver((records) => {
        for (const record of records) {
            for (const node of Array.from(record.addedNodes)) {
                if (node.nodeType === 1 && node.parentElement === body) makeInert(node as Element);
            }
        }
    });
    arrivals.observe(body, { childList: true });

    const focusables = () =>
        Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (element) => !element.closest('[inert]'),
        );
    function focusInside(): void {
        if (!held) return;
        (focusables()[0] ?? panel).focus();
    }

    function onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        if (event.key !== 'Tab') return;
        const items = focusables();
        const active = panel.ownerDocument.activeElement;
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
        if (event.target instanceof Node && !top.contains(event.target)) focusInside();
    }
    const contain = (event: Event) => event.stopPropagation();

    view.addEventListener('keydown', onKeydown, true);
    view.addEventListener('focusin', onFocusin, true);
    for (const type of CONTAINED) top.addEventListener(type, contain);
    focusInside();

    return {
        release() {
            if (!held) return;
            held = false;
            arrivals.disconnect();
            view.removeEventListener('keydown', onKeydown, true);
            view.removeEventListener('focusin', onFocusin, true);
            for (const type of CONTAINED) top.removeEventListener(type, contain);
            for (const element of made) element.removeAttribute('inert');
            made.clear();
            if (previous?.isConnected && previous !== body) previous.focus();
        },
        focusInside,
    };
}
