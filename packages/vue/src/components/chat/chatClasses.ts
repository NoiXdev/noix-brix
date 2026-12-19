/**
 * One constant per part of the chat family. The React package holds the same strings in its own
 * `chatClasses.ts`, and `pnpm parity:check` fails on a difference. A conversation row's states
 * (the row wash, the active fill and bar, the focus ring and the muted inks' switch) are the
 * message list's, imported from `../message-list/messageListClasses` and not restated here, which
 * the parity check does not follow (decision 7 of the stage 13 page).
 */

// ---- The conversation list --------------------------------------------------------------------

/** The root: a column whose body scrolls. */
export const CONVERSATION_LIST = 'flex min-h-0 flex-col bg-background text-foreground';

/** The head: the search field and the caller's buttons. */
export const CONVERSATION_LIST_HEAD = 'flex items-center gap-2 px-3 pt-3 pb-1';

/** The search field takes the head's free width. */
export const CONVERSATION_LIST_SEARCH = 'min-w-0 flex-1';

/** The body: the rows, the skeleton or a state. */
export const CONVERSATION_LIST_BODY = 'relative min-h-0 flex-1 overflow-y-auto py-1';

/** A group's heading, "Pinned" and "Conversations": a navigation section heading's ink. */
export const CONVERSATION_LIST_GROUP_HEAD =
    'flex items-center gap-1.5 px-3.5 pt-2.5 pb-1 text-[11.5px] font-semibold text-muted-foreground';

/**
 * A row's base. A face's badge is cut by a mask, so the row's ground shows through it in every
 * state; a group's second face draws its ring in that ground itself (below).
 */
export const CONVERSATION_LIST_ROW =
    'group/message-row relative flex cursor-default items-center gap-2.5 py-2 ps-3.5 pe-3 text-[13px] leading-[18px] select-none';

/** The lines beside the face. */
export const CONVERSATION_LIST_ROW_BODY = 'grid min-w-0 flex-1 gap-0.5';

/** One line: the name and the time, or the preview and the markers. */
export const CONVERSATION_LIST_LINE = 'flex min-w-0 items-baseline gap-2';

/** The conversation's name. */
export const CONVERSATION_LIST_NAME = 'min-w-0 truncate font-medium text-foreground';

/** The time of the last message. */
export const CONVERSATION_LIST_TIME = 'ms-auto shrink-0 text-[11.5px] tabular-nums';

/** The preview: the last message's author and text on one line. */
export const CONVERSATION_LIST_PREVIEW = 'min-w-0 flex-1 truncate';

/** The preview's author part. */
export const CONVERSATION_LIST_PREVIEW_AUTHOR = 'font-medium';

/** An unread conversation's preview and time: `--foreground`, the second and third cues. */
export const CONVERSATION_LIST_UNREAD_INK = 'text-foreground';

/** The record a room is about, on a third line. */
export const CONVERSATION_LIST_RECORD = 'truncate text-[11.5px]';

/** The markers at the end of the second line: the bell-off glyph, the @ pill and the count. */
export const CONVERSATION_LIST_MARKERS = 'flex shrink-0 items-center gap-1.5 self-center';

/** A marker glyph. */
export const CONVERSATION_LIST_GLYPH = 'size-3.5';

/** A count: navCountClass's opaque pill in --primary. */
export const CONVERSATION_LIST_COUNT =
    'inline-grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-[5px] text-[10.5px] leading-4 font-bold text-primary-foreground tabular-nums';

/** A muted conversation's count: outlined, the message list's thread count. */
export const CONVERSATION_LIST_COUNT_MUTED =
    'bg-transparent font-semibold text-muted-foreground ring-1 ring-border ring-inset group-data-active/message-row:text-foreground';

/** The @ pill: a square count. */
export const CONVERSATION_LIST_COUNT_AT = 'w-[18px] px-0 text-[11px]';

/** A room's tile: a glyph on opaque --muted, turned --background on the active row. */
export const CONVERSATION_LIST_TILE =
    'grid size-[34px] shrink-0 place-items-center rounded-[10px] bg-muted text-foreground group-data-active/message-row:bg-background [&_svg]:size-[17px]';

/** A group's two faces, the second cut by the first. */
export const CONVERSATION_LIST_FACES = 'relative size-[34px] shrink-0';
export const CONVERSATION_LIST_FACE_FIRST = 'absolute start-0 top-0';
/**
 * The second face's 2px ring is the row's ground in each state: the page at rest, the row's 50%
 * `--muted` wash under the pointer (sRGB, as `bg-muted/50` composites), `--muted` when active.
 */
