/**
 * The readout's and the legend's class strings, private to the package and shared by every chart
 * kind (stage 25, X-5 A): the line chart's approved panel (`READOUT`), drawn in place beside the
 * mark it reads, the strings of the rows inside it, and the legend's toggle button. The chart door
 * and the barrel's chart families import them from here; a door may import a barrel module, never
 * the other way round. `parity:check` does not compare `src/lib/`, so the chart suites of each
 * package pin every string.
 */

/** The panel: the popover look drawn in place at layer 10, never under the pointer. */
export const READOUT =
    'pointer-events-none absolute z-10 grid min-w-[170px] gap-1 rounded-lg bg-popover px-2.5 py-2 text-xs leading-[1.35] text-popover-foreground shadow-[0_4px_12px_color-mix(in_oklab,var(--foreground)_14%,transparent)] ring-1 ring-foreground/10';
/** The heading: the time or the column the panel reads. */
export const READOUT_HEADING = 'mb-0.5 font-bold';
/** A row: its mark, its name and its value. */
export const READOUT_ROW = 'grid grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-2';
/** A row's value. */
export const READOUT_VALUE = 'font-semibold tabular-nums';
/** A line chart row's range, on a second line under its name and value. */
export const READOUT_RANGE = 'text-muted-foreground col-start-2 col-span-2 -mt-[3px] tabular-nums';
/** A bar's swatch: the legend's 10px square with a 2px radius, in its role. */
export const READOUT_SWATCH = 'ms-0.5 block size-2.5 rounded-[2px]';
/** The total row, under a rule, and its value. */
export const READOUT_TOTAL = 'mt-0.5 border-t border-border pt-1.5 font-bold';
export const READOUT_TOTAL_VALUE = 'font-bold tabular-nums';
/** A legend entry that hides and shows its series, with `aria-pressed`. */
export const LEGEND_BUTTON =
    'inline-flex items-center gap-[7px] rounded-md px-2 py-[3px] text-[12.5px] text-foreground hover:bg-muted aria-[pressed=false]:text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The focus ring of a chart's mark drawn in SVG (a slice, a step, a cell), a path of its own past a
 * 1px gap round the mark, because an SVG shape draws no `outline` and a stroke on the mark itself
 * would read against its own fill (X-8 A).
 */
export const CHART_MARK_FOCUS = 'pointer-events-none fill-none stroke-ring [stroke-width:2]';
