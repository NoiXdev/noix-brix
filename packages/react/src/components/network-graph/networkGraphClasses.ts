/*
 * The network graph's own class strings (stage 25, N, `docs/design/stage-25-charts-and-graphs.html`).
 * The canvas is stage 23's: the box, the pill, its dot's place, the selected ring, the hit, the zoom
 * plate, the minimap and the hint bar are the tree diagram's strings, imported from
 * `tree-diagram/treeDiagramClasses.ts` rather than restated. Every pairing these draw is a contract
 * entry already (invariant 3). The Vue family holds the same strings, restated.
 *
 * The legend's toggle is every chart's `LEGEND_BUTTON`, from the shared readout module
 * (`lib/chartReadout.ts`).
 */

/** The family's root: the head, the box and the lines under it, in a column; whole on a page. */
export const NETWORK_GRAPH = 'grid min-w-0 print:break-inside-avoid [print-color-adjust:exact]';

/** A node's group dot: 10px, its series role written as its fill. */
export const NETWORK_NODE_DOT = 'size-2.5 shrink-0 rounded-full';

/** The links' layer, under the pills, sized to the canvas at the zoom. */
export const NETWORK_LINKS = 'pointer-events-none absolute top-0 left-0 overflow-visible';

/** A link: `--muted-foreground` at its band's width, whatever the zoom. */
export const NETWORK_LINK = 'fill-none stroke-muted-foreground [vector-effect:non-scaling-stroke]';

/** A directed link's arrowhead. */
export const NETWORK_ARROW = 'fill-muted-foreground';

/** A link on the drawn path: 2.5px `--primary`, over the links. */
export const NETWORK_PATH =
    'fill-none stroke-primary [stroke-width:2.5] [vector-effect:non-scaling-stroke]';

/** A directed link's arrowhead on the drawn path. */
export const NETWORK_PATH_ARROW = 'fill-primary';

/** A link's label: 11px `--muted-foreground` on a plate of the canvas's ground. */
export const NETWORK_LINK_LABEL = 'fill-muted-foreground text-[11px]';
export const NETWORK_LINK_PLATE = 'fill-background';
export const NETWORK_LINK_PLATE_CARD = 'fill-card';

/** The From and To badges on a path's ends: the badge's info tone, on the pill's top edge. */
export const NETWORK_BADGE =
    'pointer-events-none absolute -top-2 start-3 rounded-full bg-info/10 px-1.5 py-px text-[10px] leading-none font-bold text-info-on-wash';

/** The legend of groups: one toggle per group. */
export const NETWORK_LEGEND = 'flex flex-wrap gap-x-1.5 gap-y-1';

/** A hidden group's swatch: the dot's place, empty. */
export const NETWORK_LEGEND_OFF = 'opacity-0';

/** The row that holds the Chart and Table choice, with `table="toggle"` or on a phone; off paper. */
export const NETWORK_VIEW_HEAD = 'flex justify-end print:hidden';

/** The data table while the graph is drawn: there for a screen reader only. */
export const NETWORK_TABLE_HIDDEN = 'sr-only';

/** The neighbours switch beside the filter. */
export const NETWORK_NEIGHBOURS = 'inline-flex items-center gap-2 text-[12.5px] text-foreground';

/** What a print leaves out: the plate, the minimap, the hint and the lines a reader reads by key. */
export const NETWORK_PRINT_HIDDEN = 'print:hidden';

/** The skeleton while the graph loads, the box's size kept. */
export const NETWORK_LOADING = 'min-h-68 rounded-xl';

/** The error: the line in `--destructive` and Try again, in the box's place. */
export const NETWORK_ERROR =
    'grid min-h-68 place-content-center justify-items-center gap-2 rounded-xl p-4 text-center ring-1 ring-border';
export const NETWORK_ERROR_TEXT = 'text-[13px] text-destructive';
export const NETWORK_RETRY =
    'rounded-sm text-[13px] font-semibold text-primary-on-wash underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The empty graph, in the box's place. */
export const NETWORK_EMPTY = 'grid min-h-68 place-items-center rounded-xl ring-1 ring-border';

/**
 * A node a keyboard or a pointer carries, and the node a drawn link would reach (N-9): the tree
 * diagram's and the workflow builder's lifted edge, drawn inset so the outset focus ring a
 * keyboard carry holds is drawn beside it rather than over it.
 */
export const NETWORK_NODE_LIFTED =
    'z-10 shadow-[inset_0_0_0_2px_var(--primary),0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The pin glyph a carried or pinned node draws while the graph can be edited (N-9). */
export const NETWORK_NODE_PIN = 'size-[13px] shrink-0 text-muted-foreground';

/**
 * The 12px end dot a pointer draws a link from, on the selected node's inline end edge while the
 * graph can be edited: the Gantt chart's link dot at 12px. A fine pointer only; the keyboard's way
 * is "Link to…".
 */
export const NETWORK_NODE_END_DOT =
    'absolute top-1/2 start-full z-10 size-3 -ms-1.5 -translate-y-1/2 rounded-full bg-card shadow-[inset_0_0_0_2px_var(--primary)] cursor-crosshair pointer-coarse:hidden print:hidden';

/** A link's press target while the graph can be edited: 12px of stroke along it, in no colour. */
export const NETWORK_LINK_HIT =
    'pointer-events-auto cursor-pointer fill-none stroke-transparent [stroke-width:12] [vector-effect:non-scaling-stroke] print:hidden';

/** The head's editing buttons: Add a node, then undo and redo. */
export const NETWORK_EDIT = 'inline-flex items-center gap-1 print:hidden';
