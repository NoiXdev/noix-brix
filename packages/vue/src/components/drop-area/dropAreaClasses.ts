/**
 * The drop area's class strings, translated from the approved page's rules (stage 12, drag and
 * drop). Every ink and edge is a role the contract measures (the sites name this file).
 */

/** The root: the containing block of the edge and of the message panel. */
export const DROP_AREA = 'relative';

/**
 * The edge drawn while files are over the area: a 2px dashed outline inset by its width, so it
 * adds no layout and stays inside a region that clips. Its radius is the area's own, so a caller's
 * `rounded-xl` on the area rounds the edge too. Layer 10 of ADR 0018: layering inside one part.
 */
export const DROP_AREA_LAYER =
    'pointer-events-none absolute inset-0 z-10 rounded-[inherit] outline-2 outline-dashed -outline-offset-2';

/** The edge's colour while the area takes the files. */
export const DROP_AREA_EDGE = 'outline-primary';

/** The edge's colour while the area already knows it refuses every file. */
export const DROP_AREA_EDGE_REFUSED = 'outline-muted-foreground';

// The panel's anchor: a zero-height sticky row at the end of the area, so the panel stays 16px
// above the visible bottom while a screen-high area scrolls, and sits 16px above the area's
// bottom when that is in view.
export const DROP_AREA_ANCHOR = 'pointer-events-none sticky bottom-0 z-10 h-0';

/** The panel's place inside the anchor: centred, 16px in from the sides and the bottom. */
export const DROP_AREA_PLACE = 'absolute inset-x-4 bottom-4 flex justify-center';

/** The opaque message panel: no wash over the caller's region, only this panel. */
export const DROP_AREA_MESSAGE =
    'flex w-max max-w-full items-center gap-3 rounded-xl bg-popover py-2.5 ps-2.5 pe-4 text-popover-foreground ring-1 ring-foreground/10 shadow-[0_10px_24px_-6px_color-mix(in_oklab,var(--foreground)_22%,transparent)]';

/** The glyph tile while the area takes the files: the upload arrow on a 10% `--primary` wash. */
export const DROP_AREA_TILE =
    'grid size-9 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary-on-wash';

/** The glyph tile while the area refuses: the "no" glyph in `--destructive`, no wash. */
export const DROP_AREA_TILE_REFUSED = 'grid size-9 shrink-0 place-items-center text-destructive';

/** The glyph tile while the area is disabled with a reason: the lock in `--muted-foreground`. */
export const DROP_AREA_TILE_DISABLED =
    'grid size-9 shrink-0 place-items-center text-muted-foreground';

/** The panel's first line. */
export const DROP_AREA_HEADLINE = 'text-sm leading-[1.3] font-semibold text-foreground';

/** The panel's second line: the caller's hint, the reason, or the count of files read. */
export const DROP_AREA_HINT = 'text-xs text-muted-foreground';

/** A refusal line under the area: FileUpload's refusal line, restated. */
export const DROP_AREA_REFUSAL = 'text-destructive mt-1.5 flex items-center gap-1 text-xs';
