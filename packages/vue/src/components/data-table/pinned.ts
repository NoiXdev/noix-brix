// The class strings of a cell pinned to the table's right edge (the actions cell) while wide
// columns scroll sideways. Published so a table built by hand pins its trailing cell the way
// `DataTable` does (ADR 0022).
//
// WHAT THEY NEED FROM THE TABLE AROUND THEM. `sticky right-0` pins against the nearest
// scrolling ancestor, which is `Table`'s own container (`overflow-x-auto`): in a table that does
// not scroll sideways nothing is pinned and nothing is harmed. The cell must be a `th` or `td`
// that is a DIRECT child of its `tr`, because the hover wash selects `tr:hover > cell`; it
// leans on `TableRow`'s own hover (`hover:bg-muted/50`) and nothing else, so no `group` class
// is needed on the row. `DataTable` applies them only when it is `flush`; a hand-built table applies them whenever it
// wants a pinned cell.
//
// The three are meant to be used as a pair per cell, never alone: a head cell takes
// `PINNED_CELL` and `PINNED_CELL_WASH`; a body cell takes `PINNED_CELL` and
// `PINNED_CELL_HOVER_WASH`.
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

/** The position and the opaque fill; without the fill, scrolled cells show through the cell. */
export const PINNED_CELL = 'sticky right-0 bg-card';

/**
 * A pinned HEAD cell's fill: the header row's own wash (`bg-muted/50`, which `DataTable` gives
 * a flush table's header row) mixed onto the card, so the cell is opaque and reads as the row.
 */
export const PINNED_CELL_WASH = 'bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/**
 * A pinned BODY cell's fill while its row is hovered: the same mix, so the pinned cell takes the
 * row's hover wash instead of staying card-coloured beside it. Selects `tr:hover > cell`.
 */
export const PINNED_CELL_HOVER_WASH =
    '[tr:hover>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
