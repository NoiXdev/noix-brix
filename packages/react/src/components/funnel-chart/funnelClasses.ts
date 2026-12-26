/**
 * The root of a funnel: the head, the drawing and the table, kept together on a printed page and
 * printed in their own colours (X-11 A).
 */
export const FUNNEL_CHART = 'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const FUNNEL_CHART_HEAD = 'flex justify-end print:hidden';
/**
 * The drawing's box: the container its rows' phone layout queries (F-3 A, under 480px), and the
 * positioned ground nothing is measured on.
 */
export const FUNNEL_CHART_PLOT = 'relative min-w-0 @container';
/**
 * The rows' list: the names in a column at the inline start that takes what they need up to 30%,
 * the bar track in the middle and the values at the inline end, up to 35%; on a phone a column for
 * the name and one for the value line, the track under both.
 */
export const FUNNEL_CHART_STEPS =
    'grid grid-cols-[fit-content(30%)_minmax(0,1fr)_fit-content(35%)] gap-x-3 @max-[480px]:grid-cols-[minmax(0,1fr)_auto]';
/**
 * A step's row, which takes the pointer and the focus: 34px high (44px at the touch size, a rule of
 * `control-size.css` on this part), the recipe's outset focus ring, lifted over the next row's
 * band while it shows, and on a phone as high as its name line and bar.
 */
export const FUNNEL_ROW =
    'relative col-span-full grid min-h-[34px] grid-cols-subgrid rounded-[3px] outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background @max-[480px]:min-h-0 @max-[480px]:gap-y-1 @max-[480px]:py-1.5';
/** A step's name, in the column at the inline start beside its bar, or above it on a phone. */
export const FUNNEL_NAME =
    'col-start-1 row-start-1 flex min-h-[26px] items-center self-end text-[12.5px] font-semibold break-words text-foreground @max-[480px]:min-h-0';
/** The track a bar stands in: the band from the bar before above it, the bar at its foot. */
export const FUNNEL_TRACK =
    'relative col-start-2 row-start-1 flex flex-col @max-[480px]:col-span-full @max-[480px]:col-start-1 @max-[480px]:row-start-2';
/**
 * The band from the bar before down to this one, the 10% `--primary` drop over the card, clipped
 * from one bar's width to the next (core's `funnelChartLayout`): a recorded indicator, because the
 * bars on either side of it carry the step. A phone draws none.
 */
export const FUNNEL_DROP =
    'min-h-2 flex-1 bg-[color-mix(in_srgb,var(--primary)_10%,var(--card))] [clip-path:var(--funnel-drop,none)] @max-[480px]:hidden';
/** The first row's room above its bar, where the others draw their band. */
export const FUNNEL_SPACER = 'min-h-2 flex-1 @max-[480px]:hidden';
/**
 * A step's bar, one series, so `--primary`, against the card, as wide as its share of the largest
 * step and centred, or on a phone from the inline start; no text is drawn on it.
 */
export const FUNNEL_BAR =
    'ms-(--funnel-start) h-[26px] w-(--funnel-width) shrink-0 rounded-[3px] bg-primary @max-[480px]:ms-0 @max-[480px]:h-5';
/** A step's value and its share of the step before, at the inline end beside its bar. */
export const FUNNEL_FIGURES =
    'col-start-3 row-start-1 grid min-h-[26px] content-center justify-items-end gap-0.5 self-end text-end leading-none @max-[480px]:hidden';
/** A step's value. */
export const FUNNEL_VALUE = 'text-[12.5px] font-bold tabular-nums text-foreground';
/** A step's share of the step before, under its value, or on a phone the value and the share. */
export const FUNNEL_SHARE = 'text-[11.5px] text-muted-foreground';
/** A phone's value line, beside the name above the bar. */
export const FUNNEL_LINE =
    'col-start-2 row-start-1 hidden self-end text-end text-[11.5px] tabular-nums text-muted-foreground @max-[480px]:block';
/**
 * Where the held step's readout opens: under its bar, from the bar's inline start (on a phone the
 * track's), or over it for a step in the second half, so it stays inside the chart. It stands at
 * 20, over a neighbouring row that holds the keyboard's focus (`focus-visible:z-10`) while the
 * pointer holds this one.
 */
export const FUNNEL_READOUT_BELOW =
    'top-full z-20 mt-1 start-(--funnel-start) @max-[480px]:start-0';
export const FUNNEL_READOUT_ABOVE =
    'bottom-full z-20 mb-1 start-(--funnel-start) @max-[480px]:start-0';
/** The readout's rows: a word and its figure. */
export const FUNNEL_CHART_ROW = 'flex items-baseline justify-between gap-4';
export const FUNNEL_CHART_ROW_LABEL = 'text-muted-foreground';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const FUNNEL_CHART_TABLE_HIDDEN = 'sr-only';
export const FUNNEL_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const FUNNEL_CHART_PRINT_HIDDEN = 'print:hidden';
/** The loading look: bars for the rest (X-9 A), centred and narrowing, as the steps are. */
export const FUNNEL_CHART_LOADING =
    'grid h-[180px] content-center justify-items-center gap-2 px-10';
export const FUNNEL_CHART_LOADING_BAR = 'h-6 rounded-[3px]';
/** The error line and its retry, the stat tile's look restated. */
export const FUNNEL_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const FUNNEL_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The table's figures, and their heads. */
export const FUNNEL_CHART_NUMBER = 'text-end tabular-nums';
export const FUNNEL_CHART_NUMBER_HEAD = 'text-end';
