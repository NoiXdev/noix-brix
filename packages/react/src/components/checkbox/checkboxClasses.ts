/**
 * The parts of a `CheckboxField` row. The React package holds the same strings in its own
 * `checkboxClasses.ts`, and `pnpm parity:check` fails on a difference.
 *
 * The row, the label, the description and the reason are `SwitchField`'s leading row
 * (`switch/switchClasses.ts`, `side="start"`), restated here rather than imported, so that the
 * parity check compares this family's use of them too. The label and the description add
 * `justify-self-start`: a grid item stretches to its column, so without it the room beside short
 * words would be the label's, and a press there would toggle.
 */

/** The row: the radio option row's gaps, with an `auto` first column for the box's width. */
export const CHECKBOX_FIELD_ROW =
    'grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-2.5 gap-y-px text-start text-[13.5px]';

/** The label, in the radio label's look. */
export const CHECKBOX_FIELD_LABEL =
    'justify-self-start cursor-pointer font-medium leading-5 text-foreground';

/** The label of a disabled row: the recipe's shared fade. */
export const CHECKBOX_FIELD_LABEL_DISABLED = 'cursor-not-allowed opacity-50';

/** The line under the label, in the radio description's look. */
export const CHECKBOX_FIELD_DESCRIPTION =
    'col-start-2 justify-self-start text-[12.5px] text-muted-foreground';

/** Why the row is disabled, in the description's look and at full strength. */
export const CHECKBOX_FIELD_REASON = 'col-start-2 text-[12.5px] text-muted-foreground';

/** The error, in `FormField`'s error look, under the label's column. */
export const CHECKBOX_FIELD_ERROR = 'col-start-2 text-sm text-destructive';

/**
 * The box of a row disabled with a reason, which is not natively disabled and stays focusable.
 * The fade is the recipe's half, put on the edge, the fill and the tick rather than on the box as
 * `opacity-50`, because the box draws the focus ring, and a halved ring is no indicator
 * (CLAUDE.md, "Focus"): a keyboard user lands here to hear the reason. Each colour replaces the
 * box's own through the class merge, so no two rules compete.
 */
export const CHECKBOX_FIELD_FADED =
    'cursor-not-allowed border-muted-foreground/50 data-[state=checked]:border-primary/50 data-[state=checked]:bg-primary/50 *:opacity-50';

/*
 * The invalid state, read from the box's own `aria-invalid`. Each rule that has to win here wins
 * by specificity, never by where Tailwind emits it: a ticked box's edge is restated one variant
 * deeper (`data-[state=checked]`), and so is the focus ring (`focus-visible`), whose width and
 * colour the halo would otherwise replace, in light and in dark; the restated ring carries the
 * recipe's whole gap, so the string is the recipe on its own. `checkboxCascade.test.ts` compiles
 * it and resolves every state in both rule orders.
 */

/** The invalid edge of the box, ticked or not, at full strength; its halo; the ring over it. */
export const CHECKBOX_FIELD_INVALID =
    'aria-invalid:border-destructive aria-invalid:data-[state=checked]:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring dark:aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background';
