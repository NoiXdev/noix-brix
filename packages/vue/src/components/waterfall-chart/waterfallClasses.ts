/**
 * The root of a waterfall: the head, the drawing, the legend and the table, kept together on a
 * printed page and printed in their own colours (X-11 A).
 */
export const WATERFALL_CHART =
    'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const WATERFALL_CHART_HEAD = 'flex justify-end print:hidden';
/** The drawing's box, the positioned ground of the readout, measured for its width (X-10 A). */
export const WATERFALL_CHART_PLOT = 'relative min-w-0';
export const WATERFALL_CHART_SVG = 'block h-auto w-full overflow-visible';
/** The value axis's numbers and the steps' names. */
export const WATERFALL_CHART_TICK = 'text-[11px] tabular-nums fill-muted-foreground';
export const WATERFALL_CHART_NAME = 'text-[11px] fill-muted-foreground';
/** A grid line, `--border` against the card: recorded, under 3:1, and no cue on its own. */
export const WATERFALL_CHART_GRID = 'fill-none stroke-border [stroke-width:1]';
/**
 * A change up, `--success`; a change down, `--destructive`; a total or a subtotal from zero,
 * `--foreground` (V-1 A). Under deuteranopia the first two collapse (the recorded `rise-fall-total`
 * set), so every change prints its sign and a glyph, and hangs from the level before.
 */
export const WATERFALL_RISE = 'fill-success';
export const WATERFALL_FALL = 'fill-destructive';
export const WATERFALL_TOTAL = 'fill-foreground';
/** The dashed line from each bar's level to the next. */
export const WATERFALL_LINK =
    'fill-none stroke-muted-foreground [stroke-width:1] [stroke-dasharray:3_3]';
/** A change's sign, glyph and value above its bar; a total's is bold in the foreground. */
export const WATERFALL_VALUE = 'text-[11.5px] tabular-nums fill-muted-foreground';
export const WATERFALL_VALUE_TOTAL = 'font-bold fill-foreground';
/**
 * A step's place, which takes the pointer and the focus and draws nothing: the shapes are hidden
 * from assistive technology, and the ring is a path of its own (`CHART_MARK_FOCUS`).
 */
export const WATERFALL_CHART_HIT = 'fill-transparent outline-none';
/** The legend under the drawing: what each colour stands for, a list (the page's). */
export const WATERFALL_LEGEND = 'm-0 grid list-none gap-1.5 p-0 text-[12.5px] text-foreground';
export const WATERFALL_LEGEND_ITEM = 'grid grid-cols-[10px_minmax(0,1fr)] items-center gap-2';
export const WATERFALL_SWATCH = 'block size-2.5 rounded-[2px]';
export const WATERFALL_SWATCH_RISE = 'bg-success';
export const WATERFALL_SWATCH_FALL = 'bg-destructive';
export const WATERFALL_SWATCH_TOTAL = 'bg-foreground';
/** The readout's rows: a word and its figure. */
export const WATERFALL_CHART_ROW = 'flex items-baseline justify-between gap-4';
export const WATERFALL_CHART_ROW_LABEL = 'text-muted-foreground';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const WATERFALL_CHART_TABLE_HIDDEN = 'sr-only';
export const WATERFALL_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const WATERFALL_CHART_PRINT_HIDDEN = 'print:hidden';
/** The loading look: bars for the rest (X-9 A). */
export const WATERFALL_CHART_LOADING = 'flex h-[200px] items-end gap-3 px-10 pb-7';
export const WATERFALL_CHART_LOADING_BAR = 'flex-1 rounded-[3px]';
/** The error line and its retry, the stat tile's look restated. */
export const WATERFALL_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const WATERFALL_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The table's figures, and their heads. */
export const WATERFALL_CHART_NUMBER = 'text-end tabular-nums';
export const WATERFALL_CHART_NUMBER_HEAD = 'text-end';
