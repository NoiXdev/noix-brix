/**
 * The root: the head, the trail, the drawing and its legend, kept together on a printed page and
 * printed in their own colours, never the browser's economy greys, which would merge the groups
 * (X-11 A).
 */
export const TREEMAP_CHART = 'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const TREEMAP_CHART_HEAD = 'flex justify-end print:hidden';
/** The drawing's box, the positioned ground of the readout. */
export const TREEMAP_CHART_PLOT = 'relative w-full';
export const TREEMAP_CHART_SVG = 'block h-auto w-full overflow-visible';
/**
 * The tiles' group, mirrored right to left round the drawing's middle, so the start edges and the
 * largest tile sit on the inline start there.
 */
export const TREEMAP_CHART_TILES =
    'rtl:-scale-x-100 [transform-box:view-box] [transform-origin:center]';
/** A tile: its fill is its group's 10% tint over the card, set in `style`; it draws no outline. */
export const TREEMAP_TILE = 'outline-none [rx:3]';
/** A tile's 3px start edge in its group's role, set in `style`. */
export const TREEMAP_EDGE = 'pointer-events-none';
/** The 1.5px ring inside "Other", in the secondary ink: the cue the hatch alone is not. */
export const TREEMAP_OTHER =
    'pointer-events-none fill-none stroke-muted-foreground [stroke-width:1.5] [rx:2.25]';
/**
 * A tile's name and value, in the ink that clears every group's tint (T-2 A), never the
 * secondary ink. Each is turned back round its own box right to left, so it reads forwards and
 * stays at the tile's inline start, and is laid out left to right (`[direction:ltr]`), because an
 * inherited right-to-left direction would anchor its start at its right end and run it out of the
 * tile. Only the words take it: the marks' group keeps the page's direction, which the keys read.
 */
export const TREEMAP_NAME = 'text-[12.5px] font-semibold fill-foreground';
export const TREEMAP_VALUE = 'text-[11.5px] tabular-nums fill-foreground';
export const TREEMAP_WORDS =
    'pointer-events-none rtl:-scale-x-100 [transform-box:fill-box] [transform-origin:center] [direction:ltr]';
/** The hatch pattern's two rects: the card under a 2.4px stripe of the secondary ink at 35 %. */
export const TREEMAP_HATCH_GROUND = 'fill-card';
export const TREEMAP_HATCH_STRIPE = 'fill-muted-foreground';
/**
 * The sequential scale with `colourBy="value"` (X-3 A, the contract's `sequential` ramp):
 * `--sequential` at 30, 53, 77 and 100 % over the card, mixed in sRGB as the gate composites it.
 * `--sequential` is an optional role: a theme that leaves it unbound draws its `--primary`.
 * A tile on it draws no words (X-4 A).
 */
export const TREEMAP_STEP_FILL = [
    'fill-muted',
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_30%,var(--card))]',
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_53%,var(--card))]',
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_77%,var(--card))]',
    'fill-sequential',
] as const;
/**
 * The trail back up the levels, the breadcrumbs' look restated on buttons, because a crumb here
 * changes the shown level and opens no page.
 */
export const TREEMAP_TRAIL = 'w-full min-w-0';
export const TREEMAP_TRAIL_LIST = 'm-0 flex min-w-0 list-none items-center gap-0.5 p-0 text-[13px]';
export const TREEMAP_TRAIL_ITEM = 'flex min-w-0 items-center gap-0.5';
export const TREEMAP_TRAIL_LINK =
    'max-w-[16ch] truncate rounded-[5px] px-[5px] py-0.5 text-muted-foreground no-underline underline-offset-[3px] hover:text-foreground hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
export const TREEMAP_TRAIL_CURRENT = 'truncate px-[5px] py-0.5 font-semibold text-foreground';
export const TREEMAP_TRAIL_SEPARATOR = 'inline-flex shrink-0 text-muted-foreground opacity-60';
/** The readout's second lines: what a branch holds, or what "Other" holds. */
export const TREEMAP_CHART_HOLDS = 'block text-xs font-normal text-muted-foreground';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const TREEMAP_CHART_TABLE_HIDDEN = 'sr-only';
export const TREEMAP_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const TREEMAP_CHART_PRINT_HIDDEN = 'print:hidden';
/** The loading look: muted blocks in the tiles' place. */
export const TREEMAP_CHART_LOADING = 'grid h-[180px] grid-cols-[2fr_1fr] grid-rows-2 gap-0.5';
export const TREEMAP_CHART_LOADING_TILE = 'h-full rounded-[3px]';
/** The error line and its retry, the stat tile's look restated. */
export const TREEMAP_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const TREEMAP_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The table's value and share columns, and their heads. */
export const TREEMAP_CHART_NUMBER = 'text-end tabular-nums';
export const TREEMAP_CHART_NUMBER_HEAD = 'text-end';

/** The sunburst's drawing beside its legend; the legend wraps under it on a narrow box. */
export const SUNBURST_CHART_BODY = 'flex flex-wrap items-center gap-x-6 gap-y-3';
/** The sunburst's box, 240px square, the positioned ground of its centre. */
export const SUNBURST_CHART_PLOT = 'relative size-[240px] shrink-0';
export const SUNBURST_CHART_SVG = 'block size-full overflow-visible';
/** The arcs' group, mirrored right to left, so the arcs run anticlockwise there. */
export const SUNBURST_CHART_ARCS =
    'rtl:-scale-x-100 [transform-box:view-box] [transform-origin:center]';
/** An arc: full series fill set in `style`, 2px apart by a stroke of the card's own colour. */
export const SUNBURST_ARC = 'stroke-card [stroke-width:2] [stroke-linejoin:round] outline-none';
export const SUNBURST_OTHER =
    'pointer-events-none fill-none stroke-muted-foreground [stroke-width:1.5]';
/** The hole's two lines: the shown level's name, or the focused arc's, and its value. */
export const SUNBURST_CENTRE_NAME = 'text-[13px] font-bold fill-card-foreground';
export const SUNBURST_CENTRE_VALUE = 'text-xs tabular-nums fill-muted-foreground';
/** The hole's two lines' font sizes, which `sunburstCentreFit` fits them at. */
export const SUNBURST_CENTRE_NAME_SIZE = 13;
export const SUNBURST_CENTRE_VALUE_SIZE = 12;
/**
 * The centre of a drilled sunburst: a button over the hole that goes up a level, with the outset
 * recipe's ring.
 */
export const SUNBURST_CENTRE =
    'absolute top-1/2 left-1/2 size-[88px] -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background print:hidden';
/** The legend of the first ring: hidden from assistive technology, the table holds the same. */
export const SUNBURST_LEGEND = 'm-0 grid list-none gap-1.5 p-0 text-[12.5px]';
export const SUNBURST_LEGEND_ITEM = 'grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2';
export const SUNBURST_SWATCH = 'size-2.5 rounded-[3px]';
export const SUNBURST_SWATCH_OTHER =
    'bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_3px,transparent_3px_7px)] shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]';
export const SUNBURST_LEGEND_VALUE = 'font-semibold tabular-nums';
export const SUNBURST_LEGEND_SHARE = 'font-normal text-muted-foreground';
/** The loading look: a muted ring in the drawing's place. */
export const SUNBURST_CHART_LOADING_RING =
    'size-[240px] shrink-0 fill-none stroke-muted [stroke-width:64]';
