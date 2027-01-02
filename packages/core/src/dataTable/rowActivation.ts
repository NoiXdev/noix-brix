import { keepsBrowserMenu, type MenuTargetOptions } from '../shell/rowMenu';

/** Whether rows open: one answer for the table, or one per row. */
export type RowActivatable<T> = boolean | ((row: T) => boolean);

/**
 * Whether `row` opens under `setting`; `undefined` and `false` say no, `true` says yes for every
 * row, and a predicate is asked about this row. A data table calls it per row on every render, so
 * a predicate should be cheap and pure.
 */
export function isRowActivatable<T>(setting: RowActivatable<T> | undefined, row: T): boolean {
    if (typeof setting === 'function') {
        return setting(row);
    }
    return setting === true;
}

/**
 * Whether a click on a body row should activate the row (open it, expand it): true for a click on
 * the plain cells, false for one on a genuine control, in the trailing actions cell or the
 * selection cell, or while a text selection reaches into the row. A caller whose event's
 * `currentTarget` is not the row, as with the native event a React handler hands on, passes the row
 * as the second argument, or any text selection in the page blocks the press.
 *
 * Called from the row's own click handler with the event it received.
 *
 * WHAT IT EXCLUDES, by what the click's target sits inside: `a`, `button`, `input`, `select`,
 * `textarea`, `label`, `[role="menuitem"]`, and any element carrying the attribute
 * `data-actions-cell`. THE ATTRIBUTE IS THE CALLER'S TO WRITE: `DataTable` puts it on its
 * trailing actions cell, and a hand-built table must put it on the cell that holds its own
 * controls, or a click in that cell activates the row beside the control's own action. (A
 * control in that cell is already excluded; the attribute covers the cell's padding and
 * anything that is not a control.) It is false for an event whose target is not an element.
 *
 * The same holds for any element carrying `data-selection-cell`, which `DataTable` writes on the
 * cell that holds a row's selection box. The box itself is a button and already excluded; the
 * attribute covers the cell around it, because a press that misses the box by a few pixels was
 * meant for the box, and opening the record instead would take the user somewhere they did not
 * ask to go while leaving the row unpicked. A hand-built table writes it on its own box cell.
 *
 * A press that ends a text selection does not activate the row either: it is false while the
 * document holds a selection that is not collapsed and reaches into the row, so dragging across
 * the text of a cell and letting go leaves the row closed. A selection inside another row, or a
 * caret with nothing selected, does not count. The row is the second argument, and when it is left
 * out it is the event's `currentTarget`, which is the row when the function is called from the
 * row's own handler. A native event taken from a React handler reports React's root as its current
 * target, so a React caller passes the row, or any selection in the page would block the press.
 * When there is no row to compare with, the selection is not looked at.
 *
 * Beyond that the row is not inspected, so a panel drawn under a row (which is a row of its own)
 * keeps its clicks by not carrying the handler at all.
 */
export function isRowActivationTarget(event: Event, row?: Node): boolean {
    const target = event.target;
    if (
        !(target instanceof Element) ||
        target.closest('a, button, input, select, textarea, label, [role="menuitem"]') !== null ||
        target.closest('[data-actions-cell]') !== null ||
        target.closest('[data-selection-cell]') !== null
    ) {
        return false;
    }
    const scope = row ?? event.currentTarget;
    if (!(scope instanceof Node)) {
        return true;
    }
    return !selectionReaches(target, scope);
}

