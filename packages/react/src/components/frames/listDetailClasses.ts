import type { BreakpointName } from '@noix-dev/brix-core';

/**
 * The list-detail frame's class strings (stage 10's approved page), held apart from the component
 * so that the per-breakpoint table below is one literal Tailwind can read. Restated, not shared,
 * in the other package, as every family's strings are.
 */

/**
 * The root: a size container that keeps its width as a flex item too (`w-full`), the clip, and
 * under a document-scrolled frame the viewport less the bar.
 */
export const LIST_DETAIL_ROOT =
    '@container/frame-list-detail relative flex h-full w-full min-h-0 min-w-0 overflow-hidden in-data-[scroll=document]:sticky in-data-[scroll=document]:top-[var(--brix-frame-bar-height,0px)] in-data-[scroll=document]:h-[calc(100svh-var(--brix-frame-bar-height,0px))]';

/** The list pane: the width the root names, and the rule to the detail unless a separator draws it. */
export const LIST_PANE =
    'relative flex w-(--frame-list-width) min-h-0 min-w-0 shrink-0 flex-col outline-none';

/** The rule the list pane draws when no separator does. */
export const LIST_PANE_RULE = 'border-e border-border';

/** The detail pane: the rest of the width. */
export const DETAIL_PANE = 'flex min-h-0 min-w-0 flex-1 flex-col outline-none';

/** A pane's head: it does not scroll, so it needs no `sticky`. */
export const PANE_HEAD =
    'flex min-h-12 shrink-0 items-center gap-2 border-b border-border px-4 py-2';

/** The detail's head while an item is open: the back control above the caller's row. */
export const DETAIL_HEAD =
    'flex min-h-12 shrink-0 flex-col justify-center gap-1 border-b border-border px-4 py-2';

/** The caller's row in the detail's head. */
export const DETAIL_HEAD_ROW = 'flex min-w-0 items-center gap-2';

/** The list's body: the pane's only scroller, with no padding, so a row's ring is inset. */
export const LIST_BODY = 'min-h-0 flex-1 overflow-y-auto';

/** The detail's body: the pane's only scroller, padded past the 4px an outset ring needs. */
export const DETAIL_BODY = 'min-h-0 flex-1 overflow-y-auto px-5 py-4';

/** The detail's body while nothing is open: the empty state in its middle. */
export const DETAIL_BODY_EMPTY = 'grid min-h-0 flex-1 place-items-center overflow-y-auto';

/** A pane's foot: no fill of its own. */
export const PANE_FOOT = 'shrink-0 border-t border-border px-3 py-2.5';

/** The separator: the 1px rule, a 9px reach, the grip's focus ring, and the hover and drag rule. */
export const SEPARATOR =
    'group/separator relative z-10 w-px shrink-0 cursor-col-resize touch-none bg-border outline-none before:absolute before:inset-y-0 before:-inset-x-1 hover:bg-ring hover:ring-1 hover:ring-ring data-[dragging]:bg-ring data-[dragging]:ring-1 data-[dragging]:ring-ring';

/** The grip: a 4 by 28px pill at rest, the one thing that carries the focus ring. */
export const SEPARATOR_GRIP =
    'pointer-events-none absolute top-1/2 left-1/2 h-7 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground group-hover/separator:bg-ring group-focus-visible/separator:ring-2 group-focus-visible/separator:ring-ring group-focus-visible/separator:ring-offset-2 group-focus-visible/separator:ring-offset-background group-data-[dragging]/separator:bg-ring';

/** The back control: `PageHeader`'s back link, drawn only while the frame is stacked. */
export const BACK =
    'text-muted-foreground hover:text-foreground items-center gap-1 self-start rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The back control's caret. */
export const BACK_CARET = 'size-3.5';

/** The skip link: visually hidden until it takes keyboard focus. */
export const SKIP =
    'sr-only rounded-lg bg-background px-2.5 py-1.5 text-[12.5px] font-semibold text-primary-on-wash underline underline-offset-3 outline-none focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * Per `stackBelow`, the classes that stack the frame below that width of the frame itself:
 * `hidden`, the pane a stacked frame does not show (mounted, invisible, out of the flow);
 * `alone`, the list taking the whole column; `wide`, a part drawn only side by side (the
 * separator, the skip link); `stacked`, a part drawn only stacked (the back control).
 */
export const STACK: Readonly<
    Record<BreakpointName, { hidden: string; alone: string; wide: string; stacked: string }>
> = {
    sm: {
        hidden: '@max-[640px]/frame-list-detail:invisible @max-[640px]/frame-list-detail:absolute @max-[640px]/frame-list-detail:inset-0 @max-[640px]/frame-list-detail:w-full',
        alone: '@max-[640px]/frame-list-detail:w-full @max-[640px]/frame-list-detail:border-e-0',
        wide: '@max-[640px]/frame-list-detail:hidden',
        stacked: 'hidden @max-[640px]/frame-list-detail:inline-flex',
    },
    md: {
        hidden: '@max-[768px]/frame-list-detail:invisible @max-[768px]/frame-list-detail:absolute @max-[768px]/frame-list-detail:inset-0 @max-[768px]/frame-list-detail:w-full',
        alone: '@max-[768px]/frame-list-detail:w-full @max-[768px]/frame-list-detail:border-e-0',
        wide: '@max-[768px]/frame-list-detail:hidden',
        stacked: 'hidden @max-[768px]/frame-list-detail:inline-flex',
    },
    lg: {
        hidden: '@max-[1024px]/frame-list-detail:invisible @max-[1024px]/frame-list-detail:absolute @max-[1024px]/frame-list-detail:inset-0 @max-[1024px]/frame-list-detail:w-full',
        alone: '@max-[1024px]/frame-list-detail:w-full @max-[1024px]/frame-list-detail:border-e-0',
        wide: '@max-[1024px]/frame-list-detail:hidden',
        stacked: 'hidden @max-[1024px]/frame-list-detail:inline-flex',
    },
    xl: {
        hidden: '@max-[1280px]/frame-list-detail:invisible @max-[1280px]/frame-list-detail:absolute @max-[1280px]/frame-list-detail:inset-0 @max-[1280px]/frame-list-detail:w-full',
        alone: '@max-[1280px]/frame-list-detail:w-full @max-[1280px]/frame-list-detail:border-e-0',
        wide: '@max-[1280px]/frame-list-detail:hidden',
        stacked: 'hidden @max-[1280px]/frame-list-detail:inline-flex',
    },
    '2xl': {
        hidden: '@max-[1536px]/frame-list-detail:invisible @max-[1536px]/frame-list-detail:absolute @max-[1536px]/frame-list-detail:inset-0 @max-[1536px]/frame-list-detail:w-full',
        alone: '@max-[1536px]/frame-list-detail:w-full @max-[1536px]/frame-list-detail:border-e-0',
        wide: '@max-[1536px]/frame-list-detail:hidden',
        stacked: 'hidden @max-[1536px]/frame-list-detail:inline-flex',
    },
};
