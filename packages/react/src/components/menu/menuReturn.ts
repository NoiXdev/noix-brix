import { holdFocusReturn } from '@noix-dev/brix-core';

/**
 * The trigger of the root menu a row belongs to, read from the document: a panel is named by its
 * trigger (`aria-labelledby`), and a submenu's trigger is itself a row of its parent panel, so the
 * walk goes up until it reaches a trigger that sits in no panel. `null` when the row is in no
 * panel or a name does not resolve. A walk that comes back to an element it has visited ends
 * there, with the last trigger it found.
 */
export function menuTriggerOf(row: EventTarget | null): HTMLElement | null {
    let node: Element | null = row instanceof Element ? row : null;
    let trigger: HTMLElement | null = null;
    // A walk that comes back to an element it has visited stops there: a consumer's own
    // `role="menu"` around a trigger, named by an element inside itself, would otherwise loop.
    const visited = new Set<Element>();
    while (node !== null && !visited.has(node)) {
        visited.add(node);
        const panel = node.closest('[role="menu"]');
        const id = panel?.getAttribute('aria-labelledby')?.split(/\s+/)[0];
        const named = id ? node.ownerDocument.getElementById(id) : null;
        if (named === null) {
            break;
        }
        trigger = named instanceof HTMLElement ? named : null;
        node = named;
    }
    return trigger;
}

/**
 * What a row does as it is chosen, after the consumer's `onSelect`: it holds the root menu's
 * trigger as the place the focus goes back to (`@noix-dev/brix-core`'s `focusReturn`). Choosing a
 * row closes the menu and takes the row out of the document, so a dialog the row's action opens
 * has recorded an element that will be gone when it closes; the dialog takes the held trigger as
 * it opens and falls back to it. A consumer's handler that holds an element of its own first
 * keeps it: the first hold in a task wins.
 */
export function holdMenuTrigger(event: Event): void {
    holdFocusReturn(menuTriggerOf(event.target));
}
