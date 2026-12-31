/**
 * The recipient field's own strings. The box, the status line, the panel's foot and the duplicate's
 * ring are the tag input's, and the chip's shape and remove button are the chip's, restated rather
 * than imported, so the families can move apart; the suggestion panel's rows are `SearchSelect`'s,
 * from `search-select/optionRowClasses.ts`. The React package holds the same strings in its own
 * `recipientFieldClasses.ts`, and `pnpm parity:check` fails on a difference.
 */

/** The root: the box, then the status line, with the reason line's gap between them. */
export const RECIPIENT_ROOT = 'grid w-full gap-1.5';

/**
 * The box: `Input`'s edge, ground and invalid edge, wrapped, with the recipe's focus ring drawn
 * while the input holds focus, so a focused remove button shows only its own ring. A refusal
 * exists while the input holds focus, so the invalid edge is restated under the `:has()` focus
 * edge, which is a class deeper, and the focus ring's colour under the dark halo: a focused
 * invalid box keeps its destructive border, with the focus ring in place of the halo.
 */
export const RECIPIENT_BOX =
    'flex min-h-8 w-full min-w-0 flex-wrap items-center gap-1 rounded-lg border border-muted-foreground bg-transparent py-0.5 ps-0.5 pe-1 text-base transition-colors md:text-sm dark:bg-input/30 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:has-[input:focus-visible]:border-destructive dark:aria-invalid:has-[input:focus-visible]:ring-ring';

/** A disabled box: the recipe's fade and the field's disabled fill. */
export const RECIPIENT_BOX_DISABLED = 'cursor-not-allowed bg-input/50 opacity-50 dark:bg-input/80';

/** A read-only box: a dashed edge, the chips at full strength. */
export const RECIPIENT_BOX_READONLY = 'border-dashed';

/** The chip list takes no box of its own, so its chips wrap with the input in the box's row. */
export const RECIPIENT_CHIPS = 'contents';

export const RECIPIENT_CHIP_ITEM = 'flex max-w-full min-w-0';

/**
 * The existing chip a duplicate points at, for 1.2 s: a 2px `--warning` ring on the recipe's gap.
 * Under reduced motion nothing is drawn; the status line says it all the same. `--warning`
 * against the page and against a card are enforced indicators.
 */
export const RECIPIENT_DUPLICATE =
    'motion-safe:ring-2 motion-safe:ring-warning motion-safe:ring-offset-2 motion-safe:ring-offset-background';

/**
 * The spinner at the box's end while the caller's commit for an addition waits, in the field's
 * secondary ink: `--muted-foreground` against the page or a card, an enforced indicator.
 */
export const RECIPIENT_BUSY = 'grid h-[26px] w-5 place-items-center text-muted-foreground';

/** The free-text input after the last chip. */
export const RECIPIENT_INPUT =
    'min-w-[8ch] flex-[1_1_8ch] bg-transparent ps-1.5 leading-[26px] outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The line under the box: the refusal, the duplicate's note, the count at `max`. */
export const RECIPIENT_STATUS = 'text-xs text-muted-foreground';
/** The refusal in that line, on a line of its own above a note. */
export const RECIPIENT_REFUSAL = 'block text-destructive';

/** The suggestion panel's foot line, under the rows. */
export const RECIPIENT_FOOT =
    'border-t border-border px-3 py-1.5 text-[12.5px] text-muted-foreground';

export const RECIPIENT_LIVE = 'sr-only';

export const RECIPIENT_LIST_NAME = 'sr-only';

/**
 * A chip: the chip's shape, capped at 16rem so that one long name does not take a line of its
 * own (20rem at the touch size, `control-size.css`).
 */
export const RECIPIENT_CHIP =
    'inline-flex max-w-[min(100%,16rem)] items-center gap-1.5 rounded-full border px-2.5 py-[3px] text-xs leading-[18px] whitespace-nowrap';

/** A known contact and a group: the neutral chip, `--foreground` on the opaque `--muted`. */
export const RECIPIENT_CHIP_FILLED = 'border-transparent bg-muted text-foreground';

/**
 * A valid address that is not among the caller's contacts: no fill, a dashed
 * `--muted-foreground` edge and the at glyph, on the field box's ground (an enforced pair and
 * indicator each, over the page and over a card).
 */
export const RECIPIENT_CHIP_UNKNOWN =
    'border-dashed border-muted-foreground bg-transparent text-foreground';

/**
 * A recipient in the value that is not a valid address: no fill, a full-strength `--destructive`
 * edge and ink and the alert glyph, on the field box's ground.
 */
export const RECIPIENT_CHIP_INVALID = 'border-destructive bg-transparent text-destructive';

