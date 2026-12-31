/**
 * The log viewer's class strings, restated in the React family (`parity:check` holds them equal).
 * The surface is the diff view's, restated here rather than imported.
 */
import type { LogTone } from '@noix-dev/brix-core';

export const LOG_ROOT = 'min-w-0';

export const LOG_TOOLBAR = 'mb-2 flex flex-wrap items-center gap-2';

export const LOG_SEARCH = 'relative w-56 max-w-full';

export const LOG_SEARCH_ICON =
    'text-muted-foreground pointer-events-none absolute start-2.5 top-1/2 size-3.5 -translate-y-1/2';

export const LOG_SEARCH_INPUT = 'h-8 ps-8';

export const LOG_COUNT = 'text-muted-foreground min-w-16 text-xs tabular-nums';

export const LOG_SPACER = 'flex-1';

export const LOG_SURFACE =
    'relative rounded-[10px] bg-(--code-surface) font-mono text-[12.5px] leading-5 text-(--code-foreground)';

export const LOG_SCROLLER =
    'max-h-72 overflow-auto rounded-[10px] py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export const LOG_LINE =
    'grid h-5 min-w-max grid-cols-[auto_auto_minmax(0,1fr)] gap-x-3 ps-3 pe-3 whitespace-pre';

export const LOG_GUTTER = 'text-end tabular-nums text-(color:--code-foreground)/55 select-none';

export const LOG_HEADING =
    'mt-1.5 mb-0.5 flex h-7 items-center gap-2 bg-(color:--code-foreground)/8 px-3 font-bold';

export const LOG_HEADING_TIME = 'font-normal tabular-nums text-(color:--code-foreground)/55';

export const LOG_HIT =
    'rounded-[2px] bg-(color:--syntax-attribute)/20 text-(--code-foreground) shadow-[inset_0_-2px_0_var(--syntax-attribute)]';

export const LOG_HIT_CURRENT =
    'bg-(color:--syntax-attribute)/30 outline outline-1 outline-(--code-foreground)';

export const LOG_JUMP =
    'absolute start-1/2 bottom-3 inline-flex h-7 -translate-x-1/2 rtl:translate-x-1/2 items-center gap-1.5 rounded-full bg-(--code-foreground) px-3 font-sans text-xs font-semibold text-(--code-surface) shadow-[0_4px_14px_color-mix(in_oklab,var(--code-surface)_70%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-2 focus-visible:ring-offset-(--code-surface)';

export const LOG_JUMP_ICON = 'size-3.5';

export const LOG_SR_ONLY = 'sr-only';

export const LOG_BOLD = 'font-bold';

export const LOG_UNDERLINE = 'underline';

/** A line's ink by its tone: syntax roles on the code surface (owner decision O1). */
export const LOG_TONES: Record<LogTone, string> = {
    info: 'text-(--syntax-tag)',
    success: 'text-(--syntax-string)',
    warning: 'text-(--syntax-attribute)',
    danger: 'text-(--syntax-invalid)',
    muted: 'text-(--syntax-comment)',
};

/** An ANSI segment's role as a utility. */
export const LOG_ROLES: Record<string, string> = {
    '--syntax-tag': 'text-(--syntax-tag)',
    '--syntax-attribute': 'text-(--syntax-attribute)',
    '--syntax-string': 'text-(--syntax-string)',
    '--syntax-keyword': 'text-(--syntax-keyword)',
    '--syntax-number': 'text-(--syntax-number)',
    '--syntax-comment': 'text-(--syntax-comment)',
    '--syntax-meta': 'text-(--syntax-meta)',
    '--syntax-invalid': 'text-(--syntax-invalid)',
};
