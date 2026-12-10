/**
 * The class strings of the filter bar family. The React package holds the same strings in its own
 * `filterBarClasses.ts`, and `pnpm parity:check` holds the two equal.
 */

/** The first row: the search field, the quick filters and menus, the actions. */
export const FILTER_BAR_ROW = 'flex flex-wrap items-center gap-2 px-3 py-2.5';

/** The search slot on a wide bar, never wider than the row; its width is `searchWidth`. */
export const FILTER_BAR_SEARCH = 'max-w-full';

/** The search slot on a folded bar: the field takes the row beside the "Filter" button. */
export const FILTER_BAR_SEARCH_FOLDED = 'min-w-0 flex-1';

/** The actions, pushed to the end of the first row. */
export const FILTER_BAR_ACTIONS = 'ms-auto flex items-center gap-2';

/**
 * The second row while anything is filtered, and the folded bar's line under its first row while
 * it holds the count or Reset.
 */
export const FILTER_BAR_ACTIVE = 'flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 pb-2.5';

/** The same row while it holds nothing but the empty status region: it takes no room. */
export const FILTER_BAR_LINE_IDLE = 'flex';

/** The status region on a wide bar: the count, last in the second row and pushed to its end. */
export const FILTER_BAR_STATUS = 'ms-auto';

/**
 * "Reset filters", drawn as the page draws its links (`.lk`): `--primary-on-wash`, weight 600,
 * always underlined, with the recipe's focus ring.
 */
export const FILTER_BAR_RESET =
    'text-primary-on-wash rounded text-[12.5px] font-semibold underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** Reset on a folded bar's line: after the count, pushed to the end. */
export const FILTER_BAR_RESET_FOLDED = 'ms-auto';

/** The count on the folded bar's button, in the primary pill. */
export const FILTER_BAR_FOLD_COUNT =
    'bg-primary text-primary-foreground min-w-[18px] rounded-full px-[5px] text-center text-[10.5px] leading-4 font-bold';

/** The folded bar's open region, in the flow under the first row: no layer. */
export const FILTER_BAR_REGION = 'grid gap-2.5 px-3 pt-0.5 pb-3';

/** One row of the open region: the quick filters and menus, or the actions. */
export const FILTER_BAR_REGION_ROW = 'flex flex-wrap items-center gap-2';

/** The second row inside the open region, which pads it already. */
export const FILTER_BAR_REGION_ACTIVE = 'flex flex-wrap items-center gap-x-2 gap-y-1.5';

/** The active filters' root draws nothing: the pills sit in the row around it. */
export const ACTIVE_FILTERS = 'contents';

/** Each pill: the shipped neutral removable chip, with a `--border` edge, cut at 24ch. */
export const ACTIVE_FILTERS_CHIP = 'border-border max-w-[24ch]';

/** The count, at the end of its row when it stands on its own. */
export const RESULT_COUNT = 'text-muted-foreground ms-auto text-[12.5px] tabular-nums';

/** The shown number, in the body ink. */
export const RESULT_COUNT_SHOWN = 'text-foreground font-semibold';
