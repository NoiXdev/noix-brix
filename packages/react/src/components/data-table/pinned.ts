// The class strings of a cell pinned to the table's right edge (the actions cell), or to its start
// edge (a column with `pinned`), while wide columns scroll sideways. Published so a table built by
// hand pins its cells the way `DataTable` does (ADR 0022).
//
// WHAT THEY NEED FROM THE TABLE AROUND THEM. `sticky right-0` pins against the nearest
// scrolling ancestor, which is `Table`'s own container (`overflow-x-auto`): in a table that does
// not scroll sideways nothing is pinned and nothing is harmed. The cell must be a `th` or `td`
// that is a DIRECT child of its `tr`, because the hover wash selects `tr:hover > cell`; it
// leans on `TableRow`'s own hover (`hover:bg-muted/50`) and nothing else, so no `group` class
// is needed on the row. `DataTable` applies them only when it is `flush`; a hand-built table
// applies them whenever it wants a pinned cell.
//
// They are meant to be used together per cell, never alone: a head cell takes `PINNED_CELL`
// and `PINNED_CELL_WASH`; a body cell takes `PINNED_CELL` and `PINNED_CELL_HOVER_WASH`, and
// `PINNED_CELL_SELECTED_WASH` as well in a table whose rows can be chosen.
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

/**
 * The classes that pin a table cell to the table's right edge while wide columns scroll
 * sideways: a sticky position and an opaque card fill.
 *
 * Without the fill, scrolled cells show through the cell.
 */
export const PINNED_CELL = 'sticky right-0 bg-card';

/**
 * The classes that pin a table cell to the table's start edge while wide columns scroll sideways:
 * a sticky position, an opaque card fill, and a layer over the cells after it.
 *
 * `PINNED_CELL` is last in its row and so is drawn over the others without a layer; a cell at the
 * start is not. It takes the same washes as `PINNED_CELL`, on the same terms: `PINNED_CELL_WASH`
 * on a head cell, `PINNED_CELL_HOVER_WASH` on a body cell, and `PINNED_CELL_SELECTED_WASH` where
 * rows can be chosen, because none of them names a side. The edge is logical, so it is the right
 * one right to left. A second pinned cell needs an `inset-inline-start` of its own, the width of
 * the first, and every cell before a pinned one is pinned too, or it scrolls under it. A box round
 * the table that holds a pinned start cell should be `isolate`, so the layer stays inside it.
 * `DataTable` does all of that for a column with `pinned: 'start'`.
 */
export const PINNED_CELL_START = 'sticky start-0 z-10 bg-card';

/**
 * A pinned HEAD cell's fill: the header row's own wash (`bg-muted/50`, which `DataTable` gives
 * a flush table's header row) mixed onto the card, so the cell is opaque and reads as the row.
 */
export const PINNED_CELL_WASH = 'bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/**
 * The class a pinned body cell adds so that it takes its row's hover wash instead of staying
 * card-coloured beside it.
 *
 * It is the same mix as `PINNED_CELL_WASH`, and it selects `tr:hover > cell`, so the cell must be
 * a direct child of its row.
 */
export const PINNED_CELL_HOVER_WASH =
    '[tr:hover>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/**
 * The class a pinned body cell adds in a table whose rows can be chosen, so that it takes a chosen
 * row's wash instead of staying card-coloured beside it.
 *
 * It is the same mix again, and it selects `tr[data-state=selected] > cell`, which is the state
 * `DataTable` writes on a chosen row and answers with `bg-muted/50`: the half wash rather than
 * `TableRow`'s full `bg-muted`, because
 * `--muted-foreground` on full `--muted` read 4.34 in kingfisher light, under 4.5 (5.05 since that
 * theme's ink moved on 2026-12-25).
 */
export const PINNED_CELL_SELECTED_WASH =
    '[tr[data-state=selected]>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/**
 * The held wash on a flush table's pinned actions cell while its row's menu is open, whose opaque
 * card fill would otherwise leave a seam at the row's end: the mix the hover and chosen washes
 * take, selected by the row's own `data-menu-open`. `DataTable` writes it only while the menu is
 * open, like the row's. Not exported from the family's index.
 */
export const PINNED_CELL_MENU_OPEN_WASH =
    '[tr[data-menu-open]>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';

/**
 * The class a pinned body cell adds in a table whose rows take drops, so that it takes a
 * drop-marked row's wash instead of staying card-coloured beside it: the 10% `--primary` tint of
 * `ROW_DROP_MARK` mixed onto the card, selected by the row's own `data-drop-target`.
 *
 * The attribute is named twice on purpose. The hover, chosen and menu-open washes select
 * `tr:hover`, `tr[data-state=selected]` and `tr[data-menu-open]`, each of the same specificity as
 * a single `tr[data-drop-target]`, and Tailwind emits those later, so a drop-marked row that was
 * also chosen, had its menu open or was under the pointer kept its muted wash in this cell. The
 * repeated attribute adds one attribute's weight and wins in either order
 * (`pinnedCascade.test.ts`).
 */
export const PINNED_CELL_DROP_WASH =
    '[tr[data-drop-target][data-drop-target]>&]:bg-[color-mix(in_oklab,var(--primary)_10%,var(--card))]';

/**
 * The scroll box of a table with start pins: a stacking context, so the layers of its cells rank
 * against one another only, and room for the pins at the start of whatever takes focus in a cell
 * that scrolls, so a control reached backwards comes to rest beside the pins and not under them.
 * Not exported from the family's index, as nothing below is.
 */
export const START_PINS_BOX =
    'isolate [&_:is(td,th):not([data-pinned])_*]:[scroll-margin-inline-start:var(--brix-table-pins,0px)]';

/**
 * The layers of a windowed head over start pins: every stuck head cell over the pinned body cells
 * that pass under it, and a pinned head cell over the head cells that pass under that.
 */
export const START_PINS_STUCK_HEAD = 'z-20';
export const START_PINS_STUCK_CORNER = 'z-30';

/**
 * The wash a pinned cell takes while its row holds an open control: an expanded row's caret, or a
 * list or a menu drawn in it. `TableRow` washes such a row (`has-aria-expanded:bg-muted/50`), and
 * the caret sits in a start pin itself. The same mix again.
 */
export const PINNED_CELL_OPEN_WASH =
    '[tr:has([aria-expanded=true])>&]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]';
