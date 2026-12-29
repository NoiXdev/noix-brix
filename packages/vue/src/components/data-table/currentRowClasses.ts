// The class strings of a data table's current row (`currentKey`, issue #269, approved
// 2026-12-28): the row whose record is open beside the list. Private to the family. It takes the
// message list's active look, an opaque `--muted` fill and a 3px `--primary` bar at its start.
// Every ink on the fill keeps its own colour: `--foreground` on `--muted` and
// `--muted-foreground` on `--muted` are contract entries (invariant 3).

/**
 * The current row's fill, the opaque `--muted`, restated under every state that gives a row a
 * wash of its own (under the pointer, chosen, with its menu or a control in it open), so the fill
 * holds whatever else the row is. It is merged after those washes, so `cn` drops theirs. A row
 * the drop mark is on takes the drop mark's fill instead: the table leaves this string off it.
 */
export const ROW_CURRENT =
    'bg-muted hover:bg-muted data-[state=selected]:bg-muted data-[menu-open]:bg-muted has-aria-expanded:bg-muted';

/**
 * The current row's bar: a 3px `--primary` border on the first cell's `::after`, at the cell's
 * logical start, so it mirrors right to left and stays clear of the drop mark's `::before`. It
 * spans the cell, so it is the row's full height however tall the row grows. A border, not a
 * background, so it prints while the fill follows the reader's print setting. While the row holds
 * the focus ring, the bar steps 2px in, so the inset ring is drawn whole. On the current row
 * whatever else it is, a drop-marked one included. The cell's `relative` sits in `:where()`, at no
 * weight, so a caller's own `sticky` first column stays pinned on this row, and is the bar's
 * containing block all the same.
 */
export const ROW_CURRENT_BAR =
    "[:where(&>td:first-child)]:relative [&>td:first-child]:after:pointer-events-none [&>td:first-child]:after:absolute [&>td:first-child]:after:inset-y-0 [&>td:first-child]:after:start-0 [&>td:first-child]:after:border-s-3 [&>td:first-child]:after:border-primary [&>td:first-child]:after:content-[''] focus-visible:[&>td:first-child]:after:inset-y-0.5 focus-visible:[&>td:first-child]:after:start-0.5";

/**
 * A flush table's pinned actions cell on the current row: the opaque `--muted`, selected by the
 * row's own `aria-current`. The attribute is named twice so it outranks the hover, chosen and
 * menu-open washes of `pinned.ts` in either rule order (`currentCascade.test.ts`); the table
 * leaves it off a drop-marked row, whose drop wash wins.
 */
export const PINNED_CELL_CURRENT_WASH = '[tr[aria-current][aria-current]>&]:bg-muted';

/**
 * A current card: the row's fill, the card's text set to `--foreground`, and the bar as a 3px
 * `--primary` border on the card's `::after`, 12px clear of its rounded corners and rounded on its
 * inner side. The card's outset focus ring needs no step.
 */
export const CARD_CURRENT =
    "relative bg-muted hover:bg-muted data-[state=selected]:bg-muted data-[menu-open]:bg-muted text-foreground after:pointer-events-none after:absolute after:inset-y-3 after:start-0 after:rounded-e-[3px] after:border-s-3 after:border-primary after:content-['']";

/**
 * A current card of a flush list: the same fill and ink, and the bar the card's full height
 * with square ends, stepping 2px in while the card holds its inset focus ring.
 */
export const CARD_CURRENT_FLUSH =
    "relative bg-muted hover:bg-muted data-[state=selected]:bg-muted data-[menu-open]:bg-muted text-foreground after:pointer-events-none after:absolute after:inset-y-0 after:start-0 after:border-s-3 after:border-primary after:content-[''] focus-visible:after:inset-y-0.5 focus-visible:after:start-0.5";
