/**
 * One constant per part of a status dot. The other package holds the same strings in its own
 * `statusDotClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/**
 * The item: the dot, the label and the state word on one line that does not wrap; a bare item holds
 * the dot alone.
 */
export const STATUS_DOT_ROOT = 'inline-flex items-center gap-[5px] whitespace-nowrap';

/** The item as a tooltip's trigger: a tab stop with the recipe's focus ring and gap. */
export const STATUS_DOT_FOCUS =
    'rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The dot at the default size, 7px beside 12px text. */
export const STATUS_DOT_DOT = 'size-[7px] shrink-0 rounded-full';

/** The dot at `sm`, 6px beside the build stamp's 10px text. */
export const STATUS_DOT_DOT_SM = 'size-1.5 shrink-0 rounded-full';

/** The dot at `lg`, 10px beside a page heading. */
export const STATUS_DOT_DOT_LG = 'size-2.5 shrink-0 rounded-full';

/** The dot at `xl`, 20px beside text of 24px and up, as a swatch on a wall display. */
export const STATUS_DOT_DOT_XL = 'size-5 shrink-0 rounded-full';

/** The unknown state: a hollow ring in the secondary ink, so it differs in shape as well. */
export const STATUS_DOT_HOLLOW =
    'bg-transparent shadow-[inset_0_0_0_1.5px_var(--muted-foreground)]';

/** The unknown state at `xl`: the same ring, 2px wide, as 1.5px reads thin on a 20px dot. */
export const STATUS_DOT_HOLLOW_XL =
    'bg-transparent shadow-[inset_0_0_0_2px_var(--muted-foreground)]';

/** The state word of any state that is not fine: printed after the label. */
export const STATUS_DOT_STATE = 'font-semibold';

/** The state word of the fine state: read, not printed. */
export const STATUS_DOT_STATE_HIDDEN = 'sr-only';
