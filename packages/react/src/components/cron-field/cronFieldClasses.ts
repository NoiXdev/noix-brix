/**
 * The cron field's class strings. The field box is `DurationField`'s, restated: `Input`'s edge,
 * ground, ring and invalid edge around an inner input, with the ring and the ring-coloured edge
 * `focus-within:`, the disabled fade `has-[input:disabled]:`, and the invalid edge on the box's
 * own `aria-invalid`. The other component package holds the same strings, and
 * `pnpm parity:check` fails on a difference.
 */
export const CRON_FIELD_BOX =
    'dark:bg-input/30 border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive aria-invalid:focus-within:border-destructive aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring dark:aria-invalid:focus-within:ring-ring has-[input:disabled]:bg-input/50 dark:has-[input:disabled]:bg-input/80 flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border bg-transparent px-2.5 text-base transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 md:text-sm has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50';

/** The expression itself: no edge of its own, in the monospace face. */
export const CRON_FIELD_INPUT =
    'min-w-0 flex-1 bg-transparent font-mono outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/**
 * The builder's button at the end of the box. An inset focus ring, and why: the box draws its
 * own outset ring (2px, with a 2px offset) as soon as the input OR this button holds focus, and
 * this button sits flush on the box's end edge, so an outset ring of its own would land on those
 * same 4px. The inset ring says which of the two has it, inside the box, as `TimePicker`'s clock
 * button does.
 */
export const CRON_FIELD_BUILDER_BUTTON =
    'text-muted-foreground hover:text-foreground -me-2.5 grid h-full w-8 shrink-0 place-items-center rounded-e-lg transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none';

/** The error line under the box: `FormField`'s error ink and size. */
export const CRON_FIELD_ERROR = 'text-destructive text-sm';

/** The plain-language line and the preview under the box. */
export const CRON_FIELD_NOTE = 'text-muted-foreground text-xs';

/** The preview's list of runs, side by side where they fit. */
export const CRON_FIELD_RUNS = 'flex flex-wrap gap-x-3 gap-y-0.5 tabular-nums';

/** The builder's live expression: a read-only box on the dialog's panel. */
export const CRON_BUILDER_EXPRESSION =
    'border-muted-foreground text-popover-foreground min-h-8 rounded-lg border px-2.5 py-1.5 font-mono text-sm break-all';

/** A row of the builder: a word, then its controls. */
export const CRON_BUILDER_ROW = 'flex flex-wrap items-center gap-2 text-sm';
