// The class strings of `DataTable`'s card list (`cardsBelow`), stage 10's approved page. Private
// to the family: the list is drawn by the table in its place, never on its own. Every ink on a
// card is a contract entry (invariant 3, "the data table's cards").

/**
 * The list of cards: one per row, 10px apart, no markers. Its one track is `minmax(0, 1fr)`, as on
 * every one-track grid below: an `auto` track takes its widest item's min-content width, so one
 * long title that does not wrap would widen every card past the list's edge.
 */
export const CARDS = 'm-0 grid grid-cols-[minmax(0,1fr)] list-none gap-2.5 p-0';

/** A `flush` list: one divided list run to its container's edges, under a line. */
export const CARDS_FLUSH = 'border-border gap-0 border-t';

/**
 * A card: `Card`'s edge and corner at its small size, restated on an `li`, with 12px of padding
 * and 10px between its lines. Its edge is `ring-foreground/10`, decoration as on every card.
 */
export const CARD =
    'ring-foreground/10 bg-card text-card-foreground grid grid-cols-[minmax(0,1fr)] gap-2.5 rounded-xl p-3 text-sm ring-1';

/** A `flush` card: no edge and no corner, parted from the next by the table's own row rule. */
export const CARD_FLUSH =
    'bg-card text-card-foreground border-border grid grid-cols-[minmax(0,1fr)] gap-2.5 border-b px-4 py-3 text-sm';

/**
 * The row's washes on a card: `bg-muted/50` over the card, as one opaque mix so the wash is the
 * same over whatever the list sits on. Under the pointer only on a card that opens.
 */
export const CARD_HOVER_WASH = 'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
export const CARD_SELECTED_WASH =
    'data-[state=selected]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
export const CARD_MENU_OPEN_WASH =
    'data-[menu-open]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/**
 * A card's focus ring: the recipe's outset form with its gap, in place of the card's edge. A list
 * of cards does not scroll sideways, so nothing clips it. A `flush` card takes the table row's
 * inset ring instead (`ROW_FOCUS_RING`), because a Card around a divided list clips.
 */
export const CARD_FOCUS_RING =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The focus ring of an activatable row is the control-state recipe's inset form, drawn as an outline
 * because WebKit paints no `box-shadow` on a `tr`, for the reason
 * `SortableHead` gives: the table's box scrolls sideways and clips the inline axis, so an outset
 * ring and its gap would be cut off at the first and the last column. Its ink is `--ring`, drawn
 * over the row's own fill, which is the row's wash while the pointer is over the row or the row is
 * chosen. Kept here beside the card's ring, which a `flush` card swaps for it.
 */
export const ROW_FOCUS_RING =
    'outline-none outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-solid';

/**
 * A tree card's one `gridcell`, which holds everything the card draws. It takes the card's gap, so
 * the density axis, which sets the gap on the card, reaches the card's lines through it.
 */
export const CARD_CELL = 'grid grid-cols-[minmax(0,1fr)] gap-[inherit]';

/** The path of a tree card past the last step, a line above its title in the flat path's ink. */
export const CARD_TREE_PATH = 'text-muted-foreground min-w-0 text-xs wrap-anywhere';

/** The head line: the caret, the box, the title, the status and the kebab. */
export const CARD_HEAD = 'flex min-h-6 items-center gap-2';

/** The title: the title column's cell, which carries the row link, and wraps. */
export const CARD_TITLE = 'min-w-0 flex-1 font-semibold wrap-anywhere';

/** The status: the status column's cell, whole, at the head line's end. */
export const CARD_STATUS = 'flex shrink-0 items-center';

/** The actions slot's content and the kebab, at the end of the head line. */
export const CARD_ACTIONS = 'flex shrink-0 items-center gap-1';
/** What `CARD_ACTIONS` takes while the actions wrap: half the line at the most, over several lines. */
export const CARD_ACTIONS_WRAP = 'max-w-1/2 flex-wrap justify-end text-end wrap-anywhere';

/** The fields: one line per field, the label at the start and the value at the end. */
export const CARD_FIELDS = 'm-0 grid grid-cols-[minmax(0,1fr)] gap-1 text-[13px]';
export const CARD_FIELD = 'flex min-w-0 items-baseline justify-between gap-3';
export const CARD_FIELD_LABEL =
    'text-muted-foreground max-w-[45%] flex-none text-[12.5px] font-medium';

/**
 * A column's `hint` on a card: a second line of the field's term, under its label, read with the
 * field (issue #267's approved page, 4-1 A). The label's ink on the card, smaller and plain.
 */
export const CARD_FIELD_HINT =
    'text-muted-foreground mt-px block text-[11.5px] leading-[1.35] font-normal';
export const CARD_FIELD_VALUE = 'text-foreground m-0 min-w-0 text-end tabular-nums wrap-anywhere';

/** An empty value: the description list's dash, in the label's ink. */
export const CARD_EMPTY = 'text-muted-foreground';

/** A column with no label: its value under the fields, with nothing to name it by. */
export const CARD_EXTRA = 'flex min-w-0 flex-wrap items-center gap-2';

/** An expanded panel inside its card: the table's `bg-muted/40`, run to the card's edges. */
export const CARD_PANEL = 'bg-muted/40 -mx-3 -mb-3 rounded-b-xl px-3 pt-2.5 pb-3';
export const CARD_PANEL_FLUSH = 'bg-muted/40 -mx-4 -mb-3 px-4 pt-2.5 pb-3';

/** A group: its header band above its own list of cards. */
export const CARD_GROUP = 'grid grid-cols-[minmax(0,1fr)] gap-2';
export const CARD_GROUP_LIST = 'm-0 grid grid-cols-[minmax(0,1fr)] list-none gap-2.5 p-0';
/** The group's header: the table's group row as a band, `bg-primary/5`. */
export const CARD_GROUP_BAND =
    'bg-primary/5 hover:bg-primary/10 flex cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-[13px] font-semibold';

/** The toolbar's select-all row: the head's box with its words printed. */
export const CARD_SELECT_ALL = 'flex cursor-pointer items-center gap-2.5 self-start text-sm';

/** The card's own box, in a label: the hit target the touch size grows to 48 x 48. */
export const CARD_SELECT = 'inline-flex shrink-0 items-center justify-center';

/** The first load and the empty state: `TableEmpty`'s states in a box with the card's edge. */
export const CARD_STATE = 'ring-foreground/10 bg-card rounded-xl px-4 text-sm ring-1';
export const CARD_STATE_FLUSH = 'border-border border-t px-4 text-sm';

/** The footer, under the list. */
export const CARD_FOOTER = 'px-2.5 py-2';

/** The line under the cards while more are loading (`loadingMore` with rows); `flush` adds `px-4`. */
export const CARDS_MORE =
    'text-muted-foreground flex items-center justify-center gap-2 py-4 text-sm';
/** That line's spinner, the table's loading spinner restated. */
export const CARDS_MORE_SPINNER =
    'h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none';