export const CONVERSATION_LIST_FACE_SECOND =
    'absolute end-0 bottom-0 rounded-full shadow-[0_0_0_2px_var(--background)] group-hover/message-row:shadow-[0_0_0_2px_color-mix(in_srgb,var(--muted)_50%,var(--background))] group-data-active/message-row:shadow-[0_0_0_2px_var(--muted)]';

/** A skeleton row: a face and two bars. */
export const CONVERSATION_LIST_SKELETON_ROW = 'flex items-center gap-2.5 px-3.5 py-2.5';
export const CONVERSATION_LIST_SKELETON_FACE = 'size-[34px] shrink-0 rounded-full';
export const CONVERSATION_LIST_SKELETON_LINES = 'grid flex-1 gap-2';

/** The visually hidden status. */
export const CHAT_SR_ONLY = 'sr-only';

// ---- The stream -------------------------------------------------------------------------------

/** The root: the scroller, the typing line and the pill, in a column that fills its parent. */
export const CHAT_STREAM = 'relative flex h-full min-h-0 flex-col bg-background text-foreground';

/** The scroller, the silent log: the one tab stop is a message inside it. */
export const CHAT_STREAM_SCROLLER =
    'relative min-h-0 flex-1 overflow-y-auto py-1.5 text-[13.5px] leading-[1.45] outline-none';

/** The rows, pushed to the bottom while they do not fill the scroller. */
export const CHAT_STREAM_ROWS = 'flex min-h-full flex-col justify-end';

/** A day divider: a rule each side of its words. */
export const CHAT_DAY =
    'mx-4 mt-3 mb-1 flex items-center gap-2.5 text-[11.5px] font-semibold text-muted-foreground before:h-px before:flex-1 before:bg-border before:content-[""] after:h-px after:flex-1 after:bg-border after:content-[""]';

/** The "new" divider: a --primary rule before its --primary-on-wash word. */
export const CHAT_NEW =
    'mx-4 mt-2 mb-0.5 flex items-center gap-2 text-[11.5px] font-bold text-primary-on-wash before:h-px before:flex-1 before:bg-primary before:content-[""]';

/** A system line: CommentEventRow inside the stream's margins. */
export const CHAT_SYSTEM =
    'mx-1 rounded-md px-4 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';

/** The typing line at the foot; it keeps its height when empty. */
export const CHAT_TYPING =
    'flex min-h-[22px] items-center gap-1.5 ps-[62px] pe-4 pt-0.5 pb-1 text-xs text-muted-foreground';
export const CHAT_TYPING_DOTS = 'inline-flex gap-[3px]';
export const CHAT_TYPING_DOT =
    'size-[5px] rounded-full bg-muted-foreground motion-safe:animate-pulse';

/** The top of the loaded stream: load older, loading, failed, the start. */
export const CHAT_OLDER =
    'grid justify-items-center gap-2 px-4 pt-2.5 pb-1.5 text-center text-[12.5px] text-muted-foreground';
export const CHAT_OLDER_ERROR = 'text-destructive';
export const CHAT_OLDER_BUSY = 'inline-flex items-center gap-1.5';

/** The start of the conversation. */
export const CHAT_START = 'grid justify-items-start gap-1 px-5 pt-4 pb-2';
export const CHAT_START_TEXT = 'text-[12.5px] text-muted-foreground';

/** A skeleton message: a face and lines. */
export const CHAT_SKELETON_ROW = 'flex gap-3 px-4 py-2';
export const CHAT_SKELETON_FACE = 'size-[34px] shrink-0 rounded-full';
export const CHAT_SKELETON_LINES = 'grid flex-1 content-start gap-2 pt-1';

/** The jump pill: LOG_JUMP's shape in page roles, --background ink on a --foreground fill. */
export const CHAT_JUMP =
    'absolute start-1/2 bottom-[34px] z-10 inline-flex h-7 -translate-x-1/2 items-center gap-1.5 rounded-full bg-foreground px-3 text-xs font-semibold whitespace-nowrap text-background shadow-[0_4px_14px_color-mix(in_oklab,var(--foreground)_25%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rtl:translate-x-1/2';
export const CHAT_JUMP_ICON = 'size-3.5';

// ---- A message --------------------------------------------------------------------------------

/**
 * A message: a 34px gutter and the column. The focused message draws an inset ring, because the
 * stream scrolls: the control-state recipe's sixteenth kind of inset ring.
 */
