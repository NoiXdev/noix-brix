/**
 * One constant per part of a sortable list. The React package holds the same strings in its own
 * `sortableListClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/**
 * The list itself: a column of rows, never wider than the list. The column's own minimum would be
 * the longest line any row cannot break, so a `truncate` in a row would cut nothing.
 */
export const SORTABLE_LIST = 'grid grid-cols-[minmax(0,1fr)]';

/** One row: the handle, the content and the move buttons in a line. */
export const SORTABLE_ROW =
    'relative flex min-h-10 items-center gap-2 rounded-lg py-1 ps-1 pe-1.5 text-sm';

/** The row's ground, by the surface the list sits on. */
export const SORTABLE_ROW_SURFACE = {
    card: 'bg-card',
    popover: 'bg-popover',
} as const;

/** The rule above every row after the first, on a card only. */
export const SORTABLE_ROW_RULE = 'shadow-[inset_0_1px_0_var(--border)]';

/**
 * The picked-up row: a 2px `--primary` edge and a shadow, and no wash. A 5% `--primary` wash put
 * the row's secondary text, `--muted-foreground`, at 4.36 in kingfisher light.
 */
export const SORTABLE_ROW_LIFTED =
    'z-10 ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/**
 * The handle, with the recipe's outset focus ring. A pointer drags by it: the grab cursor, no
 * text selected and no callout on a long press, and `touch-action: manipulation`, so a finger
 * that moves before its press is held still pans the page (ADR 0028).
 */
export const SORTABLE_HANDLE =
    'grid h-7 w-6 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The lock drawn in a fixed item's handle place. */
export const SORTABLE_FIXED = 'grid h-7 w-6 shrink-0 place-items-center text-muted-foreground';

/** The lock's own size. */
export const SORTABLE_FIXED_ICON = 'size-3.5';

/** The row's content: the caller's, or the label. */
export const SORTABLE_CONTENT = 'flex min-w-0 flex-1 items-center gap-2';

/** The two move buttons at the row's end. */
export const SORTABLE_MOVE = 'flex shrink-0 items-center gap-0.5';

/** The hint bar under the list while an item is picked up. */
export const SORTABLE_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';

/** One key and its word in the hint bar. */
export const SORTABLE_HINT_GROUP = 'inline-flex items-center gap-1.5';

/** The list while a pointer drags one of its rows: the copy is placed in it. */
export const SORTABLE_LIST_DRAGGING = 'relative';

/** The dragged row, left where it was while a pointer drags it: a ghost at 40%. */
export const SORTABLE_ROW_GHOST = 'opacity-40';

/** The drop line: 2px of `--primary` with a dot at its start, where a pointer drag would land. */
export const SORTABLE_DROP =
    'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-[1px] bg-primary before:absolute before:-start-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-primary';

/** Which edge of a row the drop line is drawn on: before the row, or after the last one. */
export const SORTABLE_DROP_EDGE = {
    before: '-top-px',
    after: '-bottom-px',
} as const;

/** The copy of the dragged row that follows the pointer, drawn as the lifted row is. */
export const SORTABLE_COPY = 'pointer-events-none absolute';

/** A row that holds a nested list: it wraps, so the list takes the full width under its line. */
export const SORTABLE_ROW_NESTS = 'flex-wrap gap-y-0.5 pb-1.5';

/** The nested list under a row's line, indented so its handles sit under the row's content. */
export const SORTABLE_NESTED = 'basis-full ps-7';

/** The bar on a list's start edge while a carried item is over it, the full height of the list. */
export const SORTABLE_LIST_TARGET =
    'before:absolute before:-start-1 before:inset-y-0.5 before:w-0.5 before:rounded-[1px] before:bg-primary';

/** An empty list of a group: a dashed box at a row's height, with its line. */
export const SORTABLE_EMPTY =
    'grid min-h-10 place-items-center rounded-lg border border-dashed border-border px-3 py-2 text-[12.5px] text-muted-foreground';

/** An empty list a pointer drag would land in, at a row's height. */
export const SORTABLE_SLOT = 'min-h-10 rounded-lg border-2 border-dashed border-primary';

/** The line under a list that refused a move, for 6 seconds or until the next lift. */
export const SORTABLE_REFUSAL = 'mt-1 px-1 text-[12.5px] text-destructive';

/** The group while a pointer drags in it: the copy is placed against its box. */
export const SORTABLE_GROUP_DRAGGING = 'relative';
