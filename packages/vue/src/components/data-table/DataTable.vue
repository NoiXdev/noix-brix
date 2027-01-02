<script lang="ts">
// The bundler replaces `process.env.NODE_ENV`; declared here, outside the generic setup block
// (which the checker reads as a function body), so that a program without Node's types reads
// this file.
declare const process: { env: { NODE_ENV?: string } };
</script>

<script setup lang="ts" generic="T">
import { useFamilyLabels } from '../../lib/familyLabels';
import {
    Comment,
    computed,
    createCommentVNode,
    effectScope,
    type EffectScope,
    type FunctionalComponent,
    h,
    type Slot,
    type VNode,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    reactive,
    type Ref,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
    withKeys,
} from 'vue';
import { BreakText } from '../../lib/BreakText';
import { cn } from '../../lib/cn';
import CutText from '../../lib/CutText.vue';
import { hasContent } from '../../lib/slotContent';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { takeListEscape } from '../../lib/escapeHold';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useListened } from '../../lib/listened';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import { useAnchorDoor, type DrawnLink } from '../../lib/routerLink';
import { Button } from '../button';
import { EmptyState } from '../empty-state';
import { Checkbox } from '../checkbox';
import { ArrowUpIcon, ChevronDownIcon, ChevronsUpDownIcon } from '../icon';
import {
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuLabelClass,
} from '../menu';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import SelectionCount from '../selection-bar/SelectionCount.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import {
    Table,
    TableBody,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '../table';
import { Tooltip } from '../tooltip';
import ColumnMenu from './ColumnMenu.vue';
import ExpandCaret from './ExpandCaret.vue';
import {
    DATA_TABLE_LABELS,
    cardParts,
    cardsQuery,
    defaultVisibleKeys,
    formatLabel,
    headSelection,
    holdKeyContextmenu,
    isRowActivatable,
    isRowActivationTarget,
    nextSort,
    opensRowMenu,
    createRowMenuReport,
    columnsHoldingWidth,
    type MenuTargetOptions,
    orderedColumns,
    registerMenuTarget,
    rowKeyAction,
    rowMenuPoint,
    rowPanelId,
    rowStopKey,
    sortEntries,
    sortDirectionLabel,
    sortDirections,
    sortEntryLabel,
    treeKeyAction,
    treeRows,
    watchMenuPresses,
    VIRTUAL_ESTIMATED_ROW_HEIGHT,
    VIRTUAL_INITIAL_ROWS,
    frozenWidthsReady,
    refocusKeyAfterLeave,
    pageRows,
    reachesEnd,
    scrollTopFor,
    virtualRowCount,
    virtualWindow,
    withPageSelected,
    withRangeSelected,
    withRowSelected,
    extendTiles,
    rowSelectKey,
    rowSelectPress,
    toggleTile,
    type TileRange,
    claimDrop,
    claimedDrop,
    defaultDragItems,
    dragKeys,
    isRowDraggable,
    trackDragPresence,
    writeDragItems,
    type DataTableColumn,
    type DraggedItem,
    type DragPresence,
    type SelectionKey,
    type TableSort,
    type TreeRow,
    type VirtualWindow,
    startPinProperty,
    watchStartPins,
} from '@noix-dev/brix-core';
import {
    PINNED_CELL,
    PINNED_CELL_DROP_WASH,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_MENU_OPEN_WASH,
    PINNED_CELL_OPEN_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_START,
    PINNED_CELL_WASH,
    START_PINS_BOX,
    START_PINS_STUCK_CORNER,
    START_PINS_STUCK_HEAD,
} from './pinned';
import {
    STICKY_HEAD_CARD,
    STICKY_HEAD_CARD_EDGE,
    STICKY_HEAD_CARD_LIFT,
    STICKY_HEAD_PAGE,
    STICKY_HEAD_PAGE_EDGE,
    STICKY_HEAD_PAGE_LIFT,
    STICKY_HEAD_SURFACE,
    STICKY_SURFACE_TOP,
    BACK_TO_TOP,
    BACK_TO_TOP_ABOVE_ERROR,
    TABLE_ERROR,
    TABLE_ERROR_FLUSH,
    TABLE_ERROR_WORDS,
    PLACEHOLDER_END,
    PLACEHOLDER_ROW,
    PLACEHOLDER_WIDTHS,
    SELECTION_SPACER,
    SELECTION_REST_MS,
    TABLE_STATUS,
} from './virtualClasses';
import {
    CELL_DROP_MARK,
    DRAG_PREVIEW,
    DRAG_PREVIEW_COUNT,
    PINNED_CELL_DROP_MARK,
    ROW_DRAGGED,
    ROW_DROP_MARK,
} from './dataTableDragClasses';
import {
    CARD_CURRENT,
    CARD_CURRENT_FLUSH,
    PINNED_CELL_CURRENT_WASH,
    ROW_CURRENT,
    ROW_CURRENT_BAR,
} from './currentRowClasses';
import {
    CARD,
    CARD_ACTIONS,
    CARD_ACTIONS_WRAP,
    CARD_CELL,
    CARD_EMPTY,
    CARD_EXTRA,
    CARD_FIELD,
    CARD_FIELD_HINT,
    CARD_FIELD_LABEL,
    CARD_FIELD_VALUE,
    CARD_FIELDS,
    CARD_FLUSH,
    CARD_FOCUS_RING,
    CARD_FOOTER,
    CARDS_MORE,
    CARDS_MORE_SPINNER,
    CARD_GROUP,
    CARD_GROUP_BAND,
    CARD_GROUP_LIST,
    CARD_HEAD,
    CARD_HOVER_WASH,
    CARD_MENU_OPEN_WASH,
    CARD_PANEL,
    CARD_PANEL_FLUSH,
    CARD_SELECT,
    CARD_SELECT_ALL,
    CARD_SELECTED_WASH,
    CARD_STATE,
    CARD_STATE_FLUSH,
    CARD_STATUS,
    CARD_TITLE,
    CARD_TREE_PATH,
    CARDS,
    CARDS_FLUSH,
    ROW_FOCUS_RING,
} from './cardClasses';
import SortableHead from './SortableHead.vue';
import TableLoadingRow from './TableLoadingRow.vue';
import Skeleton from '../empty-state/Skeleton.vue';
import TableProgressRow from './TableProgressRow.vue';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { DataTableProps } from './props';

// The attributes are bound by hand: the table's own Escape handler goes behind a consumer's.
defineOptions({ inheritAttrs: false });

/**
 * A table that sorts, hides and shows columns, activates rows, picks rows, opens a panel under
 * a row, folds rows under group headers, and pins a trailing actions cell against the right edge
 * while wide columns scroll. It composes the `table` primitives, `Checkbox` and the parts
 * published beside it (`SortableHead`, `ExpandCaret`, `ColumnMenu`, `TableLoadingRow`,
 * `TableProgressRow`, `nextSort`, `isRowActivationTarget`, the selection arithmetic and the
 * pinned-cell strings), keeps nothing private beneath them, and draws nothing they already draw:
 * the empty and the first-load state are `TableEmpty`, and `aria-busy` is the `Table`'s own.
 *
 * The parts are published by ADR 0022.
 *
 * ROWS FROM THE KEYBOARD. With `rowActivatable` the body rows are focusable with ONE tab stop
 * for the table: the row that last held focus, else the first drawn body row. A table with no
 * drawn body row (empty, or every group folded) has no stop. With focus on a row itself,
 * `ArrowDown` and `ArrowUp` move to the next and the previous body row and stay at the ends,
 * `Home` and `End` go to the first and the last, and `Enter` emits `rowActivate` with that row.
 * `Space` does nothing; a key held with Alt, Control, Meta or Shift is ignored, and so is an
 * `Enter` that is an auto-repeat (`selectOnPress` gives `Space` and Shift a meaning, below). The row
 * acts only when the key was pressed on the row itself
 * (`rowKeyAction`): a key inside a link, a button, the selection box, a field or the actions cell
 * belongs to that control. Group headings, expanded panels and progress rows are not stops. The
 * row draws the inset focus ring. Without `rowActivatable`, and outside a tree (below), no row
 * has a `tabindex`, a key handler's effect or a ring. No role is added: this is not a grid (a
 * tree is, below).
 *
 * PER ROW. `rowActivatable` may be a function (`RowActivatable`, `isRowActivatable`), asked per
 * row on every render, so it should be cheap and pure. A row it refuses has no pointer cursor and
 * takes no press and no Enter; in a flat table it is no stop either (no `tabindex`, no
 * `data-body-row`, no `aria-haspopup`, no ring), so the arrows, `Home` and `End` walk past it and
 * the tab stop is the first row that opens, or none. In a tree every row stays a stop. Its link
 * stays a link of its own, followed from no plain cell, and its menu opens from the kebab and a
 * right-click and gives focus back to the kebab. A row that stops opening while it holds focus is
 * treated as a row that left (below), and no attribute marks a refused row.
 *
 * THE CURRENT ROW. `currentKey` names the row whose record is open beside the list (the caller's,
 * never set by the table, one row at most). That row, wherever it is drawn, takes an opaque
 * `--muted` fill under every state (the pointer, chosen, an open menu; the drop mark wins the
 * fill) and a 3px `--primary` bar at its start, the first cell's `::after`, which steps 2px in
 * under the focus ring and prints; a card takes the same look with its text in `--foreground`.
 * The row and the card carry `aria-current="true"` and no other words. Until a row has taken
 * focus, it is the table's tab stop. On mount and when the key changes it is brought into view
 * (`block: 'nearest'`), a windowed table drawing it first, without moving focus; a sort, a filter
 * or a layout change scrolls nothing, and neither do new rows: a row that arrives after its key
 * was set is marked but not scrolled to. A key that matches no drawn row, or names one by another
 * type, marks nothing and unfolds nothing, and the totals row is never current.
 *
 * WHERE FOCUS GOES. If the row that holds focus, an element in it, or a menu opened from it
 * leaves the drawn rows (removed, filtered out, paged away, in a folded group), focus moves to
 * the row now at that position, else the last row, and that row holds the stop. A table that did
 * not hold focus never takes it, and with no row left focus is left alone. A row that only moves
 * (a sort) keeps its focus. A row that moves to another group, and focus inside an expanded panel
 * whose row leaves, are not followed: focus falls to the document.
 *
 * WHAT THE CALLER OWNS. Everything that changes is the caller's: `visibleKeys` (unless it is left
 * unbound, below), `sort`, `expandedKeys`, `collapsedGroups` and `selectedKeys` come in as props
 * and go out as `update:*` events; the table asks for a change and draws what it is given back.
 * `sort` may be left out: the table is then unsorted. It is the one of these the table never holds
 * itself, unlike the shown columns, because it does not order the rows: a head that showed a sort
 * of the table's own would name an order the rows do not have. A column that sorts without it draws
 * its head as before and warns once in development.
 *
 * SELECTION. Binding `selectedKeys` is the column's switch: bound, `[]` included, a box leads
 * every row and one leads the head; unbound, the table draws, spans and emits exactly what it
 * did without it, which is why the prop has no default. The header box works on the PAGE KEYS,
 * the keys of the rows that are drawn (a row under a folded group is not) and that `selectable`
 * allows. Every other key in the list — another page's, a folded row's, a refused row's — is
 * never added and never removed: the table cannot see that row, so it does not decide about it.
 * A refused row whose key is in the list draws its box checked and disabled, because the list
 * says it is chosen and the table does not contradict what it was given. The arithmetic is
 * `selection.ts`, published, so a table built by hand picks by the same rules.
 *
 * ROWS THAT CHOOSE (`selectOnPress`, with `selectedKeys`). The rows then choose as a `TileGrid`'s
 * tiles do, in the table, with `virtual`, in a tree and on the cards: Ctrl or Cmd and a press on
 * the plain cells chooses the row or lets it go (on the row's link it stays the browser's new
 * tab), Shift and a press takes the range from the last row chosen, and selects no text. Every row
 * is a stop, one `rowActivatable` refuses too. On a focused row Space chooses, Shift with a key that
 * moves takes the range along, Ctrl or Cmd with A chooses every drawn row, and Escape, on a row or
 * its box, lets the whole selection go; without a selection, with a panel open or under a tooltip
 * that Escape is not the selection's. The boxes share the range. A row `selectable` refuses is
 * passed over. A plain press and Enter open the row as ever.
 *
 * EVERY COLUMN HIDDEN. `visibleKeys` is the caller's, so it can name nothing that exists (a
 * stored preference outliving a column). The column menu never offers that state, but the
 * prop can still be there, and rows with no cells would collapse the table to nothing with no
 * way to say why. Instead the table keeps its head, its toolbar and its column menu, and
 * draws the empty state across what is left — so the way back is still on screen.
 *
 * WORDING comes from the label contract (`tableEmpty`, `tableLoading`, `tableExpandRow`,
 * `tableCollapseRow`, `tableExpandGroup`, `tableCollapseGroup`, `tableActions`, `tableSelectRow`,
 * `tableSelectAllRows`, and the column menu's and the sort menu's). `emptyText` and
 * `loadingText` beat it for one call site. `groupLabel` names a group, and its header's caret
 * then reads `tableExpandGroupNamed` / `tableCollapseGroupNamed`; unset, or empty for a group,
 * the caret keeps the plain words. It is asked only about a group that draws a header. The `empty` slot beats `emptyText`: what it holds,
 * usually an `EmptyState`, is drawn inside the empty row's cell, so the table keeps its head,
 * its columns and its `role="status"` row, and the first load still draws the loading row. The boxes' checked state is their own
 * `aria-checked`, so one name per box is enough.
 *
 * THE GLYPHS are slots (ADR 0013): `expand-icon` for every row caret and group caret, and
 * `columns-icon`, `chevron-icon` and `search-icon` for the column menu.
 *
 * ROWS THAT ARE LINKS (`rowHref`). A row whose `rowHref` gives a destination wraps the content of
 * its link column (`rowLinkColumn`, else the first drawn column) in one real anchor,
 * `data-slot="data-table-row-link"`, resolved by the package's anchor door: an in-app path goes
 * to the application's link door, else its `RouterLink`, anything else is a plain anchor. A modified or middle press,
 * "open in new tab" and "copy link" on it are the browser's. The anchor takes the cell's ink and
 * draws the breadcrumbs link's underline and focus ring; its content is its name, and
 * `rowLinkLabel` writes an `aria-label`, which must begin with the visible text (WCAG 2.5.3). With
 * `rowActivatable`, a plain primary press on the row's plain cells and Enter on the row follow the
 * link through that anchor (`click()`), and `rowActivate` is not emitted for that row; a modified
 * or middle press on a plain cell does nothing. The link column's cell content must hold no
 * interactive element of its own (an anchor in an anchor is invalid HTML).
 *
 * COLUMNS. `columnOrder="visibleKeys"` draws the columns in the order of the visible keys
 * (`orderedColumns`), and the column menu then keeps that order. `columnReorder` lets a person put
 * the visible columns in order in the column menu (its `reorder`, a handle on each row); the table
 * draws that order only with `columnOrder="visibleKeys"`, and warns once in development without
 * it. Unbound, the table holds that order itself, beside its visible columns. A column's `width` and
 * `minWidth` are written on its head, and a `width` beside a `truncate` column with none, which takes
 * all the room, as its least width too (`columnsHoldingWidth`); `truncate` cuts its cells to one line, and a cut cell is a
 * tab stop and names its whole text in a tooltip, only while it is cut. `class`, `headClass` and
 * `cellClass` are the caller's classes on the column's cells, after the table's own.
 *
 * `visibleKeys` is optional: unbound, the table holds the visible columns itself, seeded from the
 * columns' `defaultVisible`, and still emits `update:visibleKeys`. `columnMenu: false` draws no
 * column menu, and no toolbar row unless a `toolbar` slot is given, whose `columnMenu` then draws
 * nothing. With every column hidden and no menu there is no way back on screen: the caller's
 * choice. `sortCycle="asc-desc"` never returns to no sort, and a `sortChoices` menu then has no
 * "Clear sort". A column's `sortFirst: 'desc'` makes descending the first step of its head and the
 * first of its entries in a sort menu, the cards' sort control's too; its `sortLabels` replace the
 * table-wide direction words there and in the control's name.
 *
 * ROW IDENTITY. `rowLabel` names a row: its selection box reads `tableSelectRowNamed`, its
 * menu's kebab `tableRowActionsNamed`, and its carets, a panel's and a tree row's,
 * `tableExpandRowNamed` / `tableCollapseRowNamed`. Unset, or empty for a row, all keep the plain
 * names.
 *
 * WHAT COULD NOT BE LOADED (`error`, and "Try again" with a `retry` listener) is the tile grid's: without rows
 * it takes their place, as an `EmptyState` in the table's body (or the cards' box) after `loading`
 * and before the empty state, and with rows it is a line below the table, its totals and its
 * footer, outside a windowed box, and below the cards. Both are `role="alert"`. While there is an
 * error `endReached` asks for nothing.
 *
 * A ROW MENU (`rowActions`). Each row with actions gets a kebab in the trailing actions cell
 * (after the `actions` slot's content), and a right-click anywhere on the body row opens the same
 * menu at the pointer, unless the press is on a link, a field or editable text, or there is
 * selected text in the row: the browser's own menu stays there. On a focused row of a
 * `rowActivatable` table the ContextMenu key and Shift+F10 open it under the kebab, and the
 * `contextmenu` the platform raises for that same press, on the keydown or the keyup, is cancelled
 * and opens nothing (`holdKeyContextmenu`). A `contextmenu` whose point lies outside the row's box
 * is taken as raised from the keyboard and opens under the kebab too (`rowMenuPoint`). One menu is
 * open at a time across the page, shared with `RowActions`; with a menu open, a right-click on
 * another row closes it and opens that row's menu at the pointer, in one gesture
 * (`registerMenuTarget`). Opened from the row of a `rowActivatable` table, the menu gives focus
 * back to the row on close, and a dialog an action opens returns there; otherwise to the kebab.
 * With `rowLinkMenu` a right-click on the row's own link opens the row's menu as well, and with
 * Shift held the browser's; a link the caller draws in a cell stays the browser's.
 * `rowMenuOpenChange` says that a row's menu opened or closed, for every way it does, before the
 * focus moves; a switch from one row to another is a close and an open, and a menu whose row leaves
 * is closed with it.
 *
 * A MENU THE CALLER DRAWS (`rowContextmenu`). A body row the table opens no menu of its own for
 * (no `rowActions`, or none for that row) hands its right-click to a `rowContextmenu` listener
 * with the row and the `contextmenu` event, by the same rule: a press on a link, an image, a field
 * or editable text, or inside text selected before the press, keeps the browser's menu and emits
 * nothing, and a card hands on a mouse's right-click only, never a touch's or a pen's long press.
 * On a row that is a stop (`rowActivatable` rows, tree rows) the ContextMenu key and Shift+F10
 * hand on the `keydown`. The table prevents no default when it emits: the caller calls
 * `event.preventDefault()` to keep the browser's menu away, and on the key's `keydown` that also
 * makes the table hold the `contextmenu` the platform raises for the same press
 * (`holdKeyContextmenu`); a keydown left alone is followed by whatever the platform raises, which
 * may reach the listener again as a `contextmenu`. Before it emits, a row that is a stop takes
 * focus unless focus is already inside it, so a dialog the caller's menu opens returns focus to
 * the row; any other row takes no focus, and focus stays where it was (the caller's menu then
 * hands it back there, or to an element the caller names). Without a listener nothing changes:
 * the browser's menu shows. While one of the table's own row menus is open the page is inert, so a
 * right-click on a row with no menu only closes it (`registerMenuTarget`) and emits nothing; the
 * same holds while a modal menu of the caller's is open, where a second right-click only
 * dismisses it.
 *
 * TREE ROWS (`parentKey`). A row whose `parentKey` names another row's key is drawn under it,
 * in the first drawn column: one 24px step of `padding-inline-start` per level, and the caret
 * before the content (`ExpandCaret`, out of the tab order), whose press opens or closes the row's
 * children through `openKeys` and never activates the row; a row without children keeps the
 * caret's room empty, and a row with children draws its content `font-semibold`. Nothing is drawn
 * under a row that is not open. The rows keep the order they are given among their siblings, so
 * sorting is the caller's and stays within a level (`treeRows`); a row whose parent is not in
 * `rows` (another page, a filter) is drawn at level 1, and a cycle is broken at its first row.
 * With `groupKey` the tree is built inside each group. The indent stops at `treeIndentLimit`
 * steps (4; below 1 reads as 1), and a deeper row starts with an `aria-hidden` "… / " whose
 * `title` is its `rowPath` (a pointer's hover only; the ancestors are the rows above it). THE
 * CARET is a button named `tableExpandRow` / `tableCollapseRow`, or `tableExpandRowNamed` /
 * `tableCollapseRowNamed` with the row's `rowLabel`, so a reader without arrow keys (touch, a
 * switch, voice control) can open a branch; it is `tabindex="-1"`, because the row holds the one
 * tab stop and the keys, and carries no `aria-expanded`, because the row says it (and a caret
 * that did would wash the row through `TableRow`'s `has-aria-expanded`). A press keeps the focus
 * on the row. With rows the table is a `treegrid`, every group folded too (on the `table`; a
 * skeleton or the empty row is not), named by the `aria-label` or `aria-labelledby` given to the
 * table, which land on the table element, as a flat table's do; a tree with neither warns once
 * in development. Every
 * body row is focusable as with `rowActivatable` and carries `aria-level`, `aria-setsize`,
 * `aria-posinset` and, with children, `aria-expanded`. On a row itself ArrowRight opens a closed
 * row or moves to its first child and ArrowLeft closes an open row or moves to its parent
 * (`treeKeyAction`), both mirrored on a right-to-left row (computed `direction`); a held key
 * may move but never opens or closes; the other keys are the activatable row's, and Enter
 * activates only with `rowActivatable`. A row that holds focus and
 * leaves because an ancestor closed hands the focus to its nearest drawn ancestor. Selection and
 * the row menu are per row, as without a tree: a parent's box picks the parent alone, and the
 * header box works on the drawn rows, so the children of a closed row are neither added nor
 * removed. `treeFlat` draws every row at level 1 in the given order, a plain table, with no caret
 * and no indent; with `rowPath` the first cell draws the ancestors joined by " / " in
 * `--muted-foreground` before the content, in the same run of text (inside a truncating column's
 * cut text and a row link's text, so it is cut or wraps with the name and never overflows its
 * cell; `--foreground` on a chosen row). The path is ordinary cell text, read when a reader walks
 * the cells, and the row carries no description that would say it twice. Without `parentKey`,
 * none of the tree props does anything.
 *
 * THE FOOTER slot is drawn inside the table, as `TableFooter` with one cell across every column,
 * in every state (loading, empty, every column hidden). A `Pagination` is its usual content.
 *
 * THE TOTALS ROW (the `footer-cell:<key>` slots) is a second row of that `TableFooter`, before the
 * footer's when both are given: one cell per drawn column, a hidden column drawing none, each told
 * nothing and taking its column's `align` and `class` (not `cellClass`, which is the body's), its
 * width from the column's head, and an empty cell under the box, the caret and the actions
 * columns, so it lines up under a grouped table and a tree as under a flat one. It is drawn in
 * every state while a column is left, at the `TableFooter`'s `font-medium`, with no hover wash and
 * no wash while a control in it is open; under `flush` its actions cell is pinned with the head's
 * opaque wash. It is no record: no key, no box, no press, no menu, no tab stop of its own, out of
 * the arrows, `Home` and `End`, and out of every count the table says. A total is never cut: in a
 * `truncate` column its cell takes the body's `max-w-0`, so a long total never widens the column
 * the body cuts, and wraps instead.
 *
 * WRAPPING COLUMNS (`wrap`). A wrapping column's body cells break their lines, and long words
 * anywhere (`wrap-anywhere`), instead of forcing a sideways scroll, and so does its total. Safari
 * reads `overflow-wrap: anywhere` from 15.4; an older one breaks at spaces only and lets a long
 * word overflow, as every column did before. Its head keeps its one line, so the label is never
 * cut. A head with no width of the caller's (no `width` or `minWidth`, and no bare `w-*` or
 * `min-w-*` in `class` or `headClass`) keeps a 12rem floor, merged before the caller's classes, so
 * the one-line columns beside it never squeeze it to a word per line; above it the column takes
 * the room the others leave, except beside a `truncate` column with no `width`, whose head asks
 * for all of it: the wrapping column then holds its floor. While a drawn column wraps, every cell
 * of every row and of the totals row sits at its top (`align-top`, each cell's own class, merged
 * before `class` and `cellClass`, so a caller's `align-*` on a column still wins), and a tree's
 * indent and caret and a flat row's path stay on the label's first line; a group's header is one
 * cell across the row and is untouched, and grouped rows wrap like any other. Tables with no
 * wrapping column keep their cells in the middle. At the top, the 20px box and caret and the 22px
 * kebab reach 1px to 3px past the body's 18.75px first line, up to 6px at the denser steps, and at
 * the touch size the 28px box and the 48px kebab put their middles 5px and 9px below the first
 * line's (from the classes, not measured in a browser, nor is the room the column takes). A
 * wrapping row link draws its ring round each line. `truncate` wins over `wrap` on the same
 * column, with one warning in development, and so does `virtual`, which draws every row on one
 * line: there `wrap` is ignored, with one warning. The cards wrap every value already, so `wrap`
 * changes nothing there. Every class is direction-neutral, and on paper the column wraps as on
 * screen.
 *
 * A COLUMN PINNED TO THE START (`pinned: 'start'`). In a `flush` table the column stays in view
 * while the others scroll sideways, as the actions cell does at the other edge, with the same fill
 * and washes and no edge of its own. The selection box and the expand caret are pinned before it,
 * several pinned columns sit side by side, and each keeps its place in the order, the column menu's
 * reorder included. The totals and the head are pinned with it; a group's band and an expanded
 * panel span the table and are not. A box so narrow that the pins of both edges would take more
 * than two thirds of it pins no column at the start.
 *
 * WRAPPING ACTIONS (`actionsWrap`). The trailing `actions` cell then wraps on the same terms: its
 * head takes the 12rem floor, which is the column's width, also where `flush` pins it, and `virtual`
 * ignores it with a warning of its own. A `Button` in it never breaks (its label is
 * `whitespace-nowrap`), and one that does not fit beside the last starts a new line. On a card the
 * actions take half of the head line at the most (`CARD_ACTIONS_WRAP`), so a long reason never
 * pushes the title off it.
 *
 * CARDS (`cardsBelow`). While the viewport is narrower than the breakpoint named (`'md'` asks
 * `(max-width: 767px)`), or while the media query a string in parentheses matches, the rows are
 * drawn as a list of cards in the table's place: the table element is not drawn at all (core's
 * `cardsQuery`; a misspelt name throws). On the server, in jsdom and in the first render of a
 * hydrated page the table is drawn, and the cards follow on mount. A card's head line holds the
 * panel's caret, the box, the title (`cardTitleColumn`, else `rowLinkColumn`, else the first drawn
 * column; it carries the row link), the status (`cardStatusColumn`) and the `actions` slot and
 * kebab; every other drawn column is a labelled field (`dl`), in the order the table draws them,
 * unless it says `card: false` (`cardParts`). Values wrap; an empty one prints a dash read as
 * `descriptionEmpty`. A column with an empty label is drawn under the fields with no term. The
 * `cell:<key>` slot draws every value in both layouts and is told which (`layout`). The list is
 * `ul role="list"` and takes the table's name; a card is an `li` with the row's states, washes,
 * press, menu and keys, its ring the recipe's outset one (inset under `flush`). The heads' sort
 * becomes one sort control in the toolbar, an outline `Button` opening the heads' menu
 * (`sortEntries`), named `tableSortNamed` while a sort is in force; the head's box becomes a
 * select-all row with `tableSelectAllRows` printed; the column menu keeps its glyph alone. Groups
 * are a band above a nested list, a panel opens inside its card, the first load and the empty state
 * are a box with the card's edge, the reload bar runs above the list and the footer sits under it;
 * the cards draw no totals row (`footer-cell:<key>`). A right-click opens the row menu at the
 * pointer only from a mouse; a touch's long press is the browser's. Crossing the breakpoint while a
 * row or a card, or a control in it, holds focus moves focus to the same row in the other layout:
 * to the same control (its box, its link, its kebab, the control at the same place in its panel),
 * else to the row when it is a stop, else to its first control, else to the stop at its position;
 * never to the page. A TREE'S CARDS (`parentKey` without `treeFlat`) are every row the tree draws,
 * in its order, each level one 16px step further in on the inline start side, three steps at the
 * most and never more than `treeIndentLimit`; under `flush` the card keeps its width and its
 * content moves, so the rule, the wash, the ring and the current row's bar stay whole. A card
 * deeper than its indent prints its `rowPath`, joined by " / ", on a line above the title (without
 * `rowPath` it prints nothing, and its level is still said). The tree's caret folds a card's
 * children from the head's start, and a card with none keeps the caret's place empty. The list is
 * the tree's `treegrid`, named as the table is, each card a `row` with its level, position and
 * expanded state holding one `gridcell`, from `div`s, because a list item can say none of the
 * three; the keys, the one tab stop and the hand-over of a folded card's focus are the tree's.
 * Selection is per card, and select-all takes the drawn cards. `treeFlat` draws the flat list, the
 * path before the title. No card is dragged or takes a drop, as in a flat list: a row action is the
 * way there. The control size is the application's: with `data-brix-control-size="touch"` the box,
 * the kebab, a caret, the select-all row, the sort control and the column menu's trigger are 48px
 * targets.
 *
 * DRAGGING ROWS (`rowDraggable`, `canDrop`). With `rowDraggable` (`true`, or a function of the
 * row, as `rowActivatable` is spelled) a body row of the table layout is `draggable`, a press on
 * any part of it starting the drag, a link or a picture included. The drag carries the row's key,
 * or, from a chosen row, every chosen key in the selection's order, the keys of rows not on this
 * page included; `dragItems` says what each key is (core's `defaultDragItems` when left out) and
 * `dragId` is the payload's source. The payload is core's (`writeDragItems`): its JSON, a line of
 * text per item, and a chip pictured under the pointer that names the row, or counts the rows
 * (`dataTableDragCount`). The rows it carries fade while it lasts; `rowDragStart` says it began. A
 * drag that follows a touch is cancelled, so a finger scrolls the table. With `canDrop` a row it
 * answers `true` for takes what is dragged over it: the row is marked with a 10% `--primary` wash
 * inside a dashed `--primary` edge and `data-drop-target`, the drop is claimed with the row's
 * label (so a `DropArea` round the table stands back), and a drop on it emits `rowDrop` with the
 * key and the drop's own event, which the caller reads (`readDragItems`, `readDroppedFiles`). A
 * marked row's cells take the body ink; a caller's own `text-muted-foreground` inside a
 * `cell:<key>` slot keeps its ink, so switch it while `data-drop-target` is on the row. Neither
 * applies to the cards. The keyboard way is the caller's: a "Move to…" row action and selection
 * button (`moveTo`) opening a dialog of its own. What a draggable row costs: a native drag of a
 * link or a picture inside a row the function refuses, or after a touch press, is cancelled
 * rather than handed to the engine; a mouse cannot select text in a draggable row's cells; and in
 * Firefox a click or a selection inside a field in a draggable row may be taken by the drag (not
 * measured). The rows are read when the `rows` array changes: an item changed in place, in the
 * same array, is not seen. A drag that a target inside the table took (a crumb in the toolbar, a
 * drop area in a cell) is that target's alone: no row is marked and no drop is handed on. A
 * consumer's own `dragover` on the root runs first and counts the same, so one that calls
 * `preventDefault()` turns the marking off.
 *
 * WINDOWED ROWS (`virtual`). Only the rows in view, and `VIRTUAL_OVERSCAN` rows beyond each edge,
 * are in the document, between two `aria-hidden` spacer rows that keep the scroll height of the
 * whole list; the table's own box scrolls on both axes, at most `virtualHeight` tall
 * (`'min(70vh, 40rem)'`). Every row is as tall as the first one drawn, measured and followed
 * through every density and the touch size, so a windowed table draws one line per row, and every row
 * should have the same height: a difference below a pixel is taken as none, and one above it may
 * leave the scroll height a little off. The server
 * and the first client render draw the first `VIRTUAL_INITIAL_ROWS` rows. A flush table's header
 * sticks to the top of the box on the opaque wash its pinned actions head draws; any other windowed
 * header sticks below the box's 4px ring room, where it rests, on the surface `stickySurface` names
 * (`'page'`, the default, or `'card'`), with its 1px rule always and a lifted shadow while the box
 * is scrolled (`data-stuck` on the header row). The column widths the first window draws are
 * measured and held (`table-fixed`), and measured again when the visible columns, the box's width
 * or the row height change. The tab stop, the row whose menu is open and the row that holds focus
 * stay drawn wherever the scroll is. The keys reach rows that are not drawn: the arrows, `Home`,
 * `End`, and `PageUp` and `PageDown`, which move by the rows that fit under the header and are
 * taken only here. The header box picks every row, drawn or not; a Shift-press on a row's box sets
 * the range from the last box pressed without Shift, and Ctrl+A or Cmd+A on a row or a box picks
 * every row, both only here. While it draws rows, the table carries `aria-rowcount` (the header,
 * the rows or `rowCount`, the loading row, the totals row and the footer) and every drawn row its
 * `aria-rowindex`, the totals row and the footer's counted after every row, windowed or not:
 * neither is windowed, and both sit after the last spacer.
 * Near the end (within a page of rows) it emits `endReached`, once until the number of rows changes
 * or the window leaves the end, never while `loading` or `loadingMore`, and again as either ends.
 * `loadingMore`, in any table with rows, draws the loading row after the last row, and in the cards
 * a `role="status"` line (`data-slot="data-table-cards-more"`, a spinner and `loadingText`, else
 * `tableLoading`) after the list and before the footer. `virtual` is ignored, with one warning in
 * development, with `groupKey`, with a tree (`parentKey` without `treeFlat`) and with an `expanded`
 * slot, and silently while the cards are drawn: the table is then drawn exactly as without it.
 *
 * SELECTED COUNT (`selectionCount`, with `selectedKeys`, in the table and the cards). While rows
 * are chosen the toolbar leads with "Selected: {count} of {total}" (`tableSelectedCount`; the count
 * is `selectedKeys.length`, which can pass the total when chosen keys' rows are not loaded, the
 * total `rows.length`, both grouped in the page's language) and a Clear selection button, which
 * emits `update:selectedKeys` with `[]` and moves focus to the header box, or where that is
 * disabled the first sort head, else the table's box. A visually hidden `role="status"` line
 * (`data-slot="data-table-status"`), there from mount and empty at rest, takes the count's words
 * once the selection has rested for 500 ms, so a range is one announcement: the count, its label or
 * the language changing arms it, and a page that lands and moves the total does not.
 *
 * BACK TO TOP (`backToTop`, with `virtual`, in the table only: the cards draw no pill). Once the
 * box has scrolled more than its own height a pill (`data-slot="data-table-back-to-top"`,
 * `tableBackToTop`) is drawn centred at the box's foot, and stays while it holds focus. A press
 * scrolls the box to the top at once and moves focus to the first row when rows are stops, else the
 * header box unless it is disabled, else the first sort head, else the table's box (given
 * `tabindex="-1"` the first time it needs it). The head's lift and the pill read the box's scroll
 * position on every scroll and once as the window starts, so a box that mounts already scrolled
 * draws them at once.
 *
 * RESERVED ROWS (`reserveRows`, with `virtual` and a `rowCount` above `rows.length`). The scroll
 * height is that of `rowCount` rows, and each reserved index the window draws is a placeholder row
 * (`data-slot="data-table-placeholder-row"`, `aria-hidden`, no `data-body-row`, no key): a skeleton
 * line in each column's cell, at a fixed width per column and the column's alignment, and empty box
 * and actions cells, each as tall as the window counts a row (a loaded row's measured height, which
 * follows the control size). The window reaches the end of the loaded rows wherever it sits among
 * them, so `endReached` is emitted again each time a page lands, until the window is covered. While
 * placeholder rows are reserved the loading row is neither drawn nor counted under `loadingMore`;
 * the hidden status line says `loadingText` (else `tableLoading`) instead, at once, and is empty
 * again when the page lands. With nothing reserved (no `rowCount`, or none above `rows.length`) the
 * ordinary loading row is drawn and counted.
 *
 * @slot cell:<key> { row: T, layout: 'table' | 'card' } - The body of the cell in the column with
 * that key, in the table and on a card (a title, a status or a field's value). A key without one
 * draws an empty cell, and an empty field on a card.
 * @slot footer-cell:<key> - - The cell in the column with that key in the totals row, a row of one
 * cell per drawn column in the table's footer, before the `footer` slot (a total under each
 * column). It is told nothing, as a total belongs to no row. A key without one draws an empty
 * cell, and so do the box, caret and actions columns. Given for at least one key, the row is
 * drawn; the cards draw none.
 */