/** Whether the document holds a selection that is not collapsed and reaches into `scope`. */
function selectionReaches(target: Element, scope: Node): boolean {
    const selection = target.ownerDocument.defaultView?.getSelection() ?? null;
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

/**
 * Whether a right-click on a body row should open the row's own menu rather than the browser's:
 * false when the event's target sits inside an `a`, `img`, `input`, `textarea`, `select` or
 * `[contenteditable]`, or when the secondary press of the gesture went down inside a text
 * selection that existed before it and reaches into the row, so the browser's menu stays on
 * links, images, fields and selected text. A selection the gesture made itself (the word a
 * right-click selects on macOS, a long press on Android) does not count, nor does any selection
 * for a `contextmenu` raised from the keyboard. False for an event whose target is not an
 * element. `row` is the row element, which a React caller passes for the reason
 * `isRowActivationTarget` gives. The rule is `keepsBrowserMenu`'s, which watches the press while
 * a menu target is registered (`registerMenuTarget`): register the rows whose menu this opens,
 * and watch the press (`watchMenuPresses`) for rows that hand their right-click on instead.
 *
 * Called from the row's own `contextmenu` handler, before it prevents the browser's menu or hands
 * the right-click to the caller; a row with nothing in its menu and no one to hand it to should
 * not call it at all, and opens nothing.
 *
 * `options.rowLink` names the row's own link, whose right-click then opens the row menu too, but
 * with Shift held; give `registerMenuTarget` the same options, or a second right-click differs.
 */
export function opensRowMenu(event: Event, row: Node, options?: MenuTargetOptions): boolean {
    if (!(event.target instanceof Element) || !(row instanceof Element)) {
        return false;
    }
    return !keepsBrowserMenu(event, row, options);
}

/**
 * Where a row's menu opens for a `contextmenu` event on the row: at the event's point, or `null`,
 * which opens it under the row's kebab, when that point lies outside the row's box.
 *
 * A browser that raises the event from the keyboard (the ContextMenu key, Shift+F10) reports a
 * point of its own choosing: the window's corner on one platform, a spot on the focused element
 * on another. A point outside the row cannot be where a pointer pressed on it, so it is taken as
 * raised from the keyboard and the menu opens at the row; a point inside the row, edges included,
 * is kept. A row with no box (nothing laid out: zero width and height) is not judged, and keeps the
 * point.
 */
export function rowMenuPoint(event: MouseEvent, row: Element): { x: number; y: number } | null {
    const point = { x: event.clientX, y: event.clientY };
    const box = row.getBoundingClientRect();
    if (box.width === 0 && box.height === 0) {
        return point;
    }
    const inside =
        point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom;
    return inside ? point : null;
}

/** The hold each document has armed, so a second one ends the first. */
const heldKeyContextmenu = new WeakMap<Document, () => void>();
/** How long after a key is released a `contextmenu` still counts as that key's. */
const KEY_CONTEXTMENU_AFTER_KEYUP_MS = 250;
/** The longest a hold lasts when no keyup arrives (focus left the window mid-press). */
const KEY_CONTEXTMENU_LONGEST_MS = 5000;

/**
 * Holds the `contextmenu` event the platform may still raise for a key press that has already
 * opened a row's menu itself. Armed from the keydown of the ContextMenu key or Shift+F10 that
 * opened the menu, it cancels the first `contextmenu` that reaches `doc` and stops it in the
 * capture phase, so neither the browser's own menu nor a second open of the row's menu follows,
 * whether the platform raises it on the keydown or on the keyup and wherever focus has gone in
 * between (the menu's panel is portalled out of the row, so no row handler would hear it there).
 *
 * The hold ends at the first of four: that event, the next `pointerdown` (a pointer right-click
 * after the key is the pointer's own), 250 ms after the first `keyup` that follows the arming, or
 * 5 s after it was armed. The clock is one-shot: a later keyup never moves either deadline, so no
 * chain of keys keeps it armed. A document holds one at a time: arming a second ends the first.
 * It returns the function that ends it early. Inside its window it swallows the first
 * `contextmenu` no `pointerdown` precedes, which is the key's own unless the platform raised none
 * for that press and another keyboard-raised one arrives first (`docs/residuals.md`).
 */
export function holdKeyContextmenu(doc: Document): () => void {
    heldKeyContextmenu.get(doc)?.();
    const view = doc.defaultView ?? globalThis;
    const longest = view.setTimeout(release, KEY_CONTEXTMENU_LONGEST_MS);
    let afterKeyup: ReturnType<typeof view.setTimeout> | undefined;
    let held = true;
    function onContextmenu(event: Event): void {
        event.preventDefault();
        event.stopImmediatePropagation();
        release();
    }
    // One-shot: the first keyup starts the clock and stops listening, so no later keyup moves it.
    function onKeyup(): void {
        doc.removeEventListener('keyup', onKeyup, true);
        afterKeyup = view.setTimeout(release, KEY_CONTEXTMENU_AFTER_KEYUP_MS);
    }
    function release(): void {
        if (!held) return;
        held = false;
        if (heldKeyContextmenu.get(doc) === release) heldKeyContextmenu.delete(doc);
        view.clearTimeout(longest);
        view.clearTimeout(afterKeyup);
        doc.removeEventListener('contextmenu', onContextmenu, true);
        doc.removeEventListener('keyup', onKeyup, true);
        doc.removeEventListener('pointerdown', release, true);
    }
    doc.addEventListener('contextmenu', onContextmenu, true);
    doc.addEventListener('keyup', onKeyup, true);
    doc.addEventListener('pointerdown', release, true);
    heldKeyContextmenu.set(doc, release);
    return release;
}
