/**
 * Where the focus goes when `closeAbove` closes a drawer. A private helper, not exported.
 *
 * It is the focus the drawer's opener held as the drawer opened. It is used only if that element
 * is still in the document and can be seen: the usual opener is a menu button a stylesheet hides
 * at the very breakpoint that closed the drawer, and a hidden element cannot take the focus. In
 * that case nothing is moved, the browser leaves the focus where it falls, and placing it is the
 * consumer's.
 */

/** Whether the element is in the document and neither it nor an ancestor is hidden. */
export function isShown(element: HTMLElement): boolean {
    if (!element.isConnected) return false;
    for (let node: HTMLElement | null = element; node !== null; node = node.parentElement) {
        if (node.hidden) return false;
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden') return false;
    }
    return true;
}

/**
 * Whether the focus is on something drawn by the drawer, its column or its dialog. The caller
 * names the column's `data-slot`, so that the slot is written in the component alone.
 */
export function focusInDrawer(columnSlot: string): boolean {
    const active = document.activeElement;
    if (!(active instanceof HTMLElement) || active === document.body) return false;
    const column = `[data-slot="${columnSlot}"]`;
    if (active.closest(column) !== null) return true;
    return active.closest('[role="dialog"]')?.querySelector(column) != null;
}

/** The element that holds the focus now, unless it is the page itself. */
export function currentFocus(): HTMLElement | null {
    const active = typeof document === 'undefined' ? null : document.activeElement;
    return active instanceof HTMLElement && active !== document.body ? active : null;
}
