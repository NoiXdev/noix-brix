/**
 * Where an overlay is drawn: a CSS selector, an element, or `null`.
 *
 * - **A selector** (`'#workshop-frame'`) names the element the overlay is moved into. It is
 *   looked up when the overlay mounts, so the element has to be in the document by then. It is
 *   the form to use in a server-rendered application, where no element exists yet, and in a
 *   plugin or a root that is set up before the page is drawn.
 * - **An element** is used as it is. It is the form for a container you already hold, such as an
 *   element a ref points at after its component mounted.
 * - **`null`** draws the overlay where it is declared, inside its component, with no portal at
 *   all.
 *
 * Left unset (`undefined`), an overlay goes to `document.body`, as it always has.
 *
 * Inside a target, the layers of the stacking scale (ADR 0018) are classes on the overlay's own
 * element, so they rank the overlays in that target against one another; against the rest of the
 * page they hold only if the target is not inside a lower stacking context. An overlay drawn in
 * place (`null`) is clipped by an ancestor with `overflow: hidden`, as any element is, so a panel
 * can be cut off and its control look dead.
 */
export type PortalTarget = string | HTMLElement | null;

/**
 * Where one overlay goes, decided: `body` is today's portal to `document.body`, `in-place` is no
 * portal, and `target` is a portal into the selector or the element given.
 */
export type PortalChoice =
    { kind: 'body' } | { kind: 'in-place' } | { kind: 'target'; target: string | HTMLElement };

/**
 * Decides where an overlay goes: its own `prop`, else the value an ancestor `provided`, else
 * `document.body`. Only `undefined` passes a level on, so a `null` prop draws the overlay in place
 * under a provided target, and a prop names a target where the provided value is `null`.
 */
export function placePortal(
    prop: PortalTarget | undefined,
    provided: PortalTarget | undefined,
): PortalChoice {
    const chosen = prop !== undefined ? prop : provided;
    if (chosen === undefined) return { kind: 'body' };
    if (chosen === null) return { kind: 'in-place' };
    return { kind: 'target', target: chosen };
}
