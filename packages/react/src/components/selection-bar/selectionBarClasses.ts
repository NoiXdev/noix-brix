/*
 * The selection bar's class strings. Each package restates them, and `parity:check` holds the two
 * copies equal.
 */

/** The bar's place: the resting toolbar and the bar share its one grid cell, so nothing moves. */
export const SELECTION_BAR = 'relative grid grid-cols-[minmax(0,1fr)]';

/** The resting toolbar's cell. It keeps its height while the bar covers it. */
export const SELECTION_BAR_TOOLBAR =
    'col-start-1 row-start-1 grid min-h-11 min-w-0 grid-cols-[minmax(0,1fr)] content-center';

/** The toolbar while the bar stands in its place; `inert` takes it out of the tab order. */
export const SELECTION_BAR_COVERED = 'invisible';

/** The bar in the toolbar's place: 44px, one line. */
export const SELECTION_BAR_LINE =
    'col-start-1 row-start-1 flex min-h-11 min-w-0 items-center gap-2 self-center';

/**
 * The bar at the window's foot: layer 30, the application's bars (ADR 0018), clear of the phone's
 * home bar. Above a tab bar the component writes `bottom` and the foot padding itself.
 */
export const SELECTION_BAR_DOCKED =
    'bg-card border-border fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 border-t px-3 pt-2 pb-[calc(0.75rem+env(safe-area-inset-bottom))] shadow-[0_-6px_14px_-8px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** The count, Clear and "Select all", at the bar's start. */
export const SELECTION_BAR_LEAD = 'flex shrink-0 items-center gap-2';

/** The actions, at the bar's far end. */
export const SELECTION_BAR_ACTIONS = 'ms-auto flex shrink-0 items-center gap-2';

/** The always-present line that says the count. */
export const SELECTION_BAR_STATUS = 'sr-only';

/** The count and Clear, which the data table draws in its own toolbar too. */
export const SELECTION_GROUP = 'inline-flex items-center gap-2';

/** The count's words. The digits are tabular, so a selection that grows does not shake the bar. */
export const SELECTION_COUNT =
    'text-foreground inline-flex items-center gap-1.5 text-[12.5px] tabular-nums';
