/** The key that goes to the newest toast's button, unless a host names another. */
export const TOAST_ACTION_KEY = 'F8';

/** What the stack of toasts tells {@link createToastFocus}, read at every use. */
export interface ToastFocusOptions {
    /** The element the toasts are drawn in, or `null` while there are none. */
    root: () => HTMLElement | null;
    /** The key, as `KeyboardEvent.key` names it, or `null` for none. */
    key: () => string | null;
}

/** What is read of a focus event: a native one, or a framework's. */
export type ToastFocusEvent = Pick<FocusEvent, 'target' | 'currentTarget' | 'relatedTarget'>;

/** The way to a toast's button and back. A host reports the focus and every redraw to it. */
export interface ToastFocus {
    /** Starts listening for the key. Returns the function that stops it. */
    connect: () => () => void;
    /** Focus arrived in a toast (`focusin` on the toast's own element). */
    entered: (event: ToastFocusEvent) => void;
    /** Focus left a toast, or moved inside it (`focusout` on the same element). */
    left: (event: ToastFocusEvent) => void;
    /** The toasts were drawn again: where the one that held the focus is gone, it goes back. */
    redrawn: () => void;
}

const ACTION = '[data-slot="toast-action"]';
/** Where the package's own layers keep the focus: one of these would take it back at once. */
const KEEPS_FOCUS = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

/** The focused element, looked for inside shadow roots too; `null` where the page has it. */
function focusedElement(): HTMLElement | null {
    let active = document.activeElement;
    while (active?.shadowRoot?.activeElement) {
        active = active.shadowRoot.activeElement;
    }
    return active instanceof HTMLElement && active !== document.body ? active : null;
}

/**
 * THE WAY TO A TOAST'S BUTTON AND BACK. Toasts are drawn at the end of the page, so Tab takes longer
 * to reach one than its clock runs. While a toast with an action is drawn (its button sits in
 * `data-slot="toast-action"`), the key takes the focus to the newest one's button from anywhere, and
 * pressed again, inside the toasts, back to where the person was. It is left alone with a modifier,
 * where a control has already taken it, and while no toast has an action; held, it moves once.
 *
 * When a toast with an action goes while it holds the focus (pressed, closed or dismissed from
 * outside), the focus goes back to where it came from, unless that element is gone too.
 *
 * From inside a dialog or a menu the move has to get past the layer, which watches the document for
 * focus that leaves it and takes it back. So for that move, and until the focus leaves the toasts
 * again, the focus events that concern them stop at `body`.
 */
export function createToastFocus({ root, key }: ToastFocusOptions): ToastFocus {
    // Where the focus came from, and the control of a toast with an action that holds it.
    let origin: HTMLElement | null = null;
    let held: HTMLElement | null = null;
    /** Whether a layer that keeps the focus has to be kept from hearing of it. */
    let past = false;

    const inside = (node: unknown): boolean =>
        node instanceof Node && root()?.contains(node) === true;

    function back(): void {
        const to = origin;
        origin = null;
        if (to?.isConnected) {
            to.focus({ preventScroll: true });
        }
    }

    function onKeyDown(event: KeyboardEvent): void {
        const wanted = key();
        if (wanted === null || event.key !== wanted || event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const button = root()?.querySelector<HTMLElement>(`${ACTION} button`);
        if (!button) return;
        event.preventDefault();
        if (event.repeat) return;
        const active = focusedElement();
        if (inside(active) && origin?.isConnected) {
            back();
            return;
        }
        if (!inside(active)) {
            origin = active;
            past = active !== null && active.closest(KEEPS_FOCUS) !== null;
        }
        button.focus({ preventScroll: true });
    }

    function onFocusMove(event: FocusEvent): void {
        if (past && inside(event.type === 'focusin' ? event.target : event.relatedTarget)) {
            event.stopPropagation();
        }
    }

    return {
        connect() {
            const { body } = document;
            window.addEventListener('keydown', onKeyDown);
            body.addEventListener('focusin', onFocusMove);
            body.addEventListener('focusout', onFocusMove);
            return () => {
                window.removeEventListener('keydown', onKeyDown);
                body.removeEventListener('focusin', onFocusMove);
                body.removeEventListener('focusout', onFocusMove);
                origin = null;
                held = null;
                past = false;
            };
        },
        entered(event) {
            const from = event.relatedTarget;
            if (from instanceof HTMLElement && !inside(from)) {
                origin = from;
            }
            const toast = event.currentTarget;
            held =
                toast instanceof Element &&
                event.target instanceof HTMLElement &&
                toast.querySelector(ACTION) !== null
                    ? event.target
                    : null;
        },
        left(event) {
            const was = held;
            if (event.relatedTarget !== null) {
                if (!inside(event.relatedTarget)) {
                    held = null;
                    past = false;
                }
                return;
            }
            // To nowhere: the toast went, the window did, or the page was pressed. Only the last is
            // leaving, and it is told apart once the event is over.
            queueMicrotask(() => {
                if (was !== null && held === was && was.isConnected && focusedElement() !== was) {
                    held = null;
                    past = false;
                }
            });
        },
        redrawn() {
            if (held === null || held.isConnected) return;
            held = null;
            past = false;
            if (focusedElement() === null) {
                back();
            }
        },
    };
}