const props = withDefaults(
    defineProps<DataTableProps<T> & /* @vue-ignore */ ElementPassThrough>(),
    {
        loading: false,
        loadingText: undefined,
        emptyText: undefined,
        rowActivatable: false,
        expandedKeys: () => [],
        flush: false,
        groupKey: undefined,
        collapsedGroups: () => [],
        groupLabel: undefined,
        // No default: `undefined` is the switch that leaves the box column out.
        selectedKeys: undefined,
        selectable: undefined,
        selectOnPress: false,
        // No default: `undefined` is the switch that has the table hold the visible columns.
        visibleKeys: undefined,
        columnMenu: true,
        columnOrder: 'columns',
        columnReorder: false,
        sortCycle: 'with-none',
        rowHref: undefined,
        rowLinkLabel: undefined,
        rowLinkColumn: undefined,
        rowLinkMenu: false,
        error: undefined,
        rowLabel: undefined,
        // No default: `undefined` is a table that does not sort.
        sort: undefined,
        rowActions: undefined,
        actionsWrap: false,
        parentKey: undefined,
        // No default: `undefined` is the switch that has the table hold the open rows.
        openKeys: undefined,
        treeFlat: false,
        rowPath: undefined,
        treeIndentLimit: 4,
        cardsBelow: undefined,
        cardTitleColumn: undefined,
        cardStatusColumn: undefined,
        virtual: false,
        virtualHeight: 'min(70vh, 40rem)',
        rowCount: undefined,
        loadingMore: false,
        stickySurface: 'page',
        selectionCount: false,
        backToTop: false,
        reserveRows: false,
        rowDraggable: false,
        dragItems: undefined,
        dragId: undefined,
        canDrop: undefined,
    },
);

const emit = defineEmits<{
    /** Asked for with the new keys, after a toggle, a show-all or a reset in the column menu. */
    (e: 'update:visibleKeys', keys: string[]): void;
    /** Asked for with the next sort, after a press on a head or a pick in a head's menu. */
    (e: 'update:sort', sort: TableSort): void;
    /**
     * A press on a row's data cells, or Enter on the row itself, with that row; only when
     * `rowActivatable` is set.
     */
    (e: 'rowActivate', row: T): void;
    /** Asked for with the new keys, after a caret or Escape opens or closes a row's panel. */
    (e: 'update:expandedKeys', keys: (string | number)[]): void;
    /** Asked for with the new keys, after a group header is folded or unfolded. */
    (e: 'update:collapsedGroups', keys: (string | number)[]): void;
    /** Asked for with the new keys, after a row's box or the header box is pressed. */
    (e: 'update:selectedKeys', keys: (string | number)[]): void;
    /** Asked for with the new keys, after a tree row's caret or a side arrow opens or closes it. */
    (e: 'update:openKeys', keys: (string | number)[]): void;
    /** The windowed rows reached near the last row. */
    (e: 'endReached'): void;
    /** The error's "Try again" was pressed; without a listener no button is drawn. */
    (e: 'retry'): void;
    /** Something was dropped on a row `canDrop` took it for: the row's key and the drop's event. */
    (e: 'rowDrop', payload: { key: string | number; event: DragEvent }): void;
    /** A drag of rows began, after its payload was written: the keys it carries. */
    (e: 'rowDragStart', payload: { keys: (string | number)[]; event: DragEvent }): void;
    /**
     * A right-click on a body row the table opens no menu of its own for (no `rowActions`, or none
     * for that row), or the ContextMenu key or Shift+F10 on such a row while it holds focus: the
     * row and the event (`contextmenu`, or the key's `keydown`). The table does not prevent the
     * event's default: call `event.preventDefault()` to keep the browser's menu away.
     */
    (e: 'rowContextmenu', row: T, event: MouseEvent | KeyboardEvent): void;
    /**
     * A row's menu opened or closed, however it did: the row and whether its menu is open. Emitted
     * before the menu takes the focus, so the selection may be changed in it.
     */
    (e: 'rowMenuOpenChange', row: T, open: boolean): void;
}>();

// One `cell:<key>` slot per column renders that column's cell body; `actions` renders the
// trailing per-row actions cell (not a DataTableColumn, so the ColumnMenu never lists it).
// `toolbar` lets the caller own the toolbar row (its filters etc.) and place the table's
// column menu in it via the `columnMenu` component; unused, the control renders alone,
// right-aligned.
// `expanded` renders a full-width panel under its row; providing it is what turns the
// whole feature on, including the leading caret column.
const slots = defineSlots<
    {
        /**
         * The trailing per-row actions cell. Given, the column is drawn; the column menu never
         * lists it.
         */
        actions?(props: { row: T }): unknown;
        /**
         * The caller's toolbar row (its filters etc.), given the table's column menu to place in
         * it. Not given, the menu is drawn alone, right-aligned.
         */
        toolbar?(props: { columnMenu: FunctionalComponent }): unknown;
        /**
         * A full-width panel under its row. Given, it turns the whole feature on, including the
         * leading caret column. The panel is drawn at the width of the table's visible scroll box,
         * not of the table, and stays in view while wide row cells scroll sideways: the table
         * writes that width to `--brix-table-visible-width` on its scroll box.
         */
        expanded?(props: { row: T }): unknown;
        // A LINK, A FIELD OR A LABEL IN HERE KEEPS ITS OWN CLICK; A BUTTON DOES NOT. The whole
        // header toggles the group, and `onGroupClick` excludes `a, input, select, textarea, label`
        // from that — deliberately not `button`, because the group's own caret is a button with no
        // click of its own and folds the group by bubbling into this handler. So a consumer's
        // action button placed here fires its own handler AND folds the group.

        /**
         * The header row of one group, given its key, the rows it draws while unfolded and whether
         * it is folded. In a tree (`parentKey` without `treeFlat`) the rows are the tree as drawn,
         * each open row followed by its children, so a row under a closed row is not among them,
         * nor a second row whose key is already given; otherwise they are the group's run of rows
         * as given. A press on it folds or unfolds the group; a link, a field or a label inside
         * keeps its own click, but a button also folds the group, so put such an action in the
         * row's `actions` cell.
         */
        group?(props: { groupKey: string | number; rows: T[]; collapsed: boolean }): unknown;
        /** The glyph of every row caret and group caret. Defaults to a chevron. */
        'expand-icon'?(): unknown;
        /** The column menu trigger's leading glyph. */
        'columns-icon'?(): unknown;
        /** The column menu trigger's trailing glyph. */
        'chevron-icon'?(): unknown;
        /** The column menu's search glyph. */
        'search-icon'?(): unknown;
        /** The card list's sort control's leading glyph. Defaults to up and down chevrons. */
        'sort-icon'?(): unknown;
        /**
         * What the empty row says, in place of `emptyText`: an `EmptyState` (`size="block"`) is
         * its usual content. Drawn inside the empty row's cell, which then lets it wrap.
         */
        empty?(): unknown;
        /**
         * The table's footer: one row inside the table, across every column, drawn in every
         * state. A `Pagination` is its usual content.
         */
        footer?(): unknown;
    } & {
        [K in `cell:${string}`]?: (props: { row: T; layout: 'table' | 'card' }) => unknown;
    } & {
        [K in `footer-cell:${string}`]?: () => unknown;
    }
>();

const labels = useFamilyLabels(DATA_TABLE_LABELS);
// The sort in force: none in a table that was given none.
const currentSort = computed(() => props.sort ?? null);
const loadingLabel = computed(() => props.loadingText ?? labels.value.tableLoading);
const emptyLabel = computed(() => props.emptyText ?? labels.value.tableEmpty);

const hasActions = computed(() => slots.actions !== undefined || props.rowActions !== undefined);
const hasExpansion = computed(() => slots.expanded !== undefined);
// The custom property the table writes on its scroll box, and the panel's wrapper that reads it.
// `start-0` is logical, so the wrapper holds the start edge in either reading direction. A flush
// table pads its first and last cell 16px, which the single panel cell is both of; the flush
// wrapper takes that padding back with a negative margin and restates it inside, so the box it
// draws is exactly the visible width.
const VISIBLE_WIDTH = '--brix-table-visible-width';
const PANEL = 'sticky start-0 w-[var(--brix-table-visible-width,auto)]';
const PANEL_FLUSH = '-mx-4 px-4';
// Bound at all, `[]` included: the switch for the box column.
const hasSelection = computed(() => props.selectedKeys !== undefined);

// THE SELECTED COUNT (`selectionCount`): drawn while anything is chosen, and read by the status
// line once the selection has rested.
const language = useLanguageOrRuntime(() => undefined);
const countShown = computed(
    () => props.selectionCount && hasSelection.value && (props.selectedKeys?.length ?? 0) > 0,
);
const countNumber = computed(() => new Intl.NumberFormat(language.value));
const countWords = computed(() =>
    formatLabel(labels.value.tableSelectedCount, {
        count: countNumber.value.format(props.selectedKeys?.length ?? 0),
        total: countNumber.value.format(props.rows.length),
    }),
);
// The hidden status line is drawn only for a table that has something to say.
const statusDrawn = computed(() => props.selectionCount || (windowed.value && props.reserveRows));
const restedCount = ref('');
// The loading words are said at once; the count's words once the selection has rested.
const statusText = computed(() => (reserveLoading.value ? loadingLabel.value : restedCount.value));
let statusTimer: ReturnType<typeof setTimeout> | undefined;
// Said while the loading words held the line, so it is said once they leave.
let countOwed = false;
// The count is said when the selection or its wording changes, never because a page landed and
// moved the total: the key holds the count, the label and the language, and not the rows.
watch(
    () =>
        countShown.value
            ? [props.selectedKeys?.length, labels.value.tableSelectedCount, language.value].join(
                  '|',
              )
            : '',
    () => {
        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => {
            if (reserveLoading.value) {
                countOwed = true;
                return;
            }
            restedCount.value = countShown.value ? countWords.value : '';
        }, SELECTION_REST_MS);
    },
);
onBeforeUnmount(() => clearTimeout(statusTimer));

/**
 * Focus for a control that is about to leave or has moved the view (Clear selection, Back to
 * top): the header box unless it is disabled, else the first sort head (or the cards' sort
 * control), else the table's box, which is given `tabindex="-1"` the first time it needs it.
 */
function focusFirstStop(): void {
    const root = rootEl.value;
    if (root === null || root === undefined) {
        return;
    }
    const header = root.querySelector<HTMLElement>('[data-testid="data-table-select-all"]');
    const stops = [
        header !== null && !header.matches(':disabled, [aria-disabled="true"]') ? header : null,
        root.querySelector<HTMLElement>('[data-testid="sortable-head-button"]'),
        root.querySelector<HTMLElement>('[data-testid="data-table-sort-control"]'),
    ];
    for (const target of stops) {
        target?.focus();
        if (target !== null && document.activeElement === target) {
            return;
        }
    }
    const frame = root.querySelector<HTMLElement>(
        '[data-slot="table-container"], [data-slot="data-table-cards"]',
    );
    if (frame === null) {
        return;
    }
    if (!frame.hasAttribute('tabindex')) {
        frame.setAttribute('tabindex', '-1');
    }
    frame.focus();
}

// Clear selection leaves with the selection, so focus goes to the next stop first.
function clearSelection(): void {
    focusFirstStop();
    emit('update:selectedKeys', []);
}

/**
 * The count line and its Clear selection button, drawn while anything is chosen. One component in
 * the toolbar branches that draw it, so they draw the same markup.
 */
const CountLine: FunctionalComponent = () =>
    countShown.value
        ? h(SelectionCount, {
              slotName: 'data-table-selection',
              words: countWords.value,
              clearLabel: labels.value.tableClearSelection,
              size: 'xs',
              clearTestid: 'data-table-clear-selection',
              onClear: clearSelection,
          })
        : null;

/**
 * The toolbar of a table given `cardsBelow`: the sort control (its `sort` slot), then the toolbar
 * slot or the column menu (its default slot). With `selectionCount` the count leads and, without a
 * toolbar slot, a spacer comes before the rest. Without `selectionCount` it returns exactly the two
 * parts the template drew before the count, so that table's server markup is unchanged.
 */
