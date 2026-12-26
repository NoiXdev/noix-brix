// The message reader's class strings, restated byte for byte in the React package (never shared):
// `parity:check` holds the two equal. Every colour is a role; the frame's inside is drawn by the
// base style core writes, not by these strings.

/**
 * The header's root: a container, so its indent and its folds follow its own width, and a wrapping
 * row whose first line is the subject with the actions at its end (they wrap under it when it is
 * short of room). Every other part takes a whole line of its own, after them by `order`, so the
 * actions, drawn once after the recipients, move between the two places by layout alone.
 */
export const MESSAGE_HEADER =
    '@container/message-header flex flex-wrap items-start gap-x-4 gap-y-3 border-b px-5 pt-4 pb-3.5 text-[13px] text-foreground';
/** The subject, the same at every heading level, never cut. */
export const MESSAGE_HEADER_SUBJECT =
    'm-0 min-w-0 flex-[1_1_22ch] font-heading text-xl leading-[1.3] font-bold tracking-[-0.01em] [overflow-wrap:anywhere]';
/** "(no subject)", so it never reads as a real subject. */
export const MESSAGE_HEADER_SUBJECT_EMPTY = 'font-semibold text-muted-foreground italic';
/** The actions. */
export const MESSAGE_HEADER_ACTIONS = 'ms-auto flex flex-wrap items-center gap-1.5';
/** The actions on a narrow header, under the recipients and aligned to the start. */
export const MESSAGE_HEADER_ACTIONS_BELOW = 'order-1 ms-0';
/** The glyph and the words of a "More" row that is unavailable with a reason; the reason is not. */
export const MESSAGE_HEADER_MENU_FADED = 'opacity-50';
/**
 * A "More" row's glyph and label, kept together at the row's start (the row lays its children out
 * at its two ends, for a label and a hint), 10px apart, as the row actions' menu draws them.
 */
export const MESSAGE_HEADER_MENU_LABEL = 'flex items-center gap-2.5';
/** A "More" row's glyph: 14px, a little quieter than the label's ink, as the row actions' menu. */
export const MESSAGE_HEADER_MENU_ICON = 'size-3.5 shrink-0 opacity-80';
/**
 * The trailing caret of a shown action that opens a menu of its children: 14px, in the button's
 * own ink and at the gap the button keeps between its glyph and its label (owner decision of
 * 2026-12-26).
 */
export const MESSAGE_HEADER_CARET = 'size-3.5 shrink-0';
/** The sender's row: the face, the name and address, the date at its end. */
export const MESSAGE_HEADER_FROM = 'order-1 flex min-w-0 basis-full items-start gap-2.5';
/** The sender's name and address. */
export const MESSAGE_HEADER_WHO = 'grid min-w-0 flex-1 gap-px';
/** The sender's name. */
export const MESSAGE_HEADER_NAME = 'text-[13.5px] font-semibold [overflow-wrap:anywhere]';
/** The sender's address. */
export const MESSAGE_HEADER_ADDRESS =
    'text-[12.5px] text-muted-foreground [overflow-wrap:anywhere]';
/** The date. */
export const MESSAGE_HEADER_DATE =
    'ms-auto shrink-0 pt-px text-[12.5px] whitespace-nowrap text-muted-foreground tabular-nums';
/** The recipients' description list, indented to the sender's name until the header is narrow. */
export const MESSAGE_HEADER_RECIPIENTS =
    'order-1 m-0 grid basis-full grid-cols-[max-content_minmax(0,1fr)] gap-x-2.5 gap-y-[3px] ps-11 text-[12.5px] leading-[18px] @max-[480px]/message-header:ps-0';
/** "To", "Cc", "Bcc". */
export const MESSAGE_HEADER_TERM = 'text-muted-foreground';
/** One list of names. */
export const MESSAGE_HEADER_LIST = 'm-0 min-w-0 text-foreground [overflow-wrap:anywhere]';
/** An address beside its name, while the lists are open, or a name-less recipient. */
export const MESSAGE_HEADER_RECIPIENT_ADDRESS = 'text-muted-foreground';
/** "me". */
export const MESSAGE_HEADER_SELF = 'font-semibold';
/** The toggle, "and 3 more" and "Show fewer": a button drawn as a link, with the outset ring. */
export const MESSAGE_HEADER_MORE =
    'inline cursor-pointer rounded-[3px] font-semibold whitespace-nowrap text-primary-on-wash underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The meta line: the attachment count and the caller's items. */
export const MESSAGE_HEADER_META =
    'order-1 flex basis-full flex-wrap items-center gap-x-3.5 gap-y-1 ps-11 text-[12.5px] text-muted-foreground @max-[480px]/message-header:ps-0';
/** One item of the meta line, with its glyph. */
export const MESSAGE_HEADER_META_ITEM = 'inline-flex items-center gap-[5px] [&_svg]:size-3.5';
/** A visually hidden part. */
export const MESSAGE_READER_HIDDEN = 'sr-only';

/** The body's root, the wrapper focus moves to once remote pictures are shown. */
export const MESSAGE_BODY = 'relative min-w-0 outline-none';
/** A banner button, drawn as the callout's own link. */
export const MESSAGE_BODY_BANNER_ACTION =
    'cursor-pointer rounded-[3px] font-semibold whitespace-nowrap text-current underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
/** The frame. */
export const MESSAGE_BODY_FRAME = 'block w-full min-w-0 border-0';
/** The frame while it is written and measured: hidden, behind the skeleton. */
export const MESSAGE_BODY_FRAME_MEASURING = 'invisible';
/** The frame on a light paper while the page is dark. */
export const MESSAGE_BODY_FRAME_PAPER = 'rounded-lg';
/** The skeleton's lines, at the body's padding. */
export const MESSAGE_BODY_SKELETON = 'grid gap-[9px] px-5 pt-[18px] pb-[22px]';
/** The line drawn for a message with no content. */
export const MESSAGE_BODY_EMPTY = 'px-5 pt-4 pb-[22px] text-[13px] text-muted-foreground';
