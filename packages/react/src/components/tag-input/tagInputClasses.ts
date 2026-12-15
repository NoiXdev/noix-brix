/**
 * The tag input's own strings. The box, the chip list and the input are the multi select's,
 * restated rather than imported, so the two families can move apart; the suggestion panel's rows
 * are `SearchSelect`'s, from `search-select/optionRowClasses.ts`.
 */

/** The root: the box, then the status line, with the reason line's gap between them. */
export const TAG_ROOT = 'grid w-full gap-1.5';

/**
 * The box: `Input`'s edge, ground and invalid edge, wrapped, with the recipe's focus ring drawn
 * while the input holds focus, so a focused remove button shows only its own ring. A refusal
 * exists while the input holds focus, so the invalid edge is restated under the `:has()` focus
 * edge, which is a class deeper, and the focus ring's colour under the dark halo: a focused
 * invalid box keeps its destructive border, with the focus ring in place of the halo.
 */
export const TAG_BOX =
    'flex min-h-8 w-full min-w-0 flex-wrap items-center gap-1 rounded-lg border border-muted-foreground bg-transparent py-0.5 ps-0.5 pe-1 text-base transition-colors md:text-sm dark:bg-input/30 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:has-[input:focus-visible]:border-destructive dark:aria-invalid:has-[input:focus-visible]:ring-ring';

/** A disabled box: the recipe's fade and the field's disabled fill. */
export const TAG_BOX_DISABLED = 'cursor-not-allowed bg-input/50 opacity-50 dark:bg-input/80';

/** A read-only box: a dashed edge, the chips at full strength. */
export const TAG_BOX_READONLY = 'border-dashed';

/** The chip list takes no box of its own, so its chips wrap with the input in the box's row. */
export const TAG_CHIPS = 'contents';

export const TAG_CHIP_ITEM = 'flex max-w-full min-w-0';

/**
 * The existing chip a duplicate points at, for 1.2 s: a 2px `--warning` ring on the recipe's gap.
 * Under reduced motion nothing is drawn; the status line says it all the same. `--warning`
 * against the page and against a card are enforced indicators.
 */
export const TAG_DUPLICATE =
    'motion-safe:ring-2 motion-safe:ring-warning motion-safe:ring-offset-2 motion-safe:ring-offset-background';

/**
 * The spinner at the box's end while the caller's commit for an addition waits, in the field's
 * secondary ink: `--muted-foreground` against the page or a card, an enforced indicator.
 */
export const TAG_BUSY = 'grid h-[26px] w-5 place-items-center text-muted-foreground';

/** The free-text input after the last chip. */
export const TAG_INPUT =
    'min-w-[8ch] flex-[1_1_8ch] bg-transparent ps-1.5 leading-[26px] outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The duplicate's line under the box. */
export const TAG_STATUS = 'text-xs text-muted-foreground';

/** The suggestion panel's foot line, under the rows. */
export const TAG_FOOT = 'border-t border-border px-3 py-1.5 text-[12.5px] text-muted-foreground';

export const TAG_LIVE = 'sr-only';

export const TAG_LIST_NAME = 'sr-only';