const CardsToolbar: FunctionalComponent = (_, { slots: parts }) => {
    const sort = (parts.sort?.() ?? []).map(emptyAnchor);
    const rest = parts.default?.() ?? [];
    if (!props.selectionCount) {
        return [...sort, ...rest];
    }
    return [
        h(CountLine),
        ...sort,
        ...(slots.toolbar === undefined ? [h(CountSpacer)] : []),
        ...rest,
    ];
};

/** A slot's absent `v-if` anchor, drawn empty as the compiled template draws it on a server. */
function emptyAnchor(part: VNode): VNode {
    return part.type === Comment ? createCommentVNode() : part;
}

/**
 * The root's foot, after the box and its footer (which are inside it), so the root's foot is the
 * box's: the drag preview (its default slot), then the pill and the status line (its `foot` slot).
 * A table with neither `backToTop` nor a status line draws the preview alone, as one node, exactly
 * as the template drew it before them, so that table's server markup is unchanged.
 */
const RootFoot: FunctionalComponent = (_, { slots: parts }) => {
    const preview = (parts.default?.() ?? []).map(emptyAnchor);
    if (failed.value && props.rows.length > 0) {
        return [...(parts.error?.() ?? []), ...preview, ...(parts.foot?.() ?? [])];
    }
    if (!props.backToTop && !statusDrawn.value) {
        return preview[0] ?? null;
    }
    return [...preview, ...(parts.foot?.() ?? [])];
};

/** The spacer after the count, drawn without a toolbar slot: it sends the rest to the end. */
const CountSpacer: FunctionalComponent = () =>
    countShown.value ? h('span', { 'aria-hidden': 'true', class: SELECTION_SPACER }) : null;

const expanded = computed(() => new Set(props.expandedKeys));

function isExpanded(row: T): boolean {
    return expanded.value.has(props.rowKey(row));
}

// One scope per table instance, so the same key in two tables does not share a panel id. Vue
// counts these per application: two separately mounted applications on one page need an
// `app.config.idPrefix` each, or their scopes are equal.
const tableScope = useId();

// Stable per row, so the caret can point at the panel it opens.
function panelId(row: T): string {
    return rowPanelId(tableScope, props.rowKey(row));
}

function toggleRow(row: T): void {
    const key = props.rowKey(row);
    emit(
        'update:expandedKeys',
        isExpanded(row)
            ? props.expandedKeys.filter((k) => k !== key)
            : [...props.expandedKeys, key],
    );
}

// TREE ROWS. A tree is drawn with `parentKey`, unless `treeFlat` lays it out as a plain list.
const isTree = computed(() => props.parentKey !== undefined && !props.treeFlat);
const isFlatTree = computed(() => props.parentKey !== undefined && props.treeFlat);
// Whether a row opens: `rowActivatable` for the whole table, or its answer for this row.
function activates(row: T): boolean {
    return isRowActivatable(props.rowActivatable, row);
}
// Whether the rows themselves choose, and not only their boxes.
const choosesRows = computed(() => props.selectOnPress && hasSelection.value);
// Whether a keyboard reaches a row: every row of a tree and of a table whose rows choose, and an
// activatable row of a flat table.
function isStop(row: T): boolean {
    return isTree.value || choosesRows.value || activates(row);
}
// Whether a row is the current row (`currentKey`): the caller's key, compared with `rowKey`.
function isCurrent(row: T): boolean {
    const key = props.currentKey;
    return key !== undefined && key !== null && props.rowKey(row) === key;
}

// The open rows the table holds itself while `openKeys` is unbound.
const ownOpen = ref<(string | number)[]>([]);
const openList = computed(() => props.openKeys ?? ownOpen.value);
const openSet = computed(() => new Set(openList.value));

function setOpen(key: string | number, on: boolean): void {
    const list = openList.value;
    if (list.includes(key) === on) {
        return;
    }
    const next = on ? [...list, key] : list.filter((k) => k !== key);
    if (props.openKeys === undefined) {
        ownOpen.value = next;
    }
    emit('update:openKeys', next);
}

// One step of indent: the caret's 20px and its 4px gap, so a child's caret sits under its
// parent's content.
const TREE_STEP_PX = 24;
// One step of a tree card's indent, and the most steps a card takes (issue #332's approved page,
// 1-A): 48px in all, so the deepest card keeps its width on a phone.
const CARD_STEP_PX = 16;
const CARD_STEPS = 3;
// The marker a row deeper than the indent limit starts with.
const TREE_DEEP_MARKER = '… / ';
// The first cell of a tree row: the indent, the caret's room and the content, on one line.
const TREE_CELL = 'flex min-w-0 items-center gap-1';
// The marker of a row past the limit: muted, kept whole (three characters).
const TREE_MUTED = 'text-muted-foreground shrink-0 whitespace-pre';
// The path of a flat row: muted, and part of the label's own run of text, so it wraps or is cut
// with the label and never pushes past its cell.
const TREE_PATH = 'text-muted-foreground';

const treeLimit = computed(() => Math.max(1, Math.floor(props.treeIndentLimit) || 1));

// The rows as the body draws them: one section per group, or a single headless section
// holding every row when the table does not group.
const plainSections = computed<{ key: string | number | null; rows: T[] }[]>(() => {
    const groupKey = props.groupKey;
    if (groupKey === undefined) {
        return [{ key: null, rows: props.rows }];
    }
    const out: { key: string | number; rows: T[] }[] = [];
    for (const row of props.rows) {
        const key = groupKey(row);
        const last = out.at(-1);
        if (last !== undefined && last.key === key) {
            last.rows.push(row);
        } else {
            out.push({ key, rows: [row] });
        }
    }
    return out;
});

// A tree is built inside each section: what `treeRows` says of the rows it draws, in its order.
const treeSections = computed<TreeRow<T>[][] | null>(() => {
    const parentKey = props.parentKey;
    if (!isTree.value || parentKey === undefined) {
        return null;
    }
    return plainSections.value.map((section) =>
        treeRows(section.rows, props.rowKey, parentKey, openSet.value),
    );
});

const sections = computed<{ key: string | number | null; rows: T[] }[]>(() => {
    const tree = treeSections.value;
    return tree === null
        ? plainSections.value
        : plainSections.value.map((section, i) => ({
              key: section.key,
              rows: tree[i]!.map((t) => t.row),
          }));
});

const treeInfo = computed(
    () => new Map((treeSections.value ?? []).flat().map((t) => [t.key, t] as const)),
);

function treeOf(row: T): TreeRow<T> | undefined {
    return treeInfo.value.get(props.rowKey(row));
}

/** The path a flat row draws before its content, or `''` for none. */
function flatPath(row: T): string {
    if (!isFlatTree.value || props.rowPath === undefined) {
        return '';
    }
    return props.rowPath(row).join(' / ');
}

// The tree's attributes on a body row: the treegrid's in tree mode, none in flat mode, where
// the path is drawn as the cell's own text.
function treeRowAttrs(row: T): Record<string, string | number | boolean | undefined> {
    const info = treeOf(row);
    if (info !== undefined) {
        return {
            'aria-level': info.level,
            'aria-setsize': info.setSize,
            'aria-posinset': info.position,
            'aria-expanded': info.hasChildren ? info.open : undefined,
        };
    }
    return {};
}

// The nearest ancestor of `key` that is drawn, walking the given rows' parents.
function drawnAncestor(key: string | number, drawn: readonly (string | number)[]) {
    const parentKey = props.parentKey;
    if (parentKey === undefined) {
        return null;
    }
    const parents = new Map(props.rows.map((row) => [props.rowKey(row), parentKey(row)]));
    let at = parents.get(key) ?? null;
    for (let step = 0; at !== null && step < props.rows.length; step += 1) {
        if (drawn.includes(at)) {
            return at;
        }
        at = parents.get(at) ?? null;
    }
    return null;
}

// A caret press opens or closes its row and puts the focus on that row, so the keys go on from
// where the pointer acted; its pointer down is cancelled, so the caret never holds focus itself.
function onTreeCaret(event: MouseEvent, row: T): void {
    const info = treeOf(row);
    if (info === undefined) {
        return;
    }
    setOpen(info.key, !info.open);
    if (event.currentTarget instanceof Element) {
        event.currentTarget.closest<HTMLElement>('[data-body-row]')?.focus();
    }
}

// The first drawn column's frame: the tree cell (indent, caret, marker, content) in tree mode,
// the path before the content in flat mode, and nothing at all otherwise, so a table without a
// tree draws exactly what it drew.
type Frame =
    | { kind: 'tree'; info: TreeRow<T>; row: T; wraps: boolean }
    | { kind: 'flat'; path: string; row: T; wraps: boolean };

function frameOf(row: T, column: DataTableColumn): Frame | null {
    if (column.key !== visibleColumns.value[0]?.key) {
        return null;
    }
    const wraps = wrapsColumn(column);
    const info = treeOf(row);
    if (info !== undefined) {
        return { kind: 'tree', info, row, wraps };
    }
    const path = flatPath(row);
    return path === '' ? null : { kind: 'flat', path: `${path} / `, row, wraps };
}

const TreeFrame: FunctionalComponent<{ frame: Frame | null }> = ({ frame }, { slots }) => {
    if (frame === null) {
        return slots.default?.();
    }
    // A local: `parity:check` would read `frame` in a class position as the table's other `frame`.
    const wrapsLabel = frame.wraps;
    const treeCell = cn(TREE_CELL, wrapsLabel && TREE_CELL_WRAP);
    if (frame.kind === 'flat') {
        // The path itself is drawn by `CellRun`, inside the cell's own text.
        return h('span', { class: treeCell }, [
            h(
                'span',
                { 'data-slot': 'data-table-tree-label', class: 'min-w-0' },
                slots.default?.(),
            ),
        ]);
    }
    const { info, row } = frame;
    const steps = Math.min(info.level - 1, treeLimit.value);
    const deep = info.level - 1 > treeLimit.value;
    const icon = slots['expand-icon'];
    const children: VNode[] = [
        info.hasChildren
            ? h(
                  ExpandCaret,
                  {
                      expanded: info.open,
                      focusable: false,
                      'aria-label': caretName(row, info.open),
                      onMousedown: (event: MouseEvent) => event.preventDefault(),
                      onClick: (event: MouseEvent) => onTreeCaret(event, row),
                  },
                  icon === undefined ? undefined : { icon },
              )
            : h('span', {
                  'data-slot': 'data-table-tree-leaf',
                  'aria-hidden': 'true',
                  class: 'size-5 shrink-0',
              }),
    ];
    if (deep) {
        children.push(
            h(
                'span',
                {
                    'data-slot': 'data-table-tree-deep',
                    'aria-hidden': 'true',
                    title: props.rowPath?.(row).join(' / '),
                    class: TREE_MUTED,
                },
                TREE_DEEP_MARKER,
            ),
        );
    }
    children.push(
        h(
            'span',
            {
                'data-slot': 'data-table-tree-label',
                class: cn('min-w-0', info.hasChildren && 'font-semibold'),
            },
            slots.default?.(),
        ),
    );
    return h(
        'span',
        {
            'data-slot': 'data-table-tree-cell',
            class: treeCell,
            style: { paddingInlineStart: `${steps * TREE_STEP_PX}px` },
        },
        children,
    );
};
TreeFrame.props = ['frame'];

/** The path a flat row draws in this column's text, or `''`: the first drawn column only. */
function pathRun(row: T, column: DataTableColumn): string {
    if (column.key !== visibleColumns.value[0]?.key) {
        return '';
    }
    const path = flatPath(row);
    return path === '' ? '' : `${path} / `;
}

// A cell's own content, with a flat row's path before it in the same run of text: inside the cut
// text of a truncating column, so the two are cut as one, and inside a row link's text. It is
// ordinary text, read with the cell.
const CellRun: FunctionalComponent<{ path: string; chosen: boolean }> = (run, { slots }) =>
    run.path === ''
        ? slots.default?.()
        : [
              h(
                  'span',
                  {
                      'data-slot': 'data-table-tree-path',
                      class: cn(TREE_PATH, run.chosen && 'text-foreground'),
                  },
                  h(BreakText, { text: run.path }),
              ),
              slots.default?.(),
          ];
CellRun.props = ['path', 'chosen'];

const collapsed = computed(() => new Set(props.collapsedGroups));

function toggleGroup(key: string | number): void {
    emit(
        'update:collapsedGroups',
        collapsed.value.has(key)
            ? props.collapsedGroups.filter((k) => k !== key)
            : [...props.collapsedGroups, key],
    );
}

// The whole header toggles its group, except the controls inside it (a link to the
// group's record keeps its own click).
function onGroupClick(event: MouseEvent, key: string | number): void {
    const target = event.target;
    if (target instanceof Element && target.closest('a, input, select, textarea, label')) {
        return;
    }
    toggleGroup(key);
}

const attrs = useAttrs();

// Escape closes what is open, from anywhere in the table — including from inside a panel,
// which is where focus usually is by then. Silent when nothing is open, so the key stays
// available to whatever encloses the table — and, on the path where it is NOT silent, it stops
// there: a table inside a Dialog otherwise collapsed its rows and closed the dialog on one
// key. The two halves are the same rule, which is that one Escape does one thing.
function onEscape(event: KeyboardEvent): void {
    if (!hasExpansion.value || props.expandedKeys.length === 0) {
        // On a row or its box it lets the selection go, before a dialog round the table hears it.
        if (choosesRows.value && chosen.value.size > 0 && rowHoldsFocus()) {
            if (takeListEscape(event)) {
                range = null;
                emit('update:selectedKeys', []);
            }
        }
        return;
    }
    emit('update:expandedKeys', []);
    event.stopPropagation();
}

const ownKeydown = withKeys(onEscape, ['escape']) as Listener;

// The visible columns the table holds itself while `visibleKeys` is unbound: a choice per
// column the user made in the menu, so a column added later shows as its `defaultVisible` says.
const ownChoices = ref<Record<string, boolean>>({});
// With `columnReorder`, the order the menu last gave; a column it does not name goes after.
const ownOrder = ref<string[]>([]);

const effectiveKeys = computed<string[]>(() => {
    if (props.visibleKeys !== undefined) {
        return props.visibleKeys;
    }
    const keys = props.columns
        .filter(
            (c) =>
                c.alwaysVisible === true || (ownChoices.value[c.key] ?? c.defaultVisible !== false),
        )
        .map((c) => c.key);
    if (!props.columnReorder || ownOrder.value.length === 0) {
        return keys;
    }
    const shown = new Set(keys);
    const ranked = new Set(ownOrder.value);
    return [
        ...ownOrder.value.filter((key) => shown.has(key)),
        ...keys.filter((key) => !ranked.has(key)),
    ];
});

function onMenuKeys(keys: string[]): void {
    if (props.visibleKeys === undefined) {
        const on = new Set(keys);
        ownChoices.value = Object.fromEntries(props.columns.map((c) => [c.key, on.has(c.key)]));
        if (props.columnReorder) {
            ownOrder.value = keys.slice();
        }
    }
    emit('update:visibleKeys', keys);
}

// The menu's order is drawn only in the order of the visible keys: say so once, in development.
let warnedReorder = false;
watch(
    () => props.columnReorder && props.columnOrder === 'columns',
    (drawsDefinitionOrder) => {
        if (drawsDefinitionOrder && !warnedReorder && process.env.NODE_ENV !== 'production') {
            warnedReorder = true;
            console.warn(
                "Warning: `DataTable` with `columnReorder` draws its columns in definition order.\n\nGive it `columnOrder: 'visibleKeys'`, or the order the column menu sets is not drawn.",
            );
        }
    },
    { immediate: true },
);

// Visibility is presentational only: hidden columns are simply not rendered.
const visibleColumns = computed(() =>
    orderedColumns(props.columns, effectiveKeys.value, props.columnOrder),
);
// The totals row: drawn while a footer cell is given and a column is left to put it under. A
// function read in render, not a computed: `slots` is not reactive, and render re-runs whenever a
// slot comes or goes. Without totals the template draws the footer in a branch of its own, so a
// table with no footer cell renders exactly what it rendered before the totals row.
const hasTotals = (): boolean =>
    Object.keys(slots).some((name) => name.startsWith('footer-cell:')) &&
    visibleColumns.value.length > 0;

// A `colspan` of 0 is read as 1 by the browser; say 1, so the number the table states is the
// number it means when no column is left.
const colspan = computed(() =>
    Math.max(
        1,
        visibleColumns.value.length +
            (hasActions.value ? 1 : 0) +
            (hasExpansion.value ? 1 : 0) +
            (hasSelection.value ? 1 : 0),
    ),
);

// No column to draw means no row to draw: a row of no cells is nothing, not a record.
const showsRows = computed(() => props.rows.length > 0 && visibleColumns.value.length > 0);
const failed = computed(() => props.error !== undefined && props.error !== '');

const chosen = computed(() => new Set(props.selectedKeys));

function isChosen(row: T): boolean {
    return chosen.value.has(props.rowKey(row));
}

function isSelectable(row: T): boolean {
    return props.selectable === undefined || props.selectable(row);
}

// The keys the header box works on: the rows the body draws, not those under a folded group,
// and only the rows `selectable` allows. With no row drawn (loading, empty, every column
// hidden) there are none, and the header box is disabled.
const pageKeys = computed<SelectionKey[]>(() => {
    if (!hasSelection.value || !showsRows.value) {
        return [];
    }
    return sections.value
        .filter((section) => section.key === null || !collapsed.value.has(section.key))
        .flatMap((section) => section.rows)
        .filter(isSelectable)
        .map((row) => props.rowKey(row));
});

// A chosen row's wash is the row's own hover wash, and it narrows `TableRow`'s full
// `data-[state=selected]:bg-muted` (`cn` keeps the later of the two): `--muted-foreground` on
// full `--muted` read 4.34 in kingfisher light, under 4.5 (5.05 since that theme's ink moved on
// 2026-12-25), and on the half wash over a card 5.28 / 6.36 / 5.37 / 6.70 / 5.33 / 7.07 (kingfisher, graphite, noix; light then dark), measured
// with `packages/tokens/src/contrast.ts`.
const SELECTED_ROW_WASH = 'data-[state=selected]:bg-muted/50';

// THE TARGET ROW. While a row's menu is open the row holds the wash it has under the pointer, so
// it stays clear which row the menu is for; a chosen row's own wash is the same fill. Written on
// the row only while its menu is open, beside `data-menu-open`, so a resting row's class list is
// the one it always had.
const MENU_OPEN_ROW_WASH = 'data-[menu-open]:bg-muted/50';

const head = computed(() => headSelection(pageKeys.value, props.selectedKeys ?? []));

function selectRow(row: T, on: boolean): void {
    const key = props.rowKey(row);
    const selected = props.selectedKeys ?? [];
    // A windowed table's Shift-press sets the range from the anchor; a plain press moves the anchor.
    if (choosesRows.value) {
        if (shiftPress) {
            extendTo(stopKey.value ?? key, key);
        } else {
            toggleRowChoice(row);
        }
    } else if (windowed.value && shiftPress) {
        emit(
            'update:selectedKeys',
            withRangeSelected(selected, pageKeys.value, rangeAnchor, key, on),
        );
    } else {
        emit('update:selectedKeys', withRowSelected(selected, key, on));
        if (windowed.value) {
            rangeAnchor = key;
        }
    }
    shiftPress = false;
}

// ROWS THAT CHOOSE (`selectOnPress`). The memory of the last choice, which the next range starts
// from: the rows' and the boxes' are one.
let range: TileRange | null = null;
function toggleRowChoice(row: T): void {
    if (!isSelectable(row)) {
        return;
    }
    const next = toggleTile(props.selectedKeys ?? [], props.rowKey(row));
    range = next.range;
    emit('update:selectedKeys', next.selected);
}
/** The range from the last choice, else from `from`, to `to`: every drawn row between them. */
function extendTo(from: SelectionKey, to: SelectionKey): void {
    const allowed = new Set(pageKeys.value);
    const next = extendTiles(props.selectedKeys ?? [], stopKeys.value, range, from, to, (key) =>
        allowed.has(key),
    );
    range = next.range;
    emit('update:selectedKeys', next.selected);
}
// Whether the focus is on a body row of this table or on one of its boxes, with no tooltip open over
// it: the places an Escape may let the selection go from.
function rowHoldsFocus(): boolean {
    const active = document.activeElement;
    const place = active?.closest('[data-body-row], [data-selection-cell]') ?? null;
    return (
        place !== null &&
        (active === place || place.hasAttribute('data-selection-cell')) &&
        place.closest(ROWS_BOX)?.parentElement === rootEl.value &&
        document.querySelector('[data-slot="tooltip"]') === null
    );
}
/** Moves the focus to the stop with this key, from a row of the same table. */
function focusStop(from: HTMLElement, key: string | number): void {
    if (windowed.value) {
        revealRow(key);
        return;
    }
    bodyRowsOf(rowsBox(from) ?? from)
        .find((el) => el.getAttribute('data-row-key') === String(key))
        ?.focus();
}

function selectPage(on: boolean): void {
    rangeAnchor = null;
    range = null;
    emit('update:selectedKeys', withPageSelected(props.selectedKeys ?? [], pageKeys.value, on));
}

function cycleSort(key: string): void {
    const first = props.columns.find((column) => column.key === key)?.sortFirst;
    emit('update:sort', nextSort(currentSort.value, key, props.sortCycle, first));
}

// Reset restores the default-visible set; always-visible columns stay in it.
function resetColumns(): void {
    ownChoices.value = {};
    ownOrder.value = [];
    emit('update:visibleKeys', defaultVisibleKeys(props.columns));
}

const anchorDoor = useAnchorDoor();

// The row link's class: the breadcrumbs link (`breadcrumbs/Breadcrumbs.vue`, `LINK`) without
// its muted ink, padding and width cap, so it takes the cell's ink: `--foreground` on the page
// or a card, both gated pairs. Its outset ring has room: a cell's inline padding is 10px and the
// table's box pays the 4px block axis.
const ROW_LINK =
    'rounded-[5px] no-underline underline-offset-[3px] hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
// The cut text of a truncated cell.
const CELL_TEXT = 'block truncate';
// A row link is only as wide as its text, so the room beside a short name is the row's: a press there
// opens or chooses the row, and a right-click its menu. At the bottom of its line, or a clipped
// inline box would stand on the text's baseline and make the row taller.
const LINK_TEXT = 'inline-block max-w-full truncate align-bottom';
// The head's box keeps 4px at its end, so its 24px target does not reach into the sort button that
// starts where the next cell does (WCAG 2.5.8).
const SELECT_HEAD = 'w-px [&:has([role=checkbox])]:pr-1';
// A cut cell's span is a tab stop, so it draws the recipe's ring, outset with its gap, as the cut
// row link beside it does (`ROW_LINK`). Nothing clips it: the span's own `truncate` clips its text,
// not its ring, the cell clips nothing, and the table's box leaves room as for the link. The
// corner is the description list's cut value's.
const CUT_TEXT_FOCUS =
    'rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
// The empty row's cell keeps its one line for the text; a block in the `empty` slot (a title,
// a description, buttons) wraps instead, so it never runs past the table's edge.
const EMPTY_SLOT_CELL = 'whitespace-normal';
// The slot counts when it draws something; one that yields only comments or whitespace leaves the
// row to `emptyText`, as an empty React node does.
const hasEmpty = () => hasContent(slots.empty as Slot | undefined);

// The footer's look is the shipped `TableFooter`'s, its weight the body's.
const FOOTER = 'font-normal';
// The totals row takes the shipped `TableFooter`'s weight back, and no hover wash of its own: a
// wash over the footer's `bg-muted/50` would be a ground no contract entry measures.
const TOTALS_ROW = 'font-medium hover:bg-transparent has-aria-expanded:bg-transparent';
// A total in a `truncate` column takes the body's `max-w-0`, so it never widens the column the
// body cuts, and wraps instead of being cut itself.
const TOTALS_CELL_TRUNCATE = 'max-w-0 whitespace-normal';
// WRAPPING COLUMNS (`wrap`). A wrapping column's body cells and its total break their lines and
// long words instead of keeping the cell's one line. `wrap-anywhere`, not `break-words`: the latter
// keeps the column's least width at its longest word, so a long path or address would still force
// the sideways scroll.
const CELL_WRAP = 'whitespace-normal wrap-anywhere';
// `wrap-anywhere` takes the column's least width down to a character, so a wrapping column with
// neither `width` nor `minWidth` keeps 12rem on its head (about 30 characters of the body's text),
// and the one-line columns beside it can never squeeze it to a word per line. Above that floor the
// table's own layout gives it the room the others leave, because its text is the widest.
const HEAD_WRAP_FLOOR = 'min-w-48';
// A wrapping head keeps the floor only while the caller sets no width of their own: not the
// `width` or `minWidth` props, and no bare `w-*` or `min-w-*` in `class` or `headClass`.
const SETS_WIDTH = /(^|\s)(min-)?w-/;
const floorsHead = (column: DataTableColumn): boolean =>
    column.width === undefined &&
    column.minWidth === undefined &&
    !SETS_WIDTH.test(`${column.class ?? ''} ${column.headClass ?? ''}`);
