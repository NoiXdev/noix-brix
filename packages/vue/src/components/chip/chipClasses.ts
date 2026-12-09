/**
 * One constant per part of a chip. The React package holds the same strings in its own
 * `chipClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The shape every kind shares. */
export const CHIP_BASE =
    'inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-xs leading-[18px] whitespace-nowrap';

/** A static or removable chip draws no edge: a filled chip is a fact, not a control. */
export const CHIP_FILLED = 'border-transparent';

/** The resting toggle: an outlined control with the recipe's focus ring and its gap. */
export const CHIP_TOGGLE =
    'cursor-pointer border-border bg-transparent text-foreground hover:bg-accent outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50';

/** The pressed toggle, filled. It is laid over `CHIP_TOGGLE`, which it overrides where they meet. */
export const CHIP_TOGGLE_PRESSED =
    'border-primary bg-primary font-semibold text-primary-foreground hover:bg-primary';

/** A disabled static or removable chip; a toggle fades through `disabled:`. */
export const CHIP_DISABLED = 'opacity-50';

export const CHIP_ICON = 'inline-flex shrink-0 [&_svg]:size-[13px]';
export const CHIP_LOCK = 'size-[13px] shrink-0';
export const CHIP_LABEL = 'min-w-0 truncate';
export const CHIP_COUNT = 'font-bold tabular-nums';
export const CHIP_REMOVE =
    '-me-[5px] grid size-4 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed';
export const CHIP_REMOVE_ICON = 'size-[11px]';
export const CHIP_LOCKED_REASON = 'sr-only';

/** The row a set of chips sits in. */
export const CHIP_GROUP = 'flex flex-wrap items-center gap-2';
