/** The chart door's own class strings; the readout's and the legend's are in `lib/chartReadout.ts`. */

/** The positioned box round a bar chart's canvas, with the plot's outset focus recipe. */
export const BAR_PLOT =
    'relative h-full w-full rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The scatter chart's root: the plot, its legend and its size key kept together on a printed page,
 * in their own colours (X-11 A).
 */
export const SCATTER_CHART = 'w-full print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const SCATTER_CHART_HEAD = 'mb-3 flex justify-end print:hidden';
/** The plot's height, beside `BAR_PLOT`'s box; a consumer class replaces it. */
export const SCATTER_CHART_PLOT = 'h-64';
/** The legend: a group of toggle buttons, one per series, each with its series' shape. */
export const SCATTER_CHART_LEGEND = 'mt-2.5 flex flex-wrap gap-x-1.5 gap-y-1';
/** A legend's mark: the series' shape, 12px square. */
export const SCATTER_CHART_SHAPE = 'block size-3 overflow-visible';
/** A shape filled in its role inside a 1px casing of the card. */
export const SCATTER_CHART_POINT = 'stroke-card [stroke-width:1]';
/** The cross, which holds no fill: a 2.2px stroke in its role. */
export const SCATTER_CHART_POINT_CROSS = 'fill-none [stroke-width:2.2] [stroke-linecap:round]';
/** A hidden series' mark in the legend: an empty ring. */
export const SCATTER_CHART_SHAPE_OFF = 'fill-none stroke-muted-foreground [stroke-width:1.5]';
/** The bubbles' size key: the size's name, two rings and the smallest and largest size. */
export const SCATTER_CHART_KEY =
    'mt-2 flex flex-wrap items-center gap-1 text-[11.5px] text-muted-foreground';
export const SCATTER_CHART_KEY_RINGS = 'block h-[26px] w-[44px]';
export const SCATTER_CHART_KEY_RING = 'fill-none stroke-muted-foreground [stroke-width:1]';
/** The loading look: three muted bars in the plot's box. */
export const SCATTER_CHART_LOADING = 'grid h-64 w-full content-center gap-2';
export const SCATTER_CHART_LOADING_BAR = 'h-2.5 rounded-[5px]';
/** The error line and its retry, the stat tile's look restated. */
export const SCATTER_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const SCATTER_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The empty box, the line chart's. */
export const SCATTER_CHART_EMPTY = 'relative grid h-64 w-full place-items-center';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * plot with `printTable`.
 */
export const SCATTER_CHART_TABLE_HIDDEN = 'sr-only';
export const SCATTER_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the plot, the readout: off paper. */
export const SCATTER_CHART_PRINT_HIDDEN = 'print:hidden';
/** The table's number columns, and their heads. */
export const SCATTER_CHART_NUMBER = 'text-end tabular-nums';
export const SCATTER_CHART_NUMBER_HEAD = 'text-end';