// While a column wraps, every cell of a body or totals row sits at its top, so the box, the caret,
// a short value and the kebab start at the first line of a long one: the 20px box and caret and
// the 22px kebab reach 1px to 3px past its 18.75px (the component's docblock has the other
// figures). It is each cell's own class, merged before the caller's, so tailwind-merge replaces
// `TableCell`'s `align-middle` with it and a caller's `align-*` (`class`, `cellClass`) replaces it.
const CELL_TOP = 'align-top';
/** Whether a column's head sorts. */
const columnSorts = (column: DataTableColumn): boolean =>
    column.sortable === true || (column.sortChoices ?? []).length > 0;
// The tree's caret and indent, and a flat row's path, stay on the first line of a wrapping label.
const TREE_CELL_WRAP = 'items-start';
// A row link that wraps draws its ring round each line it takes, not open at every line's end.
const ROW_LINK_WRAP = 'box-decoration-clone';

/** The row's destination, or `undefined` for a row that is not a link. */
function linkOf(row: T): string | undefined {
    const href = props.rowHref?.(row);
    return href === undefined || href === '' ? undefined : href;
}

// The column that holds the row links: the one named, while it is drawn, else the first drawn.
const linkColumnKey = computed<string | null>(() => {
    if (props.rowHref === undefined) {
        return null;
    }
    const named = visibleColumns.value.find((c) => c.key === props.rowLinkColumn);
    return (named ?? visibleColumns.value[0])?.key ?? null;
});

function linkIn(row: T, column: DataTableColumn): string | undefined {
    return column.key === linkColumnKey.value ? linkOf(row) : undefined;
}

function rowDoor(href: string): DrawnLink {
    return anchorDoor(href);
}

/** A row link's destination and, where the link door routes the press, its own click. */
function rowLinkBind(href: string): Record<string, unknown> {
    const link = rowDoor(href);
    return { ...link.bind, ...link.on };
}

function linkLabel(row: T): string | undefined {
    return props.rowLinkLabel?.(row);
}

// A row press that follows its link goes through the anchor itself, so the same door handles it.
function followLink(rowEl: Element): void {
    rowEl.querySelector<HTMLElement>('[data-slot="data-table-row-link"]')?.click();
}

/** The row's name from `rowLabel`, or `undefined` for none or an empty one. */
function nameOf(row: T): string | undefined {
    const name = props.rowLabel?.(row);
    return name === undefined || name === '' ? undefined : name;
}

function selectName(row: T): string {
    const name = nameOf(row);
    return name === undefined
        ? labels.value.tableSelectRow
        : formatLabel(labels.value.tableSelectRowNamed, { row: name });
}

// A row's caret, a tree row's or a panel's: the open state in its words, with the row's name
// when the table has one.
function caretName(row: T, open: boolean): string {
    const name = nameOf(row);
    if (name === undefined) {
        return open ? labels.value.tableCollapseRow : labels.value.tableExpandRow;
    }
    return formatLabel(
        open ? labels.value.tableCollapseRowNamed : labels.value.tableExpandRowNamed,
        {
            row: name,
        },
    );
}

// A group header's caret: the folded state in its words, with the group's name when the caller
// gives one.
function groupCaretName(key: string | number, rows: T[], folded: boolean): string {
    const name = props.groupLabel?.(key, rows);
    if (name === undefined || name === '') {
        return folded ? labels.value.tableExpandGroup : labels.value.tableCollapseGroup;
    }
    return formatLabel(
        folded ? labels.value.tableExpandGroupNamed : labels.value.tableCollapseGroupNamed,
        { group: name },
    );
}

function menuName(row: T): string | undefined {
    const name = nameOf(row);
    return name === undefined
        ? undefined
        : formatLabel(labels.value.tableRowActionsNamed, { row: name });
}

// TRUNCATION. Which cut cells are cut, measured as the description list measures its values:
// one observer for the table, after mount, after every render and on every resize.
const cut = reactive(new Set<string>());
const cutText = reactive(new Map<string, string>());
const cutElements = new Map<string, HTMLElement>();
const watched = new Set<Element>();
let observer: ResizeObserver | undefined;

function cellId(row: T, column: DataTableColumn): string {
    return `${String(props.rowKey(row))}:${column.key}`;
}

function measure(id: string, el: HTMLElement): void {
    if (el.scrollWidth > el.clientWidth) {
        cut.add(id);
        cutText.set(id, el.textContent?.trim() ?? '');
    } else {
        cut.delete(id);
        cutText.delete(id);
    }
}
function measureAll(): void {
    cutElements.forEach((el, id) => measure(id, el));
}
function track(id: string, ref: unknown): void {
    const el = ref instanceof HTMLElement ? ref : (ref as { $el?: unknown } | null)?.$el;
    if (!(el instanceof HTMLElement)) {
        cutElements.delete(id);
        cut.delete(id);
        cutText.delete(id);
        return;
    }
    cutElements.set(id, el);
    if (typeof ResizeObserver !== 'undefined' && !watched.has(el)) {
        observer ??= new ResizeObserver(measureAll);
        observer.observe(el);
        watched.add(el);
    }
}
/** Stops watching the elements no cell holds any more. */
function release(): void {
    const live = new Set<Element>(cutElements.values());
    for (const el of watched) {
        if (live.has(el)) continue;
        observer?.unobserve(el);
        watched.delete(el);
    }
}
onMounted(measureAll);
onUpdated(() => {
    release();
    measureAll();
});
onBeforeUnmount(() => observer?.disconnect());

// THE PANEL'S WIDTH. An expanded panel is a `colspan` cell, so it is as wide as the table, and a
// table wider than its scroll box would carry the panel off screen with the row cells. Its content
// sits in a sticky wrapper as wide as the scroll box's visible width (`clientWidth`, no
// scrollbar), which one observer per table writes to `--brix-table-visible-width` on that box.
// Before the first measure the property is unset and the wrapper is as wide as the cell, which is
// the layout a panel had before. Built after mount, and only while the table draws panels.
let panelObserver: ResizeObserver | undefined;
function scrollBox(): HTMLElement | null {
    const box = rootEl.value?.querySelector(':scope > [data-slot="table-container"]');
    return box instanceof HTMLElement ? box : null;
}
function measureVisibleWidth(): void {
    const box = scrollBox();
    box?.style.setProperty(VISIBLE_WIDTH, `${box.clientWidth}px`);
}
function watchVisibleWidth(): void {
    if (!hasExpansion.value) {
        if (panelObserver !== undefined) {
            panelObserver.disconnect();
            panelObserver = undefined;
            scrollBox()?.style.removeProperty(VISIBLE_WIDTH);
        }
        return;
    }
    const box = scrollBox();
    if (panelObserver !== undefined || box === null || typeof ResizeObserver === 'undefined') {
        return;
    }
    panelObserver = new ResizeObserver(measureVisibleWidth);
    panelObserver.observe(box);
}
onMounted(watchVisibleWidth);
onUpdated(watchVisibleWidth);
onBeforeUnmount(() => panelObserver?.disconnect());

// THE ROW MENU. The table holds the one open row menu (the registry closes any other): its row,
// where it opened, and the row element when it was opened from the row itself, which is where
// focus goes back in a `rowActivatable` table.
type RowMenuState = {
    key: string | number;
    point: { x: number; y: number } | null;
    row: HTMLElement | null;
    open: boolean;
};
const rowMenu = ref<RowMenuState | null>(null);
// Said from the handlers, before the state that draws the menu and moves the focus into it.
const menuReport = createRowMenuReport<T>();
function sayRowMenu(row: T, open: boolean): void {
    emit('rowMenuOpenChange', row, open);
}

function menuActions(row: T): RowMenuAction[] {
    return props.rowActions?.(row) ?? [];
}

/**
 * The rows of a section, each with its actions as the template draws them: asked of `rowActions`
 * once per row per render, inside the render that draws the row, and read from there by every
 * place the row needs them (its mark, its kebab, its registration as a menu target). Asked in
 * that render and never held beyond it, so state the caller's function reads is tracked by
 * whatever draws the row, and a change to it draws the row again with what the function says now.
 * The event handlers keep asking `menuActions`, which reads the function at that moment.
 */
function withMenus(rows: T[]): { row: T; items: RowMenuAction[] }[] {
    return rows.map((row) => ({ row, items: menuActions(row) }));
}

function isMenuOf(row: T): boolean {
    return rowMenu.value !== null && rowMenu.value.key === props.rowKey(row);
}

function menuOpen(row: T): boolean {
    return isMenuOf(row) && rowMenu.value!.open;
}

function menuPoint(row: T): { x: number; y: number } | null {
    return isMenuOf(row) ? rowMenu.value!.point : null;
}

function openRowMenu(row: T, point: { x: number; y: number } | null, rowEl: HTMLElement): void {
    menuReport.opened(props.rowKey(row), row, sayRowMenu);
    rowMenu.value = { key: props.rowKey(row), point, row: rowEl, open: true };
}

// The kebab's own toggles; an open from the kebab has no point and no row to go back to.
function onMenuOpen(row: T, next: boolean): void {
    if (next) {
        menuReport.opened(props.rowKey(row), row, sayRowMenu);
        rowMenu.value = { key: props.rowKey(row), point: null, row: null, open: true };
    } else if (isMenuOf(row)) {
        menuReport.closed(props.rowKey(row), sayRowMenu);
        rowMenu.value = { ...rowMenu.value!, open: false };
    }
}

function onMenuPoint(row: T, point: { x: number; y: number } | null): void {
    if (isMenuOf(row)) {
        rowMenu.value = { ...rowMenu.value!, point };
    }
}

// A menu whose row is no longer drawn with one (it left the rows, its group was folded, its actions
// are gone) has gone with it: it is closed here, or it would open again by itself when the row comes
// back.
onUpdated(() => {
    const menu = rowMenu.value;
    if (menu?.open !== true) return;
    const row = rowByKey(menu.key);
    const drawn = rootEl.value?.querySelector('[data-menu-open]') != null;
    if (row !== undefined && drawn && menuActions(row).length > 0) return;
    menuReport.closed(menu.key, sayRowMenu);
    rowMenu.value = null;
});

/** The row's own link, which `rowLinkMenu` gives to the row's menu. */
const ROW_LINK_SELECTOR = '[data-slot="data-table-row-link"]';
/** One object for every row, read at the press, so a changed option reaches them all. */
const menuOptions: MenuTargetOptions = {
    get rowLink() {
        return props.rowLinkMenu ? ROW_LINK_SELECTOR : undefined;
    },
};

/**
 * The body rows with a menu, each registered as a target of the second right-click
 * (`registerMenuTarget`): with any row menu open, a right-click on one of them opens its menu at
 * the point in one gesture. Keyed by row key; a row whose element changes or whose menu empties
 * is taken back out.
 */
const menuTargets = new Map<string | number, { element: Element; release: () => void }>();

function rowByKey(key: string | number): T | undefined {
    return props.rows.find((row) => props.rowKey(row) === key);
}

function menuTarget(ref: unknown, row: T, items: RowMenuAction[]): void {
    const key = props.rowKey(row);
    const element =
        ref instanceof Element
            ? ref
            : ref !== null && typeof ref === 'object' && '$el' in ref
              ? ((ref as { $el: unknown }).$el as Element)
              : null;
    const wanted = element instanceof Element && items.length > 0 ? element : null;
    const held = menuTargets.get(key);
    if (held?.element === wanted) {
        return;
    }
    held?.release();
    menuTargets.delete(key);
    if (wanted !== null) {
        const release = registerMenuTarget(
            wanted,
            (point) => {
                const current = rowByKey(key);
                if (current === undefined || menuActions(current).length === 0) {
                    return false;
                }
                openRowMenu(current, point, wanted as HTMLElement);
            },
            menuOptions,
        );
        menuTargets.set(key, { element: wanted, release });
    }
}

onBeforeUnmount(() => {
    menuTargets.forEach((held) => held.release());
    menuTargets.clear();
});

function menuReturn(row: T): (() => HTMLElement | null) | undefined {
    const held = isMenuOf(row) ? rowMenu.value!.row : null;
    return isStop(row) && held !== null
        ? () => (held.isConnected && held.hasAttribute('tabindex') ? held : null)
        : undefined;
}

// A right-click on the body row opens its menu at the pointer, except where the browser's own
// menu belongs (`opensRowMenu`). One whose point lies outside the row was raised from the
// keyboard, at a point of the platform's choosing, and opens under the kebab (`rowMenuPoint`).
// A row with no menu of its own hands the right-click to the caller (`rowContextmenu`) by the same
// rule, preventing nothing.
function onRowContextmenu(event: MouseEvent, row: T): void {
    const element = event.currentTarget;
    if (!(element instanceof HTMLElement)) {
        return;
    }
    const own = menuActions(row).length > 0;
    if ((!own && !listened('onRowContextmenu')) || !opensRowMenu(event, element, menuOptions)) {
        return;
    }
    if (!own) {
        handRowMenu(row, element, event);
        return;
    }
    event.preventDefault();
    openRowMenu(row, rowMenuPoint(event, element), element);
}

const listened = useListened();

// Hands a row's menu gesture to the caller: a row that is a stop takes focus first, unless focus
// is already inside it, so a dialog the caller's menu opens returns focus to the row.
function handRowMenu(row: T, element: HTMLElement, event: MouseEvent | KeyboardEvent): void {
    if (isStop(row) && !element.contains(element.ownerDocument.activeElement)) {
        element.focus();
    }
    emit('rowContextmenu', row, event);
}

// The press of a right-click is watched for as long as the table is drawn, so a row that hands
// its right-click on reads a selection made before the press as `opensRowMenu` does for a row
// menu (`watchMenuPresses`).
let stopWatchingPresses: (() => void) | null = null;
onMounted(() => {
    stopWatchingPresses = watchMenuPresses(rootEl.value?.ownerDocument ?? document);
});
onBeforeUnmount(() => {
    stopWatchingPresses?.();
    stopWatchingPresses = null;
});

// Shift with a press would select the text between two rows, and would move the focus before the
// range knows where it starts.
function onRowMousedown(event: MouseEvent): void {
    if (
        choosesRows.value &&
        event.shiftKey &&
        event.currentTarget instanceof Element &&
        rowSelectPress(event, event.currentTarget) !== null
    ) {
        event.preventDefault();
    }
}

// A click on a row's data cells opens the record. Genuine controls (links, the kebab
// button + its menu items, form fields) and the trailing actions cell keep their own
// click, so only a click on the plain cells activates the row.
function onRowClick(event: MouseEvent, row: T): void {
    const element = event.currentTarget;
    if (choosesRows.value && element instanceof HTMLElement) {
        const choice = rowSelectPress(event, element);
        if (choice !== null) {
            // The row's link opens no window for a press that chose.
            event.preventDefault();
            if (choice === 'range') {
                extendTo(stopKey.value ?? props.rowKey(row), props.rowKey(row));
            } else {
                toggleRowChoice(row);
            }
            element.focus({ preventScroll: true });
            return;
        }
    }
    if (!activates(row) || !isRowActivationTarget(event)) {
        return;
    }
    if (linkOf(row) !== undefined) {
        // A linked row follows its link on a plain primary press only; the anchor is where the
        // other gestures live.
        const plain =
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey;
        if (plain && event.currentTarget instanceof Element) {
            followLink(event.currentTarget);
        }
        return;
    }
    emit('rowActivate', row);
}

// ROWS FROM THE KEYBOARD (`rowActivatable` and trees only). The table keeps ONE tab stop: the
// row that last held focus, or the first stop when that row is not a stop any more (it left the
// data, sits in a folded group, or no longer opens). The key of the last row to take focus is the
// state; which row is the stop is derived from it each render, so a row that leaves needs no
// clean-up.
const lastFocusedKey = ref<string | number | null>(null);

const drawnRows = computed<T[]>(() => {
    if (!showsRows.value) {
        return [];
    }
    return sections.value
        .filter((section) => section.key === null || !collapsed.value.has(section.key))
        .flatMap((section) => section.rows);
});

// The drawn rows that are stops, in order. A predicate that reads state outside the row is asked
// again here when that state changes, so the stop follows it with the rows unchanged.
const stopKeys = computed<(string | number)[]>(() =>
    drawnRows.value.filter((row) => isStop(row)).map((row) => props.rowKey(row)),
);

const stopKey = computed(() =>
    rowStopKey(stopKeys.value, lastFocusedKey.value, props.currentKey ?? null),
);

// The body rows of one `tbody`, in the order they are drawn. A group heading, a panel and a
// progress row are other kinds of row and are not among them, and a row of a folded group is not in the
// document. The attribute is written on the rows that are stops, for this.
function bodyRowsOf(tbody: Element): HTMLElement[] {
    // A card list walks every card of the list, across its groups' nested lists.
    const list = tbody.closest(CARD_LIST);
    if (list !== null) {
        return Array.from(list.querySelectorAll('[data-body-row]')).filter(
            (el): el is HTMLElement => el instanceof HTMLElement && el.closest(CARD_LIST) === list,
        );
    }
    return Array.from(tbody.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement && el.hasAttribute('data-body-row'),
    );
}

// The card list's root, and the box a drawn row or card is walked in: the card list, else the
// row's own `tbody`. A group's nested list folds away with its group; the root stays.
const CARD_LIST = '[data-slot="data-table-cards"]';
// The box a table draws its rows in, a child of the table's root, whichever of the two it is.
const ROWS_BOX = `[data-slot="table-container"], ${CARD_LIST}`;
function rowsBox(row: Element): Element | null {
    return row.closest(CARD_LIST) ?? row.parentElement;
}

const rootEl = ref<HTMLElement | null>(null);
// The table's own box (`Table`'s container), so a drag finds this table's rows and no other's: a
// caller's table in the toolbar slot comes before it under the root.
const ownTable = ref<{ $el: Element } | null>(null);

const atBody = (): boolean =>
    document.activeElement === null || document.activeElement === document.body;

// Puts focus on the body row now at `index` (else the last), if focus is nowhere. A menu opened
// from the leaving row returns focus to its trigger, which has left the document, AFTER the rows
// have changed, so the move is tried again on the next task and once more shortly after. A tree
// row that left under a closed ancestor names that ancestor (`toKey`), which is taken first. A row
// that is still drawn but stopped being a stop (`from`) may still hold the focus it can no longer
// take, or an element inside it may; that focus is moved too. While the button of a menu still
// open on such a row (`button`) is in the document, nothing moves: the menu gives focus back to
// it when it closes.
function settleFocus(
    tbody: Element,
    index: number,
    toKey: string | number | null = null,
    from: Element | null = null,
    button: Element | null = null,
): void {
    const go = (): boolean => {
        const stranded = from !== null && from.isConnected && from.contains(document.activeElement);
        if (!tbody.isConnected || button?.isConnected || !(atBody() || stranded)) {
            return false;
        }
        const rows = bodyRowsOf(tbody);
        const ancestor =
            toKey === null
                ? undefined
                : rows.find((el) => el.getAttribute('data-row-key') === String(toKey));
        (ancestor ?? rows[Math.min(index, rows.length - 1)])?.focus();
        return true;
    };
    if (!go()) {
        setTimeout(() => {
            if (!go()) {
                setTimeout(go, 50);
            }
        }, 0);
    }
}

// A row's menu button that leaves the document while the row stays drawn (`rowActions` gives the
// row nothing now). If focus was on the button or in its open menu, it goes to the row when the
// row is a stop, else to the stop at the row's position, else the last stop; only from the
// document, and only once the change is drawn. A row that left with its button is the watcher's.
function onMenuCellLeave(node: unknown): void {
    const cell = node instanceof Element ? node : null;
    const row = cell?.closest('[data-testid="data-table-row"]');
    const tbody = row ? rowsBox(row) : null;
    const active = document.activeElement;
    const held =
        (active !== null && cell?.contains(active)) ||
        cell?.querySelector('[aria-haspopup][aria-expanded="true"]');
    if (!row || !tbody || !held) {
        return;
    }
    void nextTick(() => {
        if (row.isConnected) {
            settleFocus(tbody, stopsBefore(tbody, row), row.getAttribute('data-row-key'));
        }
    });
}

// The drawn row of this table (a stop or a row `rowActivatable` refuses) that holds focus, or
// that holds the trigger of a menu that is open (focus is then in the menu's panel, which is
// portalled out of the row). An expanded panel is another kind of row and is never it.
function heldRow(): HTMLElement | null {
    const table = rootEl.value?.querySelector(`table, ${CARD_LIST}`);
    const active = document.activeElement;
    if (!table) {
        return null;
    }
    const box = table.tagName === 'TABLE' ? 'table' : CARD_LIST;
    const drawn = '[data-testid="data-table-row"][data-row-key]';
    const own = (row: Element | null): HTMLElement | null =>
        row instanceof HTMLElement && row.closest(box) === table ? row : null;
    const focused = active !== null && table.contains(active) ? own(active.closest(drawn)) : null;
    return (
        focused ??
        Array.from(table.querySelectorAll(drawn))
            .map(own)
            .find((row) => row?.querySelector('[aria-haspopup][aria-expanded="true"]')) ??
        null
    );
}

