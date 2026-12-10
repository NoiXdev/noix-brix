/**
 * The board's class strings, restated in both packages so `parity:check` holds them equal. The
 * column is the tray (alternative A of the approved page): a 40% `--muted` wash, whose text pairs
 * the contract holds over the page.
 */

/** The board: columns side by side, scrolling sideways in its own box with the ring's room paid. */
export const BOARD = 'flex items-start gap-3 overflow-x-auto p-1 -m-1';

/** A column's tray; `relative` places the collapse button, `shrink-0` keeps the fixed width. */
export const BOARD_COLUMN = 'relative grid shrink-0 content-start gap-2 rounded-xl bg-muted/40 p-2';

/** The tray's edge past its limit. */
export const BOARD_COLUMN_OVER = 'ring-1 ring-inset ring-warning';

/** A column's header: the heading and the count, with room for the collapse button at its end. */
export const BOARD_HEADER = 'flex min-h-7 items-center gap-2 px-1 py-0.5';

/** The room the collapse button takes at the header's end. */
export const BOARD_HEADER_ROOM = 'pe-8';

export const BOARD_TITLE = 'font-heading text-[13.5px] font-semibold';

/** The count's shape; its tone is the badge's neutral or warning tone. */
export const BOARD_COUNT =
    'rounded-full px-[7px] text-[11px] leading-[18px] font-bold tabular-nums';

/** The collapse button's place: the header's end, after the cards in the tab order. */
export const BOARD_COLLAPSE = 'absolute end-2.5 top-2.5';

export const BOARD_COLLAPSE_ICON = 'size-3.5';

export const BOARD_OVER_LIMIT = '-mt-1 px-1 text-xs font-semibold text-warning-on-wash';

export const BOARD_LIST = 'grid gap-2';

/**
 * The family's card shell, its handle and the caller's content, with the recipe's focus ring. The
 * card is its own pointer handle, as the approved page draws it: the grab cursor, and
 * `touch-action: manipulation`, so a finger swiping over cards still scrolls and only a press held
 * still for 250 ms drags (ADR 0028).
 */
export const BOARD_CARD =
    'flex items-start gap-1 cursor-grab touch-manipulation rounded-[10px] bg-card px-3 py-2.5 text-[13px] text-card-foreground ring-1 ring-foreground/10 shadow-[0_1px_2px_color-mix(in_oklab,var(--foreground)_6%,transparent)] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The caller's content beside the handle. */
export const BOARD_CARD_CONTENT = 'grid min-w-0 flex-1 gap-1.5';

/**
 * Every card's handle, the sortable list's grip: a press or Space or Enter on it picks the card up
 * and drops it, so a screen reader in browse mode or on a touch screen can move a card, and a
 * pointer drags the card by it, with the grab cursor, no text selected, no callout on a long press
 * and `touch-action: manipulation` (ADR 0028). It is not a tab stop (the card is); its outset ring
 * has the card's padding as room.
 */
export const BOARD_HANDLE =
    'grid h-6 w-5 shrink-0 -ms-1.5 cursor-grab touch-manipulation place-items-center rounded-[5px] text-muted-foreground outline-none select-none [-webkit-touch-callout:none] focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A picked-up card: the list's lift, applied to a card. */
export const BOARD_CARD_LIFTED =
    'relative z-10 ring-2 ring-primary -rotate-[1.2deg] shadow-[0_10px_24px_color-mix(in_oklab,var(--foreground)_20%,transparent)]';

export const BOARD_EMPTY =
    'grid min-h-[90px] place-items-center rounded-[10px] border border-dashed border-border p-3 text-center text-[12.5px] text-muted-foreground';

export const BOARD_REFUSAL = 'px-1 text-[12.5px] text-destructive';

/** A collapsed column: a 44px strip, a button that opens it, its count above its title. */
export const BOARD_COLLAPSED =
    'flex w-11 shrink-0 flex-col items-center gap-2 self-stretch rounded-xl bg-muted/40 py-3 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export const BOARD_COLLAPSED_TITLE =
    'font-heading text-[13.5px] font-semibold [writing-mode:vertical-rl]';

/** The board while a pointer drags a card: the copy is placed in it. */
export const BOARD_DRAGGING = 'relative';

/** The dragged card, left where it was while a pointer drags it: a ghost at 40%. */
export const BOARD_CARD_GHOST = 'opacity-40';

/** Where a pointer drag would land: a dashed `--primary` slot as tall as the dragged card. */
export const BOARD_SLOT = 'min-h-[66px] rounded-[10px] border-2 border-dashed border-primary';

/** The copy of the dragged card that follows the pointer, drawn as the lifted card is. */
export const BOARD_COPY = 'pointer-events-none absolute';
