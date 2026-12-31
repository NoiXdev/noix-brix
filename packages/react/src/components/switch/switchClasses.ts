/**
 * The parts of a `SwitchField` row. The React package holds the same strings in its own
 * `switchClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The row: the radio option row's gaps, with an `auto` first column for the switch's width. */
export const SWITCH_FIELD_ROW =
    'grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 gap-y-px text-start text-[13.5px]';

/**
 * The label, in the radio label's look. It and the description are as wide as their words
 * (`justify-self-start`): stretched to the column, the room beside short words would toggle.
 */
export const SWITCH_FIELD_LABEL =
    'justify-self-start cursor-pointer font-medium leading-5 text-foreground';

/** The label of a disabled row: the recipe's shared fade. */
export const SWITCH_FIELD_LABEL_DISABLED = 'cursor-not-allowed opacity-50';

/** The line under the label, in the radio description's look. */
export const SWITCH_FIELD_DESCRIPTION =
    'col-start-2 justify-self-start text-[12.5px] text-muted-foreground';

/** The `sm` switch is 16px high, so it sits 2px down to centre on the 20px label line. */
export const SWITCH_FIELD_SMALL = 'mt-0.5';

/**
 * The settings row (`side="end"`): label and description first, the switch in a trailing `auto`
 * column, lined up down the row's end whatever the label's length. The row has no horizontal
 * padding of its own: a stack of rows in a card takes the card's padding and its rules.
 */
export const SWITCH_FIELD_ROW_END =
    'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 gap-y-0.5 py-3';

/** The settings row's label. */
export const SWITCH_FIELD_LABEL_END = 'cursor-pointer text-sm leading-5 font-medium';

/** The settings row's description, under the label in the first column. */
export const SWITCH_FIELD_DESCRIPTION_END = 'col-start-1 text-[12.5px] text-muted-foreground';

/** The settings row's switch, at the end of the label's line. */
export const SWITCH_FIELD_CONTROL_END = 'col-start-2 row-start-1';

/** Why the row is disabled, in the description's look and at full strength. */
export const SWITCH_FIELD_REASON = 'col-start-2 text-[12.5px] text-muted-foreground';

/** The reason in the settings row. */
export const SWITCH_FIELD_REASON_END = 'col-start-1 text-[12.5px] text-muted-foreground';

/**
 * The switch of a row disabled with a reason, which is not natively disabled and stays
 * focusable. The fade is the recipe's half, put on the track's colour and on the thumb rather
 * than on the button as `opacity-50`, because the button draws the focus ring, and a halved ring
 * is no indicator (CLAUDE.md, "Focus"): a keyboard user lands here to hear the reason.
 */
export const SWITCH_FIELD_FADED =
    'cursor-not-allowed bg-muted-foreground/50 data-[state=checked]:bg-primary/50 *:opacity-50';

/** A settings row with a label: a press anywhere on it toggles, as the page's pointer says. */
export const SWITCH_FIELD_ROW_PRESS = 'cursor-pointer';

/** A disabled settings row, with or without a reason. */
export const SWITCH_FIELD_ROW_DISABLED = 'cursor-not-allowed';

/** A row with no visible label, no description and no reason: the switch alone, no row. */
export const SWITCH_FIELD_BARE = 'inline-flex';