// The number of stops drawn before `row` in its `tbody`: after `row` leaves, the stop at that
// index is the one that took the place of the next stop after it.
function stopsBefore(tbody: Element, row: Element): number {
    return bodyRowsOf(tbody).filter(
        (el) => (el.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    ).length;
}

const drawnKeys = computed<(string | number)[]>(() =>
    drawnRows.value.map((row) => props.rowKey(row)),
);

// A row that leaves the stops (it is not drawn any more, or no longer opens) hands the stop back
// for good: it does not take it again if it comes back later. If a drawn row held focus (the row
// itself, an element inside it, or the menu opened from it) when it left the drawn rows, focus
// goes to the stop now at its position, or the last stop, so a keyboard user does not lose their
// place to the document; with no stop left, focus is left alone. That holds for a row
// `rowActivatable` refuses too, which is no stop itself. A row that stays drawn but stops opening
// moves focus on only if focus was in the row itself when the change was seen: with its menu
// open, nothing moves, and the menu gives focus back to the kebab when it closes. If the kebab
// left with the change, focus goes to the stop instead. A table that did not hold focus never
// takes it. If the row only MOVED (a sort), the keyed diff re-inserts its
// element and the browser drops focus, so focus is put back. The watcher runs before the render,
// so the DOM is still the old one when it looks.
watch([stopKeys, drawnKeys], async ([keys, drawn], previous) => {
    const last = lastFocusedKey.value;
    const left = last !== null && !keys.includes(last);
    if (left) {
        lastFocusedKey.value = null;
    }
    const row = heldRow();
    // A windowed table's rows are not all drawn, so the position is the one in the old lists, and
    // that holds for a held row that is no stop as well.
    const leaving = row?.getAttribute('data-row-key') ?? null;
    const goneRow = leaving !== null && !drawn.some((k) => String(k) === leaving);
    if (windowed.value && row !== null && (left || goneRow)) {
        const target = refocusKeyAfterLeave(
            (previous?.[0] as (string | number)[] | undefined) ?? [],
            (previous?.[1] as (string | number)[] | undefined) ?? [],
            goneRow ? leaving : (last as string | number),
            keys,
        );
        const inside = document.activeElement !== null && row.contains(document.activeElement);
        await nextTick();
        if (target !== undefined && (atBody() || inside)) {
            revealRow(target);
        }
        return;
    }
    const active = document.activeElement;
    const tbody = row ? rowsBox(row) : null;
    if (!row || !tbody) {
        return;
    }
    const key = row.getAttribute('data-row-key');
    const gone = !drawn.some((k) => String(k) === key);
    const stop = row.hasAttribute('data-body-row');
    const inside = active !== null && row.contains(active);
    const index = stopsBefore(tbody, row);
    // With the row's menu open and the row still drawn, the move only takes focus from the
    // document, where it lands when the menu's button left with the change. While that button is
    // there, the menu gives focus back to it.
    const button =
        gone || inside ? null : row.querySelector('[aria-haspopup][aria-expanded="true"]');
    await nextTick();
    if (stop && left) {
        settleFocus(
            tbody,
            index,
            isTree.value ? drawnAncestor(last, keys) : null,
            gone || inside ? row : null,
            button,
        );
    } else if (!stop && gone) {
        settleFocus(tbody, index);
    } else if (!left && row.isConnected && atBody()) {
        (active instanceof HTMLElement && row.contains(active) ? active : row).focus();
    }
});

function rowTabindex(row: T): 0 | -1 | undefined {
    if (!isStop(row)) {
        return undefined;
    }
    return props.rowKey(row) === stopKey.value ? 0 : -1;
}

function onRowFocusin(row: T): void {
    if (isStop(row)) {
        lastFocusedKey.value = props.rowKey(row);
    }
}

// The arrows walk the body rows the table has drawn, which are the `data-body-row` children of
// the row's own `tbody`: a group heading, a panel and a progress row are other kinds of row and
// are not among them, and a row of a folded group is not in the document.
function onRowKeydown(event: KeyboardEvent, row: T): void {
    const element = event.currentTarget;
    if (!(element instanceof HTMLElement)) {
        return;
    }
    // Ctrl+A or Cmd+A on a windowed row itself, or on a box in it, picks every row.
    if (
        (windowed.value || choosesRows.value) &&
        isSelectAllKey(event) &&
        (event.target === element ||
            (event.target instanceof Element &&
                event.target.closest('[data-selection-cell]') !== null))
    ) {
        selectEveryRow(event);
        return;
    }
    if (!isStop(row)) {
        return;
    }
    // The ContextMenu key and Shift+F10 on the row itself open its menu under the kebab, and hold
    // the `contextmenu` the platform may still raise for the same press, on keydown or keyup.
    const menuKey =
        event.key === 'ContextMenu' ||
        (event.key === 'F10' &&
            event.shiftKey &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey);
    if (menuKey && event.target === element && menuActions(row).length > 0) {
        event.preventDefault();
        holdKeyContextmenu(element.ownerDocument);
        showRow(row, element);
        openRowMenu(row, null, element);
        return;
    }
    // On a row with no menu of its own the press goes to the caller; a caller that takes it
    // (prevents the keydown's default) also has the platform's `contextmenu` for it held.
    if (menuKey && event.target === element && listened('onRowContextmenu')) {
        handRowMenu(row, element, event);
        if (event.defaultPrevented) {
            holdKeyContextmenu(element.ownerDocument);
        }
        return;
    }
    if (choosesRows.value) {
        const keys = stopKeys.value;
        const at = keys.indexOf(props.rowKey(row));
        const page = windowed.value ? threshold() : undefined;
        const chose = rowSelectKey(event, at, keys.length, page);
        if (chose !== null) {
            event.preventDefault();
            if (chose.type === 'range') {
                const to = keys[chose.index]!;
                extendTo(props.rowKey(row), to);
                if (chose.index !== at) {
                    focusStop(element, to);
                }
            } else if (!event.repeat) {
                toggleRowChoice(row);
            }
            return;
        }
        // The next range starts where the focus then is.
        if (
            event.target === element &&
            !event.shiftKey &&
            /^(Arrow|Home|End|Page)/.test(event.key)
        ) {
            range = null;
        }
    }
    if (windowed.value) {
        onWindowedRowKeydown(event, row, element);
        return;
    }
    const siblings = bodyRowsOf(element.parentElement ?? element);
    const info = treeOf(row);
    const plainKey =
        event.target === element &&
        !event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.shiftKey;
    const treeAction =
        info !== undefined && plainKey ? treeKeyAction(event.key, info, readingDir(element)) : null;
    // A held key may move from row to row; it never opens or closes, so holding ArrowRight does
    // not open a whole branch one level per repeat.
    if (event.repeat && (treeAction === 'open' || treeAction === 'close')) {
        event.preventDefault();
        return;
    }
    if (info !== undefined && treeAction !== null) {
        event.preventDefault();
        if (treeAction === 'open' || treeAction === 'close') {
            setOpen(info.key, treeAction === 'open');
        } else if (treeAction === 'first-child') {
            siblings[siblings.indexOf(element) + 1]?.focus();
        } else {
            siblings.find((el) => el.getAttribute('data-row-key') === String(info.parent))?.focus();
        }
        return;
    }
    const action = rowKeyAction(event, siblings.indexOf(element), siblings.length);
    // A tree row that does not open moves, and Enter does nothing.
    if (action === null || (action.type === 'activate' && !activates(row))) {
        return;
    }
    event.preventDefault();
    if (action.type === 'activate') {
        if (linkOf(row) !== undefined) {
            followLink(element);
        } else {
            emit('rowActivate', row);
        }
    } else {
        siblings[action.index]?.focus();
    }
}

// The reading direction of a row: the side arrows follow it.
// The computed `direction` decides; the nearest `dir` attribute is read only when that is empty
// (jsdom), so it never overrules a computed value.
function readingDir(element: Element): 'ltr' | 'rtl' {
    const computed = getComputedStyle(element).direction;
    const dir = computed === '' ? element.closest('[dir]')?.getAttribute('dir') : computed;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

// The table's name: `aria-label` and `aria-labelledby` never land on the outer box, where every
// other attribute lands, but are handed to `Table`, which renders them on the table element, flat
// or tree alike, so the name is in the server render too. An empty string, `null` or `false`
// writes nothing.
const GRID_NAMES = ['aria-label', 'aria-labelledby'] as const;

function rootAttrs(): Record<string, unknown> {
    const out: Record<string, unknown> = { ...attrs };
    for (const name of GRID_NAMES) {
        delete out[name];
    }
    return out;
}

function gridName(name: (typeof GRID_NAMES)[number]): string | undefined {
    const value = attrs[name];
    return value === undefined || value === null || value === false || value === ''
        ? undefined
        : String(value);
}

// The table element is drawn by `Table`, so the treegrid role is written on the element itself,
// and taken off again when the tree goes. The role follows the data: it is written while the
// table has rows to show, even with every group folded, and not round a skeleton or the empty
// row. A tree with no name warns once in development, as `Dialog` does.
let wroteRole = false;
let warnedUnnamed = false;
function syncRole(): void {
    if (isTree.value) {
        const named = GRID_NAMES.some((name) => gridName(name) !== undefined);
        if (!named && !warnedUnnamed && process.env.NODE_ENV !== 'production') {
            warnedUnnamed = true;
            console.warn(
                'Warning: `DataTable` with `parentKey` draws a treegrid, which needs a name for ' +
                    'screen reader users.\n\nGive it an `aria-label` or an `aria-labelledby` attribute.',
            );
        }
    }
    const table = rootEl.value?.querySelector(':scope > [data-slot="table-container"] > table');
    if (!(table instanceof HTMLElement)) {
        return;
    }
    if (isTree.value && showsRows.value) {
        table.setAttribute('role', 'treegrid');
        wroteRole = true;
    } else if (wroteRole) {
        table.removeAttribute('role');
        wroteRole = false;
    }
}
onMounted(syncRole);
onUpdated(syncRole);

// CARDS. The query `cardsBelow` asks, and whether the cards are drawn.
// The viewport is asked only while `cardsBelow` is given: a table without it opens no media query
// and listens to nothing. The first answer is set up in setup, so a misspelt name throws there.
const cardsMatch = shallowRef<{ matches: Readonly<Ref<boolean>> } | null>(null);
let cardsScope: EffectScope | undefined;
function askViewport(asked: boolean): void {
    cardsScope?.stop();
    cardsScope = undefined;
    cardsMatch.value = null;
    if (!asked) return;
    const scope = effectScope(true);
    cardsScope = scope;
    const matches = scope.run(() => useBreakpoint(() => cardsQuery(props.cardsBelow ?? 'md')));
    cardsMatch.value = matches ? { matches } : null;
}
askViewport(props.cardsBelow !== undefined);
watch(() => props.cardsBelow !== undefined, askViewport);
onBeforeUnmount(() => cardsScope?.stop());
const cardsOn = computed(
    () => props.cardsBelow !== undefined && (cardsMatch.value?.matches.value ?? false),
);

// WINDOWED ROWS (`virtual`). The switch: a flat table, drawn as a table. Every attribute, class,
// listener and observer below is written only while it holds, so a table without it renders,
// listens and measures exactly as before.
const windowed = computed(
    () =>
        props.virtual &&
        props.groupKey === undefined &&
        !isTree.value &&
        !hasExpansion.value &&
        !cardsOn.value,
);

// What `virtual` cannot window: said once each, in development, while it is ignored for that.
function warnOnce(condition: () => boolean, message: string): void {
    let warned = false;
    watch(
        condition,
        (ignored) => {
            if (ignored && !warned && process.env.NODE_ENV !== 'production') {
                warned = true;
                console.warn(message);
            }
        },
        { immediate: true },
    );
}
warnOnce(
    () => props.virtual && props.groupKey !== undefined,
    'Warning: `DataTable` with `virtual` and `groupKey` draws every row: grouped rows are not windowed.\n\nDrop `virtual`, or the grouping.',
);
warnOnce(
    () => props.virtual && isTree.value,
    'Warning: `DataTable` with `virtual` and `parentKey` draws a tree, which is not windowed.\n\nGive it `treeFlat` to window its rows.',
);
warnOnce(
    () => props.virtual && hasExpansion.value,
    'Warning: `DataTable` with `virtual` and an `expanded` slot draws every row: a panel row has a height of its own.\n\nDrop `virtual`, or the panels.',
);

warnOnce(
    () => props.sort === undefined && props.columns.some(columnSorts),
    'Warning: `DataTable` has a column that sorts and no `sort`, so its head never shows a sort.\n\nGive it `sort` (`null` for none) with `v-model:sort`, or drop `sortable` and `sortChoices`.',
);

// COLUMNS PINNED TO THE START (`pinned`). Only under `flush`, as the actions cell is pinned at the
// other edge: the fills are opaque mixes over the card a flush table lies on. The selection box and
// the caret come before every column, so they are pinned with the first, or it would slide over
// them. Each pinned cell reads its inset from a property core's `watchStartPins` keeps on the
// scroll box, so a resize draws nothing here. A column keeps its place: one before it that is not
// pinned scrolls away under the box and the caret, and then the column sticks.
const pinnedColumns = computed(() =>
    props.flush && !cardsOn.value
        ? visibleColumns.value.filter((column) => column.pinned === 'start')
        : [],
);
const startPins = computed(() => pinnedColumns.value.length > 0);
const leadPins = computed(() => (hasSelection.value ? 1 : 0) + (hasExpansion.value ? 1 : 0));
/** A column's place among the start pins, or -1 for one that scrolls. */
function pinOf(column: DataTableColumn): number {
    const at = pinnedColumns.value.findIndex((pinned) => pinned.key === column.key);
    return at < 0 ? at : leadPins.value + at;
}
/** What the start-pinned cell at `at` adds to its element, or nothing for a cell that scrolls. */
function pinAttrs(at: number): Record<string, unknown> {
    return startPins.value && at >= 0
        ? {
              'data-pinned': 'start',
              style: { insetInlineStart: `var(${startPinProperty(at)}, 0px)` },
          }
        : {};
}
/** A head cell's classes at the start edge: pinned at `at`, or one that passes under the pins. */
function pinnedHead(at: number): string {
    const pinned = startPins.value && at >= 0;
    return cn(
        pinned && [PINNED_CELL_START, PINNED_CELL_WASH],
        stickyHead.value,
        startPins.value &&
            sticky.value &&
            (pinned ? START_PINS_STUCK_CORNER : START_PINS_STUCK_HEAD),
    );
}
/** A pinned body cell's washes, which follow its row's at either edge. */
function pinnedWashes(row: T): string {
    return cn(
        PINNED_CELL_HOVER_WASH,
        hasSelection.value && PINNED_CELL_SELECTED_WASH,
        menuOpen(row) && PINNED_CELL_MENU_OPEN_WASH,
        isCurrent(row) && !isMarked(row) && PINNED_CELL_CURRENT_WASH,
        props.canDrop && PINNED_CELL_DROP_WASH,
    );
}
/** A body cell's classes at the start edge, with its drop mark. */
function pinnedBody(row: T, at: number): string | undefined {
    if (!startPins.value || at < 0) {
        return isMarked(row) ? CELL_DROP_MARK : undefined;
    }
    return cn(
        PINNED_CELL_START,
        pinnedWashes(row),
        PINNED_CELL_OPEN_WASH,
        isMarked(row) && PINNED_CELL_DROP_MARK,
    );
}
let stopPins: (() => void) | undefined;
function watchPins(): void {
    stopPins?.();
    const box = startPins.value ? scrollBox() : null;
    stopPins = box === null ? undefined : watchStartPins(box);
}
onMounted(() => {
    watch(
        () =>
            [
                startPins.value,
                leadPins.value,
                hasActions.value,
                ...pinnedColumns.value.map((column) => column.key),
            ].join('\u0000'),
        watchPins,
        { immediate: true, flush: 'post' },
    );
});
onBeforeUnmount(() => stopPins?.());
warnOnce(
    () => !props.flush && props.columns.some((column) => column.pinned === 'start'),
    'Warning: `DataTable` with a `pinned` column and no `flush` pins nothing: a pinned cell is filled with the card a flush table lies on.\n\nGive the table `flush`, or drop `pinned`.',
);

// WRAPPING COLUMNS (`wrap`). A column wraps unless it is cut (`truncate` wins) or the rows are
// windowed, which measures one row and draws every row on one line.
const asksWrap = (column: DataTableColumn): boolean =>
    column.wrap === true && column.truncate !== true;
function wrapsColumn(column: DataTableColumn): boolean {
    return asksWrap(column) && !windowed.value;
}
// The actions cell wraps the caller's content; the kebab alone has no line to break.
const asksActionsWrap = (): boolean => props.actionsWrap && slots.actions !== undefined;
// The drawn columns that wrap (`keys`), those whose head keeps the floor because the caller gave
// no length (`floors`), whether the actions wrap, and whether any of them does (`table`), which sets every
// cell of a row at its top.
const wrapping = computed(() => {
    const on = visibleColumns.value.filter(wrapsColumn);
    const actions = asksActionsWrap() && !windowed.value;
    return {
        table: on.length > 0 || actions,
        actions,
        keys: new Set(on.map((column) => column.key)),
        floors: new Set(on.filter(floorsHead).map((column) => column.key)),
    };
});
warnOnce(
    () => props.columns.some((column) => column.wrap === true && column.truncate === true),
    'Warning: `DataTable` with a column that has both `wrap` and `truncate` cuts it to one line: `truncate` wins.\n\nDrop one of the two.',
);
warnOnce(
    () => windowed.value && props.columns.some(asksWrap),
    'Warning: `DataTable` with `virtual` draws every row on one line, so a column with `wrap` does not wrap.\n\nGive it `truncate`, or drop `virtual`.',
);
warnOnce(
    () => windowed.value && asksActionsWrap(),
    'Warning: `DataTable` with `virtual` draws every row on one line, so `actionsWrap` does not wrap the actions.\n\nDrop one of the two.',
);

// The box scrolls on both axes inside a bounded height; the browser's scroll anchoring would fight
// the spacers as they change, so it is off. A flush table's head cells stick to the box's top on
// the pinned actions head's opaque wash, and draw the header's rule themselves, as an inset shadow
// that travels with them (a row's collapsed border stays with the table).
const VIRTUAL_BOX = 'overflow-y-auto [overflow-anchor:none]';
const STICKY_HEAD = 'sticky top-0 z-10';
const STICKY_HEAD_RULE = 'shadow-[inset_0_-1px_0_var(--border)]';
const STICKY_HEADER = '[&_tr]:border-b-0';
// The spacer rows: no border, no padding, no hover, no density rule (they are not table cells).
const SPACER_ROW = 'border-0';
const SPACER_CELL = 'p-0';

const sticky = computed(() => windowed.value && props.flush);
// A windowed head that is not flush sticks on the named surface.
const surfaceSticky = computed(() => windowed.value && !props.flush);
// Whether the box is scrolled, written only when it flips.
const stuck = ref(false);
const stickyHead = computed(() =>
    sticky.value
        ? [STICKY_HEAD, PINNED_CELL_WASH, STICKY_HEAD_RULE]
        : surfaceSticky.value
          ? props.stickySurface === 'card'
              ? [
                    STICKY_HEAD_SURFACE,
                    STICKY_HEAD_CARD,
                    STICKY_HEAD_CARD_EDGE,
                    STICKY_HEAD_CARD_LIFT,
                ]
              : [
                    STICKY_HEAD_SURFACE,
                    STICKY_HEAD_PAGE,
                    STICKY_HEAD_PAGE_EDGE,
                    STICKY_HEAD_PAGE_LIFT,
                ]
          : undefined,
);
const containerClass = computed(
    () =>
        cn(
            props.flush && 'border-t border-border',
            windowed.value && VIRTUAL_BOX,
            startPins.value && START_PINS_BOX,
        ) || undefined,
);
// Bound as an attribute object, so a table without `virtual` writes no `style` at all.
const containerStyle = computed(() =>
    windowed.value ? { style: { maxHeight: props.virtualHeight } } : {},
);

// Reserved rows (`reserveRows`): the window runs over `rowCount`, and its indices from
// `rows.length` on are drawn as placeholder rows.
const reserving = computed(
    () =>
        windowed.value &&
        props.reserveRows &&
        props.rowCount !== undefined &&
        props.rowCount > props.rows.length,
);
const windowCount = computed(() =>
    windowed.value && showsRows.value ? (reserving.value ? props.rowCount! : props.rows.length) : 0,
);
// The row count and the indexes are written only while rows are drawn: a loading or an empty
// table is one with no rows to count.
const countsRows = computed(() => windowed.value && showsRows.value);
// While placeholder rows stand for the page on its way, the loading row would sit far below the
// view and the status line says it. With nothing reserved (no `rowCount`, or no more than the
// rows given) the ordinary loading row is drawn.
const loadingMoreDrawn = computed(() => props.loadingMore && showsRows.value && !reserving.value);
const reserveLoading = computed(() => reserving.value && props.loadingMore && showsRows.value);
// When the loading words leave, the line says nothing again, unless a count was owed.
watch(
    () => reserveLoading.value,
    (now) => {
        if (now) return;
        restedCount.value = countOwed && countShown.value ? countWords.value : '';
        countOwed = false;
    },
);
// Read in render, for the reason `hasTotals` gives: the footer slot and the totals can come and go.
const rowCountValue = (): number =>
    virtualRowCount({
        rows: props.rows.length,
        rowCount: props.rowCount,
        loadingMore: loadingMoreDrawn.value,
        footer: slots.footer !== undefined,
        totals: hasTotals(),
    });

// Each row's index in the data, for the rows the window keeps wherever they are. It is keyed on
// the key as text, which is how a drawn row's attribute gives it back.
const keyIndex = computed(
    () =>
        new Map<string, number>(
            windowed.value
                ? props.rows.map((row, i) => [String(props.rowKey(row)), i] as const)
                : [],
        ),
);
// A row a key is moving focus to, and the row that holds focus: both stay drawn.
const pendingFocusKey = ref<string | number | null>(null);
const heldKey = ref<string | number | null>(null);
const keepIndices = computed<number[]>(() => {
    if (!windowed.value) {
        return [];
    }
    const menu = rowMenu.value?.open ? rowMenu.value.key : null;
    const out: number[] = [];
    for (const key of [stopKey.value, menu, pendingFocusKey.value, heldKey.value]) {
        const index = key === null ? undefined : keyIndex.value.get(String(key));
        if (index !== undefined && !out.includes(index)) {
            out.push(index);
        }
    }
    return out.sort((a, b) => a - b);
});

// The measured sizes, 0 until measured. They are read by the handlers, not by the render, which
// reads the window they produce.
const sizes = { rowHeight: 0, offset: 0, stickyHeight: 0, viewport: 0, scrollTop: 0, width: 0 };
const measured = (): boolean => sizes.rowHeight > 0 && sizes.viewport > 0;
// Whether a windowed table was asked to show the current row before its window was measured.
let currentWaits = false;

// Before anything is measured (the server, the first client render, jsdom) the first rows are drawn
// at the estimated height, so the server's markup and the hydrating render agree.
function computeWindow(): VirtualWindow {
    const count = windowCount.value;
    const keep = keepIndices.value;
    if (!measured()) {
        return virtualWindow({
            count,
            rowHeight: VIRTUAL_ESTIMATED_ROW_HEIGHT,
            scrollTop: 0,
            viewportHeight: VIRTUAL_INITIAL_ROWS * VIRTUAL_ESTIMATED_ROW_HEIGHT,
            offset: 0,
            overscan: 0,
            keep,
        });
    }
    return virtualWindow({
        count,
        rowHeight: sizes.rowHeight,
        scrollTop: sizes.scrollTop,
        viewportHeight: sizes.viewport,
        offset: sizes.offset,
        keep,
    });
}

function sameWindow(a: VirtualWindow, b: VirtualWindow): boolean {
    return (
        a.segments.length === b.segments.length &&
        a.segments.every((segment, i) => {
            const other = b.segments[i]!;
            return segment.type === 'gap'
                ? other.type === 'gap' && other.height === segment.height
                : other.type === 'rows' &&
                      other.start === segment.start &&
                      other.end === segment.end;
        })
    );
}

const view = shallowRef<VirtualWindow>(computeWindow());
let mounted = false;
// `endReached` is armed until it is emitted, and again when the rows change or a window leaves
// the end.
let armed = true;

function threshold(): number {
    return pageRows(
        sizes.viewport,
        sizes.stickyHeight,
        sizes.rowHeight || VIRTUAL_ESTIMATED_ROW_HEIGHT,
    );
}

// What the drawn window was computed from, besides the scroll position: while it holds and the
// rows in view are still inside the drawn run, a scroll draws nothing new.
let viewBasis = '';

function refreshWindow(): void {
    if (!windowed.value) {
        return;
    }
    const basis = measured()
        ? [windowCount.value, sizes.rowHeight, sizes.offset, keepIndices.value.join(',')].join('|')
        : '';
    const inView =
        basis === ''
            ? null
            : virtualWindow({
                  count: windowCount.value,
                  rowHeight: sizes.rowHeight,
                  scrollTop: sizes.scrollTop,
                  viewportHeight: sizes.viewport,
                  offset: sizes.offset,
                  overscan: 0,
              });
    const holds =
        inView !== null &&
        basis === viewBasis &&
        inView.start >= view.value.start &&
        inView.end <= view.value.end;
    if (!holds) {
        const next = computeWindow();
        viewBasis = basis;
        if (!sameWindow(view.value, next)) {
            view.value = next;
        }
    }
    if (!mounted) {
        return;
    }
    const count = props.rows.length;
    if (!reachesEnd(view.value.end, count, threshold())) {
        armed = true;
    } else if (armed && count > 0 && !props.loadingMore && !props.loading && !failed.value) {
        armed = false;
        emit('endReached');
    }
}

watch(
    () => props.rows.length,
    () => {
        armed = true;
    },
);
// The rows' length is named for reserved rows, whose window count (`rowCount`) stays put while a
// page lands under the placeholders: the window must ask again.
watch([windowed, windowCount, keepIndices, () => props.rows.length], refreshWindow);
// A load that ends is a moment to ask again: a list too short to scroll gets no scroll to ask on.
watch([() => props.loadingMore, () => props.loading, failed], refreshWindow);

/** The windowed body's entries: rows with their actions, the gaps, and the loading row. */
type BodyEntry = {
    kind: 'row' | 'gap' | 'loading' | 'placeholder';
    id: string | number | symbol;
    // A gap's and the loading row's `row` is never read: the template reads it on a row only.
    row: T;
    items: RowMenuAction[];
    index: number;
    height: number;
};
const NO_ROW = undefined as unknown as T;
const LOADING_ID = Symbol('loading-more');
// A reserved row's key: one symbol per index, so no row key can meet it.
const placeholderIds = new Map<number, symbol>();
function placeholderId(index: number): symbol {
    let id = placeholderIds.get(index);
    if (id === undefined) {
        id = Symbol(`placeholder-${index}`);
        placeholderIds.set(index, id);
    }
    return id;
}
const gapIds: symbol[] = [];
function gapId(n: number): symbol {
    gapIds[n] ??= Symbol(`gap-${n}`);
    return gapIds[n]!;
}

/**
 * The entries a section draws: its rows (each with its actions, asked in the render that draws
 * it, as `withMenus` does), the window's gaps under `virtual`, and the loading row after the last
 * drawn section's rows while `loadingMore`.
 */
function entriesOf(section: { key: string | number | null; rows: T[] }, at: number): BodyEntry[] {
    const out: BodyEntry[] = [];
    if (windowed.value) {
        let gaps = 0;
        for (const segment of view.value.segments) {
            if (segment.type === 'gap') {
                out.push({
                    kind: 'gap',
                    id: gapId(gaps++),
                    row: NO_ROW,
                    items: [],
                    index: -1,
                    height: segment.height,
                });
                continue;
            }
            for (let i = segment.start; i < segment.end; i++) {
                if (i >= props.rows.length) {
                    // Exactly the height the window counts each index at, as a gap is: a
                    // placeholder's own content (one text line) is shorter than a loaded row that
                    // holds a box or a kebab, and the scroll height would shrink under it.
                    out.push({
                        kind: 'placeholder',
                        id: placeholderId(i),
                        row: NO_ROW,
                        items: [],
                        index: i,
                        height: measured() ? sizes.rowHeight : VIRTUAL_ESTIMATED_ROW_HEIGHT,
                    });
                    continue;
                }
                const row = props.rows[i]!;
                out.push({
                    kind: 'row',
                    id: props.rowKey(row),
                    row,
                    items: menuActions(row),
                    index: i,
                    height: 0,
                });
            }
        }
    } else {
        for (const { row, items } of withMenus(section.rows)) {
            out.push({ kind: 'row', id: props.rowKey(row), row, items, index: -1, height: 0 });
        }
    }
    if (loadingMoreDrawn.value && at === lastDrawnSection.value) {
        out.push({ kind: 'loading', id: LOADING_ID, row: NO_ROW, items: [], index: -1, height: 0 });
    }
    return out;
}

// The last section whose rows are drawn, which the loading row follows.
const lastDrawnSection = computed(() => {
    for (let i = sections.value.length - 1; i >= 0; i--) {
        const key = sections.value[i]!.key;
        if (key === null || !collapsed.value.has(key)) {
            return i;
        }
    }
    return -1;
});

// The windowed attributes of a body row: its index and the hold on the row that has focus.
function windowedRowAttrs(index: number, row: T): Record<string, unknown> {
    if (!windowed.value) {
        return {};
    }
    return {
        'aria-rowindex': index + 2,
        onFocusin: () => {
            heldKey.value = props.rowKey(row);
        },
        // Focus that moves into the row's own menu, which is portalled out of the row, still holds
        // it: the menu gives focus back to its kebab when it closes, and a scroll closes it.
        onFocusout: (event: FocusEvent) => {
            const to = event.relatedTarget;
            const from = event.currentTarget;
            const kept =
                to instanceof Element &&
                ((from instanceof Node && from.contains(to)) ||
                    to.closest('[data-slot="menu-content"]') !== null);
            if (!kept) {
                heldKey.value = null;
            }
        },
    };
}

// THE BOX'S MEASURES, read after mount and on every resize of the box or the measured row.
let boxEl: HTMLElement | null = null;
let measuredRow: Element | null = null;
// The measured row's own last height, and whether another row's height was taken since the last
// scroll. Rows that differ would otherwise hand the height back and forth for ever: each height
// draws another window, whose first row has another height.
let ownRowHeight = 0;
let heightTaken = false;
let sizeObserver: ResizeObserver | undefined;
let warnedUnbounded = false;

function firstDrawnRow(box: HTMLElement): HTMLElement | null {
    const row =
        box.querySelector('tbody > [data-body-row]') ??
        box.querySelector('tbody > [data-testid="data-table-row"]');
    return row instanceof HTMLElement ? row : null;
}

function measureWindow(): void {
    const box = boxEl;
    if (box === null) {
        return;
    }
    sizes.viewport = box.clientHeight;
    sizes.scrollTop = box.scrollTop;
    const row = firstDrawnRow(box);
    const before = sizes.rowHeight;
    if (row !== null) {
        const rect = row.getBoundingClientRect();
        const index = keyIndex.value.get(row.getAttribute('data-row-key') ?? '') ?? 0;
        if (rect.height > 0) {
            // The box's own top border is above its content, so it is not part of the offset.
            const top = rect.top - box.getBoundingClientRect().top - box.clientTop + box.scrollTop;
            // The rows above this one are drawn at the height they were counted at.
            const offset = top - index * (before > 0 ? before : rect.height);
            if (before <= 0 || Math.abs(offset - sizes.offset) >= 0.5) sizes.offset = offset;
            const another = measuredRow !== null && row !== measuredRow;
            const grew = rect.height !== ownRowHeight;
            ownRowHeight = rect.height;
            if (before <= 0) {
                sizes.rowHeight = rect.height;
            } else if (Math.abs(rect.height - before) >= 1 && (another ? !heightTaken : grew)) {
                sizes.rowHeight = rect.height;
                if (another) heightTaken = true;
            }
        }
        if (row !== measuredRow) {
            if (measuredRow !== null) {
                sizeObserver?.unobserve(measuredRow);
            }
            sizeObserver?.observe(row);
            measuredRow = row;
        }
    }
    const thead = box.querySelector('thead');
    sizes.stickyHeight =
        thead === null
            ? 0
            : sticky.value || surfaceSticky.value
              ? thead.getBoundingClientRect().height + STICKY_SURFACE_TOP
              : 0;
    if (before > 0 && sizes.rowHeight !== before) {
        onRowHeightChange();
    }
    if (
        measured() &&
        !warnedUnbounded &&
        process.env.NODE_ENV !== 'production' &&
        box.scrollHeight <= box.clientHeight &&
        props.rows.length * sizes.rowHeight > window.innerHeight
    ) {
        warnedUnbounded = true;
        console.warn(
            'Warning: `DataTable` with `virtual` needs a bounded height.\n\nLeave `virtualHeight` to the table, or bound its box.',
        );
    }
    if (currentWaits && measured()) {
        showCurrent();
    }
}

// Whether the head is stuck and the pill is far enough down, read from the box: on every scroll,
// once windowing starts (a box can mount already scrolled) and when `backToTop` changes.
function syncScrollState(): void {
    if (boxEl === null) {
        return;
    }
    const scrolled = boxEl.scrollTop > 0;
    if (stuck.value !== scrolled) {
        stuck.value = scrolled;
    }
    const far = props.backToTop && boxEl.scrollTop > boxEl.clientHeight;
    if (pillFar.value !== far) {
        pillFar.value = far;
    }
}
watch(() => props.backToTop, syncScrollState);

function onBoxScroll(): void {
    if (boxEl === null) {
        return;
    }
    sizes.scrollTop = boxEl.scrollTop;
    sizes.viewport = boxEl.clientHeight;
    heightTaken = false;
    syncScrollState();
    refreshWindow();
}

function onSizes(): void {
    if (boxEl === null) {
        return;
    }
    measureWindow();
    if (boxEl.clientWidth !== sizes.width) {
        sizes.width = boxEl.clientWidth;
        unfreeze(true);
    }
    refreshWindow();
}

function startWindowing(): void {
    const box = windowed.value ? scrollBox() : null;
    if (box === boxEl) {
        return;
    }
    stopWindowing();
    if (box === null) {
        return;
    }
    boxEl = box;
    box.addEventListener('scroll', onBoxScroll, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
        sizeObserver = new ResizeObserver(onSizes);
        sizeObserver.observe(box);
    }
    sizes.width = box.clientWidth;
    measureWindow();
    syncScrollState();
    refreshWindow();
}

function stopWindowing(): void {
    boxEl?.removeEventListener('scroll', onBoxScroll);
    sizeObserver?.disconnect();
    sizeObserver = undefined;
    boxEl = null;
    measuredRow = null;
    frozen.value = null;
    stuck.value = false;
    pillFar.value = false;
}

onMounted(() => {
    mounted = true;
    startWindowing();
});
watch(windowed, () => startWindowing(), { flush: 'post' });
onBeforeUnmount(stopWindowing);

// FROZEN COLUMN WIDTHS. The automatic layout sizes columns from the rows that are drawn, so they
// would reflow while scrolling: the widths the first measured window draws are held instead
// (`table-fixed`), and measured again when the visible columns, the box's width or the row height
// change. Freezing may itself change the row height (a cell that wrapped no longer does), which is
// taken as it is rather than measured again, so one change asks for one freeze.
const frozen = shallowRef<Record<string, number> | null>(null);
let justFroze = false;

const headKeys = computed(() => [
    ...(hasSelection.value ? ['select'] : []),
    ...visibleColumns.value.map((column) => column.key),
    ...(hasActions.value ? ['actions'] : []),
]);

function freezeWidths(): void {
    const box = boxEl;
    if (box === null || !windowed.value || frozen.value !== null || !measured()) {
        return;
    }
    const cells = Array.from(box.querySelectorAll('thead > tr:first-child > th'));
    const widths = cells.map((cell) => cell.getBoundingClientRect().width);
    const keys = headKeys.value;
    if (widths.length !== keys.length || !frozenWidthsReady(widths)) {
        return;
    }
    frozen.value = Object.fromEntries(keys.map((key, i) => [key, widths[i]!]));
    justFroze = true;
}

function unfreeze(external: boolean): void {
    if (external) {
        justFroze = false;
    }
    frozen.value = null;
}

function onRowHeightChange(): void {
    if (justFroze) {
        justFroze = false;
        return;
    }
    unfreeze(false);
}

watch(
    () => headKeys.value.join('\u0000'),
    () => unfreeze(true),
);

// After a render that drew rows, held widths or columns: the rows are drawn inside the table's
// slots, so it is those renders, not this component's, that a post-flush watch waits for.
function afterWindowRender(): void {
    if (!windowed.value || boxEl === null) {
        return;
    }
    if (measuredRow === null || !measuredRow.isConnected || justFroze) {
        measureWindow();
        justFroze = false;
        refreshWindow();
    }
    freezeWidths();
}
watch([view, frozen, headKeys], afterWindowRender, { flush: 'post' });
onUpdated(afterWindowRender);

/** A head's held width as an attribute object, else nothing: no `style` is written without it. */
function frozenHead(key: string): Record<string, unknown> {
    const width = frozen.value?.[key];
    return width === undefined ? {} : { style: { width: `${width}px` } };
}
/** A column as its head draws it: with its held width while the widths are held. */
function frozenColumn(column: DataTableColumn): DataTableColumn {
    const width = frozen.value?.[column.key];
    return width === undefined ? column : { ...column, width: `${width}px` };
}

// A head's column, with the floor merged first, so tailwind-merge lets a caller's own `min-w-*`
// in `class` or `headClass` replace it.
const holdingWidth = computed(() => columnsHoldingWidth(visibleColumns.value));
function headColumn(column: DataTableColumn): DataTableColumn {
    const held = frozenColumn(column);
    // Not while the widths are held: that layout is fixed and keeps every width.
    const shown =
        held === column && holdingWidth.value.has(column.key)
            ? { ...column, minWidth: column.width }
            : held;
    return wrapping.value.floors.has(column.key)
        ? { ...shown, class: cn(HEAD_WRAP_FLOOR, shown.class) }
        : shown;
}

// BACK TO TOP (`backToTop`): drawn once the box is more than a box height down, and kept while it
// holds focus, so a keyboard user is not dropped on the body.
const pillFar = ref(false);
const pillFocused = ref(false);
const pillDrawn = computed(
    () => windowed.value && props.backToTop && (pillFar.value || pillFocused.value),
);

const BackToTopPill: FunctionalComponent = () =>
    h(
        'button',
        {
            type: 'button',
            'data-slot': 'data-table-back-to-top',
            onFocus: () => (pillFocused.value = true),
            onBlur: () => (pillFocused.value = false),
            onClick: backToTopPress,
        },
        [h(ArrowUpIcon, { 'aria-hidden': 'true' }), labels.value.tableBackToTop],
    );

function backToTopPress(): void {
    if (boxEl !== null) {
        boxEl.scrollTop = 0;
        sizes.scrollTop = 0;
    }
    pillFar.value = false;
    const first = stopKeys.value[0];
    if (first !== undefined) {
        revealRow(first);
        return;
    }
    refreshWindow();
    focusFirstStop();
}

// KEYS INTO ROWS THAT ARE NOT DRAWN. A windowed row moves by its position among the stops, not
// among the rows drawn beside it; the target is scrolled clear of the sticky header, drawn, and
// focused once it is in the document.
function revealRow(key: string | number): void {
    pendingFocusKey.value = key;
    lastFocusedKey.value = key;
    const index = keyIndex.value.get(String(key));
    const box = boxEl;
    if (box !== null && index !== undefined && measured()) {
        const top = scrollTopFor({
            index,
            rowHeight: sizes.rowHeight,
            scrollTop: sizes.scrollTop,
            viewportHeight: sizes.viewport,
            offset: sizes.offset,
            stickyHeight: sizes.stickyHeight,
        });
        if (top !== sizes.scrollTop) {
            box.scrollTop = top;
            sizes.scrollTop = top;
        }
    }
    refreshWindow();
    void nextTick(() => {
        const target = Array.from(
            rootEl.value?.querySelectorAll('tbody > [data-body-row]') ?? [],
        ).find((el) => el.getAttribute('data-row-key') === String(key));
        if (target instanceof HTMLElement) {
            target.focus();
        }
        pendingFocusKey.value = null;
    });
}

// A row that holds the focus, brought into view before its menu opens from a key: it may have been
// scrolled away since. A windowed table scrolls its box first, clear of the sticky head.
function showRow(row: T, element: HTMLElement): void {
    const index = keyIndex.value.get(String(props.rowKey(row)));
    const box = boxEl;
    if (windowed.value && box !== null && index !== undefined && measured()) {
        const top = scrollTopFor({
            index,
            rowHeight: sizes.rowHeight,
            scrollTop: sizes.scrollTop,
            viewportHeight: sizes.viewport,
            offset: sizes.offset,
            stickyHeight: sizes.stickyHeight,
        });
        if (top !== sizes.scrollTop) {
            box.scrollTop = top;
            sizes.scrollTop = top;
            refreshWindow();
        }
    }
    element.scrollIntoView?.({ block: 'nearest' });
}

// THE CURRENT ROW INTO VIEW. On mount and when `currentKey` changes, never on a sort, a filter or
// a layout change. A windowed table scrolls its box to the row's place first, clear of the sticky
// head, so the row is drawn; any other brings the drawn row into view by the nearest way. Focus is
// never moved, and a key that matches no drawn row, by type too, scrolls nothing.
function showCurrent(): void {
    currentWaits = false;
    const key = props.currentKey;
    if (key === undefined || key === null) {
        return;
    }
    if (windowed.value) {
        // Looked up by text, and held to the comparison that marks a row: a key of another type
        // marks none, so it scrolls to none.
        const found = keyIndex.value.get(String(key));
        const index = found !== undefined && isCurrent(props.rows[found]!) ? found : undefined;
        const box = boxEl;
        // Asked before the window is measured (on mount, as a rule), it waits for the measurement.
        currentWaits = index !== undefined && !measured();
        if (box !== null && index !== undefined && measured()) {
            const top = scrollTopFor({
                index,
                rowHeight: sizes.rowHeight,
                scrollTop: sizes.scrollTop,
                viewportHeight: sizes.viewport,
                offset: sizes.offset,
                stickyHeight: sizes.stickyHeight,
            });
            if (top !== sizes.scrollTop) {
                box.scrollTop = top;
                sizes.scrollTop = top;
            }
            refreshWindow();
        }
        return;
    }
    // The rows of this table only: a table nested in a panel may have a current row of its own.
    const root = rootEl.value;
    const target = Array.from(
        root?.querySelectorAll('[data-testid="data-table-row"][aria-current="true"]') ?? [],
    ).find((el) => el.closest(ROWS_BOX)?.parentElement === root);
    if (target instanceof HTMLElement && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'nearest' });
    }
}
watch(
    () => props.currentKey,
    () => void nextTick(showCurrent),
);
onMounted(() => void nextTick(showCurrent));

