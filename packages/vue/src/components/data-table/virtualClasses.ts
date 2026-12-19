/*
 * The class strings of the parts a long windowed table adds, restated in each component package.
 *
 * THE STUCK HEAD. A windowed head that is not flush sticks 4px down, inside the box's ring room, on the surface the caller
 * names, and covers the 4px above it in that colour, so no row shows through the ring room while
 * the header box's outset ring still paints over it. The rule and the cover are one shadow value;
 * while stuck (`data-stuck` on the header row, which does not itself stick) one more value adds
 * the lift.
 */
/** How far a stuck head sits below the box's top: the ring room, `top-1`. */
export const STICKY_SURFACE_TOP = 4;
export const STICKY_HEAD_SURFACE = 'sticky top-1 z-10';
export const STICKY_HEAD_PAGE = 'bg-background';
export const STICKY_HEAD_CARD = 'bg-card';
export const STICKY_HEAD_PAGE_EDGE =
    'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background)]';
export const STICKY_HEAD_CARD_EDGE = 'shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--card)]';
export const STICKY_HEAD_PAGE_LIFT =
    '[[data-stuck]_&]:shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--background),0_6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
export const STICKY_HEAD_CARD_LIFT =
    '[[data-stuck]_&]:shadow-[inset_0_-1px_0_var(--border),0_-4px_0_var(--card),0_6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The group that leads the toolbar while rows are chosen: the count's words and Clear selection. */
export const SELECTION_GROUP = 'inline-flex items-center gap-2';
/** The spacer after that group, which sends what follows to the toolbar's end. */
export const SELECTION_SPACER = 'flex-1';
/** The count line that leads the toolbar while rows are chosen (`selectionCount`). */
export const SELECTION_COUNT =
    'text-foreground inline-flex items-center gap-1.5 text-[12.5px] tabular-nums';
/** The table's hidden status line: the count's words after a rest, and the loading words. */
export const TABLE_STATUS = 'sr-only';
/** How long a selection rests before the status line reads its count. */
export const SELECTION_REST_MS = 500;

/** The pill a windowed table draws at its box's foot once it has scrolled a box height. */
export const BACK_TO_TOP =
    'bg-foreground text-background absolute start-1/2 bottom-3 z-10 inline-flex h-7 -translate-x-1/2 rtl:translate-x-1/2 items-center gap-1.5 rounded-full px-3 text-xs font-semibold shadow-[0_4px_14px_color-mix(in_oklab,var(--foreground)_22%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A reserved row (`reserveRows`): the row's rule and nothing else, no hover, no stop. */
export const PLACEHOLDER_ROW = 'border-b';
/** A reserved row's skeleton line on a right-aligned column, at the column's end. */
export const PLACEHOLDER_END = 'ms-auto';
/** The skeleton widths of a reserved row's cells, by column, repeating after the fourth. */
export const PLACEHOLDER_WIDTHS = ['62%', '70%', '55%', '70%'] as const;
