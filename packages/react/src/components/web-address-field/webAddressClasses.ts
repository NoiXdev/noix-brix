/**
 * The web address field's class strings. The field box is `CronField`'s, restated: `Input`'s edge,
 * ground, ring and invalid edge around an inner input. The other component package holds the same
 * strings, and `pnpm parity:check` fails on a difference.
 */
export const WEB_ADDRESS_BOX =
    'dark:bg-input/30 border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive aria-invalid:focus-within:border-destructive aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring dark:aria-invalid:focus-within:ring-ring has-[input:disabled]:bg-input/50 dark:has-[input:disabled]:bg-input/80 flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border bg-transparent px-2.5 text-base transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 md:text-sm has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50';

/** The text itself: no edge of its own, in the monospace face. */
export const WEB_ADDRESS_INPUT =
    'min-w-0 flex-1 bg-transparent font-mono outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The fixed scheme in front of the text, set off by the box's own rule. */
export const WEB_ADDRESS_SCHEME =
    'border-border text-muted-foreground -ms-2.5 flex shrink-0 self-stretch items-center rounded-s-lg border-e ps-2.5 pe-2 font-mono text-[13px]';

/**
 * The same as a button, where the field takes both schemes. An inset focus ring, and why: the box
 * draws its own outset ring as soon as the input or this button holds focus, and the button sits
 * flush on the box's start edge, so an outset ring of its own would land on those same 4px, as
 * the cron field's builder button says.
 */
export const WEB_ADDRESS_SCHEME_BUTTON =
    'border-border text-foreground disabled:text-muted-foreground -ms-2.5 flex shrink-0 self-stretch items-center gap-1 rounded-s-lg border-e ps-2.5 pe-2 font-mono text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none';

/** The chevron in that button. */
export const WEB_ADDRESS_SCHEME_ICON = 'text-muted-foreground size-3';

/** The fixed domain after the text, which gives way before the text does. */
export const WEB_ADDRESS_SUFFIX = 'text-muted-foreground max-w-1/2 truncate font-mono text-xs';

/** The refusal under the box: `FormField`'s error ink and size. */
export const WEB_ADDRESS_ERROR = 'text-destructive text-sm wrap-anywhere';

/** The lines under the box. */
export const WEB_ADDRESS_NOTE = 'text-muted-foreground text-xs wrap-anywhere';

/** What the field changed on its own, which is the line to notice. */
export const WEB_ADDRESS_CHANGED = 'text-foreground text-xs font-semibold wrap-anywhere';
