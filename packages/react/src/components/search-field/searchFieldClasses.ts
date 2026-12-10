/**
 * The class strings of the search field. The Vue package holds the same strings in its own
 * `searchFieldClasses.ts`, and `pnpm parity:check` holds the two equal.
 */

/**
 * The box: `Input`'s resting edge, dark fill, invalid edge and halo, with its focus recipe behind
 * `focus-within:` (as `Combobox` writes it), so the ring is drawn while the input or the clear
 * button holds focus.
 *
 * The halo and the focus ring write the same ring variables at equal specificity, so on an invalid
 * box that holds focus the one Tailwind emits later would win: the halo, under 3:1. The recipe's
 * ring is restated one variant deeper (`aria-invalid:focus-within:`, and its `dark:` twin, which
 * outranks the dark halo), so it is drawn whatever the order; `searchFieldCascade.test` resolves
 * it both ways.
 */
export const SEARCH_FIELD_BOX =
    'dark:bg-input/30 border-muted-foreground focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive rounded-lg border bg-transparent transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring dark:aria-invalid:focus-within:ring-ring flex h-8 w-full items-center gap-1.5 ps-[9px] pe-1 text-[13px]';

/**
 * The edge's second focus cue, `Input`'s `border-ring`. It is left off an invalid box, so the
 * invalid edge survives focus whatever order the two rules are emitted in.
 */
export const SEARCH_FIELD_BOX_FOCUS_EDGE = 'focus-within:border-ring';

/** The recipe's disabled fade; a box is no form control, so the state is a class, not `disabled:`. */
export const SEARCH_FIELD_BOX_DISABLED = 'cursor-not-allowed opacity-50';

/**
 * The input. It draws no edge of its own, and hides the browser's own cancel glyph of a search
 * input, which would stand beside the clear button.
 */
export const SEARCH_FIELD_INPUT =
    'min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed [&::-webkit-search-cancel-button]:appearance-none';

/** The leading glyph, the magnifier or the caller's own, at 15px. */
export const SEARCH_FIELD_ICON = 'text-muted-foreground inline-flex shrink-0 [&_svg]:size-[15px]';

/** The clear button: the copy field's 24px ghost button. */
export const SEARCH_FIELD_CLEAR = 'text-muted-foreground hover:text-foreground';

export const SEARCH_FIELD_CLEAR_ICON = 'size-[13px]';
