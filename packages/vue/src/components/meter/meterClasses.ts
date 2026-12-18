/** The list's root: the container the inline layout's fallback queries. */
export const METER_LIST_ROOT = '@container/meter-list min-w-0';
/** The list head: SEGMENTED_BAR_HEAD as it ships, label and total. */
export const METER_LIST_HEAD = 'mb-2.5 flex items-baseline justify-between gap-3 text-[13px]';
export const METER_LIST_LABEL = 'font-semibold';
export const METER_LIST_TOTAL = 'tabular-nums text-muted-foreground';
/** The `ul`, unstyled even without Preflight. */
export const METER_LIST_ITEMS = 'm-0 list-none p-0';
export const METER_LIST_STACKED = 'grid gap-3';
/** Four columns: label (≤ 13rem, wraps), bar, count, share; three under 26rem of container. */
export const METER_LIST_INLINE =
    'grid grid-cols-[minmax(0,13rem)_minmax(6rem,1fr)_auto_4rem] items-center gap-x-3 gap-y-2.5 @max-[26rem]/meter-list:grid-cols-[minmax(0,1fr)_auto_auto] @max-[26rem]/meter-list:gap-y-1';
/** A stacked item's label: at 400, where a lone meter's is at 600. */
export const METER_ITEM_LABEL = 'min-w-0 font-normal';
/** An inline row: every row on the list's columns. */
export const METER_ROW = 'col-span-full grid grid-cols-subgrid items-center text-[13px]';
export const METER_ROW_LABEL =
    'min-w-0 font-normal [overflow-wrap:anywhere] @max-[26rem]/meter-list:col-start-1';
/** Merged over the track: under 26rem the bar takes a line of its own, full width. */
export const METER_ROW_TRACK =
    '@max-[26rem]/meter-list:col-span-full @max-[26rem]/meter-list:row-start-2 @max-[26rem]/meter-list:mb-2';
export const METER_ROW_VALUE = 'text-end font-semibold tabular-nums';
export const METER_ROW_SHARE = 'text-end text-muted-foreground tabular-nums';
/** The leading mark: BADGE_SHAPE with stateToneClasses.neutral, 8px after the label. */
export const METER_LEADING =
    'ms-2 inline-flex items-center gap-1.5 rounded-full bg-muted px-2 py-0.5 align-[1px] text-[10.5px] font-bold whitespace-nowrap text-foreground';
