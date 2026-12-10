/**
 * The class strings of the filter bar family. The React package holds the same strings in its own
 * `filterBarClasses.ts`, and `pnpm parity:check` holds the two equal.
 */

/** The first row: the search field, the quick filters and menus, the actions. */
export const FILTER_BAR_ROW = 'flex flex-wrap items-center gap-2 px-3 py-2.5';

/** The search slot on a wide bar: the page's 260px field, never wider than the row. */
export const FILTER_BAR_SEARCH = 'w-[260px] max-w-full';

/** The search slot on a folded bar: the field takes the row beside the "Filter" button. */
export const FILTER_BAR_SEARCH_FOLDED = 'min-w-0 flex-1';

/** The actions, pushed to the end of the first row. */
export const FILTER_BAR_ACTIONS = 'ms-auto flex items-center gap-2';

/** The second row, drawn only while anything is filtered. */
export const FILTER_BAR_ACTIVE = 'flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 pb-2.5';

/** The count on the folded bar's button, in the primary pill. */
export const FILTER_BAR_FOLD_COUNT =
    'bg-primary text-primary-foreground min-w-[18px] rounded-full px-[5px] text-center text-[10.5px] leading-4 font-bold';

/** The folded bar's open region, in the flow under the first row: no layer. */
export const FILTER_BAR_REGION = 'grid gap-2.5 px-3 pt-0.5 pb-3';

/** One row of the open region: the quick filters and menus, or the actions. */
export const FILTER_BAR_REGION_ROW = 'flex flex-wrap items-center gap-2';

/** The second row inside the open region, which pads it already. */
export const FILTER_BAR_REGION_ACTIVE = 'flex flex-wrap items-center gap-x-2 gap-y-1.5';

/** The active filters' root draws nothing: the pills and Reset sit in the row around it. */
export const ACTIVE_FILTERS = 'contents';

/** Each pill: the shipped neutral removable chip, with a `--border` edge, cut at 24ch. */
export const ACTIVE_FILTERS_CHIP = 'border-border max-w-[24ch]';

/** "Reset filters", a link-styled button in `--primary-on-wash`, with the recipe's focus ring. */
export const ACTIVE_FILTERS_RESET =
    'text-primary-on-wash rounded text-[12.5px] font-medium hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The count, at the end of its row. */
export const RESULT_COUNT = 'text-muted-foreground ms-auto text-[12.5px] tabular-nums';

/** The shown number, in the body ink. */
export const RESULT_COUNT_SHOWN = 'text-foreground font-semibold';
