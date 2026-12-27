/**
 * The root: the head, the drawing and its legend, kept together on a printed page and printed in
 * its own colours, never the browser's economy greys, which would merge the series (X-11 A).
 */
export const RADAR_CHART = 'grid gap-3 print:break-inside-avoid print:[print-color-adjust:exact]';
/** The head that holds the Chart and Table choice, with `table="toggle"` only; off paper. */
export const RADAR_CHART_HEAD = 'flex justify-end print:hidden';
/** The drawing above its legend. */
export const RADAR_CHART_BODY = 'grid justify-items-start gap-2.5';
/**
 * The drawing's box, 300 by 244 and narrower on a narrow box, the positioned ground of the axis
 * names and the readout.
 */
export const RADAR_CHART_PLOT = 'relative aspect-[300/244] w-[300px] max-w-full shrink-0';
export const RADAR_CHART_SVG = 'block size-full overflow-visible';
/**
 * The drawing's group, mirrored right to left round its middle, so the axes run anticlockwise
 * there; the axis names are HTML outside it and are never mirrored.
 */
export const RADAR_CHART_DRAWING =
    'rtl:-scale-x-100 [transform-box:view-box] [transform-origin:center]';
/** A ring of the scale, and a spoke at rest: the grid's `--border` (recorded). */
export const RADAR_RING = 'stroke-border fill-none';
export const RADAR_SPOKE = 'stroke-border fill-none';
/**
 * The spoke of the axis the keyboard or the pointer holds: the cue that says which it is. On paper
 * it is a spoke at rest, as the readout it goes with is off paper (X-11 A).
 */
export const RADAR_SPOKE_ACTIVE =
    'stroke-muted-foreground [stroke-width:1.5] print:stroke-border print:[stroke-width:1]';
/** A series' 10% tint over the card, opaque, its fill set in `style`: the series' wash entry. */
export const RADAR_TINT = 'stroke-none';
/** The casing of the ground under a line, so the line keeps the ground the `series` entry reads. */
export const RADAR_CASING = 'stroke-card [stroke-width:5] fill-none';
/** A series' 2px line, its stroke in `style`. */
export const RADAR_LINE = '[stroke-width:2] fill-none';
/** Every closed line and casing turns its corners round. */
export const RADAR_JOIN = '[stroke-linejoin:round]';
/** A point of the series' shape, filled in its role inside a 1px casing of the ground. */
export const RADAR_POINT = 'stroke-card [stroke-width:1]';
/** The cross, which holds no fill: two 2.2px strokes in its role. */
export const RADAR_POINT_CROSS = 'fill-none [stroke-width:2.2] [stroke-linecap:round]';
/**
 * An axis's wedge, round its spoke and half way to each neighbour: the axis's place for a pointer
 * and the element that takes the focus. It draws nothing; its spoke is the cue.
 */
export const RADAR_AXIS = 'fill-transparent outline-none';
/** An axis's name, in the secondary ink on the card, placed beside its end of the spoke. */
export const RADAR_CHART_LABEL =
    'pointer-events-none absolute whitespace-nowrap text-[11px] leading-none text-muted-foreground';
/**
 * The focus ring on the name of the axis the keyboard holds, beside its lit spoke: 2px of `--ring`
 * 2px out from the name's box, so the card shows between them (`--ring` against `--card`, X-8 A).
 * Only while the keyboard holds the focus, never for a pointer's; off paper.
 */
export const RADAR_CHART_LABEL_FOCUS =
    'rounded-[3px] outline-2 outline-offset-2 outline-ring print:outline-none';
/** A name above or under its point is centred on it, in either reading direction. */
export const RADAR_CHART_LABEL_MIDDLE = '-translate-x-1/2 rtl:translate-x-1/2';
export const RADAR_CHART_LABEL_ABOVE = '-translate-y-full';
export const RADAR_CHART_LABEL_CENTRE = '-translate-y-1/2';
/** The legend: a group of toggle buttons, one per series. */
export const RADAR_CHART_LEGEND = 'flex flex-wrap gap-x-1.5 gap-y-1';
/** A legend's or a readout row's mark: the series' shape, 12px square. */
export const RADAR_CHART_SHAPE = 'block size-3 overflow-visible';
/** A hidden series' mark in the legend: an empty ring. */
export const RADAR_CHART_SHAPE_OFF = 'fill-none stroke-muted-foreground [stroke-width:1.5]';
/**
 * The readout's place, in the corner diagonally across from the held axis's name (core's
 * `radarReadoutPlace`): at the top for a name in the drawing's lower half, else at the bottom.
 */
export const RADAR_CHART_READOUT_TOP = 'top-0';
export const RADAR_CHART_READOUT_BOTTOM = 'bottom-0';
/**
 * The data table while the chart is drawn: there for a screen reader, and on paper under the
 * drawing with `printTable`.
 */
export const RADAR_CHART_TABLE_HIDDEN = 'sr-only';
export const RADAR_CHART_TABLE_PRINT = 'print:not-sr-only';
/** What a pointer or a keyboard puts on the drawing, the readout: off paper. */
export const RADAR_CHART_PRINT_HIDDEN = 'print:hidden';
/** The loading look: three muted bars, the shape of every kind but a pie and a heatmap. */
export const RADAR_CHART_LOADING = 'grid w-full max-w-[300px] gap-2';
export const RADAR_CHART_LOADING_BAR = 'h-2.5 rounded-[5px]';
/** The error line and its retry, the stat tile's look restated. */
export const RADAR_CHART_ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
export const RADAR_CHART_RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The table's value columns, and their heads. */
export const RADAR_CHART_NUMBER = 'text-end tabular-nums';
export const RADAR_CHART_NUMBER_HEAD = 'text-end';
