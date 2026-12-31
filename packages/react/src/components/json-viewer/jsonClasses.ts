/**
 * The JSON viewer's class strings, restated in the React family (`parity:check` holds them equal).
 * The surface is the diff view's and the log viewer's, restated here rather than imported.
 */
import type { JsonToken } from '@noix-dev/brix-core';

export const JSON_ROOT =
    'relative min-w-0 rounded-[10px] bg-(--code-surface) font-mono text-[12.5px] leading-5 text-(--code-foreground)';

/**
 * The scrolling region. `relative`, so the copy buttons' hidden status lines (`sr-only`, which is
 * absolutely positioned) are clipped and scrolled with it: against the root they sat past its edge
 * and widened the page on a phone. Nothing else in it is positioned.
 */
export const JSON_REGION =
    'relative overflow-auto rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export const JSON_BODY = 'w-max min-w-full';

export const JSON_LINE =
    'group grid min-w-max grid-cols-[var(--json-gutter,4.2ch)_20px_minmax(0,1fr)_auto] pe-2 whitespace-pre';

export const JSON_GUTTER =
    'pe-2 text-end tabular-nums text-(color:--code-foreground)/55 select-none';

export const JSON_FOLD =
    'grid size-5 place-items-center rounded-[5px] text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-(color:--code-foreground)';

export const JSON_CARET = 'size-[13px] motion-safe:transition-transform';

export const JSON_CARET_CLOSED = '-rotate-90';

export const JSON_COUNT = 'text-(--syntax-comment) italic';

export const JSON_MASKED = 'inline-flex items-center gap-1 text-(--syntax-attribute) italic';

export const JSON_MASKED_ICON = 'size-3';

/**
 * A line's copy buttons: hidden by paint only, never by `visibility` or `display`, so that they stay
 * in the Tab order and the accessibility tree on every line; shown on hover, while focus is within
 * the line, and always on a coarse pointer, where there is no hover.
 */
export const JSON_ACTIONS =
    'ms-4 inline-flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 pointer-coarse:opacity-100';

/** A copy button's consumer class: the inset ring on the surface (tailwind-merge drops the gap). */
export const JSON_COPY = 'focus-visible:ring-inset focus-visible:ring-offset-0';

/** A token's ink by its kind: the code editor's mapping; punctuation keeps the code ink. */
export const JSON_TOKENS: Record<JsonToken['kind'], string | undefined> = {
    key: 'text-(--syntax-keyword)',
    string: 'text-(--syntax-string)',
    number: 'text-(--syntax-number)',
    punct: undefined,
    count: undefined,
    masked: undefined,
    circular: 'text-(--syntax-comment) italic',
    deep: 'text-(--syntax-comment) italic',
};

/*
 * The toolbar (`foldAll`, `searchable`, `filterable`), drawn on the code surface above the region.
 * Every ink here is a measured entry on that surface: the code ink (a pair), the 55% code ink (the
 * gutter's text entry, 4.5:1), the code ink on a 10% wash of itself (the Tab hint's pair) and
 * `--syntax-invalid` (a syntax entry, 4.5:1). Its controls are outside the region's clip, so they
 * take the code surface's outset ring, the log viewer's Jump to latest recipe.
 */

/** The root and the region, only while the toolbar is drawn: the region takes the height left. */
export const JSON_ROOT_TOOLBAR = 'flex flex-col';

export const JSON_REGION_FILL = 'min-h-0 flex-1';

export const JSON_TOOLBAR =
    'flex flex-wrap items-center gap-2 px-2.5 pt-2.5 pb-1 font-sans text-xs';

export const JSON_MODES =
    'inline-flex rounded-[6px] border border-(color:--code-foreground)/55 p-px';

export const JSON_MODE =
    'rounded-[5px] px-2 py-0.5 text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-2 focus-visible:ring-offset-(--code-surface)';

export const JSON_MODE_ON = 'bg-(color:--code-foreground)/10 text-(--code-foreground)';

export const JSON_FIELD = 'relative min-w-40 flex-1';

export const JSON_FIELD_ICON =
    'pointer-events-none absolute start-2 top-1/2 size-3.5 -translate-y-1/2 text-(color:--code-foreground)/55';

export const JSON_INPUT =
    'h-7 w-full rounded-[6px] border border-(color:--code-foreground)/55 bg-transparent ps-7 pe-2 text-(--code-foreground) placeholder:text-(color:--code-foreground)/55 outline-none focus-visible:ring-2 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-2 focus-visible:ring-offset-(--code-surface) aria-invalid:border-(--syntax-invalid)';

/** The filter's expression is code: it is written in the surface's monospace. */
export const JSON_INPUT_CODE = 'font-mono';

export const JSON_SUMMARY = 'min-w-16 tabular-nums text-(color:--code-foreground)/55';

export const JSON_TOOL =
    'grid size-7 place-items-center rounded-[6px] text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-2 focus-visible:ring-offset-(--code-surface) disabled:pointer-events-none disabled:opacity-50';

export const JSON_TOOL_TEXT =
    'h-7 rounded-[6px] px-2 text-(color:--code-foreground)/55 hover:text-(--code-foreground) outline-none focus-visible:ring-2 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-2 focus-visible:ring-offset-(--code-surface)';

export const JSON_TOOL_ICON = 'size-4';

/** The filter's error line: the code surface's own error ink, a gated syntax role. */
export const JSON_FILTER_ERROR = 'px-2.5 pt-1 font-sans text-xs text-(--syntax-invalid)';

export const JSON_NOTICE = 'px-2.5 pt-1 font-sans text-xs text-(color:--code-foreground)/55';

/** A search hit: the log viewer's, restated. A hit draws the code ink, never a tone. */
export const JSON_HIT =
    'rounded-[2px] bg-(color:--syntax-attribute)/20 text-(--code-foreground) shadow-[inset_0_-2px_0_var(--syntax-attribute)]';

export const JSON_HIT_CURRENT =
    'bg-(color:--syntax-attribute)/30 outline outline-1 outline-(--code-foreground)';

export const JSON_SR_ONLY = 'sr-only';