export const CHAT_MESSAGE =
    'group/chat-message relative mx-1 grid grid-cols-[34px_minmax(0,1fr)] gap-x-3 rounded-md px-4 py-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset';

/** The first row of a group: room above it for the face and the name. */
export const CHAT_MESSAGE_FIRST = 'pt-2';

/** An own message: the comment level edge's shape, in --primary, at the gutter's start. */
export const CHAT_MESSAGE_OWN =
    'before:absolute before:inset-y-0 before:start-0 before:w-[3px] before:rounded-e-[3px] before:bg-primary before:content-[""]';

/** An own first row: the edge starts where the row's content does. */
export const CHAT_MESSAGE_OWN_FIRST = 'before:top-2';

/** The gutter: the face on a group's first row, the time on hover or focus after it. */
export const CHAT_GUTTER = 'flex items-start justify-center';
export const CHAT_GUTTER_TIME =
    'invisible pt-0.5 text-[10.5px] text-muted-foreground tabular-nums group-hover/chat-message:visible group-focus-within/chat-message:visible';

/** The head of a group's first row: the author and the time together. */
export const CHAT_MESSAGE_HEAD = 'mb-px flex flex-wrap items-baseline gap-x-2 gap-y-1';
export const CHAT_AUTHOR = 'text-[13.5px] font-bold';
export const CHAT_TIME = 'text-[11px] whitespace-nowrap text-muted-foreground tabular-nums';
export const CHAT_EDITED = 'text-[11px] text-muted-foreground';

/**
 * The body: CommentMessage's BODY_CLASS, restated, with a mention of the reader on the warning wash
 * in place of the info one (`data-me` on the mention, which the family writes).
 */
export const CHAT_BODY =
    'text-foreground [overflow-wrap:anywhere] [&_a]:text-primary-on-wash [&_a]:font-semibold [&_a]:underline [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:ps-[18px] [&_p]:mb-1.5 [&_p:last-child]:mb-0 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:ps-[18px] [&_[data-type=mention]]:bg-info/10 [&_[data-type=mention]]:text-info-on-wash [&_[data-type=mention]]:rounded-md [&_[data-type=mention]]:px-1.5 [&_[data-type=mention]]:py-px [&_[data-type=mention]]:font-semibold [&_[data-type=mention]]:whitespace-nowrap [&_[data-type=mention][data-me]]:bg-warning/10 [&_[data-type=mention][data-me]]:text-warning-on-wash';

/** A message still sending: its text in --muted-foreground until it is accepted. */
export const CHAT_BODY_PENDING = 'text-muted-foreground';

/** A plain-text body keeps its line breaks. */
export const CHAT_BODY_TEXT = 'whitespace-pre-wrap';

/** A deleted message's line. */
export const CHAT_DELETED = 'text-muted-foreground italic';

/** A reply's quote: a button above the body, behind a 2px --muted-foreground edge. */
export const CHAT_QUOTE =
    'mt-0.5 mb-1 grid max-w-[60ch] rounded-e-sm border-s-2 border-muted-foreground ps-2.5 py-px text-start text-[12.5px] leading-[1.4] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
export const CHAT_QUOTE_AUTHOR = 'font-semibold text-foreground';
export const CHAT_QUOTE_TEXT = 'truncate text-muted-foreground';

/** The reactions: toggle chips, and the add chip last. */
export const CHAT_REACTIONS = 'mt-1.5 flex flex-wrap gap-1.5';
export const CHAT_REACTION_COUNT = 'font-semibold tabular-nums';

/** The attachments. */
export const CHAT_ATTACHMENTS = 'mt-1.5 flex flex-wrap gap-2.5';

/** The delivery state: a glyph and a word. */
export const CHAT_STATE = 'inline-flex items-center gap-[3px] text-[11px] text-muted-foreground';
export const CHAT_STATE_READ = 'text-primary-on-wash [&_svg]:text-primary';
export const CHAT_STATE_ICON = 'size-3.5';

/** A failed message: the alert, "Not sent." and its two buttons. */
export const CHAT_FAILED =
    'mt-[3px] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-destructive';
export const CHAT_FAILED_ICON = 'size-3.5';
export const CHAT_FAILED_ACTION =
    'rounded-sm font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The foot of a message: its delivery state, or the failure. */
export const CHAT_MESSAGE_FOOT = 'mt-0.5 flex';

/**
 * The toolbar: small buttons on the popover ground, on hover or focus, and while a trigger in it
 * is open or its panel is handing the focus back (`data-held`): a hidden trigger cannot take the
 * focus, and the pointer leaves the message for the panel.
 */
