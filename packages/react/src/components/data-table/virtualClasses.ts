/*
 * The class strings of the parts a long windowed table adds, restated in each component package.
 *
 * THE STUCK HEAD. A windowed head that is not flush sticks below the box's 4px ring room, where it sits at rest: a
 * sticky offset counts from inside the box's padding, so it is 0. It is drawn on the surface the caller
 * names, and covers the 4px above it in that colour, so no row shows through the ring room while
 * the header box's outset ring still paints over it. The rule and the cover are one shadow value;
 * while stuck (`data-stuck` on the header row, which does not itself stick) one more value adds
 * the lift.
 */
/** How far a stuck head sits below the box's top: the ring room, the box's own `py-1`. */
export const STICKY_SURFACE_TOP = 4;
export const STICKY_HEAD_SURFACE = 'sticky top-0 z-10';
export const STICKY_HEAD_PAGE = 'bg-background';
export const STICKY_HEAD_CARD = 'bg-card';
export const STICKY_HEAD_PAGE_EDGE =
    'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background)]';
export const STICKY_HEAD_CARD_EDGE = 'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--card)]';
export const STICKY_HEAD_PAGE_LIFT =
    '[[data-stuck]_&]:shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background),0_6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
export const STICKY_HEAD_CARD_LIFT =
    '[[data-stuck]_&]:shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--card),0_6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The spacer after the count and Clear selection (`selection-bar/SelectionCount`), which sends what follows to the toolbar's end. */
export const SELECTION_SPACER = 'flex-1';
/** The table's hidden status line: the count's words after a rest, and the loading words. */
export const TABLE_STATUS = 'sr-only';
/** How long a selection rests before the status line reads its count. */
export const SELECTION_REST_MS = 500;

/** The pill a windowed table draws at its box's foot once it has scrolled a box height. */
export const BACK_TO_TOP =
    'bg-foreground text-background absolute start-1/2 bottom-3 z-10 inline-flex h-7 -translate-x-1/2 rtl:translate-x-1/2 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-[0_4px_14px_color-mix(in_oklab,var(--foreground)_22%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The line below the rows that says what could not be loaded, the tile grid's (`TILE_GRID_ERROR`):
 * below the table's box rather than in it, so it is in view however far a windowed box is scrolled.
 * It holds the back-to-top pill while it is drawn, which then sits above it at the box's foot.
 */
export const TABLE_ERROR =
    'text-destructive relative flex flex-wrap items-center justify-center gap-2 pt-3 text-sm';
export const TABLE_ERROR_FLUSH = 'px-4 pb-3';
export const TABLE_ERROR_WORDS = 'flex flex-wrap items-center justify-center gap-2';
export const BACK_TO_TOP_ABOVE_ERROR = 'bottom-[calc(100%+0.75rem)]';

/** A reserved row (`reserveRows`): the row's rule and nothing else, no hover, no stop. */
export const PLACEHOLDER_ROW = 'border-b';
/** A reserved row's skeleton line on a right-aligned column, at the column's end. */
export const PLACEHOLDER_END = 'ms-auto';
/** The skeleton widths of a reserved row's cells, by column, repeating after the fourth. */
export const PLACEHOLDER_WIDTHS = ['62%', '70%', '55%', '70%'] as const;
