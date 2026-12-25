import type { MonthMarkTone } from '@noix-dev/brix-core';

/*
 * The month navigator's class strings (stage 10, `docs/design/stage-10-month-navigator.html`).
 * The day, the chevrons, the title and the weekday heads are the date fields' panel's own
 * (`date-picker/CalendarPanel.vue`), restated here because the panel is that family's private
 * part; the band, the mark and the week number are new. The React family restates every string.
 */

/** The root: the panel's 252px at most (`w-63`), 300px with `large`, narrower in a narrower column. */
export const MONTH_NAVIGATOR_ROOT = 'text-foreground w-full max-w-63';
export const MONTH_NAVIGATOR_ROOT_LARGE = 'max-w-75';

/** The header: the panel's chevrons round the month's title. */
export const MONTH_NAVIGATOR_HEAD = 'mb-1.5 flex items-center gap-1';
export const MONTH_NAVIGATOR_NAV =
    'text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';
export const MONTH_NAVIGATOR_TITLE = 'flex-1 text-center text-[12.5px] font-semibold';
export const MONTH_NAVIGATOR_TITLE_LARGE = 'text-sm';

/** The grid: the panel's `border-separate border-spacing-0.5`, its columns fixed. */
export const MONTH_NAVIGATOR_GRID = 'w-full table-fixed border-separate border-spacing-0.5';
/** The ISO week column, 26px. */
export const MONTH_NAVIGATOR_WEEK_COL = 'w-6.5';
export const MONTH_NAVIGATOR_WEEKDAY =
    'text-muted-foreground py-1 text-center text-[10.5px] font-semibold';
export const MONTH_NAVIGATOR_CELL = 'p-0';
export const MONTH_NAVIGATOR_WEEK_HEAD = 'p-0 font-normal';

/** A week number nothing listens to: read, not pressed. */
export const MONTH_NAVIGATOR_WEEK_PLAIN =
    'text-muted-foreground grid h-8 place-items-center text-[10.5px] tabular-nums';
/** A week number something listens to. */
export const MONTH_NAVIGATOR_WEEK =
    'text-muted-foreground hover:bg-primary/10 hover:text-foreground block h-8 w-full rounded-md text-[10.5px] tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';
export const MONTH_NAVIGATOR_WEEK_LARGE = 'h-10';

/** The day: the panel's day, in every state. */
export const MONTH_NAVIGATOR_DAY =
    'text-foreground hover:bg-primary/10 relative block h-8 w-full rounded-lg text-[12.5px] tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';
export const MONTH_NAVIGATOR_DAY_LARGE = 'h-10 text-sm';
export const MONTH_NAVIGATOR_DAY_OUTSIDE = 'text-muted-foreground/60';
export const MONTH_NAVIGATOR_DAY_TODAY =
    'shadow-[inset_0_0_0_1.5px_var(--brand-alt)] dark:shadow-[inset_0_0_0_1.5px_var(--brand-alt-light)]';
/**
 * Today when it is selected: the ring in the fill's ink, which the fill's own pair holds, 2px in
 * from the edge behind a strip of the fill, so the 2px inset focus ring never covers it.
 */
export const MONTH_NAVIGATOR_DAY_TODAY_SELECTED =
    'shadow-[inset_0_0_0_2px_var(--primary),inset_0_0_0_3.5px_var(--primary-foreground)]';
/** The shown range: an opaque `--muted` band, square inside and rounded at its ends. */
export const MONTH_NAVIGATOR_DAY_BAND = 'bg-muted rounded-none';
export const MONTH_NAVIGATOR_DAY_BAND_START = 'rounded-s-lg';
export const MONTH_NAVIGATOR_DAY_BAND_END = 'rounded-e-lg';
export const MONTH_NAVIGATOR_DAY_SELECTED =
    'bg-primary text-primary-foreground hover:bg-primary focus-visible:ring-primary-foreground rounded-lg font-bold';
export const MONTH_NAVIGATOR_DAY_DISABLED =
    'text-muted-foreground/50 cursor-not-allowed line-through hover:bg-transparent';

/** The day's number, raised by half the mark and 1px so a marked day and a plain one align. */
export const MONTH_NAVIGATOR_NUMBER = 'relative -top-[3px]';
export const MONTH_NAVIGATOR_NUMBER_LARGE = '-top-[3.5px]';

/** The mark: one dot under the number, 4px (5px with `large`). */
export const MONTH_NAVIGATOR_MARK =
    'pointer-events-none absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full';
export const MONTH_NAVIGATOR_MARK_LARGE = 'bottom-1.25 size-1.25';
/** On the selected day every tone is the fill's ink. */
export const MONTH_NAVIGATOR_MARK_SELECTED = 'bg-primary-foreground';
/** On an unavailable day the dot fades with it. */
export const MONTH_NAVIGATOR_MARK_DISABLED = 'opacity-50';
/** The badge's state tones, as the calendar view's event dots draw them. */
export const MONTH_NAVIGATOR_MARK_TONE: Record<MonthMarkTone, string> = {
    neutral: 'bg-muted-foreground',
    info: 'bg-info',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-destructive',
};

export const MONTH_NAVIGATOR_STATUS = 'sr-only';
export const MONTH_NAVIGATOR_HIDDEN = 'sr-only';

/** A chevron's glyph, mirrored in a right-to-left reading direction as the calendar view's are. */
export const MONTH_NAVIGATOR_CHEVRON = 'rtl:-scale-x-100';
