/**
 * The parts of a `SwitchField` row. The React package holds the same strings in its own
 * `switchClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The row: the radio option row's gaps, with an `auto` first column for the switch's width. */
export const SWITCH_FIELD_ROW =
    'grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 gap-y-px text-start text-[13.5px]';

/** The label, in the radio label's look. */
export const SWITCH_FIELD_LABEL = 'cursor-pointer font-medium leading-5 text-foreground';

/** The label of a disabled row: the recipe's shared fade. */
export const SWITCH_FIELD_LABEL_DISABLED = 'cursor-not-allowed opacity-50';

/** The line under the label, in the radio description's look. */
export const SWITCH_FIELD_DESCRIPTION = 'col-start-2 text-[12.5px] text-muted-foreground';

/** The `sm` switch is 16px high, so it sits 2px down to centre on the 20px label line. */
export const SWITCH_FIELD_SMALL = 'mt-0.5';
