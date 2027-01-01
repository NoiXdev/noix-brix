/**
 * The IP field's class strings. The field box is `CronField`'s, restated: `Input`'s edge, ground,
 * ring and invalid edge around an inner input. The other component package holds the same strings,
 * and `pnpm parity:check` fails on a difference.
 */
export const IP_FIELD_BOX =
    'dark:bg-input/30 border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive aria-invalid:focus-within:border-destructive aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring dark:aria-invalid:focus-within:ring-ring has-[input:disabled]:bg-input/50 dark:has-[input:disabled]:bg-input/80 flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border bg-transparent px-2.5 text-base transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 md:text-sm has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50';

/** The text itself: no edge of its own, in the monospace face. */
export const IP_FIELD_INPUT =
    'min-w-0 flex-1 bg-transparent font-mono outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The version beside the text, where the field takes both. */
export const IP_FIELD_VERSION = 'text-muted-foreground shrink-0 text-xs';

/**
 * The button at the end of the box that opens the sizes. An inset focus ring, and why: the box draws
 * its own outset ring as soon as the input or this button holds focus, and the button sits flush on
 * the box's end edge, so an outset ring of its own would land on those same 4px, as the cron
 * field's builder button says.
 */
export const IP_FIELD_SIZE =
    'border-border text-foreground disabled:text-muted-foreground -me-2.5 flex shrink-0 self-stretch items-center gap-1 rounded-e-lg border-s px-2 font-mono text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none';

/** The chevron in that button. */
export const IP_FIELD_SIZE_ICON = 'text-muted-foreground size-3';

/** The panel of sizes: a list of up to forty rows, so it scrolls before it fills the screen. */
export const IP_FIELD_SIZES = 'max-h-60 min-w-72';

/** One size: the prefix, the mask, and how many addresses a device can take. */
export const IP_FIELD_SIZE_ROW =
    'grid flex-1 grid-cols-[2.5rem_1fr_auto] items-center gap-3 font-mono tabular-nums';

/** The count at the end of a size, in the menu hint's two inks. */
export const IP_FIELD_SIZE_COUNT =
    'text-muted-foreground group-data-highlighted/item:text-accent-foreground font-sans';

/** The refusal under the box: `FormField`'s error ink and size. */
export const IP_FIELD_ERROR = 'text-destructive text-sm';

/** The line under the box. */
export const IP_FIELD_NOTE = 'text-muted-foreground text-xs wrap-anywhere';

/** What the field changed on its own, which is the line to notice. */
export const IP_FIELD_CHANGED = 'text-foreground text-xs font-semibold wrap-anywhere';

/** The table of details. */
export const IP_FIELD_DETAILS =
    'bg-muted/40 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-lg px-3 py-2.5 text-xs';

/** A detail's name. */
export const IP_FIELD_TERM = 'text-muted-foreground';

/** A detail's value. */
export const IP_FIELD_VALUE = 'font-mono tabular-nums wrap-anywhere';
