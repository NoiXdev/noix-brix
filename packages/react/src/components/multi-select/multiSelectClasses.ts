/**
 * The class strings of a `MultiSelect`, one constant per part. The option rows, the panel and the
 * lines in it are `SearchSelect`'s, from `../search-select/optionRowClasses`. The other component
 * package holds the same strings in its own copy of this module, and `pnpm parity:check` reads
 * them where they are used.
 */

/** The root: the box, then the reason line under it, a field's gap apart. */
export const MULTI_ROOT = 'grid w-full gap-1.5';

/**
 * The box: `Input`'s string, with the chips wrapping inside it. A 26px chip in a 32px box, so one
 * line of chips is exactly an `Input`'s height and a second line grows the box by 30px. The focus
 * ring and the `--ring` edge are drawn while the query input holds focus, so a remove button that
 * holds it shows only its own ring. Focus and invalid are the control-state recipe's: the focus
 * edge is `:has()`, one class deeper than the invalid edge, so the invalid edge is restated under
 * it and a focused invalid box keeps its full-strength destructive border, with the focus ring in
 * place of the halo. The dark halo's `dark:` is a class deeper again, so the focus ring's colour is
 * restated under it too (`components/fieldBoxCascade.test.*` resolves both in both rule orders).
 */
export const MULTI_BOX =
    'flex min-h-8 w-full min-w-0 flex-wrap items-center gap-1 rounded-lg border border-muted-foreground bg-transparent py-0.5 ps-0.5 pe-1 text-base transition-colors md:text-sm dark:bg-input/30 has-[input:focus-visible]:border-ring has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring has-[input:focus-visible]:ring-offset-2 has-[input:focus-visible]:ring-offset-background aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:has-[input:focus-visible]:border-destructive dark:aria-invalid:has-[input:focus-visible]:ring-ring';

/** The disabled box: the recipe's fade, on `Input`'s disabled fill. */
export const MULTI_BOX_DISABLED = 'cursor-not-allowed bg-input/50 opacity-50 dark:bg-input/80';

/** The read-only box: the edge is dashed, the chips stay at full strength. */
export const MULTI_BOX_READONLY = 'border-dashed';

/** The chip list. Its items are laid out in the box, so the query input follows the last chip. */
export const MULTI_CHIPS = 'contents';

/** One chip's list item. */
export const MULTI_CHIP_ITEM = 'flex max-w-full min-w-0';

/** The root while a chip is dragged: the copy under the pointer is placed against it. */
export const MULTI_DRAGGING = 'relative';

/**
 * A chip that can be dragged, with `reorder`: the grab cursor is all that shows it. No text
 * selection and no callout under a finger's hold, and no double-tap zoom, as every pointer-drag
 * source (ADR 0028).
 */
export const MULTI_CHIP_DRAGGABLE =
    'cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]';

/** The dragged chip's old place, left where it was: its width, as a dashed `--border` outline. */
export const MULTI_CHIP_GHOST =
    'border-dashed border-border bg-transparent text-transparent [&_*]:invisible';

/**
 * Where the dragged chip lands: the recipient field's bar, 2px of `--primary` on the field box's
 * ground, over the page, a card and a dialog's panel (enforced indicators). 3px taken off each side
 * of its 2px width leaves -4px, which cancels the box's 4px gap, so no chip moves.
 */
export const MULTI_DROP =
    'pointer-events-none -mx-[3px] h-[22px] w-0.5 shrink-0 rounded-[1px] bg-primary';

/** The copy under the pointer: the sortable list's lifted look, round as the chip is. */
export const MULTI_COPY =
    'pointer-events-none absolute z-10 flex rounded-full ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/** A chip whose value the options do not hold. */
export const MULTI_CHIP_MISSING = 'italic';

/** The avatar in a chip's icon place, at 18px. */
export const MULTI_AVATAR = '-ms-[7px] size-[18px] rounded-[5px] text-[8.5px]';

/** The query input, after the last chip. */
export const MULTI_INPUT =
    'min-w-[8ch] flex-[1_1_8ch] bg-transparent ps-1.5 leading-[26px] outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The arrow at the box's end, not drawn while the field is read only or disabled. */
export const MULTI_CHEVRON = 'ms-auto self-center pe-1 text-muted-foreground';

/** The reason the picker is shut, under the box. */
export const MULTI_REASON = 'text-xs text-muted-foreground';

/** The announcements. */
export const MULTI_LIVE = 'sr-only';

/** The hidden line that names the chip list. */
export const MULTI_LIST_NAME = 'sr-only';

/** An option row: the box before the label. Laid over `SearchSelect`'s row. */
export const MULTI_ROW = 'flex items-start gap-2';

/** A disabled row. It fades its box and its label, not its description. */
export const MULTI_ROW_DISABLED = 'cursor-not-allowed';

/** The faded box and label of a disabled row. */
export const MULTI_ROW_FADED = 'opacity-50';

/**
 * The 16px box before a row's label, `Checkbox`'s shape: `--muted-foreground` at rest (an
 * indicator against the panel and against the highlighted row's `--accent`).
 */
export const MULTI_TICK_BOX =
    'mt-0.5 grid size-4 shrink-0 place-items-center rounded-[4px] border border-muted-foreground text-primary-foreground';

/** The ticked box: `--primary`, against the panel and against `--accent`. */
export const MULTI_TICK_BOX_ON = 'border-primary bg-primary';

/** The tick in a ticked box. */
export const MULTI_TICK = 'size-[11px]';

/**
 * A row's second line and its hint: `SearchSelect`'s inks without the chosen row's
 * `--foreground`. A ticked row has no fill, so its second line stays `--muted-foreground` on
 * `--popover`, the gated pair the resting row reads; the hovered and the highlighted row change
 * it as `SearchSelect`'s do.
 */
export const MULTI_OPTION_DESCRIPTION =
    'block truncate text-xs text-muted-foreground group-hover/option:text-foreground group-data-active/option:text-accent-foreground';

/** The short text at a row's end, in the second line's inks. */
export const MULTI_OPTION_HINT =
    'shrink-0 text-[11px] text-muted-foreground group-hover/option:text-foreground group-data-active/option:text-accent-foreground';
