/** The head above the bar: the caller's label on the start side and the total on the end side. */
export const SEGMENTED_BAR_HEAD = 'mb-2.5 flex items-baseline justify-between gap-3 text-[13px]';
export const SEGMENTED_BAR_LABEL = 'font-semibold';
export const SEGMENTED_BAR_TOTAL = 'tabular-nums text-muted-foreground';

/** The bar: 10px tall, 14px at `md`, with 2px gaps that show the ground between the parts. */
export const SEGMENTED_BAR_TRACK = 'flex h-2.5 gap-0.5';
export const SEGMENTED_BAR_TRACK_MD = 'h-3.5';

/** A part: never under 4px, so a tiny share is there to be seen; rounded at the outer ends only. */
export const SEGMENTED_BAR_PART = 'block h-full min-w-1 first:rounded-s-[5px] last:rounded-e-[5px]';

export const SEGMENTED_BAR_LEGEND =
    'mt-3 grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-x-5 gap-y-1.5 text-[12.5px]';
export const SEGMENTED_BAR_ITEM = 'grid grid-cols-[10px_minmax(0,1fr)_auto] items-center gap-2';
export const SEGMENTED_BAR_SQUARE = 'size-2.5 rounded-[3px]';
export const SEGMENTED_BAR_VALUE = 'font-semibold tabular-nums';
export const SEGMENTED_BAR_SHARE = 'ms-1 font-normal text-muted-foreground';

/** The five categorical roles, in order; the default palette (owner decision O10). */
export const SEGMENTED_BAR_SERIES = [
    'bg-(--series-1)',
    'bg-(--series-2)',
    'bg-(--series-3)',
    'bg-(--series-4)',
    'bg-(--series-5)',
] as const;

/**
 * `--primary` at 100, 80, 65, 50 and 35 % over the card, for `palette="steps"`. The three lightest
 * steps are under 3:1 against the card in some or all themes (`docs/residuals.md`), so the legend
 * carries every value.
 */
export const SEGMENTED_BAR_STEPS = [
    'bg-primary',
    'bg-[color-mix(in_oklab,var(--primary)_80%,var(--card))]',
    'bg-[color-mix(in_oklab,var(--primary)_65%,var(--card))]',
    'bg-[color-mix(in_oklab,var(--primary)_50%,var(--card))]',
    'bg-[color-mix(in_oklab,var(--primary)_35%,var(--card))]',
] as const;

/**
 * A part in `tone="neutral"`: diagonal stripes of the secondary ink at 35 % on a transparent ground,
 * the availability grid's tentative hatch with its ink fixed. The part also takes `StatusDot`'s
 * hollow ring (`STATUS_DOT_HOLLOW`), an inset 1.5px outline in the same ink, which is the cue the
 * contract measures; the stripes are a gradient the gate cannot read (`docs/residuals.md`).
 */
export const SEGMENTED_BAR_HATCH =
    'bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_3px,transparent_3px_7px)]';
