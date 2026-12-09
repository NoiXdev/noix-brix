/**
 * The JSON viewer's class strings, restated in the React family (`parity:check` holds them equal).
 * The surface is the diff view's and the log viewer's, restated here rather than imported.
 */
import type { JsonToken } from '@noix-dev/brix-core';

export const JSON_ROOT =
    'relative min-w-0 rounded-[10px] bg-(--code-surface) font-mono text-[12.5px] leading-5 text-(--code-foreground)';

export const JSON_REGION =
    'overflow-auto rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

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
