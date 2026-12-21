import type { BreakpointName, FrameInspectorSize } from '@noix-dev/brix-core';

/**
 * The inspector frame's class strings (the owner's approved design of 2026-12-22), held apart from
 * the component so that the per-breakpoint table below is one literal Tailwind can read. The
 * separator, the pane head and the panel body are the list-detail frame's (`listDetailClasses.ts`),
 * imported rather than restated. Restated, not shared, in the other package, as every family's
 * strings are.
 */

/**
 * The root: a size container that keeps its width as a flex item too (`w-full`), the clip, and
 * under a document-scrolled frame the viewport less the bar.
 */
export const INSPECTOR_ROOT =
    '@container/frame-inspector relative flex h-full w-full min-h-0 min-w-0 overflow-hidden in-data-[scroll=document]:sticky in-data-[scroll=document]:top-[var(--brix-frame-bar-height,0px)] in-data-[scroll=document]:h-[calc(100svh-var(--brix-frame-bar-height,0px))]';

/** The main region: the rest of the width, and its own scroller. */
export const INSPECTOR_MAIN = 'min-h-0 min-w-0 flex-1 overflow-auto outline-none';

/** The panel beside the main region: the width the root names, at the end edge. */
export const INSPECTOR_PANEL =
    'relative flex w-(--frame-inspector-width) min-h-0 min-w-0 shrink-0 flex-col outline-none';

/** The rule the panel draws at its start when no separator does. */
export const INSPECTOR_PANEL_RULE = 'border-s border-border';

/** The panel's title, in its head: the name of the panel's region. */
export const INSPECTOR_TITLE =
    'font-heading min-w-0 flex-1 truncate text-[15px] font-semibold text-foreground';

/** The close button in the panel's head: the dialog's, a ghost icon button in the secondary ink. */
export const INSPECTOR_CLOSE = 'text-muted-foreground shrink-0';

/** The panel drawn as a sheet: a flex column, so that its body scrolls under a still head. */
export const INSPECTOR_SHEET = 'flex flex-col';

/** The sheet's width per `size`: the panel's own, which the dialog's size steps do not name. */
export const INSPECTOR_SHEET_WIDTH: Readonly<Record<FrameInspectorSize, string>> = {
    sm: 'max-w-[320px]',
    md: 'max-w-[380px]',
    lg: 'max-w-[440px]',
};

/**
 * Per `sheetBelow`, the class that hides a part drawn only beside the main region (the panel and
 * the separator) below that width of the frame itself, until the frame has measured itself and
 * draws the panel as a sheet instead.
 */
export const INSPECTOR_WIDE: Readonly<Record<BreakpointName, string>> = {
    sm: '@max-[640px]/frame-inspector:hidden',
    md: '@max-[768px]/frame-inspector:hidden',
    lg: '@max-[1024px]/frame-inspector:hidden',
    xl: '@max-[1280px]/frame-inspector:hidden',
    '2xl': '@max-[1536px]/frame-inspector:hidden',
};
