// A cell pinned to the table's right edge (the actions cell) while wide columns scroll sideways.
// It needs an opaque background, or scrolled cells show through it.
//
// There is no lift for an open menu: the menus of this package are portalled to the document
// body, so one opened from a pinned cell is never inside it and sits above the table whatever
// the cells' stacking.
//
// "Portalled" is not true of every overlay this package draws, and the reader this comment
// exists for is someone asking whether their overlay is safe inside a pinned cell. Two of
// brix's own are drawn IN PLACE, absolutely positioned inside the component with a `z-20` of
// their own: `Combobox`'s listbox and `AppearancePicker`'s `popover` panel. Those stack against
// the cells around them, not above the table, so a pinned cell is not a safe host for either —
// and a consumer who draws a menu in place inside the cell owns its z-index.
export const PINNED = 'sticky right-0 bg-card';

// The header and hover washes (`bg-muted/50`) mixed onto the card, for a pinned cell.
export const PINNED_WASH = 'bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
export const PINNED_HOVER_WASH =
    '[tr:hover>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
