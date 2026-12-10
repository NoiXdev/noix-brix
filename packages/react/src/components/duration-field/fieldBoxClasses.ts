/**
 * The field box: a wrapper drawing `Input`'s edge, ground, ring and invalid edge around an inner
 * input and an adornment. The ring and the ring-coloured edge are `focus-within:`, the disabled
 * fade and fill `has-[input:disabled]:`, and the invalid edge reads the box's own `aria-invalid`,
 * which the field sets beside the input's. With focus inside an invalid box the recipe's focus
 * ring is restated one variant deeper, so it outranks the halo in both modes whatever the order
 * Tailwind emits them in, and the full-strength destructive edge stays. Restated, not imported, in each family that draws it;
 * the other component package holds the same strings, and `pnpm parity:check` fails on a
 * difference.
 */
export const FIELD_BOX =
    'dark:bg-input/30 border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive aria-invalid:focus-within:border-destructive aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring dark:aria-invalid:focus-within:ring-ring has-[input:disabled]:bg-input/50 dark:has-[input:disabled]:bg-input/80 flex h-8 w-full min-w-0 items-center gap-1.5 rounded-lg border bg-transparent px-2.5 text-base tabular-nums transition-colors focus-within:ring-2 focus-within:ring-offset-2 aria-invalid:ring-3 md:text-sm has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50';

/** The input inside the box: no edge of its own, the text at the end, in tabular figures. */
export const FIELD_BOX_INPUT =
    'min-w-0 flex-1 bg-transparent text-end outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed';

/** The unit or the currency mark beside the text, hidden from assistive technology. */
export const FIELD_ADORNMENT = 'shrink-0 text-muted-foreground';

/** A line under the box that says what the field did (a rounding). */
export const FIELD_STATUS = 'text-muted-foreground text-xs';
