/** What can take focus in a filter bar: its controls, in document order. */
const FOCUSABLE = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(', ');

/** True when focus fell out of the page's controls, to the body or to nothing. */
export function focusFell(): boolean {
    const active = document.activeElement;
    return !active || active === document.body;
}

/**
 * Puts focus on the first control left in `root`, else on `root` itself, which carries
 * `tabindex="-1"` for exactly this. A control inside a `hidden` or `inert` part is not one.
 */
export function focusFirstIn(root: HTMLElement | null): void {
    if (!root) return;
    const first = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).find(
        (el) => el.closest('[hidden], [inert]') === null,
    );
    (first ?? root).focus();
}
