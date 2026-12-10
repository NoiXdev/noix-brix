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
 * they mean on a `RowAction`. A disabled link row, and one whose `href` is empty, is drawn with no
 * `href` at all, because a browser follows a disabled anchor that has one.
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

/**
 * Whether a link row's `href` may be drawn: an `http:` or `https:` address, or a relative one (a
 * path, a query, a fragment, a protocol-relative address). Any other scheme (`javascript:`,
 * `data:`, `mailto:` and the rest) is drawn with no `href`, as a disabled row is, because a menu
 * row's destination is the caller's data and never a script. Tabs and line breaks are ignored
 * before the scheme is read, as the browser's URL parser ignores them.
 */
export function isSafeHref(href: string): boolean {
    // eslint-disable-next-line no-control-regex
    const cleaned = href.replace(/[\t\n\r]/g, '').replace(/^[\u0000-\u0020]+/, '');
    const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(cleaned);
    return scheme === null || /^https?$/i.test(scheme[1] ?? '');
}

/** What keeps the browser's own menu: a link, an image or a field under the pointer. */
const BROWSER_MENU_SELECTOR = 'a, img, input, textarea, select, [contenteditable]';

/** Whether the document holds a selection that is not collapsed and reaches into `scope`. */
function selectionReaches(scope: Node): boolean {
    const selection = scope.ownerDocument?.defaultView?.getSelection() ?? null;
    if (selection === null || selection.isCollapsed) {
        return false;
    }
    for (let index = 0; index < selection.rangeCount; index += 1) {
        if (selection.getRangeAt(index).intersectsNode(scope)) {
            return true;
        }
    }
    return false;
}

/** `keepsBrowserMenu` for the element under the pointer, which is not always the event's target. */
function keepsBrowserMenuAt(hit: EventTarget | null, target: Element): boolean {
    if (hit instanceof Element && hit.closest(BROWSER_MENU_SELECTOR) !== null) {
        return true;
    }
    return selectionReaches(target);
}

/**
 * Whether a right-click on `target` should keep the browser's own menu: true for an event inside
 * an `a`, `img`, `input`, `textarea`, `select` or `[contenteditable]`, or while the document holds
 * a selection that is not collapsed and reaches into `target`. Private to the family. The data
 * table's rows apply the same rule through `@noix-dev/brix-core`'s `opensRowMenu`, and the two
 * selectors are kept equal.
 */
export function keepsBrowserMenu(event: MouseEvent, target: Element): boolean {
    return keepsBrowserMenuAt(event.target, target);
}

/** A point of the window, where a right-click happened. */
export type MenuTargetPoint = { x: number; y: number };

type MenuTarget = {
    element: Element;
    /** Opens the target's menu at the point; `false` when there is nothing to open there. */
    open: (point: MenuTargetPoint) => boolean | void;
};

/** Every element whose right-click opens a row menu, for the second right-click below. */
const targets = new Set<MenuTarget>();

/**
 * Registers an element whose right-click opens a row menu, so that a right-click on it while
 * ANOTHER row menu is open switches to its menu in one gesture. `open` is called with the
 * pointer's point and returns `false` when the element has nothing to open there. Returns the
 * function that takes the element back out.
 */
export function registerMenuTarget(
    element: Element,
    open: (point: MenuTargetPoint) => boolean | void,
): () => void {
    const entry: MenuTarget = { element, open };
    targets.add(entry);
    return () => {
        targets.delete(entry);
    };
}

/**
 * The element under the event's point. A modal menu makes the page inert with `pointer-events:
 * none` on the body, so a right-click outside the panel is delivered to the root element and not
 * to the row it was aimed at; the page is lifted for the one hit test and put back at once.
 */
function elementUnder(event: MouseEvent): Element | null {
    const target = event.target;
    if (!(target instanceof Element)) {
        return null;
    }
    const doc = target.ownerDocument;
    if (target !== doc.documentElement && target !== doc.body) {
        return target;
    }
    if (typeof doc.elementFromPoint !== 'function') {
        return target;
    }
    const body = doc.body;
    const before = body.style.pointerEvents;
    body.style.pointerEvents = 'auto';
    try {
        return doc.elementFromPoint(event.clientX, event.clientY) ?? target;
    } finally {
        body.style.pointerEvents = before;
    }
}

/** The innermost registered target holding `hit`, or `null`. */
function targetHolding(hit: Element | null): MenuTarget | null {
    if (hit === null) {
        return null;
    }
    let found: MenuTarget | null = null;
    for (const entry of targets) {
        if (!entry.element.contains(hit)) continue;
        if (found === null || found.element.contains(entry.element)) {
            found = entry;
        }
    }
    return found;
}

/** Whether a press is the one that raises a `contextmenu`: the right button, or ctrl+left. */
function isMenuPress(event: MouseEvent): boolean {
    return event.button === 2 || (event.button === 0 && event.ctrlKey);
}

/**
 * Whether a press outside an open row menu is aimed at a registered target, so the menu stays
 * open for the `contextmenu` that follows and is switched there rather than dismissed by the
 * press. Called from the panel's outside-interaction handler, which prevents the dismissal.
 */
export function pressSwitchesMenu(event: Event): boolean {
    const original = (event as CustomEvent<{ originalEvent?: PointerEvent }>).detail?.originalEvent;
    if (original === undefined || !isMenuPress(original)) {
        return false;
    }
    return targetHolding(elementUnder(original)) !== null;
}

// The second right-click. While a row menu is open, a right-click on a registered target is
// taken here, in the capture phase on the document, because the modal menu has made the page
// inert and the target never hears it: on another target it closes the open menu and opens that
// one at the point, on the open menu's own target it moves the menu there, and where the
// browser's own menu belongs (a link, an image, a field, a selection) it only closes the open
// menu and leaves the browser's menu alone.
function onContextmenuWhileOpen(event: MouseEvent): void {
    const hit = elementUnder(event);
    if (hit?.closest('[data-slot="menu-content"]')) {
        return;
    }
    const entry = targetHolding(hit);
    if (entry === null) {
        return;
    }
    if (keepsBrowserMenuAt(hit, entry.element)) {
        closeActive?.();
        return;
    }
    event.preventDefault();
    if (entry.open({ x: event.clientX, y: event.clientY }) === false) {
        closeActive?.();
    }
}

/** The document the switch listener is on, while one is. */
let listening: Document | null = null;

function listen(on: boolean): void {
    const doc = typeof document === 'undefined' ? null : document;
    if (on && listening === null && doc !== null) {
        doc.addEventListener('contextmenu', onContextmenuWhileOpen, true);
        listening = doc;
    } else if (!on && listening !== null) {
        listening.removeEventListener('contextmenu', onContextmenuWhileOpen, true);
        listening = null;
    }
}

// Only one row menu may be open at a time across ALL instances. The engine's modal menu already
// dismisses an open one on any pointer press outside it, but an open driven from code (a test, a
// page) presses nothing; this registry is what closes the first in every case.
let closeActive: (() => void) | null = null;

/**
 * Claims the one open slot for a menu, closing whichever menu held it. Returns the release a
 * menu calls when it has closed itself. While the slot is held, the second right-click above
 * is listened for.
 */
export function claimRowMenu(close: () => void): () => void {
    if (closeActive !== null && closeActive !== close) {
        closeActive();
    }
    closeActive = close;
    listen(true);
    return () => {
        if (closeActive === close) {
            closeActive = null;
            listen(false);
        }
    };
}
