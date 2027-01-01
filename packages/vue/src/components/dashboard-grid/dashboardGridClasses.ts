/**
 * One constant per part of a dashboard grid. The React package holds the same strings in its own
 * `dashboardGridClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The root: the container the one-column collapse is measured against. */
export const DASHBOARD_GRID_ROOT = '@container/dashboard-grid min-w-0';

/**
 * The grid: its columns and its row height from the family's own custom properties. Each `var()`
 * of one carries a fallback, the defaults, as a private property does here: a name with no
 * fallback reads as a role, which `portability.test.ts` holds to the contract.
 */
export const DASHBOARD_GRID =
    'relative grid gap-3 [grid-template-columns:repeat(var(--dashboard-grid-columns,12),minmax(0,1fr))] [grid-auto-rows:var(--dashboard-grid-row-height,56px)]';

/** The grid in edit mode: as many rows as the guides run down, two past the lowest widget. */
export const DASHBOARD_GRID_EDITING =
    '[grid-template-rows:repeat(var(--dashboard-grid-rows,1),var(--dashboard-grid-row-height,56px))]';

/** A widget's cells: its place from its custom properties, the content filling them. */
export const DASHBOARD_GRID_ITEM =
    'relative grid min-h-0 min-w-0 rounded-xl [grid-column:var(--dashboard-grid-column,auto)] [grid-row:var(--dashboard-grid-row,auto)] grid-rows-[minmax(0,1fr)]';

/** A widget's cells in edit mode: the 32px strip above the content, 4px apart. */
export const DASHBOARD_GRID_ITEM_EDITING = 'grid-rows-[2rem_minmax(0,1fr)] gap-1';

/** A widget's cells in edit mode with the strip over it: one row, and a stacking order of its own. */
export const DASHBOARD_GRID_ITEM_OVER = 'isolate';

/**
 * The edit strip above a widget's content: the panel's ground and edge, stretched to the widget's
 * width, so the grip and the caller's ghost buttons read on `--popover` as the page measured them.
 */
export const DASHBOARD_GRID_STRIP =
    'flex h-8 min-w-0 items-center gap-0.5 rounded-lg bg-popover p-0.5 text-muted-foreground ring-1 ring-foreground/10 shadow-sm';

/** The strip laid over the content's first 32px, which keeps the widget its whole height. */
export const DASHBOARD_GRID_STRIP_OVER = 'absolute inset-x-0 top-0 z-10';

/** The widget's label in a strip that covers the heading, in the heading's place. */
export const DASHBOARD_GRID_NAME =
    'min-w-0 flex-1 truncate text-xs font-semibold text-popover-foreground';

/**
 * The move handle at the strip's start, with the recipe's outset focus ring. A pointer drags by
 * it: the grab cursor, no text selected and no callout on a long press, and `touch-action:
 * manipulation`, so a finger that moves before its press is held still pans the page (ADR 0028).
 */
export const DASHBOARD_GRID_MOVE =
    'grid size-6 shrink-0 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-3.5';

/** The caller's controls at the strip's end. */
export const DASHBOARD_GRID_CHROME = 'ms-auto flex shrink-0 items-center gap-0.5';

/**
 * The widget's content: clipped to its cells and 4px round them, so a taller content never spills
 * over the next widget while an edge or a focus ring drawn outside a widget that fills its cells
 * stays whole. It stretches rather than taking `h-full`, which would leave the 4px out.
 */
export const DASHBOARD_GRID_CONTENT = '-m-1 min-h-0 min-w-0 overflow-hidden p-1';

/** The resize handle in the content's bottom-end corner, with the recipe's outset focus ring. */
export const DASHBOARD_GRID_RESIZE =
    'absolute end-0.5 bottom-0.5 z-10 grid size-5 cursor-nwse-resize touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rtl:cursor-nesw-resize';

/** The resize handle's two strokes, mirrored in right-to-left. */
export const DASHBOARD_GRID_RESIZE_GLYPH =
    'size-3 fill-none stroke-current stroke-2 [stroke-linecap:round] rtl:-scale-x-100';

/** A column guide in edit mode: the board tray's 40% `--muted` wash, down every row. */
export const DASHBOARD_GRID_GUIDE = 'pointer-events-none rounded-lg bg-muted/40 [grid-row:1/-1]';

