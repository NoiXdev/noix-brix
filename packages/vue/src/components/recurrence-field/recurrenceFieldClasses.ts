/**
 * The recurrence field's class strings: compositions of shipped looks. Every other part is
 * the composed families' own (the select, the dialog, the segmented choice, the chips, the radio
 * group, the input, the date field, the button, the checkbox and the badge). The other component package holds the same
 * strings, and `pnpm parity:check` fails on a difference.
 */

/** The builder's sentence: the copy field's read-only ground and ink on the dialog's panel. */
export const RECURRENCE_SUMMARY = 'bg-muted/40 text-foreground rounded-lg px-2.5 py-1.5 text-sm';

/**
 * A note: the cron field's note ink and size, with a glyph when it warns or says the rule is
 * kept. The glyph's colour is the caller's (`--warning` on the warning).
 */
export const RECURRENCE_NOTE =
    'text-muted-foreground flex items-start gap-1.5 text-xs [&_svg]:mt-px [&_svg]:size-3.5 [&_svg]:shrink-0';

/** A refusal in the builder: `FormField`'s error ink and size. */
export const RECURRENCE_ERROR = 'text-destructive text-sm';

/** The trigger's text for a rule the field keeps: the rule as written, in the monospace face. */
export const RECURRENCE_KEPT = 'font-mono text-[12.5px]';

/** A row of the builder: a word, then its controls (the cron builder's row). */
export const RECURRENCE_ROW = 'flex flex-wrap items-center gap-2 text-sm';

/**
 * The place, weekday and month selects under the monthly or yearly row's place option, while it
 * is chosen: a group indented to the option's label (its 20px circle and 10px gap), the cron
 * builder's "At" row.
 */
export const RECURRENCE_PLACE = 'ms-[30px] mt-1.5 flex flex-wrap items-center gap-2 text-sm';

/** The word that starts a row. */
export const RECURRENCE_ROW_WORD = 'min-w-[3.2em] font-medium';

/** The list of dates under the field. */
export const RECURRENCE_DATES = 'grid gap-1.5 pt-1';

/** The list's heading and its count, on one line. */
export const RECURRENCE_DATES_HEAD = 'flex flex-wrap items-baseline justify-between gap-x-3';

/** The list's heading. */
export const RECURRENCE_DATES_HEADING = 'text-foreground text-sm font-medium';

/** The count of dates kept: the note ink and size. */
export const RECURRENCE_DATES_COUNT = 'text-muted-foreground text-xs';

/** The waiting words in the count's place, beside the spinner, while the caller fetches. */
export const RECURRENCE_DATES_PENDING = 'inline-flex items-center gap-1.5';

/** The line that says the caller could not list the dates, with its "Try again". */
export const RECURRENCE_DATES_ERROR = 'flex flex-wrap items-baseline gap-x-2.5 gap-y-1 text-xs';

/** That line's words: `FormField`'s error ink, at the line's size. */
export const RECURRENCE_DATES_ERROR_TEXT = 'text-destructive';

/** The dates. */
export const RECURRENCE_DATES_LIST = 'grid gap-1';

/** A date's row: its checkbox, the date, and a badge at its end. */
export const RECURRENCE_DATE_ROW = 'flex min-h-7 items-center gap-2 text-sm';

/** A date, which names its checkbox. */
export const RECURRENCE_DATE = 'text-foreground tabular-nums';

/** An excluded date: the change diff's old value, struck through in the secondary ink. */
export const RECURRENCE_DATE_EXCLUDED = 'text-muted-foreground line-through';

/** A date's badge, pushed to the row's end. */
export const RECURRENCE_DATE_BADGE = 'ms-auto';

/** The button that shows the rest of the dates: the change diff's Show more. */
export const RECURRENCE_DATES_MORE =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
