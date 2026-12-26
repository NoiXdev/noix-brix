/**
 * The root of a box plot and a histogram: the head, the drawing and the table, kept together on a
 * printed page and printed in their own colours (X-11 A).
 */
export const DISTRIBUTION_CHART =
    'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const DISTRIBUTION_CHART_HEAD = 'flex justify-end print:hidden';
/** The drawing's box, the positioned ground of the readout, measured for its width (X-10 A). */
export const DISTRIBUTION_CHART_PLOT = 'relative min-w-0';
export const DISTRIBUTION_CHART_SVG = 'block h-auto w-full overflow-visible';
/** The value axis's numbers and the groups' and the edges' names. */
export const DISTRIBUTION_CHART_TICK = 'text-[11px] tabular-nums fill-muted-foreground';
export const DISTRIBUTION_CHART_NAME = 'text-[11px] fill-muted-foreground';
/** A grid line, `--border` against the card: recorded, under 3:1, and no cue on its own. */
export const DISTRIBUTION_CHART_GRID = 'fill-none stroke-border [stroke-width:1]';
/**
 * A mark's place, which takes the pointer and the focus and draws nothing: the shapes inside it
 * are hidden from assistive technology, and the ring is a path of its own (`CHART_MARK_FOCUS`).
 */
export const DISTRIBUTION_CHART_HIT = 'fill-transparent outline-none';
/**
 * A box: a 10% wash of its series role over the card inside a 1.5px edge of the role, both set in
 * `style`; the series against its own wash is an indicator entry.
 */
export const BOX_BODY = '[stroke-width:1.5]';
/** The median, 2.5px of the foreground across the box: the box's one figure that is read first. */
export const BOX_MEDIAN = 'stroke-foreground [stroke-width:2.5]';
/** The whiskers and their caps, 1.5px of the series role, set in `style`. */
export const BOX_WHISKER = 'fill-none [stroke-width:1.5]';
/** An outlier: a 7px hollow circle, the card inside a 1.5px edge of the series role. */
export const BOX_OUTLIER = 'fill-card [stroke-width:1.5]';
/** A histogram's bar, one series, so `--primary`, against the card. */
export const HISTOGRAM_BAR = 'fill-primary';
/** The band behind the held bin, a 50 % mix of `--muted` over the card, the full plot's height. */
export const HISTOGRAM_BAND = '[fill:color-mix(in_srgb,var(--muted)_50%,var(--card))]';
/** The readout's rows: a word and its figure. */
export const DISTRIBUTION_CHART_ROW = 'flex items-baseline justify-between gap-4';
export const DISTRIBUTION_CHART_ROW_LABEL = 'text-muted-foreground';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const DISTRIBUTION_CHART_TABLE_HIDDEN = 'sr-only';
export const DISTRIBUTION_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const DISTRIBUTION_CHART_PRINT_HIDDEN = 'print:hidden';
/** The loading look: bars for the rest (X-9 A). */
export const DISTRIBUTION_CHART_LOADING = 'flex h-[200px] items-end gap-3 px-10 pb-7';
export const DISTRIBUTION_CHART_LOADING_BAR = 'flex-1 rounded-[3px]';
/** The error line and its retry, the stat tile's look restated. */
export const DISTRIBUTION_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const DISTRIBUTION_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The table's figures, and their heads. */
export const DISTRIBUTION_CHART_NUMBER = 'text-end tabular-nums';
export const DISTRIBUTION_CHART_NUMBER_HEAD = 'text-end';
