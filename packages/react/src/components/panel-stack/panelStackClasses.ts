import { cn } from '../../lib/cn';

// The class strings of the panel stack, the same in both packages.

/** The row at the foot of the window: the menu, the bars, the panels. A press beside them goes through. */
export const PANEL_STACK = [
    'pointer-events-none fixed z-40 flex items-end justify-end gap-3 print:hidden',
    'start-[calc(1rem+var(--brix-panel-stack-start,0px))] end-4',
    'bottom-[calc(1rem+var(--brix-panel-stack-bottom,0px)+env(safe-area-inset-bottom))]',
].join(' ');

/** What a panel, a bar and the menu's button share: the popover's ground, edge and shadow. */
const SURFACE =
    'border-border bg-popover text-popover-foreground pointer-events-auto rounded-[var(--radius)] border shadow-[0_12px_32px_color-mix(in_oklab,var(--foreground)_16%,transparent)]';

const FOCUS =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A control that takes the quiet ground under the pointer. */
const HOVER = 'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50';

/**
 * A panel in the row: 380 by 480 unless the page sets other lengths, never higher or wider than the
 * window leaves. One that is as wide as that leaves the "+N" button and the gap beside it.
 */
export const PANEL_STACK_PANEL = cn(
    SURFACE,
    FOCUS,
    'flex h-[var(--brix-panel-stack-panel-height,480px)] max-h-[calc(100dvh-2rem-var(--brix-panel-stack-bottom,0px)-env(safe-area-inset-bottom))] w-[var(--brix-panel-stack-panel-width,380px)] max-w-full flex-none flex-col',
    '[[data-slot=panel-stack-more]~&]:max-w-[calc(100%-var(--brix-panel-stack-more,56px)-0.75rem)]',
);

/** Where a panel's content stands while it is in the row. */
export const PANEL_STACK_SLOT = 'flex min-h-0 flex-1 flex-col';

/** The element that holds a panel's header and content, and moves as one. */
export const PANEL_STACK_CONTENT = 'flex min-h-0 flex-1 flex-col';

/** A panel's header line. */
export const PANEL_STACK_HEAD =
    'border-border flex flex-none items-center gap-0.5 border-b py-[7px] ps-3.5 pe-2';

/** The title in the header. */
export const PANEL_STACK_TITLE = 'me-2 min-w-0 flex-1 truncate text-sm font-semibold';

/** The ink of the header's and a bar's buttons at rest. */
export const PANEL_STACK_CONTROL = 'text-muted-foreground';

/** Below the header: the caller's content, which scrolls when it is higher. */
export const PANEL_STACK_BODY = 'flex min-h-0 flex-1 flex-col overflow-y-auto';

/** A bar: 200px wide, down to 140px where the panels leave less. */
export const PANEL_STACK_BAR = cn(
    SURFACE,
    'flex h-10 w-[200px] min-w-[var(--brix-panel-stack-bar-min,140px)] items-center p-1',
);

/** A bar's name, the button that opens the panel. */
export const PANEL_STACK_BAR_NAME = cn(
    FOCUS,
    HOVER,
    'h-[30px] min-w-0 flex-1 cursor-pointer truncate rounded-md px-2 text-start text-[13px] font-semibold',
);

/** A bar's name that the caller draws: a 13px line and an 11px one fill its height exactly. */
export const PANEL_STACK_BAR_DRAWN = 'leading-tight';

/** The button of the menu that holds the bars without room. */
export const PANEL_STACK_MORE = cn(
    SURFACE,
    FOCUS,
    HOVER,
    'aria-expanded:bg-muted aria-expanded:text-foreground dark:aria-expanded:bg-muted/50',
    'h-10 w-[var(--brix-panel-stack-more,56px)] flex-none cursor-pointer text-[13px] font-semibold tabular-nums',
);

/** The menu, and a title in it. */
export const PANEL_STACK_MENU = 'min-w-64';
export const PANEL_STACK_MENU_TITLE = 'max-w-80 truncate';

/**
 * The dialog of an enlarged panel: 560px high unless the page sets another length, never more than
 * 90% of the window; the whole screen on a phone.
 */
export const PANEL_STACK_DIALOG =
    'flex flex-col max-sm:pb-[env(safe-area-inset-bottom)] sm:h-[min(var(--brix-panel-stack-enlarged-height,560px),90vh)]';
