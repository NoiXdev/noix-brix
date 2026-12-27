/**
 * The root: the head, the drawing and its names, kept together on a printed page and printed in
 * its own colours, never the browser's economy greys, which would merge the groups (X-11 A).
 */
export const SANKEY_CHART = 'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const SANKEY_CHART_HEAD = 'flex justify-end print:hidden';
/** The drawing's box, the positioned ground of the names and the readout. */
export const SANKEY_CHART_PLOT = 'relative w-full';
export const SANKEY_CHART_SVG = 'block h-auto w-full overflow-visible';
/**
 * The bars and the links, mirrored right to left round the drawing's middle, so the columns run in
 * the reading direction; the names are HTML beside it and are never mirrored.
 */
export const SANKEY_CHART_MARKS =
    'rtl:-scale-x-100 [transform-box:view-box] [transform-origin:center]';
/**
 * A node's bar: its fill is set in `style` (its group's series role, a caller's role or the hatch).
 * It draws no outline: the focus ring is a rect of its own (`CHART_MARK_FOCUS`), past a 1px gap.
 */
export const SANKEY_NODE = '[rx:2] outline-none';
/**
 * A node's hit area, under its bar: transparent, 24px each way where its column has room (core's
 * `SANKEY_HIT_MIN`, X-12) and less in a crowded one, never overlapping the next. It draws
 * nothing and takes no focus: the bar keeps the tab stop and the ring, and a press on the hit
 * area focuses the bar.
 */
export const SANKEY_HIT = 'fill-transparent';
/** The 1.5px ring inside an "Other" bar, in the secondary ink: the cue the hatch alone is not. */
export const SANKEY_OTHER =
    'pointer-events-none fill-none stroke-muted-foreground [stroke-width:1.5]';
/** The hatch pattern's two rects: the card under a 2.4px stripe of the secondary ink at 35 %. */
export const SANKEY_HATCH_GROUND = 'fill-card';
export const SANKEY_HATCH_STRIPE = 'fill-muted-foreground';
/** A link at rest: a 20% wash of the secondary ink over the card, a recorded indicator. */
export const SANKEY_LINK = '[fill:color-mix(in_srgb,var(--muted-foreground)_20%,var(--card))]';
/**
 * A link of the node held: the sequential scale's first step, 30% `--sequential` over the card
 * (its `--primary`, where a theme leaves that role unbound).
 */
export const SANKEY_LINK_LIT =
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_30%,var(--card))]';
/** A node's name and value beside its bar, placed over the drawing in the reading direction. */
export const SANKEY_LABEL =
    'pointer-events-none absolute grid -translate-y-1/2 whitespace-nowrap leading-[1.3]';
/** A name and value on the start side of the bar, in the last column. */
export const SANKEY_LABEL_END = 'text-end';
export const SANKEY_NAME = 'text-[12.5px] font-semibold text-foreground';
export const SANKEY_VALUE = 'text-[11.5px] tabular-nums text-muted-foreground';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const SANKEY_CHART_TABLE_HIDDEN = 'sr-only';
export const SANKEY_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const SANKEY_CHART_PRINT_HIDDEN = 'print:hidden';
/** The loading look: three columns of muted bars in the drawing's place. */
export const SANKEY_CHART_LOADING = 'block h-auto w-full fill-muted';
/** The error line and its retry, the stat tile's look restated. */
export const SANKEY_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const SANKEY_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The table's value column, and its head. */
export const SANKEY_CHART_NUMBER = 'text-end tabular-nums';
export const SANKEY_CHART_NUMBER_HEAD = 'text-end';
