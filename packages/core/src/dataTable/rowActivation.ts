/**
 * Whether a click on a body row should activate the row (open it, expand it): true for a
 * click on the plain cells, false for one on a genuine control, anywhere in the trailing
 * actions cell or anywhere in a row's selection cell, which keep their own click. Called from
 * the row's own click handler with the event it received.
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
 * It does not look at the row, so a panel drawn under a row (which is a row of its own) keeps its
 * clicks by not carrying the handler at all.
 */
export function isRowActivationTarget(event: Event): boolean {
    const target = event.target;
    return (
        target instanceof Element &&
        target.closest('a, button, input, select, textarea, label, [role="menuitem"]') === null &&
        target.closest('[data-actions-cell]') === null &&
        target.closest('[data-selection-cell]') === null
    );
}
