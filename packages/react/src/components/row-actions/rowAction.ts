/*
 * This module is the Vue family's `rowActions.ts`, under another name: on a case-insensitive
 * filesystem `rowActions.ts` and `RowActions.tsx` are one file, so the React module is
 * `rowAction.ts`.
 */

export interface RowAction {
    label: string;
    handler: () => void;
    /** Draws the row in the destructive ink: a delete, a revoke. */
    danger?: boolean;
    /**
     * Stable `data-testid` for the menu item, for tests that can't rely on label text. It is
     * also the row's render key where it is given, which is the one reason to set it on a row
     * no test names: two rows labelled the same — an ordinary "Delete" in two groups — would
     * otherwise collide and let React reuse the wrong node, moving the danger ink, the disabled
     * state and the hint onto a neighbour. Without it the key falls back to the index.
     */
    testid?: string;
    /** Renders the item greyed out and non-interactive; its `handler` is never invoked. */
    disabled?: boolean;
    /**
     * A short reason drawn on the row beside its label, typically explaining why the action is
     * disabled, and referenced by the row's `aria-describedby`. It is not a tooltip: a disabled
     * row is never focusable, so a `title` on it reaches a pointer and nobody else.
     */
    hint?: string;
}

// Only one row menu may be open at a time across ALL instances. The engine's modal menu already
// dismisses an open one on any pointer press outside it, but a right-click on a second row is
// swallowed by that dismissal, and an open driven from code (a test, a page) presses nothing;
// this registry is what closes the first in every case.
let closeActive: (() => void) | null = null;

/**
 * Claims the one open slot for a menu, closing whichever menu held it. Returns the release a
 * menu calls when it has closed itself.
 */
export function claimRowMenu(close: () => void): () => void {
    if (closeActive !== null && closeActive !== close) {
        closeActive();
    }
    closeActive = close;
    return () => {
        if (closeActive === close) {
            closeActive = null;
        }
    };
}
