/**
 * Whether a selection is a copy by hand of the whole text an element shows, for the copy field of
 * both component packages: it draws a grouped `display` and copies the plain value when the
 * selection takes all of it. Framework-free and reading no global, so it is safe to import on a
 * server; the caller passes the element and the selection it read.
 */

/**
 * `true` when `selection` takes exactly the whole shown text of `element`, and `false` for a
 * missing, collapsed, partial or multi-range selection, one that reaches other text, or an element
 * with no text.
 *
 * A whole selection is one range that either lies inside `element` or contains it at least in
 * part (a triple-click commonly ends just past it), and whose text, trimmed, equals the element's
 * `textContent`, trimmed.
 */
export function selectsWholeText(element: Element, selection: Selection | null): boolean {
    if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return false;
    const whole = (element.textContent ?? '').trim();
    if (whole === '') return false;
    // A range wholly inside the element does not contain it, even partly, so both are asked.
    const inside = element.contains(selection.getRangeAt(0).commonAncestorContainer);
    if (!inside && !selection.containsNode(element, true)) return false;
    return selection.toString().trim() === whole;
}