function onWindowedRowKeydown(event: KeyboardEvent, row: T, element: HTMLElement): void {
    const keys = stopKeys.value;
    const action = rowKeyAction(event, keys.indexOf(props.rowKey(row)), keys.length, threshold());
    if (action === null || (action.type === 'activate' && !activates(row))) {
        return;
    }
    event.preventDefault();
    if (action.type === 'activate') {
        if (linkOf(row) !== undefined) {
            followLink(element);
        } else {
            emit('rowActivate', row);
        }
        return;
    }
    // A key at an end stays where it is: the row already has focus and is drawn.
    const target = keys[action.index];
    if (target !== undefined && target !== props.rowKey(row)) {
        revealRow(target);
    }
}

// SELECTION ACROSS ROWS THAT ARE NOT DRAWN. The anchor is the last row box pressed without Shift;
// a press records whether Shift was held before the box answers it.
let rangeAnchor: SelectionKey | null = null;
let shiftPress = false;

function isSelectAllKey(event: KeyboardEvent): boolean {
    return (
        (event.key === 'a' || event.key === 'A') &&
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        hasSelection.value
    );
}

function selectEveryRow(event: KeyboardEvent): void {
    event.preventDefault();
    rangeAnchor = null;
    range = null;
    const selected = props.selectedKeys ?? [];
    const next = withPageSelected(selected, pageKeys.value, true);
    if (next.length !== selected.length) {
        emit('update:selectedKeys', next);
    }
}

// The listeners of a box's cell: whether Shift was held, and no text selected by it. None where the
// boxes know no range.
function selectionCellListeners(): Record<string, unknown> {
    if (!windowed.value && !choosesRows.value) {
        return {};
    }
    return {
        // A press on a card's label presses its box a second time, perhaps with no Shift of its
        // own, so the click only ever adds to what the pointer going down said.
        onClickCapture: (event: MouseEvent) => {
            shiftPress ||= event.shiftKey;
        },
        onKeydownCapture: () => {
            shiftPress = false;
        },
        onMousedown: (event: MouseEvent) => {
            shiftPress = event.shiftKey;
            if (event.shiftKey) {
                event.preventDefault();
            }
        },
    };
}

function headCellListeners(): Record<string, unknown> {
    if (!windowed.value) {
        return {};
    }
    return {
        onKeydown: (event: KeyboardEvent) => {
            if (isSelectAllKey(event)) {
                selectEveryRow(event);
            }
        },
    };
}

// What a card draws of the drawn columns: its title, its status and its fields. A column with no
// label is drawn under the fields, with no term to name it by.
const parts = computed(() =>
    cardParts(visibleColumns.value, {
        titleColumn: props.cardTitleColumn,
        statusColumn: props.cardStatusColumn,
        linkColumn: props.rowLinkColumn,
    }),
);
const namedFields = computed(() => parts.value.fields.filter((c) => c.label !== ''));
const bareFields = computed(() => parts.value.fields.filter((c) => c.label === ''));

/** Whether a card's value draws nothing, so the field prints the empty dash. */
function cardValueEmpty(row: T, column: DataTableColumn): boolean {
    const slot = slots[`cell:${column.key}`];
    return !hasContent(
        slot === undefined ? undefined : ((() => slot({ row, layout: 'card' })) as Slot),
    );
}

/** The path a flat tree's card draws before its title, or `''`. */
function cardPath(row: T): string {
    const path = flatPath(row);
    return path === '' ? '' : `${path} / `;
}

// The sort control's entries, its words and its name. The template draws the control and the
// select-all line inside branches the cards own (a v-if/v-else pair, the cards' own branch), never
// behind a lone v-if: a lone v-if leaves an empty anchor in the server markup of every table, and
// a table without `cardsBelow` writes exactly the markup it wrote before the cards.
const sortList = computed(() => sortEntries(visibleColumns.value));
/** The words for a sort direction: the column's own (`sortLabels`), else the contract's. */
function sortWords(column: string, direction: 'asc' | 'desc'): string {
    return (
        sortDirectionLabel(column, direction, props.columns) ??
        (direction === 'asc' ? labels.value.tableSortAscending : labels.value.tableSortDescending)
    );
}
const sortWord = computed(() => {
    const column = sortEntryLabel(currentSort.value, sortList.value, props.columns);
    if (column === null || currentSort.value === null) {
        return null;
    }
    return { column, direction: sortWords(currentSort.value.column, currentSort.value.direction) };
});
const sortName = computed(() =>
    sortWord.value === null ? undefined : formatLabel(labels.value.tableSortNamed, sortWord.value),
);
function sortActive(column: string, direction: 'asc' | 'desc'): boolean {
    return currentSort.value?.column === column && currentSort.value.direction === direction;
}

// A press inside a card's panel belongs to the panel, as a press in a table's panel row does.
function onCardClick(event: MouseEvent, row: T): void {
    if (event.target instanceof Element && event.target.closest('[data-slot="data-table-panel"]')) {
        return;
    }
    onRowClick(event, row);
}

// A right-click on a card opens its menu at the pointer from a mouse only: a touch's long press
// raises the same event in some browsers, and stays the browser's (text selection).
function onCardContextmenu(event: MouseEvent, row: T): void {
    const pointer = (event as PointerEvent).pointerType;
    if (pointer === 'touch' || pointer === 'pen') {
        return;
    }
    if (event.target instanceof Element && event.target.closest('[data-slot="data-table-panel"]')) {
        return;
    }
    onRowContextmenu(event, row);
}

// FOCUS ACROSS THE SWAP. A row or a card that holds focus when the layout changes hands it to the
// same row in the other layout: to the control that matches the one focused in it (by its
// `data-testid`, else its `data-slot`, else the slot it sits in and its tag), or to the control at
// the same place in an expanded panel; else to the row when it is a stop, else to the row's first
// control, else to the stop at its position, by the rule above. Focus is never left to the body.
const TABBABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), ' +
    'textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SwapSpot {
    key: string;
    // Where the focus is: the row itself, a control in it, or a control in its expanded panel.
    held: 'row' | 'control' | 'panel';
    // The control's selector inside the row, when it has one.
    control: string | null;
    // The control's place among the panel's controls.
    inPanel: number;
    // The number of stops before the row.
    index: number;
}

function controlSelector(active: Element, row: Element): string | null {
    const quote = (value: string) => JSON.stringify(value);
    const testid = active.getAttribute('data-testid');
    if (testid) return `[data-testid=${quote(testid)}]`;
    const slot = active.getAttribute('data-slot');
    if (slot) return `[data-slot=${quote(slot)}]`;
    const holder = active.parentElement?.closest('[data-slot]');
    if (holder && holder !== row && row.contains(holder)) {
        return `[data-slot=${quote(holder.getAttribute('data-slot')!)}] ${active.tagName.toLowerCase()}`;
    }
    return null;
}

function swapSpot(): SwapSpot | null {
    const active = document.activeElement;
    const own = rootEl.value?.querySelector(`table, ${CARD_LIST}`);
    if (!active || !own || !own.contains(active)) return null;
    const panel = active.closest('[data-slot="data-table-panel"]');
    const row = heldRow();
    const panelRow = panel?.closest('[data-row-key]') ?? null;
    const keyed = row ?? panelRow;
    if (!keyed) return null;
    const key = keyed.getAttribute('data-row-key')!;
    // A table's panel is a row of its own after the row it belongs to.
    const drawn =
        row ??
        own.querySelector(`[data-testid="data-table-row"][data-row-key=${JSON.stringify(key)}]`);
    const box = drawn ? rowsBox(drawn) : null;
    const index = drawn && box ? stopsBefore(box, drawn) : 0;
    if (panel && panel.contains(active)) {
        const inPanel = Array.from(panel.querySelectorAll(TABBABLE)).indexOf(active);
        return { key, held: 'panel', control: null, inPanel, index };
    }
    if (!row || !row.contains(active)) return null;
    if (active === row) return { key, held: 'row', control: null, inPanel: -1, index };
    return { key, held: 'control', control: controlSelector(active, row), inPanel: -1, index };
}

watch(cardsOn, async () => {
    const spot = swapSpot();
    if (!spot) {
        return;
    }
    await nextTick();
    const root = rootEl.value;
    const key = JSON.stringify(spot.key);
    const next = root?.querySelector<HTMLElement>(
        `[data-testid="data-table-row"][data-row-key=${key}]`,
    );
    const inRow = (selector: string): HTMLElement | null =>
        next?.querySelector<HTMLElement>(selector) ?? null;
    let target: HTMLElement | null = null;
    if (spot.held === 'panel') {
        const panel = root?.querySelector(`[data-row-key=${key}] [data-slot="data-table-panel"]`);
        target = panel?.querySelectorAll<HTMLElement>(TABBABLE)[spot.inPanel] ?? null;
    } else if (spot.control !== null) {
        target = inRow(spot.control);
    }
    if (!target && next?.hasAttribute('tabindex')) {
        target = next;
    }
    // A control with no counterpart, in a row that is no stop: the row's first control.
    if (!target && spot.held !== 'row') {
        target = inRow(TABBABLE);
    }
    if (target) {
        target.focus();
        return;
    }
    const container = root?.querySelector(`tbody, ${CARD_LIST}`);
    if (container) {
        settleFocus(container, spot.index);
    }
});

