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
     * The action is running. The row shows a spinner in its glyph's place at full strength, says
     * `aria-busy` and `aria-disabled`, stays in the arrows' path and calls no `handler`; choosing
     * it leaves the menu open. Left out, the row is what it was. `disabled` wins over it.
     */
    busy?: boolean;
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

/**
 * A row that opens a submenu of commands, drawn with the menu family's sub-menu: Enter, Space and
 * the arrow that points into it in the reading direction (ArrowRight, or ArrowLeft right to left)
 * open it and move the focus in; the other arrow closes it and puts the focus back on this row, and
 * Escape closes the whole menu. It has no handler of its own; its rows mean what a `RowAction`
 * means, and are commands only: a link row among them is not drawn. `disabled` fades it and opens
 * nothing, and a submenu with no rows is drawn disabled. It reaches every host of the row menu:
 * `RowActions`, `ContextMenu` and the data table's row menu.
 */
export interface RowSubmenuAction {
    label: string;
    /** The submenu's rows, in order. */
    children: RowAction[];
    /** Stable `data-testid` for the row that opens the submenu, and its render key. */
    testid?: string;
    /** Renders the row greyed out; the submenu does not open. */
    disabled?: boolean;
    /** A glyph drawn before the label, as on a `RowAction`. */
    icon?: ComponentType<{ className?: string }>;
}

/**
 * One row of a row menu: a command, a link or a submenu of commands. Every `RowAction[]` is a
 * `RowMenuAction[]`.
 */
export type RowMenuAction = RowAction | RowLinkAction | RowSubmenuAction;

/** True for a link row. Private to the family. */
export function isLinkAction(action: RowMenuAction): action is RowLinkAction {
    return 'href' in action;
}

/**
 * True for a row that opens a submenu: one with a list of `children` and neither a `handler` nor an
 * `href`, so a command or a link that carries some other `children` is still drawn as what it is.
 * Private to the family.
 */
export function isSubmenuAction(action: RowMenuAction): action is RowSubmenuAction {
    return (
        Array.isArray((action as Partial<RowSubmenuAction>).children) &&
        !('handler' in action) &&
        !('href' in action)
    );
}

/**
 * Whether an action is running: a command that says `busy`, or a submenu with such a command among
 * its rows. A disabled command is not. Private to the package.
 */
export function isBusyAction(action: RowMenuAction): boolean {
    if (isSubmenuAction(action)) return submenuRows(action).some(isBusyAction);
    return !isLinkAction(action) && action.busy === true && action.disabled !== true;
}

/**
 * A submenu's rows that can be drawn: its commands. A link row given among them at run time, which
 * the type does not allow, is left out rather than drawn as a command with nothing to call.
 * Private to the family.
 */
export function submenuRows(action: RowSubmenuAction): RowAction[] {
    return action.children.filter((child) => typeof child.handler === 'function');
}
