/**
 * The rule builder's class strings, as stage 24's approved page names them. Every part of a rule
 * is a shipped field's own (the search select, the select, the input, the money field, the tag
 * input, the date field and the segmented choice). The other component package holds the same
 * strings, and `pnpm parity:check` fails on a difference.
 */

/** The builder's root: the container a rule's row queries for its narrow stack. */
export const RULE_BUILDER = '@container grid gap-2';

/** A group's own column of rows, the outer group's too. */
export const RULE_BUILDER_RULES = 'grid gap-2';

/**
 * A rule: its three parts and the remove button side by side, and under 520px of the builder's
 * width the parts stacked with the remove button beside them.
 */
export const RULE_BUILDER_ROW =
    'grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1.1fr)_auto] items-start gap-1.5 @max-[520px]:grid-cols-[minmax(0,1fr)_auto]';

/**
 * A rule's three parts: three cells of the row while it is wide, one stacked column while it is
 * narrow, so the remove button stays beside them.
 */
export const RULE_BUILDER_PARTS = 'contents @max-[520px]:grid @max-[520px]:gap-1.5';

/** A rule's value cell: the control, and the message under it. */
export const RULE_BUILDER_VALUE = 'grid min-w-0 gap-1';

/** The message under a rule with no value: `FormField`'s error ink, at the page's 12px. */
export const RULE_BUILDER_MESSAGE = 'text-xs font-medium text-destructive';

/** A nested group: indented behind a 2px start rule in the field edge's ink. */
export const RULE_BUILDER_GROUP = 'grid gap-2 border-s-2 border-muted-foreground ps-3';

/** A group's head: "Match" and the segmented choice. */
export const RULE_BUILDER_HEAD =
    'flex flex-wrap items-center gap-2 text-[12.5px] text-muted-foreground';

/** The "and" or "or" between two rules of a group. */
export const RULE_BUILDER_JOIN = 'ps-0.5 text-[11.5px] font-semibold text-muted-foreground';

/**
 * A rule under `readonly`: its words in the body ink at the page's 14px, never faded, because a
 * halved ink is under every contrast floor.
 */
export const RULE_BUILDER_WORDS = 'text-sm text-foreground';

/** A group's foot: "Add a rule" and, below the deepest level, "Add a group". */
export const RULE_BUILDER_FOOT = 'flex flex-wrap gap-1';

/**
 * "Add a rule" and "Add a group": `--primary-on-wash` plain on the card, underlined under the
 * pointer with no wash, with the outset focus recipe.
 */
export const RULE_BUILDER_ADD =
    'inline-flex min-h-8 items-center gap-1.5 rounded-md px-1 text-[12.5px] font-semibold text-primary-on-wash outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-3.5 [&_svg]:shrink-0';

/**
 * A rule's remove button: 28px by the field's 32px, the glyph in `--muted-foreground`, with the
 * outset focus recipe.
 */
export const RULE_BUILDER_REMOVE =
    'grid h-8 w-7 place-items-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background [&_svg]:size-[15px]';
