/**
 * The message list's strings, from stage 11's approved page (`.lb`, `.mr`, `.lh`, `.end`, `.skr`).
 * The table row's rule and wash, the data table's chosen-row wash, the checkbox's box, the
 * notification list's unread dot and the filter bar's head row are restated here, not imported.
 * The React package restates every string byte for byte.
 */

/** The root: the container the narrow rules query, its own page ground. */
export const MESSAGE_LIST =
    '@container/message-list flex min-h-0 flex-col bg-background text-foreground';
/** The head and the selection bar that replaces it: the filter bar's row, 48px at least. */
export const MESSAGE_LIST_HEAD =
    'flex min-h-12 flex-wrap items-center gap-2 border-b py-2.5 ps-2 pe-3 text-[13px]';
/** The head's box, kept apart from the swap so it holds its focus while the bar comes and goes. */
export const MESSAGE_LIST_HEAD_LEAD = 'flex items-center gap-1.5 ps-3.5';
/** The bar's own wrapper: no box of its own, its parts laid out in the head's row. */
export const MESSAGE_LIST_SELECTION = 'contents';
/** The bar's actions and the clear button, at the end of the row. */
export const MESSAGE_LIST_HEAD_ACTIONS = 'ms-auto flex items-center gap-2';
/** The bar's count ("3 selected"), its number bold. */
export const MESSAGE_LIST_COUNT = 'text-foreground';
export const MESSAGE_LIST_COUNT_NUMBER = 'font-semibold tabular-nums';
/** The caller's note under the bar, lined up with the rows' senders. */
export const MESSAGE_LIST_NOTE = 'basis-full ps-10 text-[12.5px] text-muted-foreground';
/** The scroller: the rows and the end. */
export const MESSAGE_LIST_BODY = 'relative min-h-0 flex-1 overflow-y-auto';
/** The listbox: the one tab stop, whose focus the active row shows. */
export const MESSAGE_LIST_BOX = 'group/message-listbox outline-none';
/** The listbox's own inset ring, while it holds keyboard focus and no row is active to show it. */
export const MESSAGE_LIST_BOX_FOCUS =
    'focus-visible:not-has-data-active:ring-2 focus-visible:not-has-data-active:ring-inset focus-visible:not-has-data-active:ring-ring';
/** A row: the table row's rule, never the browser's text selection. */
export const MESSAGE_LIST_ROW =
    'group/message-row relative flex cursor-default gap-2.5 border-b py-2.25 ps-2 pe-3 text-[13px] leading-[18px] select-none';
/** A row that is neither active nor checked: the row wash under the pointer. */
export const MESSAGE_LIST_ROW_IDLE = 'hover:bg-muted/50';
/** A checked row that is not active: the data table's chosen-row wash. */
export const MESSAGE_LIST_ROW_CHECKED = 'bg-muted/50';
/** The active row: opaque --muted, kept under the pointer, and a 3px --primary bar at its start. */
export const MESSAGE_LIST_ROW_ACTIVE =
    'bg-muted hover:bg-muted before:absolute before:inset-y-0 before:start-0 before:w-[3px] before:bg-primary before:content-[""]';
/** The active row's inset ring, while the listbox holds keyboard focus. */
export const MESSAGE_LIST_ROW_FOCUS =
    'group-focus-visible/message-listbox:data-active:ring-2 group-focus-visible/message-listbox:data-active:ring-inset group-focus-visible/message-listbox:data-active:ring-ring';
/** The lead: the unread dot's cell, the box and, with `faces`, the face. */
export const MESSAGE_LIST_LEAD = 'flex h-5 shrink-0 items-center gap-1.5';
export const MESSAGE_LIST_LEAD_FACES = 'h-7';
/** The unread dot's cell, kept when the row is read so the senders line up. */
export const MESSAGE_LIST_DOT = 'size-2 shrink-0 rounded-full';
export const MESSAGE_LIST_DOT_UNREAD = 'bg-primary';
/** The box: a picture of the checkbox, not a control. */
export const MESSAGE_LIST_CHECK =
    'flex h-5 w-5 shrink-0 items-center justify-center rounded-[min(var(--radius)-2px,6px)] border border-muted-foreground text-primary-foreground';
