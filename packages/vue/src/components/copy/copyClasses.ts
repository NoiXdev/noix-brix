/**
 * The class strings of the copy family. The Vue and React packages each restate them
 * (`pnpm parity:check` holds the two equal).
 */

/**
 * A copy button on the code surface: the ink and the hover wash are the code ink, and so is the
 * focus ring, with a gap of the code surface. `--ring` reads 1.74 to 1.92 against that surface in
 * two light themes, because the surface stays dark in both modes. `hover:text-` and the `dark:`
 * wash restate what the ghost variant sets, so neither a dark hover wash of `--muted` nor a hover
 * ink of `--foreground` reaches a dark ground.
 */
export const COPY_SURFACE_CODE =
    'text-(--code-foreground) hover:text-(--code-foreground) hover:bg-(color:--code-foreground)/14 dark:hover:bg-(color:--code-foreground)/14 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface)';

/** The tick in `--success`; on the code surface it keeps the code ink. */
export const COPY_TICK = 'text-success';

/** Visually hidden, still read: the live region and the part of a name that never changes. */
export const COPY_SR_ONLY = 'sr-only';

/** The field's box: a read-only ground that is not an input's edge, nothing can be typed in it. */
export const COPY_FIELD_BOX =
    'flex h-9 items-center gap-0.5 rounded-lg border border-border bg-muted/40 ps-2.5 pe-1';

/**
 * The box of a field whose value wraps: at least as high as the one-line box, and it grows with the
 * value. Its items sit at the top, so the buttons stay at the top end. Its 3px of block padding
 * and the 1px edge put a 28px button where the one-line box centres it (36 - 2 - 28 = 6, halved).
 */
export const COPY_FIELD_BOX_WRAP =
    'flex min-h-9 items-start gap-0.5 rounded-lg border border-border bg-muted/40 py-0.75 ps-2.5 pe-1';

/** The box inside a shown-once frame: the frame draws the edge and the strip above is its ground. */
export const COPY_FIELD_BOX_ONCE = 'rounded-none border-0 bg-transparent';

/**
 * The wrapping box inside a shown-once frame: it has no edge, so 4px of block padding puts the
 * buttons where the one-line box centres them (36 - 28 = 8, halved).
 */
export const COPY_FIELD_BOX_ONCE_WRAP = 'py-1';

/** The value, a `code` element: one line, an ellipsis, monospace. */
export const COPY_FIELD_VALUE = 'min-w-0 flex-1 truncate font-mono text-[12.5px] text-foreground';

/**
 * A value that wraps: as many lines as it needs, broken anywhere a run without spaces would
 * overflow. Its block padding centres its first line on the 28px buttons beside it, whatever its
 * line height, so a one-line value sits where the one-line box centres it.
 */
export const COPY_FIELD_VALUE_WRAP =
    'min-w-0 flex-1 py-[calc((--spacing(7)-1lh)/2)] font-mono text-[12.5px] whitespace-normal [overflow-wrap:anywhere] text-foreground';

/** The buttons in the box. */
export const COPY_FIELD_BUTTON = 'text-muted-foreground hover:text-foreground';

/** The shown-once frame. It has no `overflow-hidden`: that would clip the buttons' focus rings. */
export const COPY_FIELD_ONCE = 'rounded-[10px] border border-warning/40';

/** The strip joined to the top of the box. */
export const COPY_FIELD_STRIP =
    'flex items-start gap-2 rounded-t-[9px] bg-warning/10 px-2.5 py-2 text-[12.5px] text-warning-on-wash';

/** The strip's glyph. */
export const COPY_FIELD_STRIP_ICON = 'mt-px shrink-0';

/** The line under a field or a snippet that tells which keys to press. */
export const COPY_HINT = 'mt-1.5 flex items-center gap-1.5 text-[12.5px] text-muted-foreground';

/** The snippet's root: the button is placed against it. */
export const CODE_SNIPPET = 'relative max-w-full';

/** The snippet's scrolling code, with the recipe's own ring: that ring sits on the page. */
export const CODE_SNIPPET_CODE =
    'overflow-auto rounded-[10px] bg-(--code-surface) py-3 ps-3.5 pe-12 font-mono text-[12.5px] leading-[1.6] whitespace-pre text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The snippet's button, outside the scroller so it never scrolls away or clips. */
export const CODE_SNIPPET_BUTTON = 'absolute top-1.5 end-1.5';
