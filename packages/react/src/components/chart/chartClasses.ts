/** The chart door's own class strings; the readout's and the legend's are in `lib/chartReadout.ts`. */

/**
 * With `fill` (#271), every box that is the whole chart (a bar chart's root and plot, a state's
 * box) takes its parent's height, 160px at the least, in place of `h-64`; positioned, because a
 * bar chart's root is chart.js's own container. The explicit floor also stands in for a flex or
 * grid item's automatic minimum, which would otherwise be the canvas's drawn height and keep the
 * box from shrinking. A chart's `minHeight` replaces this floor and the two below with an inline
 * `min-height` (core's `chartFillFloor`), which outranks the class whatever height a caller's class
 * sets.
 */
export const CHART_FILL_BOX = 'relative h-full min-h-40';
/**
 * With `fill`, the root round a plot and its legend: a column, so that the plot, at `h-full` and
 * free to shrink, gives the legend, the size key and the head their own height. The 160px floor is
 * the root's, so the whole chart fits a box of 160px. On paper it is a plain block of its content's
 * height: a printed table would otherwise be cut to the box, or drawn over the plot, whose canvas
 * keeps its size on screen.
 */
export const CHART_FILL_ROOT = 'flex h-full min-h-40 flex-col print:block print:h-auto';
/**
 * With `fill`, a plot that shares its root with a legend: the root's height less the legend's. Its
 * own floor is 96px, so a legend of many rows never squeezes it away, and is low enough that the
 * legend stays inside a box of 160px.
 */
export const CHART_FILL_PLOT = 'relative h-full min-h-24';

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
/** With `fill`, the table view takes the rest of the box and scrolls inside it. */
export const SCATTER_CHART_TABLE_FILL = 'min-h-0 flex-1';
/** What a pointer or a keyboard puts on the plot, the readout: off paper. */
export const SCATTER_CHART_PRINT_HIDDEN = 'print:hidden';
/** The table's number columns, and their heads. */
export const SCATTER_CHART_NUMBER = 'text-end tabular-nums';
export const SCATTER_CHART_NUMBER_HEAD = 'text-end';

/** The combo chart's plot height, beside `BAR_PLOT`'s box; a consumer class replaces it. */
export const COMBO_CHART_PLOT = 'h-64';
/** The legend under the plot: the series' toggle buttons, then the incomplete key. */
export const COMBO_CHART_LEGEND = 'mt-2.5 flex flex-wrap items-center gap-x-1.5 gap-y-1';
/** A line series' mark in the legend and the readout: a 14 by 10 glyph. */
export const COMBO_CHART_GLYPH = 'block h-2.5 w-3.5';
/**
 * The key for an incomplete bar (CC-10 A): the incomplete swatch and its word, laid out as a
 * legend button is and never one, in `--muted-foreground` on the chart's ground.
 */
export const COMBO_CHART_KEY =
    'inline-flex items-center gap-[7px] px-2 py-[3px] text-[12.5px] text-muted-foreground';
/** The readout's note under the heading of an incomplete category (CC-11 A). */
export const COMBO_CHART_READOUT_NOTE = '-mt-1 mb-0.5 text-muted-foreground';