export const MESSAGE_LIST_CHECK_ON = 'border-primary bg-primary';
/** The tick, hidden while the box is empty. */
export const MESSAGE_LIST_CHECK_GLYPH = 'h-3.5 w-3.5';
export const MESSAGE_LIST_CHECK_GLYPH_OFF = 'invisible';
/** The lines. */
export const MESSAGE_LIST_ROW_BODY = 'grid min-w-0 flex-1 content-start gap-px';
export const MESSAGE_LIST_LINE = 'flex min-w-0 items-baseline gap-2';
export const MESSAGE_LIST_SENDER = 'min-w-0 truncate font-medium text-foreground';
export const MESSAGE_LIST_SUBJECT = 'min-w-0 truncate text-foreground';
/** Sender and subject of an unread row. */
export const MESSAGE_LIST_UNREAD = 'font-bold';
/** Every muted ink of a row, which the active row turns to --foreground. */
export const MESSAGE_LIST_MUTED =
    'text-muted-foreground group-data-active/message-row:text-foreground';
/** The thread count: an outlined count, which survives the active row's --muted. */
export const MESSAGE_LIST_THREAD =
    'shrink-0 rounded-full px-1.5 text-[11px] leading-4 font-semibold tabular-nums shadow-[inset_0_0_0_1px_var(--border)]';
/** The date: the relative time's `<time>`, absolute here. */
export const MESSAGE_LIST_DATE = 'ms-auto shrink-0 rounded-[3px] text-[12px] tabular-nums';
export const MESSAGE_LIST_DATE_UNREAD = 'text-foreground font-semibold';
/** The markers after the subject: the clip, the reply or forward arrow, the star. */
export const MESSAGE_LIST_MARKERS =
    'ms-auto inline-flex shrink-0 items-center gap-1.5 self-center [&_svg]:size-3.5';
export const MESSAGE_LIST_STAR =
    'fill-warning text-warning group-data-active/message-row:text-warning';
/** The preview's own line, wrapped to two lines under 400px of the list's width. */
export const MESSAGE_LIST_PREVIEW =
    'min-w-0 truncate @max-[400px]/message-list:line-clamp-2 @max-[400px]/message-list:whitespace-normal';
/** The preview's own line in a two-line list: drawn only where the list is narrow. */
export const MESSAGE_LIST_PREVIEW_TWO = 'hidden @max-[400px]/message-list:block';
/** The preview after the subject, behind its dash, in a two-line list. */
export const MESSAGE_LIST_PREVIEW_INLINE = 'font-normal';
export const MESSAGE_LIST_PREVIEW_INLINE_THREE = 'hidden';
export const MESSAGE_LIST_PREVIEW_INLINE_TWO = '@max-[400px]/message-list:hidden';
/** The end of the list, inside the scroller and outside the listbox. */
export const MESSAGE_LIST_END =
    'grid justify-items-center gap-2 px-3 pt-3.5 pb-4.5 text-center text-[12.5px] text-muted-foreground';
export const MESSAGE_LIST_END_ERROR = 'text-destructive';
export const MESSAGE_LIST_END_BUSY = 'inline-flex items-center gap-1.5';
/** A skeleton row of the first load: the box's place, then a bar per line. */
export const MESSAGE_LIST_SKELETON_ROW = 'flex gap-2.5 border-b py-[11px] ps-[22px] pe-3';
export const MESSAGE_LIST_SKELETON_LINES = 'grid flex-1 content-start gap-[7px]';
export const MESSAGE_LIST_SKELETON = 'rounded-[5px] bg-muted motion-safe:animate-pulse';
export const MESSAGE_LIST_SKELETON_BAR = 'h-2.5';
export const MESSAGE_LIST_SKELETON_BOX = 'size-5 rounded-[min(var(--radius)-2px,6px)]';
/** The bars' widths, line by line. */
export const MESSAGE_LIST_SKELETON_WIDTHS = ['w-2/5', 'w-3/4', 'w-full'] as const;
/** The status a screen reader hears: the selection's count, or the first load. */
export const MESSAGE_LIST_STATUS = 'sr-only';
