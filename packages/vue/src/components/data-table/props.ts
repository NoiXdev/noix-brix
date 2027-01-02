// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RowMenuAction } from '../row-actions/rowActions';
import type {
    BreakpointName,
    DataTableColumn,
    DataTableCurrentKey,
    DraggedItem,
    RowActivatable,
    RowDraggable,
    SortCycle,
    TableSort,
} from '@noix-dev/brix-core';

export interface DataTableProps<T> {
    /**
     * Every column the table knows, in order: its key, label, alignment and whether it sorts.
     */
    columns: DataTableColumn[];
    /** The rows of the current page, in the order they are drawn. */
    rows: T[];
    /** Gives each row its stable key, used for expansion, selection and the panel ids. */
    rowKey: (row: T) => string | number;
    /**
     * The keys of the columns that are shown. Owned by the caller; the column menu asks for a
     * change. Unbound, the table holds them itself, seeded from the columns' `defaultVisible`.
     */
    visibleKeys?: string[];
    /**
     * The sort in force: a column and a direction, or `null` for none. Owned by the caller. A table
     * whose columns do not sort leaves it out, and is unsorted. A column that sorts (`sortable`,
     * `sortChoices`) needs it: without it the head still asks for a sort and never shows one, with
     * one warning in development.
     */
    sort?: TableSort;
    /**
     * The caller is fetching: a spinner on the first load, a progress bar over rows already
     * shown.
     */
    loading?: boolean;
    // Announced while loading, on the first-load spinner and as the reload bar's label.
    // Defaults to the contract's `tableLoading`.
    loadingText?: string;
    // Said when there is nothing to show. Defaults to the contract's `tableEmpty`.
    emptyText?: string;
    // When true, a click on a row's data cells emits `rowActivate` and rows show a
    // pointer cursor; what that means — opening the record, expanding the row — is the
    // caller's to decide. Clicks on genuine controls (links, the kebab + its menu, form
    // fields), on the trailing actions cell and inside an expanded panel keep their own
    // behaviour.
    // A press that ends a text selection inside the row does not activate it.
    // The rows are also reachable and openable from the keyboard: ONE tab stop for the
    // table (the row that last held focus, else the first drawn row), `ArrowDown` and
    // `ArrowUp` between body rows (stopping at the ends), `Home` and `End`, and `Enter` to
    // emit `rowActivate`; `Space` does nothing, and a key held with Alt, Control, Meta or
    // Shift is ignored, unless the rows choose (`selectOnPress`). A key pressed inside a control in the row belongs to that control.
    // Group headings, panels and progress rows are not stops.
    // A function is asked per row, and only the rows it answers `true` for open. A row it
    // refuses has no pointer cursor and takes no press and no Enter; in a flat table it is
    // not a stop either (no `tabindex`, no ring, the arrows walk past it), while in a tree
    // every row stays a stop. Its link, if `rowHref` gives one, is still a link of its own,
    // and its menu still opens from the kebab and a right-click, giving focus back to the
    // kebab. A focused row that stops opening hands focus on as a row that left does. So
    // does a control in that row, its kebab say, that holds focus: focus moves to the stop.
    // Only focus in the row itself moves: the row's open menu stays open. When the change is
    // seen while the menu is open and its kebab is still there, focus goes back to the kebab
    // when the menu closes, whether the menu opened from the kebab or from the row. If the
    // kebab is gone, focus goes to the stop. A menu item that changes the row after an
    // awaited request does so after its menu has closed: focus is then in the row, so it goes
    // to the stop. A refused row that leaves the drawn rows while focus or its menu is in it
    // hands focus to the stop now at its position, else the last stop. The function is called
    // per row on every render, so it should be cheap and pure.
    rowActivatable?: RowActivatable<T>;
    // Row keys whose `expanded` slot is rendered. Owned by the caller, like
    // `visibleKeys`: the table asks for a change and renders what it is given back.
    // A key for a row that is not on this page is kept as it is, so paging away and
    // back does not quietly discard it.
    expandedKeys?: (string | number)[];
    // The table runs to its container's edges: the toolbar keeps the container's gutter,
    // while the rows and the pinned actions cell reach the edge, under a line, and the
    // actions cell stays pinned to the right edge while wide columns scroll sideways.
    flush?: boolean;
    // Folds each run of rows with the same key under one header row (the `group` slot).
    // The caller orders the rows so a group is one run; the table draws what it gets.
    groupKey?: (row: T) => string | number;
    // Group keys whose rows are hidden under their header. Owned by the caller, like
    // `expandedKeys`.
    collapsedGroups?: (string | number)[];
    /**
     * A group's name, for its header's caret. Asked only about a group that draws a header,
     * with the rows it draws while unfolded, the ones the `group` slot gets: in a tree
     * (`parentKey` without `treeFlat`) the tree as drawn, each open row followed by its
     * children, so a row under a closed row is not among them, nor a second row whose key is
     * already given; otherwise the group's run of rows as given.
     */
    groupLabel?: (groupKey: string | number, rows: T[]) => string;
    // Row keys that are chosen. Owned by the caller, like `expandedKeys`, with one
    // difference: binding it at all is what draws the box column, so it has no default and
    // an absent prop stays `undefined`.
    selectedKeys?: (string | number)[];
    /**
     * Rows are chosen as files are in a file manager, with `selectedKeys`: Ctrl or Cmd and a press
     * on a row's cells chooses it or lets it go, Shift and a press takes the range from the last
     * one. On a focused row Space does the first, Shift with an arrow, `Home` or `End` the second,
     * Ctrl or Cmd with A chooses every drawn row and Escape lets the selection go. Every row is
     * then reached by the keyboard, one that does not open too. The boxes keep the same range. Off,
     * only the boxes choose.
     */
    selectOnPress?: boolean;
    /**
     * The key of the current row: the row whose record is open beside the list, compared with
     * `rowKey`. Set by the caller, never by the table; `null` or unset marks none. The row takes
     * an opaque `--muted` fill and a 3px `--primary` bar at its start, carries
     * `aria-current="true"` (a card too), is the tab stop until a row has taken focus, and is
     * brought into view, without moving focus, on mount and when the key changes. A key that
     * matches no drawn row (a shut parent, a folded group, filtered out, another page) marks
     * nothing, unfolds nothing and scrolls nothing. A row that arrives after its key was set (a
     * list still loading, new rows) is marked but not scrolled to. The comparison is strict: a
     * route parameter is a string, so `'5'` never names the row whose key is `5`. Without
     * `virtual` the table has no scroller of its own, so bringing the row into view moves every
     * scrolling ancestor that needs it, the page included; with it, only the table's own box.
     */
    currentKey?: DataTableCurrentKey;
    // Whether a row may be picked. Unset, every row may. A refused row draws a disabled box.
    selectable?: (row: T) => boolean;
    /** Draws the column menu. `false` draws none, and no toolbar row without a `toolbar` slot. */
    columnMenu?: boolean;
    /**
     * The order the columns are drawn in: `'columns'`, the definition order, or `'visibleKeys'`,
     * the order of the visible keys (an unnamed `alwaysVisible` column first).
     */
    columnOrder?: 'columns' | 'visibleKeys';
    /**
     * Lets the visible columns be put in order in the column menu (its `reorder`). Drawn in
     * that order only with `columnOrder="visibleKeys"`.
     */
    columnReorder?: boolean;
    /** How a press on a sortable head steps: with a return to no sort, or without one. */
    sortCycle?: SortCycle;
    /** The destination of a row, which makes its link column's content a link. */
    rowHref?: (row: T) => string | undefined;
    /** The row link's accessible name; it must begin with the link's visible text. */
    rowLinkLabel?: (row: T) => string;
    /** The key of the column that holds the row link. Defaults to the first drawn column. */
    rowLinkColumn?: string;
    /** A row's name, for its selection box, its menu's kebab and its carets. */
    rowLabel?: (row: T) => string;
    /** A row's menu: a kebab in the actions cell, and a right-click on the row. */
    rowActions?: (row: T) => RowMenuAction[];
    /**
     * Gives the row's own link to the row's menu: a right-click on it, or on a picture in it, opens
     * that menu, and with Shift held the browser's. Every other link in the row stays the
     * browser's.
     */
    rowLinkMenu?: boolean;
    /**
     * Lets the text of the `actions` slot take several lines instead of one that forces a sideways
     * scroll. The column is then 12rem wide, or as wide as the widest thing in it that cannot
     * break: a `Button` keeps its one line, and buttons that do not fit side by side wrap onto the
     * next. Every cell of a row sits at its top, as beside a column with `wrap`. On a card the
     * actions take half of the head line at the most and wrap there. Without `actions` it does
     * nothing, and a windowed table (`virtual`) ignores it, with one warning in development.
     */
    actionsWrap?: boolean;
    /**
     * The key of the row a row is drawn under, or `null` for a row at the top. Given, the
     * table draws its rows as a tree. It answers the same type `rowKey` does: `'1'` names no
     * row keyed `1`. A key given twice keeps its first row in a tree.
     */
    parentKey?: (row: T) => string | number | null;
    /**
     * The keys of the rows whose children are drawn, separate from `expandedKeys`. Owned by the
     * caller; unbound, the table holds them itself, starting with none open.
     */
    openKeys?: (string | number)[];
    /** Draws a tree's rows as a plain list, every row at level 1, with its path when given. */
    treeFlat?: boolean;
    /** The names of a row's ancestors, outermost first. */
    rowPath?: (row: T) => readonly string[];
    /** How many indent steps a tree draws at most; a deeper row keeps the last. */
    treeIndentLimit?: number;
    /**
     * Draws the rows as cards while the viewport is narrower than this breakpoint, or while
     * this media query (a string in parentheses) matches. Unset: always the table.
     */
    cardsBelow?: BreakpointName | string;
    /** The column whose cell is a card's title and carries the row link. */
    cardTitleColumn?: string;
    /** The column whose cell is drawn at a card's top end. Unset: no status. */
    cardStatusColumn?: string;
    /**
     * Draws only the rows in view, for tables of thousands of rows. A flat table only; see
     * the docblock.
     */
    virtual?: boolean;
    /** The most the windowed table's box is tall, a CSS length; it scrolls inside. */
    virtualHeight?: string;
    /**
     * The number of rows the whole list holds, when the caller knows it; announced as the
     * row count of a windowed table.
     */
    rowCount?: number;
    /** The next page is on its way: the loading row is drawn after the last row. */
    loadingMore?: boolean;
    /** What could not be loaded: in the rows' place without rows, else a line below them. */
    error?: string;
    /**
     * The surface a windowed table that is not `flush` sits on, which its stuck head takes
     * as its ground: `'page'` (`--background`) or `'card'` (`--card`).
     */
    stickySurface?: 'page' | 'card';
    /**
     * Prints "Selected: {count} of {total}" and a Clear selection button at the head of
     * the toolbar while rows are chosen, and announces the count once the selection has
     * rested. Read with `selectedKeys`.
     */
    selectionCount?: boolean;
    /**
     * With `virtual`, draws a Back to top pill at the box's foot once the box has
     * scrolled more than its own height. It does nothing while the cards are drawn,
     * where `virtual` is ignored: the cards' pill waits for the windowed card list.
     */
    backToTop?: boolean;
    /**
     * With `virtual` and a `rowCount` above `rows.length`, reserves the scroll height of
     * `rowCount` rows and draws the reserved rows in view as placeholder rows.
     */
    reserveRows?: boolean;
    /**
     * Rows as drag sources: `true` for every body row, or a function of the row, as
     * `rowActivatable` is spelled. Never on a card.
     */
    rowDraggable?: RowDraggable<T>;
    /**
     * What the dragged keys are in the payload, asked with the keys in the selection's
     * order; core's `defaultDragItems` when left out.
     */
    dragItems?: (keys: (string | number)[]) => DraggedItem[];
    /** The payload's source; an id of the table's own when left out. */
    dragId?: string;
    /**
     * Rows as drop targets: whether this row takes what is dragged over it, asked on every
     * `dragenter` and `dragover` with the row and the native event. Without it no row is a
     * target.
     */
    canDrop?: (row: T, event: DragEvent) => boolean;
}

