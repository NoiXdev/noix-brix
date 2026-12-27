/**
 * The root: the head, the box and the table, kept together on a printed page and printed in their
 * own colours (X-11 A). `--brix-heatmap-scale` is how many screen pixels a unit of the drawing
 * takes: 1 here, and more at the touch size (`control-size.css`), which draws a calendar's days at
 * 24px and a matrix's cells at least 44 by 36px (H-4 A).
 */
export const HEATMAP =
    'grid gap-3 [--brix-heatmap-scale:1] print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const HEATMAP_HEAD = 'flex justify-end print:hidden';
/**
 * The heatmap's own card box, because the scale is held apart only over a card (X-3 A). It clips
 * nothing: the focus ring stands 3px past a cell, inside the drawing's own edge. It positions the
 * readout, which opens over it, outside the scroller that would clip it.
 */
export const HEATMAP_BOX =
    'relative grid gap-3 rounded-xl bg-card p-4 text-card-foreground ring-1 ring-foreground/10';
/** The row or weekday names beside the drawing, which stay put while the drawing scrolls. */
export const HEATMAP_BODY = 'flex items-start gap-1.5';
export const HEATMAP_ROW_NAMES = 'relative shrink-0';
/** A row's or a weekday's name, centred on its row. */
export const HEATMAP_ROW_NAME =
    'absolute start-0 -translate-y-1/2 text-[11px] leading-none whitespace-nowrap text-muted-foreground';
/** The drawing's scroller: the newest week is scrolled into view; on paper nothing scrolls. */
export const HEATMAP_SCROLL = 'min-w-0 overflow-x-auto print:overflow-visible';
/** The drawing's box, the positioned ground of the names above it, the plates and the readout. */
export const HEATMAP_PLOT = 'relative shrink-0';
export const HEATMAP_SVG = 'block size-full overflow-visible';
/** A month's or a column's name above the drawing. */
export const HEATMAP_COLUMN_NAME =
    'absolute top-0 text-[11px] leading-none whitespace-nowrap text-muted-foreground';
/** A matrix column's name, centred over its column. */
export const HEATMAP_COLUMN_NAME_CENTRED = 'text-center';
/**
 * The cells' group, mirrored right to left round the drawing's middle, so the weeks and the
 * columns run in the reading direction; the names are in HTML and are never mirrored.
 */
export const HEATMAP_CELLS = 'rtl:-scale-x-100 [transform-box:view-box] [transform-origin:center]';
/** A calendar day, and a matrix cell: their fill is the step's, and they draw no outline. */
export const HEATMAP_DAY = 'outline-none [rx:2]';
export const HEATMAP_CELL = 'outline-none [rx:3]';
/**
 * The sequential scale (X-3 A, the contract's `sequential` ramp): `--muted` for zero, then
 * `--sequential` at 30, 53, 77 and 100 % over the card, mixed in sRGB as the gate composites it.
 * `--sequential` is an optional role: a theme that leaves it unbound draws its `--primary`.
 */
export const HEATMAP_STEP_FILL = [
    'fill-muted',
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_30%,var(--card))]',
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_53%,var(--card))]',
    '[fill:color-mix(in_srgb,var(--sequential,var(--primary))_77%,var(--card))]',
    'fill-sequential',
] as const;
/** The key's swatches, the same five steps as backgrounds. */
export const HEATMAP_STEP_SWATCH = [
    'bg-muted',
    'bg-[color-mix(in_srgb,var(--sequential,var(--primary))_30%,var(--card))]',
    'bg-[color-mix(in_srgb,var(--sequential,var(--primary))_53%,var(--card))]',
    'bg-[color-mix(in_srgb,var(--sequential,var(--primary))_77%,var(--card))]',
    'bg-sequential',
] as const;
/** The no-data hatch pattern's two rects: the card under a 2.4px stripe of the secondary ink. */
export const HEATMAP_HATCH_GROUND = 'fill-card';
export const HEATMAP_HATCH_STRIPE = 'fill-muted-foreground';
/**
 * A matrix's values with `showValues`, each on a card plate over its cell (X-4 A), in the caller's
 * `formatValue`; a value wider than its cell is cut with an ellipsis, and the readout and the
 * table carry it whole.
 */
export const HEATMAP_VALUES = 'pointer-events-none absolute inset-0';
export const HEATMAP_VALUE_CELL = 'absolute grid place-items-center';
export const HEATMAP_PLATE =
    'h-4 min-w-[18px] max-w-full truncate rounded-[4px] bg-card px-1 text-center text-[11px] leading-4 font-semibold tabular-nums text-foreground';
/** The key under the drawing: Less, the five steps, More and No data. */
export const HEATMAP_KEY =
    'flex flex-wrap items-center gap-1.5 text-[11px] leading-none text-muted-foreground';
export const HEATMAP_KEY_SWATCH = 'size-2.5 rounded-[2px]';
/** The no-data swatch: the hatch, in the key and in the readout, its stripe the pattern's 2.4 of 6. */
export const HEATMAP_NO_DATA_SWATCH =
    'bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_2.4px,transparent_2.4px_6px)]';
/** The key's no-data swatch, set apart from the scale. */
export const HEATMAP_KEY_NO_DATA = 'ms-2';
/** The readout's step line, under the value. */
export const HEATMAP_READOUT_STEP = 'text-muted-foreground tabular-nums';
/** The focus ring's stroke, 2px on the screen at every scale of the drawing (H-4 A). */
export const HEATMAP_RING = '[vector-effect:non-scaling-stroke]';
/** What a pointer or a keyboard puts on the drawing, the readout and the focus ring: off paper. */
export const HEATMAP_PRINT_HIDDEN = 'print:hidden';
/** The loading look: every cell in `--muted`. */
export const HEATMAP_LOADING_CELL = 'fill-muted';
/** The error line and its retry, the stat tile's look restated. */
export const HEATMAP_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const HEATMAP_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const HEATMAP_TABLE_HIDDEN = 'sr-only';
export const HEATMAP_TABLE_PRINT = 'print:not-sr-only';
/** The table's value cells and their heads. */
export const HEATMAP_NUMBER = 'text-end tabular-nums';
export const HEATMAP_NUMBER_HEAD = 'text-end';
/** A table row's day or a cell's value as a button, where a press is listened for. */
export const HEATMAP_TABLE_BUTTON =
    'rounded-[3px] text-start underline-offset-[3px] hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
