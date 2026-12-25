/**
 * The root: the head, the drawing and its legend, kept together on a printed page and printed in
 * its own colours, never the browser's economy greys, which would merge the series (X-11 A).
 */
export const PIE_CHART = 'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const PIE_CHART_HEAD = 'flex justify-end print:hidden';
/** The drawing beside its legend; the legend wraps under it on a narrow box. */
export const PIE_CHART_BODY = 'flex flex-wrap items-center gap-x-6 gap-y-3';
/** The drawing's box, 200px square, the positioned ground of the readout. */
export const PIE_CHART_PLOT = 'relative size-[200px] shrink-0';
export const PIE_CHART_SVG = 'block size-full overflow-visible';
/**
 * The slices' group, mirrored right to left round the drawing's middle, so the slices run
 * anticlockwise there; the hole's words are outside it and are never mirrored.
 */
export const PIE_CHART_SLICES =
    'rtl:-scale-x-100 [transform-box:view-box] [transform-origin:center]';
/**
 * A slice: its fill is set in `style` (a series role, a caller's role or the hatch), and a 2px
 * stroke of the card's own colour leaves a gap between neighbours. It draws no outline: the focus
 * ring is a path of its own (`CHART_MARK_FOCUS`), drawn past a 1px gap.
 */
export const PIE_SLICE = 'stroke-card [stroke-width:2] [stroke-linejoin:round] outline-none';
/** The 1.5px ring inside "Other", in the secondary ink: the cue the hatch alone is not. */
export const PIE_OTHER = 'pointer-events-none fill-none stroke-muted-foreground [stroke-width:1.5]';
/** The hatch pattern's two rects: the card under a 2.4px stripe of the secondary ink at 35 %. */
export const PIE_HATCH_GROUND = 'fill-card';
export const PIE_HATCH_STRIPE = 'fill-muted-foreground';
/** The hole's value and caption. */
export const PIE_CENTRE_VALUE = 'text-[28px] font-bold tabular-nums fill-card-foreground';
export const PIE_CENTRE_CAPTION = 'text-xs fill-muted-foreground';
/** The legend: hidden from assistive technology, because the table holds the same list. */
export const PIE_CHART_LEGEND = 'm-0 grid list-none gap-1.5 p-0 text-[12.5px]';
export const PIE_CHART_LEGEND_ITEM = 'grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2';
export const PIE_CHART_SWATCH = 'size-2.5 rounded-[3px]';
/** The swatch of "Other": the hatch inside an inset 1.5px ring of the secondary ink. */
export const PIE_CHART_SWATCH_OTHER =
    'bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_3px,transparent_3px_7px)] shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]';
export const PIE_CHART_LEGEND_VALUE = 'font-semibold tabular-nums';
export const PIE_CHART_LEGEND_SHARE = 'font-normal text-muted-foreground';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const PIE_CHART_TABLE_HIDDEN = 'sr-only';
export const PIE_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const PIE_CHART_PRINT_HIDDEN = 'print:hidden';
/**
 * What "Other" holds, under its name in the readout and in the table: the secondary ink on the
 * readout's `--popover` and on the table's ground, both gated pairs.
 */
export const PIE_CHART_OTHER_HOLDS = 'block text-xs font-normal text-muted-foreground';
/** The loading look: a muted ring in the drawing's place and three bars where the legend goes. */
export const PIE_CHART_LOADING = 'flex flex-wrap items-center gap-x-6 gap-y-3';
export const PIE_CHART_LOADING_RING =
    'size-[200px] shrink-0 fill-none stroke-muted [stroke-width:35]';
export const PIE_CHART_LOADING_BARS = 'grid w-40 gap-2';
export const PIE_CHART_LOADING_BAR = 'h-2.5 rounded-[5px]';
/** The error line and its retry, the stat tile's look restated. */
export const PIE_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const PIE_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The `centre` slot's box, over the hole. */
export const PIE_CHART_CENTRE_SLOT =
    'pointer-events-none absolute inset-0 grid place-content-center text-center';
/** The table's value and share columns, and their heads. */
export const PIE_CHART_NUMBER = 'text-end tabular-nums';
export const PIE_CHART_NUMBER_HEAD = 'text-end';
