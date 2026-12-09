/**
 * One constant per part of a sortable list. The React package holds the same strings in its own
 * `sortableListClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The list itself: a column of rows. */
export const SORTABLE_LIST = 'grid';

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

/** The handle, with the recipe's outset focus ring. */
export const SORTABLE_HANDLE =
    'grid h-7 w-6 shrink-0 place-items-center rounded-[5px] text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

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
