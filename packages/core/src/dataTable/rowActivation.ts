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
 * false when the event's target sits inside an `a`, `input`, `textarea`, `select` or
 * `[contenteditable]`, or while the document holds a selection that is not collapsed and reaches
 * into the row, so the browser's menu stays on links, fields and selected text. False for an
 * event whose target is not an element. `row` is the row element, which a React caller passes
 * for the reason `isRowActivationTarget` gives.
 *
 * Called from the row's own `contextmenu` handler, before it prevents the browser's menu; a row
 * with nothing in its menu should not call it at all, and opens nothing.
 */
export function opensRowMenu(event: Event, row: Node): boolean {
    const target = event.target;
    if (
        !(target instanceof Element) ||
        target.closest('a, input, textarea, select, [contenteditable]') !== null
    ) {
        return false;
    }
    return !selectionReaches(target, row);
}
