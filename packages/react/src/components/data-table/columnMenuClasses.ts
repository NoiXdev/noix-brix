/**
 * One constant per part the column menu draws only with `reorder`. The React package holds the
 * same strings in its own `columnMenuClasses.ts`, and `pnpm parity:check` fails on a difference.
 * The look is the sortable list's (`sortable-list/sortableListClasses.ts`), restated rather than
 * imported, because the handle's focus ring differs (below) and a constant from another directory
 * is not compared by the parity check.
 */

/** The scrolling box around the two lists, as tall as the menu's list is without `reorder`. */
export const COLUMN_MENU_SCROLLER = 'max-h-64 overflow-auto pt-1';

/** The list of the visible columns: a column of rows. */
export const COLUMN_MENU_LIST = 'grid';

/** That list while a pointer drags one of its rows: the copy is placed in it. */
export const COLUMN_MENU_LIST_DRAGGING = 'relative';

/** One row: the handle (or the lock, or a blank of its width) and the checkbox's label. */
export const COLUMN_MENU_ROW = 'relative flex items-center rounded bg-popover';

/**
 * The picked-up row: the sortable list's 2px `--primary` edge and shadow, and no wash.
 * `--primary` against `--popover` is an enforced indicator entry (5.79 at worst, noix light).
 */
export const COLUMN_MENU_ROW_LIFTED =
    'z-10 ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The dragged row, left where it was while a pointer drags it: a ghost at 40%. */
export const COLUMN_MENU_ROW_GHOST = 'opacity-40';

/**
 * The handle: the sortable list's size, glyph colour and pointer behaviour, with the inset focus
 * ring of a control inside a popover panel (the recipe's third kind): the panel scrolls, and a
 * scrolling axis clips the other one too, so the 4px an outset ring and its gap need are not
 * there. `--ring` over `--popover` measures 9.34 12.11 9.65 6.46 3.28 7.51 in the six theme/mode
 * pairs; the grip is `--muted-foreground` against `--popover`, 4.74 at worst (kingfisher light).
 */
export const COLUMN_MENU_HANDLE =
    'grid h-7 w-6 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** The lock drawn in an always-visible column's handle place. */
export const COLUMN_MENU_FIXED = 'grid h-7 w-6 shrink-0 place-items-center text-muted-foreground';

/** The lock's own size. */
export const COLUMN_MENU_FIXED_ICON = 'size-3.5';

/** The blank a hidden column's row draws in the handle's place, so the labels stay aligned. */
export const COLUMN_MENU_BLANK = 'h-7 w-6 shrink-0';

/** The checkbox's label beside the handle. */
export const COLUMN_MENU_CONTENT = 'min-w-0 flex-1';

/** The drop line: 2px of `--primary` with a dot at its start, where a pointer drag would land. */
export const COLUMN_MENU_DROP =
    'pointer-events-none absolute inset-x-1 z-10 h-0.5 rounded-[1px] bg-primary before:absolute before:-start-1 before:-top-[3px] before:size-2 before:rounded-full before:bg-primary';

/** Which edge of a row the drop line is drawn on: before the row, or after the last one. */
export const COLUMN_MENU_DROP_EDGE = {
    before: '-top-px',
    after: '-bottom-px',
} as const;

/** The copy of the dragged row that follows the pointer, drawn as the lifted row is. */
export const COLUMN_MENU_COPY = 'pointer-events-none absolute';

/** The hint under the lists while a column is picked up by the keys. */
export const COLUMN_MENU_HINT =
    'flex flex-wrap items-center gap-x-2.5 gap-y-1.5 px-2 pt-1.5 text-[12.5px] text-muted-foreground';

/** One key and its word in the hint. */
export const COLUMN_MENU_HINT_GROUP = 'inline-flex items-center gap-1.5';