export const CHAT_TOOLBAR =
    'invisible absolute -top-3 end-3.5 z-10 flex gap-0.5 rounded-[9px] bg-popover p-0.5 text-popover-foreground shadow-[0_4px_12px_-4px_color-mix(in_oklab,var(--foreground)_22%,transparent)] ring-1 ring-foreground/10 group-hover/chat-message:visible group-focus-within/chat-message:visible has-[[aria-expanded=true]]:visible data-held:visible';

/** The toolbar of a message near the stream's top: inside its own top edge. */
export const CHAT_TOOLBAR_INSIDE = 'top-0.5';

/** A toolbar button: 26 x 28, its ring inset on the popover ground. */
export const CHAT_TOOLBAR_BUTTON =
    'h-[26px] w-7 p-0 focus-visible:ring-inset focus-visible:ring-offset-0';

// ---- The composer -----------------------------------------------------------------------------

/** The composer's own width decides narrow, never the window's. */
export const CHAT_COMPOSER = '@container/chat-composer shrink-0';

/** The box: CommentComposer's, its edge --muted-foreground, the outset ring on focus within. */
export const CHAT_COMPOSER_BOX =
    'overflow-hidden rounded-[10px] border border-muted-foreground bg-background focus-within:border-ring focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 focus-within:ring-offset-background';

/** The box over the limit: the invalid recipe at full strength. */
export const CHAT_COMPOSER_INVALID =
    'border-destructive ring-3 ring-destructive/20 focus-within:border-destructive dark:ring-destructive/40';

/** `disabled`: the box fades whole. */
export const CHAT_COMPOSER_DISABLED = 'opacity-50';

/** The header bar: the reply's or the edit's title and line, on a 40% --muted wash. */
export const CHAT_COMPOSER_BAR =
    'flex items-center gap-2 border-b border-input bg-muted/40 py-1.5 ps-2.5 pe-1.5 text-[12.5px]';
export const CHAT_COMPOSER_BAR_ICON = 'size-[15px] shrink-0 text-muted-foreground';
export const CHAT_COMPOSER_BAR_WORDS = 'flex min-w-0 flex-1 gap-1.5';
export const CHAT_COMPOSER_BAR_TITLE = 'font-semibold whitespace-nowrap text-foreground';
export const CHAT_COMPOSER_BAR_LINE = 'truncate text-muted-foreground';

/**
 * The editor's area: the rich editor without its box and without its toolbar, which the editor
 * has no prop to leave out (`docs/design/README.md`). The composer's root draws the box and the
 * focus ring instead, so the ring the editor gives up is removed where the composer draws it.
 */
export const CHAT_COMPOSER_EDITOR =
    'rounded-none border-0 focus-within:ring-0 focus-within:ring-offset-0 [&>[role=group]]:hidden [&_[contenteditable]]:min-h-10 [&_[contenteditable]]:px-3 [&_[contenteditable]]:py-[9px] [&_[contenteditable]]:text-[13.5px] [&_[contenteditable]]:leading-[1.45]';

/** `disabledReason`: the half on the editor's words and on the buttons, never on the box. */
export const CHAT_COMPOSER_FADED = 'opacity-50';

/** The staged attachments. */
export const CHAT_COMPOSER_ATTACHMENTS = 'flex flex-wrap gap-2 px-3 pb-2.5';

/** One staged file: the attachment and its remove button side by side. */
export const CHAT_COMPOSER_STAGED = 'flex items-center gap-1';

/** The footer: the buttons, the hint, the counter and Send, on the 40% --muted wash. */
export const CHAT_COMPOSER_FOOT =
    'flex items-center gap-1.5 border-t border-input bg-muted/40 py-1.5 ps-1.5 pe-2';
export const CHAT_COMPOSER_HINT =
    'min-w-0 truncate text-xs text-muted-foreground @max-[480px]/chat-composer:hidden';
export const CHAT_COMPOSER_END = 'ms-auto flex items-center gap-2.5';

/** The mention button goes below 480px of the composer's own width; typing @ still opens it. */
export const CHAT_COMPOSER_MENTION = '@max-[480px]/chat-composer:hidden';

/** Send's word, which goes below 480px; the glyph then names nothing and the button is named. */
export const CHAT_COMPOSER_SEND_WORD = '@max-[480px]/chat-composer:sr-only';

/** The reason under the box, at full strength. */
export const CHAT_COMPOSER_REASON = 'mt-1.5 text-xs text-muted-foreground';
