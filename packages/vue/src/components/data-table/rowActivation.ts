/**
 * Whether a click on a body row should activate the row (open it, expand it): true for a
 * click on the plain cells, false for one on a genuine control (a link, a button, the kebab's
 * menu items, a form field) or anywhere in the trailing actions cell, which keep their own
 * click.
 */
export function isRowActivationTarget(event: Event): boolean {
    const target = event.target;
    return (
        target instanceof Element &&
        target.closest('a, button, input, select, textarea, label, [role="menuitem"]') === null &&
        target.closest('[data-actions-cell]') === null
    );
}
