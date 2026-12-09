/**
 * One constant per part of a change diff. The other package holds the same strings in its own
 * `changeClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The root of the rows form: the container the narrow fallback is measured against. */
export const CHANGE_ROOT_ROWS = '@container';

/** The root of the inline form: it flows with the text around it. */
export const CHANGE_ROOT_INLINE = 'inline';

/** The list of the rows form: one row per field. */
export const CHANGE_LIST_ROWS = 'grid gap-2 text-[13px]';

/** The list of the inline form: the fields run on, and wrap between whole fields. */
export const CHANGE_LIST_INLINE =
    'inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-1 text-[13px]';

/** A row of the rows form: the field left, the change right, stacked under 22rem. */
export const CHANGE_ROW_ROWS =
    'grid grid-cols-[8.5rem_minmax(0,1fr)] items-baseline gap-3 @max-[22rem]:grid-cols-1 @max-[22rem]:gap-0.5';

/** A row of the inline form: the field, then its values, on one line. */
export const CHANGE_ROW_INLINE = 'inline-flex items-baseline gap-x-1.5';

/** The field's name. */
export const CHANGE_FIELD = 'text-xs font-semibold text-muted-foreground';

/** The change itself: it may shrink below its content. */
export const CHANGE_CHANGE = 'm-0 min-w-0';

/** The values while a long one is cut to two lines. */
export const CHANGE_CLAMP = 'line-clamp-2';

/** The old value, and a list item that was taken out. */
export const CHANGE_BEFORE = 'text-muted-foreground line-through tabular-nums';

/** The new value, and a list item that was put in. */
export const CHANGE_AFTER = 'font-semibold text-foreground no-underline tabular-nums';

/** The arrow between the two values. */
export const CHANGE_ARROW = 'mx-1.5 inline-block size-[13px] align-middle text-muted-foreground';

/** The word for a side with no value. */
export const CHANGE_EMPTY = 'text-muted-foreground italic';

/** A list item that stayed. */
export const CHANGE_KEPT = 'text-foreground';

/** The dot between two items of a list change. */
export const CHANGE_SEPARATOR = 'mx-1.5 text-muted-foreground';

/** Visually hidden, still read: the words that make a change a sentence. */
export const CHANGE_SR_ONLY = 'sr-only';

/** The button that lifts the cut of a long value, with the recipe's focus ring and gap. */
export const CHANGE_TOGGLE =
    'ms-1.5 rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The count of entries left out, under the rows form. */
export const CHANGE_REST_ROWS = 'mt-2 block text-[13px] text-muted-foreground';

/** The count of entries left out, after the inline form. */
export const CHANGE_REST_INLINE = 'ms-1.5 text-[13px] text-muted-foreground';