/** The box an empty grid draws, across every column and two rows. */
export const DASHBOARD_GRID_EMPTY =
    'grid place-items-center gap-2 rounded-[10px] border border-dashed border-border p-3 text-center text-[12.5px] text-muted-foreground [grid-column:1/-1] [grid-row:1/span_2]';

/** The empty box in edit mode, where the guides show through it and its edge is dropped. */
export const DASHBOARD_GRID_EMPTY_EDITING = 'border-transparent';

/** The note above a grid in edit mode, shown only where it is drawn in one column. */
export const DASHBOARD_GRID_NOTE = 'mb-2.5 hidden text-xs text-muted-foreground';

/** The carried widget: a 2px `--primary` edge and the board's lifted shadow, over the others. */
export const DASHBOARD_GRID_LIFTED =
    'z-10 ring-2 ring-primary shadow-[0_10px_24px_color-mix(in_oklab,var(--foreground)_20%,transparent)]';

/** The dragged widget, left at its place while a pointer drags it: a ghost at 40%. */
export const DASHBOARD_GRID_GHOST = 'opacity-40';

/** The copy of the dragged widget that follows the pointer. */
export const DASHBOARD_GRID_COPY = 'pointer-events-none absolute';

/** The drop slot: where a pointer drag would put the widget, a dashed 2px `--primary` edge. */
export const DASHBOARD_GRID_SLOT =
    'pointer-events-none z-10 rounded-xl border-2 border-dashed border-primary [grid-column:var(--dashboard-grid-column,auto)] [grid-row:var(--dashboard-grid-row,auto)]';

/** The size readout above the resize handle while a widget is resized: the tooltip's look. */
export const DASHBOARD_GRID_READOUT =
    'pointer-events-none absolute end-1.5 bottom-7 z-10 w-max rounded-md bg-foreground px-[9px] py-[5px] text-xs leading-[1.35] font-medium whitespace-nowrap tabular-nums text-background';

/** The hint bar under the grid while a widget is carried: the sortable list's, string for string. */
export const DASHBOARD_GRID_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';

/** One key and its word in the hint bar. */
export const DASHBOARD_GRID_HINT_GROUP = 'inline-flex items-center gap-1.5';

/** The widths of the grid itself below which it is drawn in one column. */
export type DashboardGridCollapse = 'sm' | 'md' | 'lg';

/**
 * The classes that draw a grid in one column below a width of the grid itself (640, 768 or
 * 1024px, the `sm`, `md` and `lg` of core's `BREAKPOINTS`): `grid` on the grid, `item` on each
 * widget (every column, its own height, in reading order), `wide` on what only a wide grid draws
 * (the guides, the handles, the slot) and `note` on the narrow note.
 */
export function dashboardGridCollapse(below: DashboardGridCollapse): {
    grid: string;
    item: string;
    wide: string;
    note: string;
} {
    switch (below) {
        case 'sm':
            return {
                grid: '@max-[640px]/dashboard-grid:[grid-template-columns:minmax(0,1fr)] @max-[640px]/dashboard-grid:[grid-template-rows:none]',
                item: '@max-[640px]/dashboard-grid:[grid-column:1/-1] @max-[640px]/dashboard-grid:[grid-row:var(--dashboard-grid-span,auto)]',
                wide: '@max-[640px]/dashboard-grid:hidden',
                note: '@max-[640px]/dashboard-grid:block',
            };
        case 'md':
            return {
                grid: '@max-[768px]/dashboard-grid:[grid-template-columns:minmax(0,1fr)] @max-[768px]/dashboard-grid:[grid-template-rows:none]',
                item: '@max-[768px]/dashboard-grid:[grid-column:1/-1] @max-[768px]/dashboard-grid:[grid-row:var(--dashboard-grid-span,auto)]',
                wide: '@max-[768px]/dashboard-grid:hidden',
                note: '@max-[768px]/dashboard-grid:block',
            };
        case 'lg':
            return {
                grid: '@max-[1024px]/dashboard-grid:[grid-template-columns:minmax(0,1fr)] @max-[1024px]/dashboard-grid:[grid-template-rows:none]',
                item: '@max-[1024px]/dashboard-grid:[grid-column:1/-1] @max-[1024px]/dashboard-grid:[grid-row:var(--dashboard-grid-span,auto)]',
                wide: '@max-[1024px]/dashboard-grid:hidden',
                note: '@max-[1024px]/dashboard-grid:block',
            };
    }
}
