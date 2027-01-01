/**
 * Where Tab goes inside a panel that holds a region of ordinary controls beside a list of rows,
 * shared by the families of both component packages that draw one (`UserMenu` with its
 * `content` slot). It is framework-free and lives here so that the Vue and React packages hold
 * one copy, and a fix reaches both.
 *
 * WHY THE FAMILY DRAWS IT. Neither menu engine gives a Tab order inside its panel: one cancels
 * every Tab pressed there, and the other lets the browser's Tab leave a panel that is portalled
 * to the end of the document. A panel with a region of controls has to be reachable both ways,
 * so the stops loop: the region's controls in document order, then the rows as one stop, then
 * the region again. Shift+Tab runs the other way. The rows are one stop, as a radio group is,
 * and their own arrows move inside them.
 *
 * WHERE IT ENTERS. From the panel itself (where a pointer open puts the focus) Tab goes to the
 * first stop and Shift+Tab to the last, the rows. From a row, Tab goes to the region's first
 * control and Shift+Tab to its last. The row stop is the row that last held the focus, if it is
 * still an enabled row, and the first enabled row otherwise. A region with no control leaves the
 * rows as the only stop, so Tab stays on the row; a panel with neither returns `null`, and the
 * caller keeps the focus where it is. A stop that holds another stop, such as a group that hands
 * its focus on to its current item, is left out, and its items are the stops.
 */

/**
 * The elements Tab stops on inside `root`, in document order: links with an address, buttons,
 * inputs, selects and text areas, a disclosure's summary, and anything with a `tabindex` of zero
 * or more. Left out, as
 * the browser leaves them out:
 *
 * - an element with a negative `tabindex` (a radio group's unchecked options under a roving tab
 *   stop), and a hidden input;
 * - an element that matches `:disabled`, which takes in a control inside a disabled `<fieldset>`
 *   (but not one in its first `<legend>`);
 * - an element inside `[inert]` or `[hidden]`;
 * - an element inside a closed `<details>`, other than that disclosure's own summary and what
 *   the summary holds;
 * - where the browser has `checkVisibility`, an element it reports as not visible
 *   (`display: none` or `visibility: hidden` on it or an ancestor, or a hidden
 *   `content-visibility`).
 *
 * Nothing else is read: where `checkVisibility` is missing a style that hides an element is not
 * seen, and neither is a control of no size.
 */
export function tabStops(root: HTMLElement | null): HTMLElement[] {
    if (root === null) return [];
    const found = root.querySelectorAll<HTMLElement>(
        'a[href], button, input, select, textarea, details > summary:first-of-type, [tabindex], [contenteditable="true"]',
    );
    return Array.from(found).filter(
        (element) =>
            element.tabIndex >= 0 &&
            !element.matches(':disabled') &&
            !(element instanceof HTMLInputElement && element.type === 'hidden') &&
            element.closest('[inert], [hidden]') === null &&
            !inClosedDetails(element) &&
            (typeof element.checkVisibility !== 'function' ||
                element.checkVisibility({ visibilityProperty: true })),
    );
}

/** Whether `element` sits inside a closed `<details>`, outside that disclosure's own summary. */
function inClosedDetails(element: HTMLElement): boolean {
    for (
        let details = element.parentElement?.closest('details') ?? null;
        details !== null;
        details = details.parentElement?.closest('details') ?? null
    ) {
        if (details.open) continue;
        const summary = Array.from(details.children).find(
            (child) => child.tagName.toLowerCase() === 'summary',
        );
        if (summary === undefined || !summary.contains(element)) return true;
    }
    return false;
}

/** What `panelTabTarget` reads: the region, the enabled rows, and where the focus is. */
export interface PanelTabLoop {
    /** The region of ordinary controls, or `null` when there is none. */
    region: HTMLElement | null;
    /** The rows that can take the focus, in order: the enabled ones. */
    rows: readonly HTMLElement[];
    /** The row that last held the focus, if one did. */
    lastRow?: HTMLElement | null;
    /** The element that holds the focus as Tab is pressed. */
    from: Element | null;
    /** Whether it is Shift+Tab. */
    backwards: boolean;
}

/**
 * The element Tab (or Shift+Tab) moves the focus to inside such a panel, or `null` when the
 * panel has no stop at all. The caller cancels the key and focuses what this returns.
 */
export function panelTabTarget(loop: PanelTabLoop): HTMLElement | null {
    // A stop that holds another stop (a group that hands its focus on to its current item) is not
    // a stop of its own here, or Tab from the item would land on the group and be sent back.
    const found = tabStops(loop.region);
    const stops = found.filter(
        (stop) => !found.some((other) => other !== stop && stop.contains(other)),
    );
    const rowStop =
        loop.lastRow !== undefined && loop.lastRow !== null && loop.rows.includes(loop.lastRow)
            ? loop.lastRow
            : (loop.rows[0] ?? null);
    const cycle = rowStop === null ? stops : [...stops, rowStop];
    if (cycle.length === 0) return null;
    const from = loop.from;
    let index = -1;
    const inRegion = stops.findIndex((stop) => stop === from || stop.contains(from));
    if (inRegion !== -1) index = inRegion;
    else if (
        rowStop !== null &&
        loop.rows.some((row) => row === from || (from !== null && row.contains(from)))
    )
        index = cycle.length - 1;
    const step = loop.backwards ? -1 : 1;
    const next =
        index === -1
            ? loop.backwards
                ? cycle.length - 1
                : 0
            : (index + step + cycle.length) % cycle.length;
    return cycle[next] ?? null;
}