// THE CARD. Drawn by a render function so that a grouped list and a plain one draw the same card
// from one place. It is the row with every state the row has: the stop, the washes, the press, the
// menu, the keys and the panel, on an `li`. A tree's card is a `div` and a `row` of a `treegrid`
// instead, with everything it draws in one `gridcell`: a list item says no level, no position and
// no state, and a `treeitem` may not hold the box, the link and the kebab a card holds.
/** How many steps a tree's card stands in, at most `CARD_STEPS` and the table's own limit. */
function cardSteps(info: TreeRow<T>): number {
    return Math.min(info.level - 1, treeLimit.value, CARD_STEPS);
}

/** The path a tree's card prints above its title once it is deeper than its indent, or `''`. */
function deepPath(row: T, info: TreeRow<T>): string {
    return info.level - 1 > cardSteps(info) ? (props.rowPath?.(row).join(' / ') ?? '') : '';
}

// The caret that folds a card's children, or its empty place on a card without any, so titles of
// one level line up. It is the table tree's caret: no tab stop, and a press keeps the focus on its
// card.
function cardTreeCaret(row: T, info: TreeRow<T>): VNode {
    if (!info.hasChildren) {
        return h('span', {
            'data-slot': 'data-table-card-leaf',
            'aria-hidden': 'true',
            class: 'size-5 shrink-0',
        });
    }
    const icon = slots['expand-icon'];
    return h('span', { 'data-slot': 'data-table-card-caret', class: 'inline-flex shrink-0' }, [
        h(
            ExpandCaret,
            {
                expanded: info.open,
                focusable: false,
                'aria-label': caretName(row, info.open),
                onMousedown: (event: MouseEvent) => event.preventDefault(),
                onClick: (event: MouseEvent) => onTreeCaret(event, row),
            },
            icon === undefined ? undefined : { icon },
        ),
    ]);
}

function cardContent(nodes: unknown): VNode[] {
    return (Array.isArray(nodes) ? nodes : [nodes]) as VNode[];
}

function cardCell(row: T, column: DataTableColumn): VNode[] {
    const slot = slots[`cell:${column.key}`];
    return slot === undefined ? [] : cardContent(slot({ row, layout: 'card' }));
}

function cardTitle(row: T, column: DataTableColumn): VNode {
    const path = cardPath(row);
    const run = [...cardCell(row, column)];
    if (path !== '') {
        const pathClass = cn(TREE_PATH, isChosen(row) && 'text-foreground');
        run.unshift(
            h(
                'span',
                { 'data-slot': 'data-table-tree-path', class: pathClass },
                h(BreakText, { text: path }),
            ),
        );
    }
    const href = linkOf(row);
    let content: VNode | VNode[] = run;
    if (href !== undefined) {
        const door = rowDoor(href);
        const bind = {
            ...rowLinkBind(href),
            'data-slot': 'data-table-row-link',
            'aria-label': linkLabel(row),
            class: ROW_LINK,
        };
        content =
            typeof door.is === 'string'
                ? h(door.is, bind, run)
                : h(door.is, bind, { default: () => run });
    }
    return h(
        'span',
        {
            'data-slot': 'data-table-card-title',
            class: cn(CARD_TITLE, column.class, column.cellClass),
        },
        cardContent(content),
    );
}

function cardHead(row: T, items: RowMenuAction[]): VNode {
    const { title, status } = parts.value;
    const icon = slots['expand-icon'];
    const head: VNode[] = [];
    const info = treeOf(row);
    if (info !== undefined) {
        head.push(cardTreeCaret(row, info));
    }
    if (hasExpansion.value) {
        head.push(
            h('span', { 'data-slot': 'data-table-card-caret', class: 'inline-flex shrink-0' }, [
                h(
                    ExpandCaret,
                    {
                        'data-testid': `data-table-expand-${props.rowKey(row)}`,
                        expanded: isExpanded(row),
                        'aria-controls': isExpanded(row) ? panelId(row) : undefined,
                        'aria-label': caretName(row, isExpanded(row)),
                        onClick: () => toggleRow(row),
                    },
                    icon === undefined ? undefined : { icon },
                ),
            ]),
        );
    }
    if (hasSelection.value) {
        head.push(
            h(
                'label',
                {
                    'data-slot': 'data-table-card-select',
                    'data-selection-cell': '',
                    class: CARD_SELECT,
                    ...selectionCellListeners(),
                },
                [
                    h(Checkbox, {
                        'data-testid': `data-table-select-${props.rowKey(row)}`,
                        'aria-label': selectName(row),
                        modelValue: isChosen(row),
                        disabled: !isSelectable(row),
                        'onUpdate:modelValue': (on: boolean) => selectRow(row, on),
                    }),
                ],
            ),
        );
    }
    if (title !== null) {
        head.push(cardTitle(row, title));
    }
    if (status !== null) {
        head.push(
            h(
                'span',
                {
                    'data-slot': 'data-table-card-status',
                    class: cn(CARD_STATUS, status.class, status.cellClass),
                },
                cardCell(row, status),
            ),
        );
    }
    if (hasActions.value) {
        const kebab =
            items.length === 0
                ? []
                : [
                      h(
                          'span',
                          {
                              'data-slot': 'row-actions',
                              class: 'inline-flex',
                              onVnodeBeforeUnmount: (vnode: VNode) => onMenuCellLeave(vnode.el),
                          },
                          [
                              h(RowActionsMenu, {
                                  actions: items,
                                  kebabTestid: `data-table-row-menu-${props.rowKey(row)}`,
                                  menuLabel: menuName(row),
                                  open: menuOpen(row),
                                  point: menuPoint(row),
                                  returnFocus: menuReturn(row),
                                  'onUpdate:open': (next: boolean) => onMenuOpen(row, next),
                                  'onUpdate:point': (next: { x: number; y: number } | null) =>
                                      onMenuPoint(row, next),
                              }),
                          ],
                      ),
                  ];
        head.push(
            h(
                'span',
                {
                    'data-actions-cell': '',
                    class: cn(CARD_ACTIONS, wrapping.value.actions && CARD_ACTIONS_WRAP),
                },
                [...cardContent(slots.actions?.({ row }) ?? []), ...kebab],
            ),
        );
    }
    return h('div', { 'data-slot': 'data-table-card-head', class: CARD_HEAD }, head);
}

function cardFields(row: T): VNode[] {
    const out: VNode[] = [];
    if (namedFields.value.length > 0) {
        out.push(
            h(
                'dl',
                { 'data-slot': 'data-table-card-fields', class: CARD_FIELDS },
                namedFields.value.map((column) =>
                    h('div', { key: column.key, class: CARD_FIELD }, [
                        h(
                            'dt',
                            { class: CARD_FIELD_LABEL },
                            !column.hint
                                ? column.label
                                : [
                                      column.label,
                                      h(
                                          'span',
                                          {
                                              'data-slot': 'data-table-card-hint',
                                              class: CARD_FIELD_HINT,
                                          },
                                          column.hint,
                                      ),
                                  ],
                        ),
                        h(
                            'dd',
                            { class: cn(CARD_FIELD_VALUE, column.class, column.cellClass) },
                            cardValueEmpty(row, column)
                                ? [
                                      h(
                                          'span',
                                          {
                                              'data-slot': 'description-empty',
                                              class: CARD_EMPTY,
                                          },
                                          [
                                              h('span', { 'aria-hidden': 'true' }, '—'),
                                              h(
                                                  'span',
                                                  { class: 'sr-only' },
                                                  labels.value.descriptionEmpty,
                                              ),
                                          ],
                                      ),
                                  ]
                                : cardCell(row, column),
                        ),
                    ]),
                ),
            ),
        );
    }
    if (bareFields.value.length > 0) {
        out.push(
            h(
                'div',
                { 'data-slot': 'data-table-card-extra', class: CARD_EXTRA },
                bareFields.value.map((column) =>
                    h(
                        'span',
                        { key: column.key, class: cn(column.class, column.cellClass) },
                        cardCell(row, column),
                    ),
                ),
            ),
        );
    }
    return out;
}

function cardItem(row: T, items: RowMenuAction[]): VNode {
    const key = props.rowKey(row);
    const stop = isStop(row);
    const info = treeOf(row);
    const indent = info === undefined ? 0 : cardSteps(info) * CARD_STEP_PX;
    const path = info === undefined ? '' : deepPath(row, info);
    const children: VNode[] = [cardHead(row, items), ...cardFields(row)];
    if (path !== '') {
        const deepClass = cn(CARD_TREE_PATH, isChosen(row) && 'text-foreground');
        children.unshift(
            h(
                'span',
                { 'data-slot': 'data-table-tree-path', class: deepClass },
                h(BreakText, { text: path }),
            ),
        );
    }
    if (hasExpansion.value && isExpanded(row)) {
        children.push(
            h(
                'div',
                {
                    id: panelId(row),
                    'data-slot': 'data-table-panel',
                    'data-testid': 'data-table-expanded',
                    class: props.flush ? CARD_PANEL_FLUSH : CARD_PANEL,
                    // Under `flush` it runs to the card's edges, so it takes the indent back.
                    ...(props.flush && indent > 0
                        ? {
                              style: {
                                  marginInlineStart: `calc(-1rem - ${indent}px)`,
                                  paddingInlineStart: `calc(1rem + ${indent}px)`,
                              },
                          }
                        : {}),
                },
                cardContent(slots.expanded?.({ row }) ?? []),
            ),
        );
    }
    const content =
        info === undefined
            ? children
            : [
                  h(
                      'div',
                      {
                          role: 'gridcell',
                          class: CARD_CELL,
                          style:
                              props.flush && indent > 0
                                  ? { paddingInlineStart: `${indent}px` }
                                  : undefined,
                      },
                      children,
                  ),
              ];
    return h(
        info === undefined ? 'li' : 'div',
        {
            key,
            ref: (el: unknown) => menuTarget(el, row, items),
            role: info === undefined ? undefined : 'row',
            ...treeRowAttrs(row),
            'data-testid': 'data-table-row',
            'data-slot': 'data-table-card',
            // Spread, not `undefined`: a server writes an undefined style as an empty attribute.
            ...(!props.flush && indent > 0 ? { style: { marginInlineStart: `${indent}px` } } : {}),
            'data-body-row': stop ? '' : undefined,
            'data-row-key': key,
            'data-state': hasSelection.value && isChosen(row) ? 'selected' : undefined,
            tabindex: rowTabindex(row),
            'data-menu-open': menuOpen(row) ? '' : undefined,
            'aria-haspopup': stop && items.length > 0 ? 'menu' : undefined,
            'aria-current': isCurrent(row) ? 'true' : undefined,
            class: cn(
                props.flush ? CARD_FLUSH : CARD,
                activates(row) && 'cursor-pointer',
                activates(row) && CARD_HOVER_WASH,
                stop && (props.flush ? ROW_FOCUS_RING : CARD_FOCUS_RING),
                hasSelection.value && CARD_SELECTED_WASH,
                menuOpen(row) && CARD_MENU_OPEN_WASH,
                isCurrent(row) && (props.flush ? CARD_CURRENT_FLUSH : CARD_CURRENT),
            ),
            onMousedown: choosesRows.value ? onRowMousedown : undefined,
            onClick: (event: MouseEvent) => onCardClick(event, row),
            onContextmenu: (event: MouseEvent) => onCardContextmenu(event, row),
            onKeydown: (event: KeyboardEvent) => onRowKeydown(event, row),
            onFocusin: () => onRowFocusin(row),
        },
        content,
    );
}

// DRAGGING ROWS. The source side: the last pointer's type, the rows a drag carries (faded while it
// lasts) and the chip the engine pictures. The target side: the one row marked under a drag, and
// the presence that lets the mark go when the drag leaves or the engine loses it.
// The chip is drawn after the cards' branch, outside the table: a div inside tbody would be moved
// out by the HTML parser and break hydration.
const previewEl = ref<HTMLElement | null>(null);
const previewCountEl = ref<HTMLElement | null>(null);
const previewLabelEl = ref<HTMLElement | null>(null);
const fadedKeys = shallowRef<ReadonlySet<string>>(new Set());
const markedKey = ref<string | null>(null);
let lastPointer: string | null = null;
let presence: DragPresence | null = null;

const draggedItems = (keys: (string | number)[]): DraggedItem[] =>
    (props.dragItems ?? defaultDragItems)(keys);

function dragRowAttrs(row: T): Record<string, string | undefined> {
    return {
        // Never `draggable="false"`: an enumerated attribute written with a value is a statement.
        draggable: !cardsOn.value && isRowDraggable(props.rowDraggable, row) ? 'true' : undefined,
        'data-drop-target': isMarked(row) ? '' : undefined,
    };
}
const isFaded = (row: T): boolean =>
    fadedKeys.value.size > 0 && fadedKeys.value.has(String(props.rowKey(row)));
const isMarked = (row: T): boolean =>
    markedKey.value !== null && markedKey.value === String(props.rowKey(row));

// The body row of THIS table an event came from, and its row in the data, or null. The row's
// table has to sit directly in this table's own box, so a table nested in a cell or a panel, or a
// caller's table in the toolbar slot, is not read as this one whatever `data-testid` it carries.
function dragRowOf(event: Event): { el: HTMLElement; row: T } | null {
    const target = event.target as Element | null;
    const el = target?.closest?.<HTMLElement>('tr[data-testid="data-table-row"][data-row-key]');
    const box = ownTable.value?.$el ?? null;
    if (!el || box === null || el.closest('table')?.parentElement !== box) return null;
    const key = el.getAttribute('data-row-key');
    const at = key === null ? undefined : keyIndex.value.get(key);
    const row =
        at !== undefined
            ? props.rows[at]
            : props.rows.find((one) => String(props.rowKey(one)) === key);
    return row === undefined ? null : { el, row };
}

function ownPointerdown(given: Event): void {
    const event = given as PointerEvent;
    lastPointer = event.pointerType || null;
}

function clearFaded(): void {
    if (fadedKeys.value.size > 0) fadedKeys.value = new Set();
    document.removeEventListener('dragend', clearFaded, true);
    document.removeEventListener('drop', clearFaded, true);
}

function ownDragstart(given: Event): void {
    const event = given as DragEvent;
    if (props.rowDraggable === false || cardsOn.value) return;
    const found = dragRowOf(event);
    if (!found) return;
    if (lastPointer === 'touch' || !isRowDraggable(props.rowDraggable, found.row)) {
        event.preventDefault();
        return;
    }
    const keys = dragKeys(props.rowKey(found.row), props.selectedKeys);
    const items = draggedItems(keys);
    // Filled before the write: the engine pictures the chip as it stands at `dragstart`.
    if (previewCountEl.value && previewLabelEl.value) {
        const many = keys.length > 1;
        previewCountEl.value.hidden = !many;
        previewCountEl.value.textContent = many ? String(keys.length) : '';
        previewLabelEl.value.textContent = many
            ? formatLabel(labels.value.dataTableDragCount, { count: keys.length })
            : (items[0]?.label ?? '');
    }
    writeDragItems(
        event,
        { source: props.dragId ?? `data-table-${tableScope}`, items },
        { preview: previewEl.value ?? undefined },
    );
    fadedKeys.value = new Set(keys.map(String));
    document.addEventListener('dragend', clearFaded, true);
    document.addEventListener('drop', clearFaded, true);
    emit('rowDragStart', { keys, event });
}

function ownDragend(): void {
    clearFaded();
}

// A rows change that takes every faded row away lets the fade go.
watch(
    () => props.rows,
    (rows) => {
        if (fadedKeys.value.size === 0) return;
        const left = new Set(rows.map((row) => String(props.rowKey(row))));
        if (![...fadedKeys.value].some((key) => left.has(key))) clearFaded();
    },
);

function clearMark(): void {
    markedKey.value = null;
    document.removeEventListener('dragend', endMark, true);
}
function endMark(): void {
    presence?.reset();
    clearMark();
}
function presenceOf(): DragPresence {
    presence ??= trackDragPresence(clearMark);
    return presence;
}

function onDragHover(event: DragEvent, entering: boolean): void {
    if (!props.canDrop || cardsOn.value) return;
    if (entering) presenceOf().enter();
    else presenceOf().over();
    // A target inside the table (a crumb in a slot, a drop area in a cell) that took the drag, or
    // a consumer's own handler on the root, has answered it, so the innermost target wins: the
    // table marks no row, claims nothing and refuses nothing.
    if (claimedDrop(event) !== null || event.defaultPrevented) {
        markedKey.value = null;
        return;
    }
    const found = dragRowOf(event);
    if (found && props.canDrop(found.row, event)) {
        event.preventDefault();
        if (markedKey.value === null) document.addEventListener('dragend', endMark, true);
        markedKey.value = found.el.getAttribute('data-row-key');
        claimDrop(event, draggedItems([props.rowKey(found.row)])[0]?.label ?? '');
        return;
    }
    markedKey.value = null;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
}
function ownDragenter(given: Event): void {
    const event = given as DragEvent;
    onDragHover(event, true);
}
function ownDragover(given: Event): void {
    const event = given as DragEvent;
    onDragHover(event, false);
}
function ownDragleave(): void {
    if (props.canDrop && presence) presence.leave();
}
function ownDrop(given: Event): void {
    const event = given as DragEvent;
    if (!props.canDrop || cardsOn.value) return;
    if (claimedDrop(event) !== null || event.defaultPrevented) {
        endMark();
        return;
    }
    const found = dragRowOf(event);
    const key = found?.el.getAttribute('data-row-key') ?? null;
    if (found && key !== null && key === markedKey.value) {
        event.preventDefault();
        const rowKey = props.rowKey(found.row);
        claimDrop(event, draggedItems([rowKey])[0]?.label ?? '');
        endMark();
        emit('rowDrop', { key: rowKey, event });
        return;
    }
    endMark();
}

onBeforeUnmount(() => {
    clearFaded();
    endMark();
});

/** A run of cards: one per row, each with its actions asked once in this render. */
const CardItems: FunctionalComponent<{ rows: T[] }> = (run) =>
    withMenus(run.rows).map(({ row, items }) => cardItem(row, items));
CardItems.props = ['rows'];

// A tree's list and its groups are drawn from `div`s in the template, because `ul` and `li` may not
// take the grid's roles.
// A card group's band: its content as it is, or, in a tree, a `row` with it in one `gridcell`. The
// attributes are spread by hand: a component without props passes on only class, style and listeners.
const CardBand: FunctionalComponent = (_, { attrs: given, slots: band }) =>
    isTree.value
        ? h('div', { role: 'row', ...given }, [
              h('div', { role: 'gridcell', class: 'contents' }, band.default?.()),
          ])
        : h('div', given, band.default?.());
CardBand.inheritAttrs = false;

// The ColumnMenu bound to this table. Created once so its identity is stable across
// re-renders: a fresh component per render would remount the menu and close its panel. The
// glyph slots are read when it renders, not when it is made, so a caller's glyph follows.
// With `columnMenu: false` it draws nothing, so a toolbar slot that places it needs no check.
//
// The template has one outlet for the toolbar slot and this menu while `cardsBelow` is given, so
// the card swap patches them in place: an open column menu stays open, a slot's own state
// survives and focus on a toolbar control stays put; the sort control is the only part that comes
// and goes. A table without `cardsBelow` takes the other branch, which writes no anchor for a sort
// control it never draws, so its server markup is the markup from before the cards. Giving or
// taking `cardsBelow` itself moves between the two branches and remounts the slot once.
const BoundColumnMenu: FunctionalComponent = () =>
    !props.columnMenu
        ? null
        : h(
              ColumnMenu,
              {
                  compact: cardsOn.value || undefined,
                  columns: props.columns,
                  visibleKeys: effectiveKeys.value,
                  keepOrder: props.columnOrder === 'visibleKeys',
                  reorder: props.columnReorder,
                  'onUpdate:visibleKeys': onMenuKeys,
                  onReset: resetColumns,
              },
              {
                  'columns-icon': slots['columns-icon'],
                  'chevron-icon': slots['chevron-icon'],
                  'search-icon': slots['search-icon'],
              },
          );
</script>

