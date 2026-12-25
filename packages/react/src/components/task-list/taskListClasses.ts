/**
 * The task list's and the tray's strings, from the approved page's `.tl-*` and `.tk-*` rules. The
 * notification list's mark-all button and row action are restated here, not imported: they are
 * module-local constants of that component.
 */

/** The list's root: a focus target of last resort, so it draws no outline. */
export const TASK_LIST = 'text-sm outline-none';
/** The head: the title and its count, then the list's actions. */
export const TASK_LIST_HEAD = 'border-border flex items-center justify-between gap-2 border-b p-2';
export const TASK_LIST_TITLE = 'ps-1 text-[13px] font-semibold';
export const TASK_LIST_COUNT = 'text-muted-foreground ms-1.5 font-normal tabular-nums';
export const TASK_LIST_HEAD_ACTIONS = 'flex flex-wrap justify-end gap-1';
/** The notification list's mark-all button (READ_ALL_CLASS), restated. */
export const TASK_LIST_HEAD_ACTION =
    'text-primary hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset';
/** The status line while the list holds tasks: heard, not seen. */
export const TASK_LIST_STATUS = 'sr-only';
/** The status line of an empty list: the empty label, shown. */
export const TASK_LIST_STATUS_SHOWN = 'text-muted-foreground px-3 py-5 text-center text-sm';
/** The grouped list's own scroller: 26rem, its sticky headings kept clear of a focused row. */
export const TASK_LIST_SCROLL = 'max-h-[26rem] scroll-pt-8 overflow-y-auto';
export const TASK_LIST_LIST = 'm-0 list-none p-0';
export const TASK_LIST_GROUP_HEADING =
    'bg-popover text-muted-foreground block truncate px-3 pt-2 pb-1 text-xs font-semibold';
/** ADR 0018's within-component layer: the bars' tracks are `relative` and would paint over it. */
export const TASK_LIST_GROUP_HEADING_STICKY = 'border-border sticky top-0 z-10 border-b';
/** Keeps the group's name and count apart when the heading names its list. */
export const TASK_LIST_GROUP_SEPARATOR = 'sr-only';
export const TASK_LIST_GROUP_COUNT = 'ms-1.5 font-normal tabular-nums';
export const TASK_LIST_GROUP_MORE =
    'text-primary hover:bg-accent focus-visible:ring-ring border-border block w-full border-b px-3 py-2 text-start text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset';
export const TASK_LIST_ITEM =
    'border-border flex items-start gap-2.5 border-b pt-2.25 pe-1.5 pb-2.5 ps-3 last:border-b-0';
export const TASK_LIST_ICON = 'text-muted-foreground mt-0.5 inline-flex size-4 shrink-0';
export const TASK_LIST_MAIN = 'min-w-0 flex-1';
export const TASK_LIST_NAME = 'block truncate font-medium';
export const TASK_LIST_READOUT = 'text-muted-foreground mt-0.5 mb-1.5 block text-xs tabular-nums';
export const TASK_LIST_PART = 'whitespace-nowrap';
export const TASK_LIST_STATE = 'text-foreground font-semibold';
export const TASK_LIST_STATE_FAILED = 'text-destructive';
export const TASK_LIST_ERROR = 'text-destructive mt-1.25 text-[12.5px]';
export const TASK_LIST_ACTIONS = 'flex shrink-0 gap-0.5 self-center';
/** The notification list's row action (ink, hover, inset ring) on the page's 32px square. */
export const TASK_LIST_ACTION =
    'text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring inline-grid size-8 place-items-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset';
export const TASK_LIST_GLYPH = 'size-3.5';

/** The tray's trigger: a ghost button with the recipe's outset ring. */
export const TASK_TRAY_TRIGGER =
    'text-foreground hover:bg-accent aria-expanded:bg-accent focus-visible:ring-ring inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-[13px] font-medium tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background';
export const TASK_TRAY_GLYPH = 'text-muted-foreground size-3.5 shrink-0';
export const TASK_TRAY_BAR = 'w-12';
/**
 * BADGE_SHAPE on a solid --destructive under --destructive-foreground, which reads as --background
 * where a theme leaves it unbound: the navigation's urgent count.
 */
export const TASK_TRAY_FAILED =
    'inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[10.5px] font-bold whitespace-nowrap bg-destructive text-destructive-foreground';
/** The panel: the notification list's panel shape, phone width and available-height cap. */
export const TASK_TRAY_PANEL =
    'w-96 p-0 max-sm:w-[calc(100vw-16px)] max-sm:max-h-(--reka-popover-content-available-height)';
/** The tray's own status line, outside the panel: heard, not seen. */
export const TASK_TRAY_STATUS = 'sr-only';
