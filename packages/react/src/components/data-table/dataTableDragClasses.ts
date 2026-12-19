/**
 * The classes a data table draws while its rows are dragged and while something dragged is over
 * a row that takes it. Restated in the other package, as every class string is.
 */

/**
 * A drop-marked row's wash: a 10% `--primary` tint, written for each state whose own wash it has
 * to beat (the pointer's, a chosen row's, an open menu's), so it is placed last in the row's
 * classes.
 */
export const ROW_DROP_MARK =
    'bg-primary/10 hover:bg-primary/10 data-[state=selected]:bg-primary/10 data-[menu-open]:bg-primary/10';

/**
 * Every cell of a drop-marked row: the body ink, and the 2px dashed `--primary` edge drawn on a
 * pseudo-element inside the cells, top and bottom on each, the start on the first and the end on
 * the last, so the row reads as one framed band.
 */
export const CELL_DROP_MARK =
    "relative text-foreground before:pointer-events-none before:absolute before:inset-0 before:border-y-2 before:border-dashed before:border-primary before:content-[''] first:before:border-s-2 last:before:border-e-2";

/**
 * The same mark on a flush table's pinned actions cell, without `relative`: the cell is `sticky`,
 * which already holds the pseudo-element, and a later position utility would unpin it mid-drag.
 */
export const PINNED_CELL_DROP_MARK =
    "text-foreground before:pointer-events-none before:absolute before:inset-0 before:border-y-2 before:border-dashed before:border-primary before:content-[''] first:before:border-s-2 last:before:border-e-2";

/** The rows a drag carries, faded while it lasts. */
export const ROW_DRAGGED = 'opacity-40';

/**
 * The chip the engine pictures under the pointer: drawn off screen, outside the table, and filled
 * at `dragstart`. It has the panel's edge and shadow.
 */
export const DRAG_PREVIEW =
    'pointer-events-none fixed start-0 -top-[1000px] inline-flex items-center gap-2 rounded-lg bg-popover py-1.5 ps-2 pe-2.5 text-[12.5px] font-semibold whitespace-nowrap text-popover-foreground ring-1 ring-foreground/10 shadow-[0_6px_16px_-4px_color-mix(in_oklab,var(--foreground)_22%,transparent)]';

/** The chip's count of the rows it carries, drawn only for more than one. */
export const DRAG_PREVIEW_COUNT =
    'inline-grid min-w-5 place-items-center rounded-full bg-primary px-1.5 text-[11px] tabular-nums text-primary-foreground';
