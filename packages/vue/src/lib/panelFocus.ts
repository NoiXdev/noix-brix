/**
 * Arrow-key movement over the focusables of a popover panel, shared by the families that hang
 * a list of controls on `PopoverPanel`.
 *
 * WHY THE ARROWS ARE NOT OPTIONAL. The shell supplies no focus trap, so each of these panels
 * closes on Tab rather than strand focus in a portal at the end of the document — and Tab is
 * fired for Shift+Tab too, so both directions dismiss. That spends the only key a browser
 * gives a user for moving inside the panel. A panel that takes the Tab-close and adds no
 * arrows leaves a keyboard user on whatever `open-auto-focus` put focus on, with no key that
 * reaches anything else: the control is then pointer-only (WCAG 2.1.1). The arrows are what
 * pay for the Tab-close, and the two belong together.
 *
 * WHY IT WRAPS. `CLAUDE.md`'s "Keyboard ends" names two shapes — a listbox clamps, a radio
 * group wraps — and says which one a control takes follows from its shape. A checkbox menu in
 * a popover is neither, so the rule does not decide it and taste must not: the ARIA menu
 * pattern wraps, and that is the pattern a reader meets here, a short self-contained panel of
 * choices. The listbox clamp exists so that two controls a user moves between interchangeably
 * keep their place; nothing moves between one of these panels and a listbox.
 *
 * It is a module and not a copy in each family because two families need it today and a third
 * is coming, and a second copy is what drifts.
 */

/**
 * The panel's focusables in DOM order, so an arrow key walks it top to bottom. `button` reaches
 * reka's `role="checkbox"` controls, which render as buttons.
 *
 * `:not([disabled])` IS LOAD-BEARING, and leaving it out is a dead key rather than an untidy
 * list. `.focus()` on a disabled button does nothing, so a disabled element left in the list
 * takes a step and goes nowhere: `ColumnMenu` disables the last visible column's checkbox, and
 * without this the arrows stalled on the element BEFORE that row going down and the element
 * AFTER it going up — everything still reachable the other way round, which is why a wrap case
 * cannot see it.
 *
 * `[aria-disabled="true"]` is deliberately NOT excluded, because such an element IS focusable —
 * that is the whole difference between the two spellings. Both families' markup was read rather
 * than assumed: neither sets `aria-disabled` in place of `disabled`, and reka's `CheckboxRoot`
 * sets both at once on a disabled checkbox, so the filter above already covers the one site
 * that disables anything.
 */
export function panelFocusables(panel: HTMLElement | null): HTMLElement[] {
    return Array.from(
        panel?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])') ?? [],
    );
}

/**
 * Moves focus `delta` places through the panel, wrapping at both ends. With focus nowhere in
 * the panel it enters at the first element going forwards and at the last going backwards,
 * which is what a user pressing an arrow into the panel means by it.
 */
export function movePanelFocus(panel: HTMLElement | null, delta: number): void {
    const items = panelFocusables(panel);
    if (items.length === 0) {
        return;
    }
    const current = items.indexOf(document.activeElement as HTMLElement);
    const next =
        current === -1
            ? delta > 0
                ? 0
                : items.length - 1
            : (current + delta + items.length) % items.length;
    items[next]?.focus();
}
