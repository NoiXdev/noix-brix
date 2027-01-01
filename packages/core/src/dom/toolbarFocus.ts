/** Whether `el` is a tool that can take the focus. */
const live = (el: HTMLButtonElement): boolean => !el.disabled;

/**
 * Makes the buttons inside `root` one tab stop, as the ARIA toolbar pattern asks. Returns the
 * function that takes it off again. The element says `role="toolbar"` itself.
 *
 * ArrowRight and ArrowLeft go to the next and the previous button in the reading direction and wrap
 * at the ends; Home and End go to the first and the last. ArrowUp and ArrowDown are left to the
 * button, which may open a menu with them, and so is every key with a modifier or whose default was
 * prevented. The stop starts on the first button and follows the focus, so Tab comes back to the
 * button it left.
 *
 * A natively disabled button is passed over, because it cannot take the focus; one that says why it
 * is disabled (`aria-disabled`) stays reachable. Where the stop is disabled or goes, the next button
 * after it takes its place, and the focus as well if the button held it.
 *
 * It writes `tabindex` on the buttons and nothing else, and watches `root` for buttons that come, go
 * or change, so a component draws its buttons as it likes and never sets a `tabindex` of its own.
 * Only `button` elements count: a menu or a tooltip drawn inside `root` is no part of it.
 */
export function connectToolbar(root: HTMLElement): () => void {
    let stop: HTMLButtonElement | null = null;
    /** The button that has the focus, kept until the focus moves on by itself. */
    let focused: HTMLButtonElement | null = null;

    const buttons = (): HTMLButtonElement[] => [...root.querySelectorAll('button')];

    /** Settles which button is the stop: the one it was, or the nearest that can be. */
    function settle(): void {
        const all = buttons();
        const tools = all.filter(live);
        if (stop === null || !tools.includes(stop)) {
            const at = stop === null ? -1 : all.indexOf(stop);
            stop =
                all.slice(at + 1).find(live) ??
                (at > 0 ? all.slice(0, at).reverse().find(live) : undefined) ??
                null;
        }
        for (const button of all) {
            const index = button === stop ? '0' : '-1';
            if (button.getAttribute('tabindex') !== index) button.setAttribute('tabindex', index);
        }
    }

    function onKeyDown(event: KeyboardEvent): void {
        if (event.defaultPrevented) return;
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const tools = buttons().filter(live);
        const at = tools.indexOf(event.target as HTMLButtonElement);
        if (at < 0) return;
        const forward = getComputedStyle(root).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
        const last = tools.length - 1;
        let to: number;
        if (event.key === 'Home') to = 0;
        else if (event.key === 'End') to = last;
        else if (event.key === forward) to = at === last ? 0 : at + 1;
        else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            to = at === 0 ? last : at - 1;
        } else return;
        event.preventDefault();
        tools[to]!.focus();
    }

    function onFocusIn(event: FocusEvent): void {
        const button = event.target as HTMLButtonElement;
        if (!buttons().includes(button)) return;
        focused = button;
        stop = button;
        settle();
    }

    function onFocusOut(event: FocusEvent): void {
        // A button that is disabled under the focus may say it left, to nowhere: that is no leaving.
        if (event.relatedTarget === null && focused?.disabled) return;
        focused = null;
    }

    const watcher = new MutationObserver(() => {
        const lost = focused !== null && (focused.disabled || !root.contains(focused));
        settle();
        if (!lost) return;
        const active = document.activeElement;
        const dropped = active === focused || active === null || active === document.body;
        focused = null;
        if (dropped) stop?.focus({ preventScroll: true });
    });

    settle();
    watcher.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled'],
    });
    root.addEventListener('keydown', onKeyDown);
    root.addEventListener('focusin', onFocusIn);
    root.addEventListener('focusout', onFocusOut);
    return () => {
        watcher.disconnect();
        root.removeEventListener('keydown', onKeyDown);
        root.removeEventListener('focusin', onFocusIn);
        root.removeEventListener('focusout', onFocusOut);
        for (const button of buttons()) button.removeAttribute('tabindex');
    };
}
