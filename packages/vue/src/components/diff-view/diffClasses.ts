/**
 * The class strings of the diff view. The Vue and React packages each restate them
 * (`pnpm parity:check` holds the two equal).
 *
 * Everything inside the surface is drawn on the code surface, which stays dark in both modes:
 * changed lines keep the code ink on a 10% wash of `--destructive` or `--success` (gated pairs
 * over `--code-surface`), the marker is in the code ink, and the hunk band and the fold rows are an
 * 8% band of the code ink. The state roles are never an ink here: tuned for a light page, they
 * read under 4.5 against the surface in every light mode.
 */

/** The root: the toolbar, the warning, the surface and the limit line, stacked. */
export const DIFF_ROOT = 'min-w-0';

/** The toolbar above the surface, on the page. */
export const DIFF_TOOLBAR = 'mb-2 flex flex-wrap items-center gap-2';

/** The counts beside the layout switch, and the line under a cut diff. */
export const DIFF_COUNTS = 'text-xs tabular-nums text-muted-foreground';

/** The warning above a diff past its hard cap. */
export const DIFF_CALLOUT = 'mb-2';

/** The code surface. */
export const DIFF_SURFACE =
    'relative rounded-[10px] bg-(--code-surface) font-mono text-[12.5px] leading-5 text-(--code-foreground)';

/**
 * The scrolling region, a tab stop with the recipe's own ring: that ring sits on the page.
 * `relative`, so the hidden words after its markers (`sr-only`, which is absolutely positioned) are
 * clipped and scrolled with it rather than widening the page from the split layout's far side.
 */
export const DIFF_REGION =
    'relative overflow-auto rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** Holds the rows at the widest row's width, so every wash runs the whole scroll width. */
export const DIFF_BODY = 'w-max min-w-full';

/** A unified line: the old and new numbers, the marker, the text. */
export const DIFF_LINE_UNIFIED =
    'grid min-w-max grid-cols-[4.4ch_4.4ch_2.2ch_minmax(0,1fr)] pe-3 whitespace-pre';

/** A unified line with no gutters. */
export const DIFF_LINE_UNIFIED_BARE =
    'grid min-w-max grid-cols-[2.2ch_minmax(0,1fr)] ps-1 pe-3 whitespace-pre';

/** One side of a split line: its number, the marker, the text. */
export const DIFF_LINE_SPLIT =
    'grid min-w-max grid-cols-[4.4ch_2.2ch_minmax(0,1fr)] pe-3 whitespace-pre';

/** One side of a split line with no gutter. */
export const DIFF_LINE_SPLIT_BARE =
    'grid min-w-max grid-cols-[2.2ch_minmax(0,1fr)] ps-1 pe-3 whitespace-pre';

/** A split row: the old side and the new side, two equal halves of the body. */
export const DIFF_SPLIT_ROW = 'grid grid-cols-2';

/** The new side's edge, between the two panes. */
export const DIFF_SPLIT_EDGE =
    'shadow-[inset_1px_0_0_color-mix(in_oklab,var(--code-foreground)_14%,transparent)]';

/** A removed line's wash, under the code ink. */
export const DIFF_REMOVED = 'bg-(color:--destructive)/10';

/** An added line's wash, under the code ink. */
export const DIFF_ADDED = 'bg-(color:--success)/10';

/** A gutter: the editor's line numbers, 55% of the code ink, hidden from assistive technology. */
export const DIFF_GUTTER =
    'ps-2 pe-1.5 text-end tabular-nums text-(color:--code-foreground)/55 select-none';

/** The marker, in the code ink: part of the text a reader hears, never selected with it. */
export const DIFF_MARKER = 'text-center select-none';

/** Visually hidden, still read: the word after a marker, and the status line. */
export const DIFF_SR_ONLY = 'sr-only';

/** A note line such as `\ No newline at end of file`. */
export const DIFF_META = 'text-(--syntax-comment)';

/** A hunk's header on the 8% band of the code ink. */
export const DIFF_HUNK = 'block bg-(color:--code-foreground)/8 px-3 text-(--syntax-meta)';

/**
 * A folded run, full width on the same band. The surface scrolls, so its focus ring is inset and
 * in the code ink: `--ring` reads under 3:1 against the surface in two light themes.
 */
export const DIFF_FOLD =
    'flex h-6 w-full items-center gap-2 bg-(color:--code-foreground)/8 px-3 text-start text-(--code-foreground) hover:bg-(color:--code-foreground)/14 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(color:--code-foreground)';

/** The fold row's caret. */
export const DIFF_FOLD_CARET = 'size-[13px] shrink-0';

/** The empty side of a split row opposite an unmatched line: nothing is read on it. */
export const DIFF_FILLER = 'bg-(color:--code-foreground)/4';

/** The one line a diff with no changes draws. */
export const DIFF_EMPTY = 'px-3 text-(--syntax-comment)';

/** The line under a diff cut at its limit, with the Show all button. */
export const DIFF_LIMIT = 'mt-2 flex flex-wrap items-center gap-3';
