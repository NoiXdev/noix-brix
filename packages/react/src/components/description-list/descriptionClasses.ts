/**
 * One constant per part of a description list. The other package holds the same strings in its
 * own `descriptionClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/**
 * The root: the container the column count and the fallback are measured against. The inline list
 * leaves it out: it asks for no width, and a container cannot take its width from its content.
 */
export const DESCRIPTION_ROOT = '@container';

/** The stacked list, the `record-fields` slot the page density rules reach. */
export const DESCRIPTION_STACKED = 'grid gap-x-6 gap-y-2.5 text-[13.5px]';

/** Two columns from 22rem of container width. */
export const DESCRIPTION_STACKED_2 = '@min-[22rem]:grid-cols-2';

/** Two columns from 22rem and three from 36rem. */
export const DESCRIPTION_STACKED_3 = '@min-[22rem]:grid-cols-2 @min-[36rem]:grid-cols-3';

/** A stacked pair: it may shrink below its content, so an unbroken value cannot widen the list. */
export const DESCRIPTION_STACKED_ITEM = 'min-w-0';

/** A stacked term. */
export const DESCRIPTION_STACKED_TERM = 'text-[11.5px] font-semibold text-muted-foreground';

/** The label-and-value list: one line per pair, outside the page density rules. */
export const DESCRIPTION_COLUMNS = 'grid text-[13.5px]';

/** A pair of the label-and-value list: the label left, the value right, a rule between rows. */
export const DESCRIPTION_COLUMNS_ITEM =
    'grid min-w-0 grid-cols-[8.5rem_minmax(0,1fr)] items-baseline gap-3 border-b border-border py-[7px] last:border-b-0 @max-[22rem]:grid-cols-1 @max-[22rem]:gap-0.5';

/** A term of the label-and-value list. */
export const DESCRIPTION_COLUMNS_TERM = 'text-[12.5px] font-medium text-muted-foreground';

/** The inline list: pairs on one flowing line that wraps, outside the page density rules. */
export const DESCRIPTION_INLINE = 'flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]';

/** An inline pair: the label beside its value, never wider than the line. */
export const DESCRIPTION_INLINE_ITEM = 'flex min-w-0 max-w-full items-baseline gap-1.5';

/** An inline term, which keeps its width while a long value is cut. */
export const DESCRIPTION_INLINE_TERM = 'shrink-0 text-[12.5px] font-medium text-muted-foreground';

/** The details element: a row of the value and its copy button. */
export const DESCRIPTION_DETAILS = 'm-0 flex min-w-0 items-center gap-1';

/**
 * The details element of a wrapped value: aligned to the start, so the copy button stays beside
 * its first line.
 */
export const DESCRIPTION_DETAILS_WRAP = 'm-0 flex min-w-0 items-start gap-1';

/** The value: one line with an ellipsis, a focus ring with its gap while it is reachable. */
export const DESCRIPTION_VALUE =
    'min-w-0 truncate rounded-[3px] text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * A wrapped value: as many lines as it needs, broken anywhere an unbroken run would overflow. It
 * is never cut, so it is not measured, takes no tooltip and is no tab stop.
 */
export const DESCRIPTION_VALUE_WRAP =
    'min-w-0 whitespace-normal [overflow-wrap:anywhere] text-foreground';

/** The face of a `mono` value, cut or wrapped, at the list's own size. */
export const DESCRIPTION_VALUE_MONO = 'font-mono';

/** The mark for an empty value, in the quiet ink. */
export const DESCRIPTION_EMPTY = 'text-muted-foreground';

/** Visually hidden, still read: what the empty mark says. */
export const DESCRIPTION_SR_ONLY = 'sr-only';

/** The copy button: pulled into the line height, in the quiet ink until it is pointed at. */
export const DESCRIPTION_COPY = '-my-1 text-muted-foreground hover:text-foreground';
