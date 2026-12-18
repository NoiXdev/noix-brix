/**
 * The parts of a `NumericKeypad`, from the approved stage 12 page. The React package holds the
 * same strings in its own `numericKeypadClasses.ts`, and `pnpm parity:check` fails on a
 * difference.
 *
 * A key is the button recipe (`buttonVariants`, `outline` for a digit and backspace, `default` for
 * OK) under a slot of the family's own, `numeric-keypad-key`, so the button's 48px touch rule does
 * not reach it and the pad's own 72px rule does (`control-size.css`). These strings are what the
 * pad adds to the recipe.
 */

/**
 * The group: three columns of at least 64px with a 12px gap, as wide as its keys (216px) until a
 * caller's class (`w-80`, `w-full`) gives it more, which the keys then share.
 */
export const NUMERIC_KEYPAD = 'grid w-fit grid-cols-[repeat(3,minmax(4rem,1fr))] gap-3';

/** A key: 64px high and at least 64px wide, a 24px tabular digit, no text selection on a tap. */
export const NUMERIC_KEYPAD_KEY =
    'h-16 min-w-16 px-0 text-2xl font-semibold tabular-nums select-none touch-manipulation';

/**
 * A pressed key (`data-pressed`), the press feedback a finger cannot hide: the key inverts to a
 * `--foreground` fill and edge with `--background` ink, and settles 2% smaller where motion is
 * allowed. The fill, the edge and the ink are restated under `dark:`, `hover:` and `dark:hover:`
 * because the outline variant's dark fill and edge, its hover fill and ink, and its dark hover fill
 * are rules of equal or higher specificity on the same element; restated one variant deeper, the
 * pressed look wins in both modes and under the pointer, whatever order Tailwind emits them in
 * (`numericKeypadCascade.test.tsx`).
 */
export const NUMERIC_KEYPAD_PRESSED =
    'data-pressed:border-foreground data-pressed:bg-foreground data-pressed:text-background dark:data-pressed:border-foreground dark:data-pressed:bg-foreground hover:data-pressed:bg-foreground hover:data-pressed:text-background dark:hover:data-pressed:bg-foreground motion-safe:data-pressed:scale-[0.98]';

/** The OK key's word, at 18px. */
export const NUMERIC_KEYPAD_SUBMIT = 'text-lg';

/** The backspace glyph, 26px. */
export const NUMERIC_KEYPAD_GLYPH = 'size-[26px]';

/** The busy OK key's spinner, 18px, before its word. */
export const NUMERIC_KEYPAD_SPINNER = 'size-[18px]';

/** The cell a caller's control fills in OK's place: a key's size, its child stretched over it. */
export const NUMERIC_KEYPAD_ACTION = 'grid h-16 min-w-16 *:h-full *:w-full';

/** The polite live region that counts the digits: read, never seen. */
export const NUMERIC_KEYPAD_STATUS = 'sr-only';