<template>
    <div
        ref="rootEl"
        data-testid="data-table"
        :class="cn('flex flex-col', flush ? 'gap-0' : 'gap-3', backToTop && windowed && 'relative')"
        v-bind="
            consumerFirst(rootAttrs(), {
                onKeydown: ownKeydown,
                onPointerdown: ownPointerdown,
                onDragstart: ownDragstart,
                onDragend: ownDragend,
                onDragenter: ownDragenter,
                onDragover: ownDragover,
                onDragleave: ownDragleave,
                onDrop: ownDrop,
            })
        "
    >
        <div
            v-if="$slots.toolbar || columnMenu || (cardsOn && sortList.length > 0) || countShown"
            data-testid="data-table-toolbar"
            :class="
                cn(
                    'flex flex-wrap items-center gap-2',
                    !$slots.toolbar &&
                        (cardsOn && sortList.length > 0 ? 'justify-between' : 'justify-end'),
                    flush && 'px-4 pb-3',
                )
            "
        >
            <CardsToolbar v-if="cardsBelow !== undefined">
                <template #sort>
                    <MenuRoot v-if="cardsOn && sortList.length > 0">
                        <MenuTrigger as-child>
                            <Button
                                variant="outline"
                                size="sm"
                                data-testid="data-table-sort-control"
                                :aria-label="sortName"
                            >
                                <slot name="sort-icon"><ChevronsUpDownIcon /></slot>
                                <span v-if="sortWord === null">{{ labels.tableSortBy }}</span>
                                <span v-else>{{ sortWord.column }} · {{ sortWord.direction }}</span>
                                <ChevronDownIcon class="text-muted-foreground" />
                            </Button>
                        </MenuTrigger>
                        <MenuContent
                            align="start"
                            class="min-w-52"
                            data-testid="data-table-sort-menu"
                        >
                            <MenuGroup>
                                <MenuLabel :class="menuLabelClass">{{
                                    labels.tableSortBy
                                }}</MenuLabel>
                                <template v-for="entry in sortList" :key="entry.column">
                                    <MenuItem
                                        v-for="dir in sortDirections(entry.column, columns)"
                                        :key="dir"
                                        :data-testid="`data-table-sort-${entry.column}-${dir}`"
                                        :data-active="sortActive(entry.column, dir) || undefined"
                                        :class="
                                            sortActive(entry.column, dir) &&
                                            'text-primary-on-wash font-bold'
                                        "
                                        @select="
                                            emit('update:sort', {
                                                column: entry.column,
                                                direction: dir,
                                            })
                                        "
                                    >
                                        <span
                                            >{{ entry.label }}
                                            {{ sortWords(entry.column, dir) }}</span
                                        >
                                        <span aria-hidden="true">{{
                                            dir === 'asc' ? '↑' : '↓'
                                        }}</span>
                                    </MenuItem>
                                </template>
                            </MenuGroup>
                            <template v-if="sortCycle !== 'asc-desc'">
                                <MenuSeparator />
                                <MenuItem
                                    data-testid="data-table-sort-none"
                                    :disabled="currentSort === null"
                                    @select="emit('update:sort', null)"
                                >
                                    {{ labels.tableSortClear }}
                                </MenuItem>
                            </template>
                        </MenuContent>
                    </MenuRoot>
                </template>
                <slot name="toolbar" :column-menu="BoundColumnMenu">
                    <BoundColumnMenu />
                </slot>
            </CardsToolbar>
            <!-- A table given selectionCount draws the count before the slot; one without it keeps
                 the slot alone, so its markup is the markup from before the count. -->
            <template v-else-if="selectionCount">
                <CountLine />
                <CountSpacer v-if="!$slots.toolbar" />
                <slot name="toolbar" :column-menu="BoundColumnMenu">
                    <BoundColumnMenu />
                </slot>
            </template>
            <template v-else>
                <slot name="toolbar" :column-menu="BoundColumnMenu">
                    <BoundColumnMenu />
                </slot>
            </template>
        </div>

        <Table
            v-if="!cardsOn"
            ref="ownTable"
            :aria-label="gridName('aria-label')"
            :aria-labelledby="gridName('aria-labelledby')"
            :aria-rowcount="countsRows ? rowCountValue() : undefined"
            :loading="loading"
            :container-class="containerClass"
            v-bind="containerStyle"
            :class="
                cn(
                    flush &&
                        '[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4',
                    frozen !== null && 'table-fixed',
                ) || undefined
            "
        >
            <TableHeader :class="windowed ? STICKY_HEADER : undefined">
                <TableRow
                    :class="cn(flush && 'bg-muted/50 hover:bg-muted/50')"
                    :aria-rowindex="countsRows ? 1 : undefined"
                    :data-stuck="surfaceSticky && stuck ? '' : undefined"
                >
                    <TableHead
                        v-if="hasSelection"
                        :class="cn(SELECT_HEAD, pinnedHead(0))"
                        v-bind="{
                            ...frozenHead('select'),
                            ...headCellListeners(),
                            ...pinAttrs(0),
                        }"
                    >
                        <Checkbox
                            data-testid="data-table-select-all"
                            :aria-label="labels.tableSelectAllRows"
                            :model-value="head.checked"
                            :disabled="head.disabled"
                            @update:model-value="selectPage"
                        />
                    </TableHead>
                    <TableHead
                        v-if="hasExpansion"
                        v-bind="pinAttrs(leadPins - 1)"
                        :class="cn('w-px', startPins && [PINNED_CELL_START, PINNED_CELL_WASH])"
                    >
                        <span class="sr-only">{{ labels.tableExpandRow }}</span>
                    </TableHead>
                    <SortableHead
                        v-for="column in visibleColumns"
                        :key="column.key"
                        :column="headColumn(column)"
                        :columns="columns"
                        v-bind="pinAttrs(pinOf(column))"
                        :class="pinnedHead(pinOf(column))"
                        :sort="currentSort"
                        :clearable="sortCycle !== 'asc-desc'"
                        @cycle="cycleSort"
                        @choose="(next) => emit('update:sort', next)"
                    />
                    <TableHead
                        v-if="hasActions"
                        data-testid="data-table-actions-head"
                        :data-pinned="startPins ? 'end' : undefined"
                        :class="
                            cn(
                                'w-px',
                                wrapping.actions && HEAD_WRAP_FLOOR,
                                flush && [PINNED_CELL, PINNED_CELL_WASH],
                                pinnedHead(-1),
                            )
                        "
                        v-bind="frozenHead('actions')"
                    >
                        <span class="sr-only">{{ labels.tableActions }}</span>
                    </TableHead>
                </TableRow>
                <!-- Reload: stale rows stay (dimmed) and a 2px bar runs right under the header. -->
                <TableProgressRow
                    v-if="loading && rows.length > 0"
                    :colspan="colspan"
                    :label="loadingLabel"
                />
            </TableHeader>
            <TableBody :class="cn(loading && 'opacity-60 transition-opacity')">
                <TableLoadingRow
                    v-if="loading && rows.length === 0"
                    :colspan="colspan"
                    :label="loadingLabel"
                />
                <TableRow
                    v-else-if="failed && rows.length === 0"
                    data-testid="data-table-error"
                    class="hover:bg-transparent"
                >
                    <TableCell :colspan="colspan" :class="EMPTY_SLOT_CELL">
                        <EmptyState
                            role="alert"
                            variant="error"
                            :description="error"
                            v-bind="listened('onRetry') ? { onRetry: () => emit('retry') } : {}"
                        />
                    </TableCell>
                </TableRow>
                <TableEmpty
                    v-else-if="!showsRows"
                    data-testid="data-table-empty"
                    :colspan="colspan"
                    :class="hasEmpty() ? EMPTY_SLOT_CELL : undefined"
                >
                    <slot v-if="hasEmpty()" name="empty" />
                    <span v-else class="text-muted-foreground">{{ emptyLabel }}</span>
                </TableEmpty>
                <template v-if="showsRows">
                    <template v-for="(section, at) in sections" :key="section.key ?? '__all__'">
                        <TableRow
                            v-if="section.key !== null"
                            data-testid="data-table-group"
                            :data-group-key="section.key"
                            class="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                            @click="onGroupClick($event, section.key)"
                        >
                            <TableCell :colspan="colspan" class="py-2">
                                <div class="flex items-center gap-2">
                                    <ExpandCaret
                                        :expanded="!collapsed.has(section.key)"
                                        :aria-label="
                                            groupCaretName(
                                                section.key,
                                                section.rows,
                                                collapsed.has(section.key),
                                            )
                                        "
                                    >
                                        <template v-if="$slots['expand-icon']" #icon>
                                            <slot name="expand-icon" />
                                        </template>
                                    </ExpandCaret>
                                    <slot
                                        name="group"
                                        :group-key="section.key"
                                        :rows="section.rows"
                                        :collapsed="collapsed.has(section.key)"
                                    />
                                </div>
                            </TableCell>
                        </TableRow>
                        <template v-if="section.key === null || !collapsed.has(section.key)">
                            <template
                                v-for="{ kind, id, row, items, index, height } in entriesOf(
                                    section,
                                    at,
                                )"
                                :key="id"
                            >
                                <TableLoadingRow
                                    v-if="kind === 'loading'"
                                    :colspan="colspan"
                                    :label="loadingLabel"
                                    data-loading-more=""
                                    :aria-rowindex="windowed ? rows.length + 2 : undefined"
                                />
                                <tr
                                    v-else-if="kind === 'placeholder'"
                                    aria-hidden="true"
                                    data-slot="data-table-placeholder-row"
                                    :class="PLACEHOLDER_ROW"
                                    :style="{ height: `${height}px` }"
                                >
                                    <TableCell
                                        v-if="hasSelection"
                                        v-bind="pinAttrs(0)"
                                        :class="cn('w-px', startPins && PINNED_CELL_START)"
                                    />
                                    <TableCell
                                        v-for="(column, place) in visibleColumns"
                                        :key="column.key"
                                        v-bind="pinAttrs(pinOf(column))"
                                        :class="
                                            startPins && pinOf(column) >= 0
                                                ? PINNED_CELL_START
                                                : undefined
                                        "
                                    >
                                        <Skeleton
                                            :width="PLACEHOLDER_WIDTHS[place % 4]"
                                            :class="column.align === 'right' && PLACEHOLDER_END"
                                        />
                                    </TableCell>
                                    <TableCell v-if="hasActions" class="w-px" />
                                </tr>
                                <tr
                                    v-else-if="kind === 'gap'"
                                    aria-hidden="true"
                                    data-slot="data-table-spacer"
                                    :class="SPACER_ROW"
                                >
                                    <td
                                        :colspan="colspan"
                                        :class="SPACER_CELL"
                                        :style="{ height: `${height}px` }"
                                    />
                                </tr>
                                <TableRow
                                    v-else
                                    :ref="(el) => menuTarget(el, row, items)"
                                    data-testid="data-table-row"
                                    :data-body-row="isStop(row) ? '' : undefined"
                                    :data-row-key="rowKey(row)"
                                    :data-state="
                                        hasSelection && isChosen(row) ? 'selected' : undefined
                                    "
                                    :tabindex="rowTabindex(row)"
                                    v-bind="{
                                        ...treeRowAttrs(row),
                                        ...windowedRowAttrs(index, row),
                                        ...dragRowAttrs(row),
                                    }"
                                    :data-menu-open="menuOpen(row) ? '' : undefined"
                                    :aria-haspopup="
                                        isStop(row) && items.length > 0 ? 'menu' : undefined
                                    "
                                    :aria-current="isCurrent(row) ? 'true' : undefined"
                                    :class="
                                        cn(
                                            activates(row) && 'cursor-pointer',
                                            isStop(row) && ROW_FOCUS_RING,
                                            hasExpansion && isExpanded(row) && 'border-b-0',
                                            hasSelection && SELECTED_ROW_WASH,
                                            menuOpen(row) && MENU_OPEN_ROW_WASH,
                                            isCurrent(row) && !isMarked(row) && ROW_CURRENT,
                                            isCurrent(row) && ROW_CURRENT_BAR,
                                            isFaded(row) && ROW_DRAGGED,
                                            isMarked(row) && ROW_DROP_MARK,
                                        )
                                    "
                                    @mousedown="onRowMousedown"
                                    @click="onRowClick($event, row)"
                                    @contextmenu="onRowContextmenu($event, row)"
                                    @keydown="onRowKeydown($event, row)"
                                    @focusin="onRowFocusin(row)"
                                >
                                    <TableCell
                                        v-if="hasSelection"
                                        :class="
                                            cn(
                                                'w-px',
                                                wrapping.table && CELL_TOP,
                                                pinnedBody(row, 0),
                                            )
                                        "
                                        data-selection-cell
                                        v-bind="{ ...selectionCellListeners(), ...pinAttrs(0) }"
                                    >
                                        <Checkbox
                                            :data-testid="`data-table-select-${rowKey(row)}`"
                                            :aria-label="selectName(row)"
                                            :model-value="isChosen(row)"
                                            :disabled="!isSelectable(row)"
                                            @update:model-value="(on) => selectRow(row, on)"
                                        />
                                    </TableCell>
                                    <TableCell
                                        v-if="hasExpansion"
                                        v-bind="pinAttrs(leadPins - 1)"
                                        :class="
                                            cn(
                                                'w-px pr-0',
                                                wrapping.table && CELL_TOP,
                                                pinnedBody(row, leadPins - 1),
                                            )
                                        "
                                    >
                                        <ExpandCaret
                                            :data-testid="`data-table-expand-${rowKey(row)}`"
                                            :expanded="isExpanded(row)"
                                            :aria-controls="
                                                isExpanded(row) ? panelId(row) : undefined
                                            "
                                            :aria-label="caretName(row, isExpanded(row))"
                                            @click="toggleRow(row)"
                                        >
                                            <template v-if="$slots['expand-icon']" #icon>
                                                <slot name="expand-icon" />
                                            </template>
                                        </ExpandCaret>
                                    </TableCell>
                                    <TableCell
                                        v-for="column in visibleColumns"
                                        :key="column.key"
                                        v-bind="pinAttrs(pinOf(column))"
                                        :class="
                                            cn(
                                                column.align === 'right' && 'text-right',
                                                column.truncate && 'max-w-0',
                                                wrapping.table && CELL_TOP,
                                                wrapping.keys.has(column.key) && CELL_WRAP,
                                                column.class,
                                                column.cellClass,
                                                pinnedBody(row, pinOf(column)),
                                            )
                                        "
                                    >
                                        <TreeFrame :frame="frameOf(row, column)">
                                            <Tooltip
                                                v-if="column.truncate"
                                                :as="
                                                    cut.has(cellId(row, column)) &&
                                                    linkIn(row, column) !== undefined &&
                                                    linkLabel(row) === undefined
                                                        ? 'label'
                                                        : 'description'
                                                "
                                                :disabled="!cut.has(cellId(row, column))"
                                            >
                                                <template #trigger>
                                                    <component
                                                        :is="rowDoor(linkIn(row, column)!).is"
                                                        v-if="linkIn(row, column) !== undefined"
                                                        :ref="
                                                            (el: unknown) =>
                                                                track(cellId(row, column), el)
                                                        "
                                                        v-bind="rowLinkBind(linkIn(row, column)!)"
                                                        data-slot="data-table-row-link"
                                                        :aria-label="linkLabel(row)"
                                                        :class="cn(ROW_LINK, LINK_TEXT)"
                                                        ><CellRun
                                                            :path="pathRun(row, column)"
                                                            :chosen="isChosen(row)"
                                                            ><slot
                                                                :name="`cell:${column.key}`"
                                                                :row="row"
                                                                layout="table" /></CellRun
                                                    ></component>
                                                    <CutText
                                                        v-else
                                                        :ref="
                                                            (el) => track(cellId(row, column), el)
                                                        "
                                                        data-slot="data-table-cell-text"
                                                        :tabindex="
                                                            cut.has(cellId(row, column))
                                                                ? 0
                                                                : undefined
                                                        "
                                                        :class="cn(CELL_TEXT, CUT_TEXT_FOCUS)"
                                                        ><CellRun
                                                            :path="pathRun(row, column)"
                                                            :chosen="isChosen(row)"
                                                            ><slot
                                                                :name="`cell:${column.key}`"
                                                                :row="row"
                                                                layout="table" /></CellRun
                                                    ></CutText>
                                                </template>
                                                <template #content>{{
                                                    cutText.get(cellId(row, column))
                                                }}</template>
                                            </Tooltip>
                                            <component
                                                :is="rowDoor(linkIn(row, column)!).is"
                                                v-else-if="linkIn(row, column) !== undefined"
                                                v-bind="rowLinkBind(linkIn(row, column)!)"
                                                data-slot="data-table-row-link"
                                                :aria-label="linkLabel(row)"
                                                :class="
                                                    cn(
                                                        ROW_LINK,
                                                        wrapping.keys.has(column.key) &&
                                                            ROW_LINK_WRAP,
                                                    )
                                                "
                                                ><CellRun
                                                    :path="pathRun(row, column)"
                                                    :chosen="isChosen(row)"
                                                    ><slot
                                                        :name="`cell:${column.key}`"
                                                        :row="row"
                                                        layout="table" /></CellRun
                                            ></component>
                                            <CellRun
                                                v-else
                                                :path="pathRun(row, column)"
                                                :chosen="isChosen(row)"
                                                ><slot
                                                    :name="`cell:${column.key}`"
                                                    :row="row"
                                                    layout="table"
                                            /></CellRun>
                                            <template v-if="$slots['expand-icon']" #expand-icon>
                                                <slot name="expand-icon" />
                                            </template>
                                        </TreeFrame>
                                    </TableCell>
                                    <TableCell
                                        v-if="hasActions"
                                        :class="
                                            cn(
                                                'text-right',
                                                wrapping.actions && CELL_WRAP,
                                                wrapping.table && CELL_TOP,
                                                flush && [PINNED_CELL, pinnedWashes(row)],
                                                startPins && PINNED_CELL_OPEN_WASH,
                                                isMarked(row) &&
                                                    (flush
                                                        ? PINNED_CELL_DROP_MARK
                                                        : CELL_DROP_MARK),
                                            )
                                        "
                                        data-actions-cell
                                    >
                                        <slot name="actions" :row="row" />
                                        <span
                                            v-if="items.length > 0"
                                            data-slot="row-actions"
                                            class="inline-flex"
                                            @vue:before-unmount="
                                                (vnode: VNode) => onMenuCellLeave(vnode.el)
                                            "
                                        >
                                            <RowActionsMenu
                                                :actions="items"
                                                :kebab-testid="`data-table-row-menu-${rowKey(row)}`"
                                                :menu-label="menuName(row)"
                                                :open="menuOpen(row)"
                                                :point="menuPoint(row)"
                                                :return-focus="menuReturn(row)"
                                                @update:open="
                                                    (next: boolean) => onMenuOpen(row, next)
                                                "
                                                @update:point="(next) => onMenuPoint(row, next)"
                                            />
                                        </span>
                                    </TableCell>
                                </TableRow>
                                <TableRow
                                    v-if="kind === 'row' && hasExpansion && isExpanded(row)"
                                    :id="panelId(row)"
                                    data-testid="data-table-expanded"
                                    :data-row-key="rowKey(row)"
                                    class="hover:bg-transparent"
                                >
                                    <TableCell :colspan="colspan" class="bg-muted/40 p-0 pb-3">
                                        <div
                                            data-slot="data-table-panel"
                                            :class="cn(PANEL, flush && PANEL_FLUSH)"
                                        >
                                            <slot name="expanded" :row="row" />
                                        </div>
                                    </TableCell>
                                </TableRow>
                            </template>
                        </template>
                    </template>
                </template>
            </TableBody>
            <TableFooter v-if="hasTotals()" :class="FOOTER">
                <TableRow
                    data-testid="data-table-totals"
                    :class="TOTALS_ROW"
                    :aria-rowindex="
                        countsRows ? rowCountValue() - ($slots.footer ? 1 : 0) : undefined
                    "
                >
                    <TableCell
                        v-if="hasSelection"
                        v-bind="pinAttrs(0)"
                        :class="
                            cn(
                                'w-px',
                                wrapping.table && CELL_TOP,
                                startPins && [PINNED_CELL_START, PINNED_CELL_WASH],
                            )
                        "
                    />
                    <TableCell
                        v-if="hasExpansion"
                        v-bind="pinAttrs(leadPins - 1)"
                        :class="
                            cn(
                                'w-px pr-0',
                                wrapping.table && CELL_TOP,
                                startPins && [PINNED_CELL_START, PINNED_CELL_WASH],
                            )
                        "
                    />
                    <TableCell
                        v-for="column in visibleColumns"
                        :key="column.key"
                        :data-footer-cell="column.key"
                        v-bind="pinAttrs(pinOf(column))"
                        :class="
                            cn(
                                column.align === 'right' && 'text-right',
                                column.truncate && TOTALS_CELL_TRUNCATE,
                                wrapping.table && CELL_TOP,
                                wrapping.keys.has(column.key) && CELL_WRAP,
                                column.class,
                                startPins &&
                                    pinOf(column) >= 0 && [PINNED_CELL_START, PINNED_CELL_WASH],
                            )
                        "
                    >
                        <slot :name="`footer-cell:${column.key}`" />
                    </TableCell>
                    <TableCell
                        v-if="hasActions"
                        :class="
                            cn(
                                'w-px',
                                wrapping.table && CELL_TOP,
                                flush && [PINNED_CELL, PINNED_CELL_WASH],
                            )
                        "
                    />
                </TableRow>
                <TableRow
                    v-if="$slots.footer"
                    class="hover:bg-transparent"
                    :aria-rowindex="countsRows ? rowCountValue() : undefined"
                >
                    <TableCell :colspan="colspan" class="px-2.5 py-2">
                        <div data-slot="data-table-footer"><slot name="footer" /></div>
                    </TableCell>
                </TableRow>
            </TableFooter>
            <TableFooter v-else-if="$slots.footer" :class="FOOTER">
                <TableRow
                    class="hover:bg-transparent"
                    :aria-rowindex="countsRows ? rowCountValue() : undefined"
                >
                    <TableCell :colspan="colspan" class="px-2.5 py-2">
                        <div data-slot="data-table-footer"><slot name="footer" /></div>
                    </TableCell>
                </TableRow>
            </TableFooter>
        </Table>

        <template v-else>
            <!-- The head's box, as a row of the toolbar with its words printed. -->
            <label
                v-if="hasSelection"
                data-slot="data-table-select-all"
                :class="cn(CARD_SELECT_ALL, flush && 'px-4 pb-2')"
            >
                <Checkbox
                    data-testid="data-table-select-all"
                    :model-value="head.checked"
                    :disabled="head.disabled"
                    @update:model-value="selectPage"
                />
                {{ labels.tableSelectAllRows }}
            </label>
            <!-- Reload: the cards stay (dimmed) and the table's 2px bar runs above the list. -->
            <div
                v-if="loading && rows.length > 0"
                data-testid="data-table-progress"
                role="progressbar"
                :aria-label="loadingLabel"
                class="bg-primary/20 relative h-0.5 w-full overflow-hidden"
            >
                <span
                    class="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60"
                />
            </div>
            <!-- The first load and the empty state: TableEmpty's states, in a box with the card's edge. -->
            <div
                v-if="failed && rows.length === 0 && !loading"
                data-testid="data-table-error"
                :class="flush ? CARD_STATE_FLUSH : CARD_STATE"
            >
                <EmptyState
                    role="alert"
                    variant="error"
                    :description="error"
                    v-bind="listened('onRetry') ? { onRetry: () => emit('retry') } : {}"
                />
            </div>
            <div
                v-else-if="!showsRows"
                :data-testid="
                    loading && rows.length === 0 ? 'data-table-loading' : 'data-table-empty'
                "
                :aria-busy="loading || undefined"
                :class="flush ? CARD_STATE_FLUSH : CARD_STATE"
            >
                <div
                    data-slot="table-empty"
                    :data-state="loading && rows.length === 0 ? 'loading' : 'empty'"
                    role="status"
                    :class="
                        cn(
                            'flex items-center justify-center gap-2 py-10',
                            loading && rows.length === 0 && 'text-muted-foreground',
                        )
                    "
                >
                    <template v-if="loading && rows.length === 0">
                        <span
                            aria-hidden="true"
                            class="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
                        />
                        {{ loadingLabel }}
                    </template>
                    <slot v-else-if="hasEmpty()" name="empty" />
                    <span v-else class="text-muted-foreground">{{ emptyLabel }}</span>
                </div>
            </div>
            <component
                :is="isTree ? 'div' : 'ul'"
                v-else
                :role="isTree ? 'treegrid' : 'list'"
                data-slot="data-table-cards"
                :aria-label="gridName('aria-label')"
                :aria-labelledby="gridName('aria-labelledby')"
                :aria-busy="loading || undefined"
                :class="cn(CARDS, flush && CARDS_FLUSH, loading && 'opacity-60 transition-opacity')"
            >
                <template v-for="section in sections" :key="section.key ?? '__all__'">
                    <component
                        :is="isTree ? 'div' : 'li'"
                        v-if="section.key !== null"
                        :role="isTree ? 'rowgroup' : undefined"
                        :class="CARD_GROUP"
                    >
                        <CardBand
                            data-testid="data-table-group"
                            :data-group-key="section.key"
                            :class="cn(CARD_GROUP_BAND, flush && 'rounded-none px-4')"
                            @click="onGroupClick($event, section.key)"
                        >
                            <ExpandCaret
                                :expanded="!collapsed.has(section.key)"
                                :aria-label="
                                    groupCaretName(
                                        section.key,
                                        section.rows,
                                        collapsed.has(section.key),
                                    )
                                "
                            >
                                <template v-if="$slots['expand-icon']" #icon>
                                    <slot name="expand-icon" />
                                </template>
                            </ExpandCaret>
                            <slot
                                name="group"
                                :group-key="section.key"
                                :rows="section.rows"
                                :collapsed="collapsed.has(section.key)"
                            />
                        </CardBand>
                        <component
                            :is="isTree ? 'div' : 'ul'"
                            v-if="!collapsed.has(section.key)"
                            :role="isTree ? 'presentation' : 'list'"
                            data-slot="data-table-card-group"
                            :class="cn(CARD_GROUP_LIST, flush && 'gap-0')"
                        >
                            <CardItems :rows="section.rows" />
                        </component>
                    </component>
                    <CardItems v-else :rows="section.rows" />
                </template>
            </component>
            <!-- After the list and its groups, before the footer: more cards are on their way. -->
            <div
                v-if="loadingMore && showsRows"
                data-slot="data-table-cards-more"
                role="status"
                :class="cn(CARDS_MORE, flush && 'px-4')"
            >
                <span aria-hidden="true" :class="CARDS_MORE_SPINNER" />{{ loadingLabel }}
            </div>
            <div
                v-if="$slots.footer"
                data-slot="data-table-footer"
                :class="cn(CARD_FOOTER, flush && 'px-4')"
            >
                <slot name="footer" />
            </div>
        </template>
        <RootFoot>
            <div
                v-if="!cardsOn && rowDraggable !== false"
                ref="previewEl"
                data-slot="data-table-drag-preview"
                aria-hidden="true"
                :class="DRAG_PREVIEW"
            >
                <span
                    ref="previewCountEl"
                    data-slot="data-table-drag-count"
                    :class="DRAG_PREVIEW_COUNT"
                    hidden
                />
                <span ref="previewLabelEl" data-slot="data-table-drag-label" />
            </div>
            <template #error>
                <div
                    data-slot="data-table-error"
                    :class="cn(TABLE_ERROR, flush && TABLE_ERROR_FLUSH)"
                >
                    <div role="alert" :class="TABLE_ERROR_WORDS">
                        <span>{{ error }}</span>
                        <Button
                            v-if="listened('onRetry')"
                            variant="outline"
                            size="sm"
                            @click="emit('retry')"
                            >{{ labels.statTileRetry }}</Button
                        >
                    </div>
                    <BackToTopPill
                        v-if="pillDrawn"
                        :class="cn(BACK_TO_TOP, BACK_TO_TOP_ABOVE_ERROR)"
                    />
                </div>
            </template>
            <template #foot>
                <BackToTopPill
                    v-if="pillDrawn && !(failed && rows.length > 0)"
                    :class="BACK_TO_TOP"
                />
                <span
                    v-if="statusDrawn"
                    role="status"
                    data-slot="data-table-status"
                    :class="TABLE_STATUS"
                    >{{ statusText }}</span
                >
            </template>
        </RootFoot>
    </div>
</template>
