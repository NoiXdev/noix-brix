/**
 * The readout's class strings, private to the family and shared by its charts: the line chart's
 * approved panel (`READOUT`), drawn in place beside the point it reads, and the strings of the rows
 * inside it. One class string, so the charts that draw a readout draw the same panel.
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
