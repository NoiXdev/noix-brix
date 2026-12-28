/**
 * One constant per part of a radio group and of a card group. The React package holds the same
 * strings in its own `radioClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The group's name for the options' `group-aria-invalid/rg:` variants; the list is a column. */
export const RADIO_GROUP_VERTICAL = 'group/rg grid gap-2.5';

/** The list laid out in a row that wraps. */
export const RADIO_GROUP_HORIZONTAL = 'group/rg flex flex-wrap gap-x-[22px] gap-y-2';

/** One option of the list: the whole row is the hit area. */
export const RADIO_OPTION =
    'group grid cursor-pointer grid-cols-[20px_minmax(0,1fr)] items-start gap-x-2.5 gap-y-px text-start text-[13.5px] outline-none aria-disabled:cursor-not-allowed';

/**
 * A `Radio` drawn with no visible label: the circle alone, as wide as it is, so that it sits in a
 * row beside the row's other controls instead of taking the row's width and a gap after it.
 */
export const RADIO_ALONE = 'inline-grid grid-cols-[20px]';

/** The circle, filled with `--primary` when chosen as the checkbox beside it is. */
export const RADIO_INDICATOR =
    'grid size-5 shrink-0 place-items-center rounded-full border border-muted-foreground group-aria-checked:border-primary group-aria-checked:bg-primary group-aria-disabled:opacity-50';

/** The focus ring of the list, drawn on the circle with the recipe's gap. */
export const RADIO_INDICATOR_FOCUS =
    'group-focus-visible:ring-2 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background';

/*
 * The invalid state, read from the group's `aria-invalid`. Each rule that has to win here wins by
 * specificity, never by where Tailwind emits it: a chosen circle's or card's edge is restated one
 * variant deeper (`aria-checked`), and so is the focus ring (`focus-visible`), whose width and
 * colour the halo would otherwise replace, in light and in dark; the restated ring carries the
 * recipe's whole gap, so each string is the recipe on its own. `radioCascade.test.ts` compiles
 * these strings and resolves every state in both rule orders.
 */

/** The invalid edge of a circle, chosen or not, at full strength; its halo; the ring over it. */
export const RADIO_INVALID =
    'group-aria-invalid/rg:border-destructive group-aria-invalid/rg:group-aria-checked:border-destructive group-aria-invalid/rg:ring-3 group-aria-invalid/rg:ring-destructive/20 dark:group-aria-invalid/rg:ring-destructive/40 group-aria-invalid/rg:group-focus-visible:ring-2 group-aria-invalid/rg:group-focus-visible:ring-ring dark:group-aria-invalid/rg:group-focus-visible:ring-ring group-aria-invalid/rg:group-focus-visible:ring-offset-2 group-aria-invalid/rg:group-focus-visible:ring-offset-background';

/** The invalid edge of a card, chosen, hovered or not, at full strength; its halo; the ring over it. */
export const CARD_INVALID =
    'group-aria-invalid/rg:border-destructive group-aria-invalid/rg:aria-checked:border-destructive group-aria-invalid/rg:aria-checked:inset-ring-destructive group-aria-invalid/rg:ring-3 group-aria-invalid/rg:ring-destructive/20 dark:group-aria-invalid/rg:ring-destructive/40 group-aria-invalid/rg:focus-visible:ring-2 group-aria-invalid/rg:focus-visible:ring-ring dark:group-aria-invalid/rg:focus-visible:ring-ring group-aria-invalid/rg:focus-visible:ring-offset-2 group-aria-invalid/rg:focus-visible:ring-offset-background';

/** The dot inside a chosen circle. */
export const RADIO_DOT =
    'hidden size-2 rounded-full bg-primary-foreground group-aria-checked:block';

/** The option's name. */
export const RADIO_LABEL = 'font-medium leading-5 text-foreground group-aria-disabled:opacity-50';

/** The lines under a label: the description, and the reason an option is disabled. */
export const RADIO_DESCRIPTION = 'col-start-2 text-[12.5px] text-muted-foreground';

/** The cards' group: as many columns as fit. */
export const CARD_GROUP = 'group/rg grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3';

/**
 * One card: the whole card is the hit area, and a chosen one has a 2px `--primary` edge, no wash.
 * The hover edge is drawn only on a card that is enabled, not chosen and in a valid group, so it
 * meets none of the other edges.
 */
export const CARD =
    'group relative grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-3 gap-y-0.5 rounded-xl border border-border bg-card p-3.5 text-start text-[13.5px] text-foreground outline-none group-not-aria-invalid/rg:not-aria-checked:not-aria-disabled:hover:border-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background aria-checked:border-primary aria-checked:inset-ring-1 aria-checked:inset-ring-primary aria-disabled:cursor-not-allowed';

/** The glyph's tile, drawn only when an icon is given. */
export const CARD_ICON =
    'row-span-2 grid size-9 place-items-center rounded-[10px] bg-muted text-foreground [&_svg]:size-[18px] group-aria-disabled:opacity-50';

/** The title line, with the badge after it. */
export const CARD_TITLE =
    'flex flex-wrap items-center gap-2 font-semibold group-aria-disabled:opacity-50';

/** The title of a card with no icon starts at the first column. */
export const CARD_TITLE_PLAIN = 'col-span-2';

/** A card's description fades with the card, where the list's does not. */
export const CARD_DESCRIPTION =
    'col-start-2 text-[12.5px] text-muted-foreground group-aria-disabled:opacity-50';

/** The description and reason of a card with no icon start at the first column. */
export const CARD_TEXT_PLAIN = 'col-span-2 col-start-1';

/** A card's reason, never faded. */
export const CARD_REASON = 'col-start-2 mt-1 text-[12.5px] text-muted-foreground';