/** A known contact's face, round, in the chip's icon place at 18px. */
export const RECIPIENT_CHIP_AVATAR = '-ms-[7px] size-[18px] text-[8.5px]';

/** A group's glyph, in the face's place. */
export const RECIPIENT_CHIP_GROUP_GLYPH =
    '-ms-1 inline-flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-[13px]';

/** The at glyph of an unknown chip and the alert glyph of an invalid one. */
export const RECIPIENT_CHIP_ICON = 'inline-flex shrink-0 [&_svg]:size-[13px]';

/** The visible name, cut when the chip reaches its cap. */
export const RECIPIENT_CHIP_LABEL = 'min-w-0 truncate';

/** A group's member count, after its name; hidden from assistive technology, which reads it in the name. */
export const RECIPIENT_CHIP_COUNT = 'font-bold tabular-nums';

/** The remove button: the chip's, with the recipe's outset ring and its gap. */
export const RECIPIENT_CHIP_REMOVE =
    '-me-[5px] grid size-4 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed';

export const RECIPIENT_CHIP_REMOVE_ICON = 'size-[11px]';

/** The visually hidden rest of a chip's name: its kind, a group's count and the address. */
export const RECIPIENT_SR = 'sr-only';

/** A suggestion row: the search select's row, with a face before its label at the marked row's gap. */
export const RECIPIENT_ROW = 'flex items-center gap-[9px]';

/** A person's face in a row: 28px, round. */
export const RECIPIENT_ROW_AVATAR = 'size-7 text-[11px]';

/** A group's face in a row: the group glyph in `--muted-foreground` on `--muted`. */
export const RECIPIENT_ROW_GROUP =
    'grid size-7 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground [&_svg]:size-[60%]';

/** A row's label and its address under it. */
export const RECIPIENT_ROW_LABEL = 'min-w-0 flex-1 leading-5';

/** The plus before the quick-create row's words. */
export const RECIPIENT_CREATE_GLYPH = 'size-4 shrink-0';

/**
 * A group chip's expand button, before its remove button and in its shape, with the recipe's
 * outset ring and its gap: its chevron is the chip's `--foreground` on `--muted`.
 */
export const RECIPIENT_CHIP_EXPAND =
    '-me-0.5 grid size-4 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The expand button's chevron. */
export const RECIPIENT_CHIP_EXPAND_ICON = 'size-3';

/** The members panel: the popover panel, at the mockup's width. */
export const RECIPIENT_MEMBERS = 'w-72';

/** A member in the panel: a read-only row in the suggestion row's shape, with no hover fill. */
export const RECIPIENT_MEMBER = 'flex items-center gap-[9px] rounded px-2 py-1.5 text-sm';

/** A member's address under its name, `--muted-foreground` on `--popover`. */
export const RECIPIENT_MEMBER_ADDRESS = 'block truncate text-xs text-muted-foreground';

/** The panel's action row under the members. */
export const RECIPIENT_MEMBERS_FOOT = 'flex gap-2 px-1 pt-2 pb-0.5';

/**
 * The group while a pointer drags in it: the copy is placed against its box. It goes before the
 * caller's class, so a root the caller positions (`absolute`, `sticky`) keeps its position.
 */
export const RECIPIENT_GROUP_DRAGGING = 'relative';

/**
 * A chip a group can drag, as every pointer-drag source is (ADR 0028): no text selection and no
 * callout under the engine's touch hold, and no double-tap zoom.
 */
export const RECIPIENT_CHIP_DRAGGABLE =
    'touch-manipulation select-none [-webkit-touch-callout:none]';

/**
 * The box a dragged chip would land in: its edge turns `--primary`, against the page and a card
 * (enforced indicators). No wash: the chips' inks keep the ground they are measured on.
 */
export const RECIPIENT_BOX_TARGET = 'border-primary';

/** The chip a pointer drags, left where it was: its width, as a dashed `--border` outline. */
export const RECIPIENT_CHIP_GHOST =
    'border-dashed border-border bg-transparent text-transparent [&_*]:invisible';

/**
 * Where a dragged chip lands: the board's drop line, upright, 2px of `--primary` against the
 * field box's ground over the page and over a card (enforced indicators). 3px taken off each side
 * of its 2px width leaves -4px, which cancels the box's 4px gap, so the chips after it do not move.
 */
export const RECIPIENT_DROP =
    'pointer-events-none -mx-[3px] h-[22px] w-0.5 shrink-0 rounded-[1px] bg-primary';

/**
 * The copy of the dragged chip under the pointer: the sortable list's lifted look, a 2px
 * `--primary` edge and a shadow, round as the chip is.
 */
export const RECIPIENT_COPY =
    'pointer-events-none absolute z-10 flex rounded-full ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';