export interface SortableHeadProps {
    /** The column this head names: its label, and whether and how it sorts. */
    column: DataTableColumn;
    /** The table's whole sort; the head shows its own part of it. */
    sort: TableSort;
    /**
     * Every column of the table, hidden ones included. A `sortChoices` menu reads from them what
     * the column a choice names says about its own sort (`sortFirst`, `sortLabels`); without them, and for a
     * name none of them has, it reads the head's own `column`.
     */
    columns?: readonly DataTableColumn[];
    /**
     * Whether a `sortChoices` menu offers "Clear sort". `false` draws neither that entry nor
     * the separator before it, for a table whose rows always have an order.
     */
    clearable?: boolean;
}

export interface ExpandCaretProps {
    /** Whether the group or panel the caret controls is open; the chevron turns down when it is. */
    expanded: boolean;
    /**
     * Whether the caret is a tab stop that says its own state. `false` takes it out of the tab
     * order and leaves the open state to the element around it; it is still a button.
     */
    focusable?: boolean;
}

export interface ColumnMenuProps {
    /** Every column of the table; an `alwaysVisible` one is not offered. */
    columns: DataTableColumn[];
    /** The keys of the columns currently shown. Owned by the caller. */
    visibleKeys: string[];
    /**
     * Keeps the order of `visibleKeys`: a column turned off leaves its place, a column turned
     * on and every column "Show all" adds are appended at the end (those in definition
     * order). Off, the keys are emitted in definition order, as always.
     */
    keepOrder?: boolean;
    /**
     * Lets the visible columns be put in order, by a handle on each row; implies `keepOrder`.
     * The table draws that order only with `columnOrder="visibleKeys"`.
     */
    reorder?: boolean;
    /**
     * Draws the trigger as its glyph alone, named by `tableColumns`, with
     * `data-slot="column-menu-trigger"`, which the touch size grows to 48 x 48. A data
     * table's card list (`cardsBelow`) draws it so.
     */
    compact?: boolean;
}

export interface TableLoadingRowProps {
    /** The number of columns the table draws, which the row spans. */
    colspan: number;
    /** The spinner's wording; the contract's `tableLoading` when not given. */
    label?: string;
}

export interface TableProgressRowProps {
    /** The number of columns the table draws, which the row spans. */
    colspan: number;
    /** The progress bar's accessible name. */
    label: string;
}
