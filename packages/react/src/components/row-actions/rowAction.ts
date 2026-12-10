/*
 * This module is the Vue family's `rowActions.ts`, under another name: on a case-insensitive
 * filesystem `rowActions.ts` and `RowActions.tsx` are one file, so the React module is
 * `rowAction.ts`.
 */

import type { ComponentType } from 'react';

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
    /**
     * A glyph drawn before the label at 14px, `aria-hidden`: the label names the row, the glyph
     * only helps the eye. Leave it out and the row is drawn as it always was.
     */
    icon?: ComponentType<{ className?: string }>;
}

/**
 * A row of the menu that is a link rather than a command: a page, a new tab, a file. It is drawn as
 * the same menu row over a real anchor, so the browser's own gestures (a modified or middle press,
 * "open in new tab", "copy link") work on it. `danger`, `testid`, `disabled` and `hint` mean what
 * they mean on a `RowAction`. A disabled link row, and one whose `href` is empty or can run script
 * (`@noix-dev/brix-core`'s `menuHref`), is drawn with no `href` at all, because a browser follows
 * a disabled anchor that has one.
 */
export interface RowLinkAction {
    label: string;
    /** The destination. An in-app path (one leading `/`) is routed; anything else is the browser's. */
    href: string;
    /** The anchor's `target`; `_blank` adds `rel="noopener"`, and any target but `_self` is never routed. */
    target?: string;
    /** The anchor's `download`: `true` for the attribute with no value, a string for a file name. Never routed. */
    download?: boolean | string;
    /** Draws the row in the destructive ink. */
    danger?: boolean;
    /** Stable `data-testid` for the menu row, and its render key, as on a `RowAction`. */
    testid?: string;
    /** Renders the row greyed out, with no `href`, skipped by the arrow keys. */
    disabled?: boolean;
    /** A short reason drawn on the row beside its label, referenced by its `aria-describedby`. */
    hint?: string;
    /** A glyph drawn before the label, as on a `RowAction`. */
    icon?: ComponentType<{ className?: string }>;
}

/** One row of a row menu: a command or a link. Every `RowAction[]` is a `RowMenuAction[]`. */
export type RowMenuAction = RowAction | RowLinkAction;

/** True for a link row. Private to the family. */
export function isLinkAction(action: RowMenuAction): action is RowLinkAction {
    return 'href' in action;
}
