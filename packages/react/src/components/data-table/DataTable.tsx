import {
    Fragment,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type CSSProperties,
} from 'react';
import type {
    RefObject,
    ComponentProps,
    DragEvent as ReactDragEvent,
    ElementType,
    KeyboardEvent,
    MouseEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
    Ref,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { BreakText } from '../../lib/BreakText';
import { cn } from '../../lib/cn';
import { CutText } from '../../lib/CutText';
import { hasContent, nodeOr } from '../../lib/slotContent';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { useControllableState } from '../../lib/useControllableState';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { Button } from '../button';
import { EmptyState } from '../empty-state';
import { Checkbox } from '../checkbox';
import { ArrowUpIcon, ChevronDownIcon, ChevronsUpDownIcon } from '../icon';
import { useUiLanguage } from '../../language';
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
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import { SelectionCount } from '../selection-bar/SelectionCount';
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
import { ColumnMenu } from './ColumnMenu';
import { ExpandCaret } from './ExpandCaret';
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
    type BreakpointName,
    type VirtualWindow,
    type DataTableColumn,
    type DataTableCurrentKey,
    type RowActivatable,
    type DraggedItem,
    type DragPresence,
    type RowDraggable,
    claimDrop,
    claimedDrop,
    defaultDragItems,
    dragKeys,
    isRowDraggable,
    trackDragPresence,
    writeDragItems,
    type SelectionKey,
    type SortCycle,
    type TableSort,
    type TreeRow,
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
import { SortableHead } from './SortableHead';
import { TableLoadingRow } from './TableLoadingRow';
import { Skeleton } from '../empty-state/Skeleton';
import { TableProgressRow } from './TableProgressRow';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type DataTableProps<T> = Omit<ComponentProps<'div'>, 'children'> & {
    /** Every column the table knows, in order: its key, label, alignment and whether it sorts. */
    columns: DataTableColumn[];
    /** The rows of the current page, in the order they are drawn. */
    rows: T[];
    /** Gives each row its stable key, used for expansion, selection and the panel ids. */
    rowKey: (row: T) => string | number;
    /**
     * The keys of the columns that are shown. Owned by the caller; the column menu asks for a
     * change. Not given, the table holds them itself, seeded from the columns' `defaultVisible`.
     */
    visibleKeys?: string[];
    /** Asked for with the new keys, after a toggle, a show-all or a reset in the column menu. */
    onVisibleKeysChange?: (keys: string[]) => void;
    /**
     * The sort in force: a column and a direction, or `null` for none. Owned by the caller. A table
     * whose columns do not sort leaves it out, and is unsorted. A column that sorts (`sortable`,
     * `sortChoices`) needs it: without it the head still asks for a sort and never shows one, with
     * one warning in development.
     */
    sort?: TableSort;
    /** Asked for with the next sort, after a press on a head or a pick in a head's menu. */
    onSortChange?: (sort: TableSort) => void;
    /**
     * The caller is fetching: a spinner on the first load, a progress bar over rows already shown.
     */
    loading?: boolean;
    // Announced while loading, on the first-load spinner and as the reload bar's label.
    // Defaults to the contract's `tableLoading`.
    loadingText?: string;
    // Said when there is nothing to show. Defaults to the contract's `tableEmpty`.
    emptyText?: string;
    // When true, a click on a row's data cells calls `onRowActivate` and rows show a
    // pointer cursor; what that means — opening the record, expanding the row — is the
    // caller's to decide. Clicks on genuine controls (links, the kebab + its menu, form
    // fields), on the trailing actions cell and inside an expanded panel keep their own
    // behaviour.
    // A press that ends a text selection inside the row does not activate it.
    // The rows are also reachable and openable from the keyboard: ONE tab stop for the
    // table (the row that last held focus, else the first drawn row), `ArrowDown` and
    // `ArrowUp` between body rows (stopping at the ends), `Home` and `End`, and `Enter` to
    // call `onRowActivate`; `Space` does nothing, and a key held with Alt, Control, Meta or
    // Shift is ignored, unless the rows choose (`selectOnPress`). A key pressed inside a control in the row belongs to that control.
    // Group headings, panels and progress rows are not stops.
    // A function is asked per row, and only the rows it answers `true` for open. A row it
    // refuses has no pointer cursor and takes no press and no Enter; in a flat table it is
    // not a stop either (no `tabIndex`, no ring, the arrows walk past it), while in a tree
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
    /** A press on a row's data cells, or Enter on the row itself; only with `rowActivatable`. */
    onRowActivate?: (row: T) => void;
    // Row keys whose `expanded` panel is rendered. Owned by the caller, like
    // `visibleKeys`: the table asks for a change and renders what it is given back.
    // A key for a row that is not on this page is kept as it is, so paging away and
    // back does not quietly discard it.
    expandedKeys?: (string | number)[];
    /** Asked for with the new keys, after a caret or Escape opens or closes a row's panel. */
    onExpandedKeysChange?: (keys: (string | number)[]) => void;
    // The table runs to its container's edges: the toolbar keeps the container's gutter,
    // while the rows and the pinned actions cell reach the edge, under a line, and the
    // actions cell stays pinned to the right edge while wide columns scroll sideways.
    flush?: boolean;
    // Folds each run of rows with the same key under one header row (the `group` render prop).
    // The caller orders the rows so a group is one run; the table draws what it gets.
    groupKey?: (row: T) => string | number;
    // Group keys whose rows are hidden under their header. Owned by the caller, like
    // `expandedKeys`.
    collapsedGroups?: (string | number)[];
    /**
     * A group's name, for its header's caret. Asked only about a group that draws a header, with
     * the rows it draws while unfolded, the ones the `group` render prop gets: in a tree
     * (`parentKey` without `treeFlat`) the tree as drawn, each open row followed by its children,
     * so a row under a closed row is not among them, nor a second row whose key is already given;
     * otherwise the group's run of rows as given.
     */
    groupLabel?: (groupKey: string | number, rows: T[]) => string;
    /** Asked for with the new keys, after a group header is folded or unfolded. */
    onCollapsedGroupsChange?: (keys: (string | number)[]) => void;
    // Row keys that are chosen. Owned by the caller, like `expandedKeys`, with one
    // difference: passing it at all is what draws the box column, so it has no default and
    // an absent prop (or one passed as `undefined`) stays `undefined`.
    selectedKeys?: (string | number)[];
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
    /** Asked for with the new keys, after a row's box or the header box is pressed. */
    onSelectedKeysChange?: (keys: (string | number)[]) => void;
    /**
     * Rows are chosen as files are in a file manager, with `selectedKeys`: Ctrl or Cmd and a press
     * on a row's cells chooses it or lets it go, Shift and a press takes the range from the last
     * one. On a focused row Space does the first, Shift with an arrow, `Home` or `End` the second,
     * Ctrl or Cmd with A chooses every drawn row and Escape lets the selection go. Every row is
     * then reached by the keyboard, one that does not open too. The boxes keep the same range. Off,
     * only the boxes choose.
     */
    selectOnPress?: boolean;
    // Whether a row may be picked. Unset, every row may. A refused row draws a disabled box.
    selectable?: (row: T) => boolean;
    /**
     * One render function per column key: the body of that column's cell, in the table and on a
     * card (a title, a status or a field's value), told which (`layout`). A key without one draws
     * an empty cell, and an empty field on a card.
     */
    cells?: Partial<Record<string, (state: { row: T; layout: 'table' | 'card' }) => ReactNode>>;
    /**
     * One render function per column key: that column's cell in the totals row, a row of one cell
     * per drawn column in the table's footer, before `footer` (a total under each column). It is
     * told nothing, as a total belongs to no row. A key without one draws an empty cell, and so do
     * the box, caret and actions columns. Given with at least one key, the row is drawn; the cards
     * draw none.
     */
    footerCells?: Partial<Record<string, () => ReactNode>>;
    /** The trailing per-row actions cell. Given, the column is drawn; the column menu never lists it. */
    actions?: (state: { row: T }) => ReactNode;
    /**
     * Lets the text of the `actions` cell take several lines instead of one that forces a sideways
     * scroll. The column is then 12rem wide, or as wide as the widest thing in it that cannot
     * break: a `Button` keeps its one line, and buttons that do not fit side by side wrap onto the
     * next. Every cell of a row sits at its top, as beside a column with `wrap`. On a card the
     * actions take half of the head line at the most and wrap there. Without `actions` it does
     * nothing, and a windowed table (`virtual`) ignores it, with one warning in development.
     */
    actionsWrap?: boolean;
    /**
     * The caller's toolbar row (its filters etc.). `columnMenu` is the table's column menu, to be
     * placed in it; left out, the menu is not drawn. Not given, the menu is drawn alone,
     * right-aligned.
     */
    toolbar?: (state: { columnMenu: ReactNode }) => ReactNode;
    /**
     * A full-width panel under its row. Given, it turns the whole feature on, including the
     * leading caret column. The panel is drawn at the width of the table's visible scroll box,
     * not of the table, and stays in view while wide row cells scroll sideways: the table writes
     * that width to `--brix-table-visible-width` on its scroll box.
     */
    expanded?: (state: { row: T }) => ReactNode;
    // A LINK, A FIELD OR A LABEL IN HERE KEEPS ITS OWN CLICK; A BUTTON DOES NOT. The whole
    // header toggles the group, and `onGroupClick` excludes `a, input, select, textarea, label`
    // from that — deliberately not `button`, because the group's own caret is a button with no
    // click of its own and folds the group by bubbling into this handler. So a consumer's action
    // button placed here fires its own handler AND folds the group.

    /**
     * The header row of one group, given its key, the rows it draws while unfolded and whether it
     * is folded. In a tree (`parentKey` without `treeFlat`) the rows are the tree as drawn, each
     * open row followed by its children, so a row under a closed row is not among them, nor a
     * second row whose key is already given; otherwise they are the group's run of rows as given. A
     * press on it folds or unfolds the group; a link, a field or a label inside keeps its own
     * click, but a button also folds the group, so put such an action in the row's `actions` cell.
     */
    group?: (state: { groupKey: string | number; rows: T[]; collapsed: boolean }) => ReactNode;
    /** The glyph of every row caret and group caret. Defaults to a chevron. */
    expandIcon?: ReactNode;
    /** The column menu trigger's leading glyph. */
    columnsIcon?: ReactNode;
    /** The column menu trigger's trailing glyph. */
    chevronIcon?: ReactNode;
    /** The column menu's search glyph. */
    searchIcon?: ReactNode;
    /** The card list's sort control's leading glyph. Defaults to up and down chevrons. */
    sortIcon?: ReactNode;
    /** Draws the column menu. `false` draws none, and no toolbar row without a `toolbar`. */
    columnMenu?: boolean;
    /**
     * The order the columns are drawn in: `'columns'`, the definition order, or `'visibleKeys'`,
     * the order of the visible keys (an unnamed `alwaysVisible` column first).
     */
    columnOrder?: 'columns' | 'visibleKeys';
    /**
     * Lets the visible columns be put in order in the column menu (its `reorder`). Drawn in that
     * order only with `columnOrder="visibleKeys"`.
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
     * The key of the row a row is drawn under, or `null` for a row at the top. Given, the table
     * draws its rows as a tree. It answers the same type `rowKey` does: `'1'` names no row keyed
     * `1`. A key given twice keeps its first row in a tree.
     */
    parentKey?: (row: T) => string | number | null;
    /**
     * The keys of the rows whose children are drawn, separate from `expandedKeys`. Given, the
     * caller owns them; not given, the table holds them, starting from `defaultOpenKeys`.
     */
    openKeys?: (string | number)[];
    /** Called with the new keys, after a tree row's caret or a side arrow opens or closes it. */
    onOpenKeysChange?: (keys: (string | number)[]) => void;
    /** The open rows a table that holds them itself starts with. */
    defaultOpenKeys?: (string | number)[];
    /** Draws a tree's rows as a plain list, every row at level 1, with its path when given. */
    treeFlat?: boolean;
    /** The names of a row's ancestors, outermost first. */
    rowPath?: (row: T) => readonly string[];
    /** How many indent steps a tree draws at most; a deeper row keeps the last. */
    treeIndentLimit?: number;
    /**
     * Draws the rows as cards while the viewport is narrower than this breakpoint, or while this
     * media query (a string in parentheses) matches. Unset: always the table.
     */
    cardsBelow?: BreakpointName | string;
    /** The column whose cell is a card's title and carries the row link. */
    cardTitleColumn?: string;
    /** The column whose cell is drawn at a card's top end. Unset: no status. */
    cardStatusColumn?: string;
    /**
     * Draws only the rows in view, for tables of thousands of rows. A flat table only; see the
     * docblock.
     */
    virtual?: boolean;
    /** The most the windowed table's box is tall, a CSS length; it scrolls inside. */
    virtualHeight?: string;
    /**
     * The number of rows the whole list holds, when the caller knows it; announced as the row
     * count of a windowed table.
     */
    rowCount?: number;
    /** The next page is on its way: the loading row is drawn after the last row. */
    loadingMore?: boolean;
    /** What could not be loaded: in the rows' place without rows, else a line below them. */
    error?: string;
    /** The error's "Try again"; without it no button is drawn. */
    onRetry?: () => void;
    /**
     * The surface a windowed table that is not `flush` sits on, which its stuck head takes as its
     * ground: `'page'` (`--background`) or `'card'` (`--card`).
     */
    stickySurface?: 'page' | 'card';
    /**
     * Prints "Selected: {count} of {total}" and a Clear selection button at the head of the
     * toolbar while rows are chosen, and announces the count once the selection has rested. Read
     * with `selectedKeys`.
     */
    selectionCount?: boolean;
    /**
     * With `virtual`, draws a Back to top pill at the box's foot once the box has scrolled more
     * than its own height. It does nothing while the cards are drawn, where `virtual` is
     * ignored: the cards' pill waits for the windowed card list.
     */
    backToTop?: boolean;
    /**
     * With `virtual` and a `rowCount` above `rows.length`, reserves the scroll height of
     * `rowCount` rows and draws the reserved rows in view as placeholder rows.
     */
    reserveRows?: boolean;
    /** Called when the windowed rows reach near the last row. */
    onEndReached?: () => void;
    /**
     * Called for a plain press on a row link or a menu's link row whose destination is an in-app
     * path; the consumer cancels the event and routes. It overrides the application's link door
     * (`LinkDoorProvider`). Given neither, the browser follows the link.
     */
    onNavigate?: LinkNavigate;
    /**
     * What the empty row says, in place of `emptyText`: an `EmptyState` (`size="block"`) is its
     * usual content. A node or a function that returns one; drawn inside the empty row's cell,
     * which then lets it wrap.
     */
    empty?: ReactNode | (() => ReactNode);
    /**
     * The table's footer: one row inside the table, across every column, drawn in every state. A
     * `Pagination` is its usual content.
     */
    footer?: ReactNode;
    /**
     * Rows as drag sources: `true` for every body row, or a function of the row, as
     * `rowActivatable` is spelled. Never on a card.
     */
    rowDraggable?: RowDraggable<T>;
    /**
     * What the dragged keys are in the payload, asked with the keys in the selection's order;
     * core's `defaultDragItems` when left out.
     */
    dragItems?: (keys: (string | number)[]) => DraggedItem[];
    /** The payload's source; an id of the table's own when left out. */
    dragId?: string;
    /**
     * Rows as drop targets: whether this row takes what is dragged over it, asked on every
     * `dragenter` and `dragover` with the row and the native event. Without it no row is a target.
     */
    canDrop?: (row: T, event: DragEvent) => boolean;
    /** Called when something was dropped on a row `canDrop` took it for: its key and the drop's event. */
    onRowDrop?: (payload: { key: string | number; event: DragEvent }) => void;
    /** Called when a drag of rows began, after its payload was written: the keys it carries. */
    onRowDragStart?: (payload: { keys: (string | number)[]; event: DragEvent }) => void;
    /**
     * Called for a right-click on a body row the table opens no menu of its own for (no
     * `rowActions`, or none for that row), or the ContextMenu key or Shift+F10 on such a row while
     * it holds focus: the row and the native event (`contextmenu`, or the key's `keydown`). The
     * table does not prevent the event's default: call `event.preventDefault()` to keep the
     * browser's menu away.
     */
    onRowContextmenu?: (row: T, event: globalThis.MouseEvent | globalThis.KeyboardEvent) => void;
    /**
     * Called when a row's menu opens or closes, however it does: the row and whether its menu is
     * open. It is called before the menu takes the focus, so the selection may be changed in it.
     */
    onRowMenuOpenChange?: (row: T, open: boolean) => void;
};

// The row link's class: the breadcrumbs link (`breadcrumbs/Breadcrumbs.tsx`, `LINK`) without its
// muted ink, padding and width cap, so it takes the cell's ink: `--foreground` on the page or a
// card, both gated pairs. Its outset ring has room: a cell's inline padding is 10px and the
// table's box pays the 4px block axis.
const ROW_LINK =
    'rounded-[5px] no-underline underline-offset-[3px] hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
// The cut text of a truncated cell.
const CELL_TEXT = 'block truncate';
// A row link is only as wide as its text, so the room beside a short name is the row's: a press there
// opens or chooses the row, and a right-click its menu. At the bottom of its line, or a clipped
// inline box would stand on the text's baseline and make the row taller.
const LINK_TEXT = 'inline-block max-w-full truncate align-bottom';
// A cut cell's span is a tab stop, so it draws the recipe's ring, outset with its gap, as the cut
// row link beside it does (`ROW_LINK`). Nothing clips it: the span's own `truncate` clips its text,
// not its ring, the cell clips nothing, and the table's box leaves room as for the link. The
// corner is the description list's cut value's.
const CUT_TEXT_FOCUS =
    'rounded-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
// The empty row's cell keeps its one line for the text; a block in the `empty` prop (a title,
// a description, buttons) wraps instead, so it never runs past the table's edge.
const EMPTY_SLOT_CELL = 'whitespace-normal';

// The footer's look is the shipped `TableFooter`'s, its weight the body's.
const FOOTER = 'font-normal';
// The head's box keeps 4px at its end, so its 24px target does not reach into the sort button that
// starts where the next cell does (WCAG 2.5.8).
const SELECT_HEAD = 'w-px [&:has([role=checkbox])]:pr-1';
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
// The custom property the table writes on its scroll box, and the panel's wrapper that reads it.
// `start-0` is logical, so the wrapper holds the start edge in either reading direction. A flush
// table pads its first and last cell 16px, which the single panel cell is both of; the flush
// wrapper takes that padding back with a negative margin and restates it inside, so the box it
// draws is exactly the visible width.
const VISIBLE_WIDTH = '--brix-table-visible-width';
const PANEL = 'sticky start-0 w-[var(--brix-table-visible-width,auto)]';
const PANEL_FLUSH = '-mx-4 px-4';

/** The whole text of a cut element, or `null` while it fits. */
function cutTextOf(el: HTMLElement): string | null {
    return el.scrollWidth > el.clientWidth ? (el.textContent?.trim() ?? '') : null;
}

/**
 * The content of a truncated cell: cut to one line, and only while it is cut a tooltip trigger
 * that shows its whole text, and a tab stop (a link is one already). The tooltip names a cut link;
 * plain text needs no name, because it is whole in the document. Measured after every commit
 * and whenever its size changes: one observer per cell, built once for its element and not on
 * every render, and released when the cell goes.
 */
function CutCell({
    children,
    link,
    linkLabel,
    onLinkClick,
}: {
    children: ReactNode;
    /** The row's link, through the link door, or `null` for a cell with no link. */
    link: DrawnLink | null;
    linkLabel: string | undefined;
    onLinkClick: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
    const Link = link?.as ?? 'a';
    const [el, setEl] = useState<HTMLElement | null>(null);
    const [cut, setCut] = useState<string | null>(null);
    const ref = useCallback((node: HTMLElement | null) => setEl(node), []);

    // After every commit: the text may have changed without the size changing.
    useLayoutEffect(() => {
        if (!el) return;
        const measure = (): void => setCut(cutTextOf(el));
        measure();
    });
    // Whenever the size changes: one observer for the element.
    useLayoutEffect(() => {
        if (!el || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => setCut(cutTextOf(el)));
        observer.observe(el);
        return () => observer.disconnect();
    }, [el]);

    return (
        <Tooltip
            as={cut !== null && link !== null && linkLabel === undefined ? 'label' : 'description'}
            disabled={cut === null}
            trigger={
                link !== null ? (
                    <Link
                        {...link.props}
                        ref={ref}
                        data-slot="data-table-row-link"
                        aria-label={linkLabel}
                        className={cn(ROW_LINK, LINK_TEXT)}
                        onClick={onLinkClick}
                    >
                        {children}
                    </Link>
                ) : (
                    <CutText
                        ref={ref}
                        data-slot="data-table-cell-text"
                        tabIndex={cut !== null ? 0 : undefined}
                        className={cn(CELL_TEXT, CUT_TEXT_FOCUS)}
                    >
                        {children}
                    </CutText>
                )
            }
            content={cut}
        />
    );
}

// The open row menu: its row, where it opened, and the row element when it was opened from the
// row itself, which is where focus goes back in a `rowActivatable` table.
type RowMenuState = {
    key: string | number;
    point: RowMenuPoint | null;
    row: HTMLElement | null;
    open: boolean;
};

function assignRef<E>(ref: Ref<E> | undefined, node: E | null): void {
    if (typeof ref === 'function') {
        ref(node);
    } else if (ref !== null && ref !== undefined) {
        ref.current = node;
    }
}

// The body rows of one `tbody`, in the order they are drawn. A group heading, a panel and a
// progress row are other kinds of row and are not among them, and a row of a folded group is not
// in the document. The attribute is written on the rows that are stops, for this.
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

// Whether the focus is on a body row of this table or on one of its boxes, with no tooltip open over
// it: the places an Escape may let the selection go from.
function rowHoldsFocus(root: HTMLElement | null): boolean {
    const active = document.activeElement;
    if (root === null || active === null) {
        return false;
    }
    const place = active.closest('[data-body-row], [data-selection-cell]');
    return (
        place !== null &&
        (active === place || place.hasAttribute('data-selection-cell')) &&
        place.closest(ROWS_BOX)?.parentElement === root &&
        document.querySelector('[data-slot="tooltip"]') === null
    );
}

// Escape on a row or its box lets the selection go, before a dialog round the table hears it. Drawn
// only while the rows choose, so any other table adds no listener to the window.
function SelectionEscape({
    root,
    active,
    onEscape,
}: {
    root: RefObject<HTMLElement | null>;
    active: boolean;
    onEscape: () => void;
}): null {
    useEscapeGuard(root, active, onEscape, () => !rowHoldsFocus(root.current));
    return null;
}

// The number of stops drawn before `row` in its `tbody`: after `row` leaves, the stop at that
// index is the one that took the place of the next stop after it.
function stopsBefore(tbody: Element, row: Element): number {
    return bodyRowsOf(tbody).filter(
        (el) => (el.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
    ).length;
}

// FOCUS ACROSS THE SWAP: where the focus is in a row or a card, read from the old layout, and the
// element to give it to in the new one. A control is matched by its `data-testid`, else its
// `data-slot`, else the slot it sits in and its tag; a control in an expanded panel by its place
// among the panel's controls.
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

function swapSpotOf(root: Element | null): SwapSpot | null {
    const active = typeof document === 'undefined' ? null : document.activeElement;
    const own = root?.querySelector(`table, ${CARD_LIST}`);
    if (!active || !own || !own.contains(active)) return null;
    const drawn = '[data-testid="data-table-row"][data-row-key]';
    const panel = active.closest('[data-slot="data-table-panel"]');
    const row = active.closest(drawn);
    const keyed = row ?? panel?.closest('[data-row-key]') ?? null;
    if (!keyed) return null;
    const key = keyed.getAttribute('data-row-key')!;
    // A table's panel is a row of its own after the row it belongs to.
    const owner = row ?? own.querySelector(`${drawn}[data-row-key=${JSON.stringify(key)}]`);
    const box = owner ? rowsBox(owner) : null;
    const index = owner && box ? stopsBefore(box, owner) : 0;
    if (panel) {
        const inPanel = Array.from(panel.querySelectorAll(TABBABLE)).indexOf(active);
        return { key, held: 'panel', control: null, inPanel, index };
    }
    if (!row) return null;
    if (active === row) return { key, held: 'row', control: null, inPanel: -1, index };
    return { key, held: 'control', control: controlSelector(active, row), inPanel: -1, index };
}

// The same control in the same row, else the row when it is a stop, else the row's first control,
// else the stop at the row's position. Focus is never left to the body.
function focusSwapSpot(root: Element | null, spot: SwapSpot): void {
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
        settleFocus(container, spot.index, null);
    }
}

// The button of a menu opened from this row that is open (focus is then in its panel, portalled
// out of the row), if there is one.
function openMenuButton(row: Element): Element | null {
    return row.querySelector('[aria-haspopup][aria-expanded="true"]');
}

// Whether a menu opened from this row is open.
function hasOpenMenu(row: Element): boolean {
    return openMenuButton(row) !== null;
}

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
    toKey: SelectionKey | null,
    from: Element | null = null,
    button: Element | null = null,
): void {
    const atBody = (): boolean =>
        document.activeElement === null || document.activeElement === document.body;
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

// The ref of a row's menu cell. Its cleanup runs as the cell leaves, before it is taken out of the
// document: when the row stays drawn (`rowActions` gives the row nothing now) and focus was on the
// menu button or in its open menu, focus goes to the row when the row is a stop, else to the stop
// at the row's position, else the last stop; only from the document, and only once the change is
// committed. A row that left with its button is the table's row-focus state's to follow.
function menuCellRef(cell: HTMLSpanElement | null): (() => void) | undefined {
    if (cell === null) {
        return undefined;
    }
    return () => {
        const row = cell.closest('[data-testid="data-table-row"]');
        const tbody = row ? rowsBox(row) : null;
        const active = document.activeElement;
        const held = (active !== null && cell.contains(active)) || hasOpenMenu(cell);
        if (!row || !tbody || !held) {
            return;
        }
        queueMicrotask(() => {
            if (row.isConnected) {
                settleFocus(tbody, stopsBefore(tbody, row), row.getAttribute('data-row-key'));
            }
        });
    };
}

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
// The table's name never lands on the outer box: it is handed to `Table`, which renders it on the
// table element, flat or tree alike.
const GRID_NAMES = ['aria-label', 'aria-labelledby'] as const;

// The reading direction of a row: the side arrows follow it.
// The computed `direction` decides; the nearest `dir` attribute is read only when that is empty
// (jsdom), so it never overrules a computed value.
function readingDir(element: Element): 'ltr' | 'rtl' {
    const computed = getComputedStyle(element).direction;
    const dir = computed === '' ? element.closest('[dir]')?.getAttribute('dir') : computed;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

/**
 * The React key for a row or a group. A key is `string | number` and the table tells `1` from
 * `'1'` (a `Set`, strict equality), as the Vue keyed diff does; React keys are strings, so the
 * type goes into the key. Only the React key carries the prefix: every attribute and every key
 * the table emits is the value as given.
 */
function reactKey(key: SelectionKey): string {
    return `${typeof key === 'number' ? 'n' : 's'}:${key}`;
}

/**
 * The table's body rows as targets of the second right-click (`registerMenuTarget`). Each row
 * registers itself from its own ref callback, one per row key for the life of the table, so a
 * commit that leaves a row in place registers nothing and no commit queries every row; a row
 * that leaves, or whose menu empties, is taken back out by its ref's cleanup. The row a
 * right-click opens is looked up when it is opened, from the rows of the latest commit.
 */
class RowTargets<T> {
    private rows: readonly T[] = [];
    private rowKey: (row: T) => SelectionKey = () => '';
    private rowActions: ((row: T) => RowMenuAction[]) | undefined;
    private open: (row: T, point: RowMenuPoint, tr: HTMLElement) => void = () => undefined;
    /** One object for every row, read at the press, so a changed option reaches them all. */
    private readonly options: MenuTargetOptions = {};
    private readonly refs = new Map<string, (tr: HTMLElement | null) => () => void>();

    update(
        rows: readonly T[],
        rowKey: (row: T) => SelectionKey,
        rowActions: ((row: T) => RowMenuAction[]) | undefined,
        open: (row: T, point: RowMenuPoint, tr: HTMLElement) => void,
        rowLink: string | undefined,
    ): void {
        this.options.rowLink = rowLink;
        this.rows = rows;
        this.rowKey = rowKey;
        this.rowActions = rowActions;
        this.open = open;
    }

    refFor(key: SelectionKey): (tr: HTMLElement | null) => () => void {
        const id = reactKey(key);
        let callback = this.refs.get(id);
        if (callback === undefined) {
            callback = (tr) => {
                if (tr === null) return () => undefined;
                return registerMenuTarget(
                    tr,
                    (point) => {
                        const row = this.rows.find((each) => reactKey(this.rowKey(each)) === id);
                        if (row === undefined || (this.rowActions?.(row) ?? []).length === 0) {
                            return false;
                        }
                        this.open(row, point, tr);
                    },
                    this.options,
                );
            };
            this.refs.set(id, callback);
        }
        return callback;
    }
}

// The windowed box scrolls on both axes inside a bounded height; the browser's scroll anchoring would
// fight the spacers as they change, so it is off. A flush table's head cells stick to the box's top
// on the pinned actions head's opaque wash, and draw the header's rule themselves, as an inset
// shadow that travels with them (a row's collapsed border stays with the table).
// The index of a table that is not windowed: it has none.
const EMPTY_INDEX: ReadonlyMap<string, number> = new Map();
/** No row faded: one empty set, so clearing a fade that is not there renders nothing. */
const EMPTY_KEYS: ReadonlySet<string> = new Set();
/** The row's own link, which `rowLinkMenu` gives to the row's menu. */
const ROW_LINK_SELECTOR = '[data-slot="data-table-row-link"]';
const VIRTUAL_BOX = 'overflow-y-auto [overflow-anchor:none]';
const STICKY_HEAD = 'sticky top-0 z-10';
const STICKY_HEAD_RULE = 'shadow-[inset_0_-1px_0_var(--border)]';
const STICKY_HEADER = '[&_tr]:border-b-0';
// The spacer rows: no border, no padding, no hover, no density rule (they are not table cells).
const SPACER_ROW = 'border-0';
const SPACER_CELL = 'p-0';

/**
 * A head cell's sticky classes: on the pinned wash while a flush table is windowed, on the named
 * surface while any other table is.
 */
function stickyHeadClass(
    flushSticky: boolean,
    surfaceSticky: boolean,
    surface: 'page' | 'card',
): string[] | undefined {
    if (flushSticky) {
        return [STICKY_HEAD, PINNED_CELL_WASH, STICKY_HEAD_RULE];
    }
    if (!surfaceSticky) {
        return undefined;
    }
    return surface === 'card'
        ? [STICKY_HEAD_SURFACE, STICKY_HEAD_CARD, STICKY_HEAD_CARD_EDGE, STICKY_HEAD_CARD_LIFT]
        : [STICKY_HEAD_SURFACE, STICKY_HEAD_PAGE, STICKY_HEAD_PAGE_EDGE, STICKY_HEAD_PAGE_LIFT];
}

/** The sizes a windowed table's drawn window was computed from. */
interface WindowGeometry {
    rowHeight: number;
    offset: number;
    viewport: number;
    scrollTop: number;
}

/**
 * Focus for a control that is about to leave or has moved the view (Clear selection, Back to
 * top): the header box unless it is disabled, else the first sort head (or the cards' sort
 * control), else the table's box, which is given `tabindex="-1"` the first time it needs it.
 */
function focusFirstStop(root: HTMLElement | null): void {
    if (root === null) {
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

/** A windowed body's entries: a row with its actions, a gap, or the loading row. */
type BodyEntry<T> =
    | { kind: 'row'; row: T; items: RowMenuAction[]; index: number }
    | { kind: 'gap'; id: string; height: number }
    | { kind: 'loading' }
    | { kind: 'placeholder'; index: number; height: number };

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
 * WHAT THE CALLER OWNS. Everything that changes is the caller's: `visibleKeys` (unless it is not
 * given, below), `sort`, `expandedKeys`, `collapsedGroups` and `selectedKeys` come in as props and
 * go out through their `on…Change` callbacks; the table asks for a change and draws what it is
 * given back. There is no `default…` prop: a caller that never writes back sees a table that
 * never moves.
 * `sort` may be left out: the table is then unsorted. It is the one of these the table never holds
 * itself, unlike the shown columns, because it does not order the rows: a head that showed a sort
 * of the table's own would name an order the rows do not have. A column that sorts without it draws
 * its head as before and warns once in development.
 *
 * ROWS THAT ARE LINKS (`rowHref`). A row whose `rowHref` gives a destination wraps the content of
 * its link column (`rowLinkColumn`, else the first drawn column) in one real anchor,
 * `data-slot="data-table-row-link"`, drawn by the application's link door for an in-app path. A
 * plain primary press on an in-app path calls `onNavigate`, else the door's `navigate`, which
 * cancels the event and routes; anything else, and every press with neither, is the browser's. The anchor takes the cell's ink and draws the breadcrumbs link's underline and focus
 * ring; `rowLinkLabel` writes an `aria-label`, which must begin with the visible text (WCAG
 * 2.5.3). With `rowActivatable`, a plain primary press on the row's plain cells and Enter on the
 * row follow the link through that anchor (`click()`), and `onRowActivate` is not called for that
 * row. The link column's cell content must hold no interactive element of its own.
 *
 * COLUMNS. `columnOrder="visibleKeys"` draws the columns in the order of the visible keys
 * (`orderedColumns`), and the column menu then keeps that order. `columnReorder` lets a person put
 * the visible columns in order in the column menu (its `reorder`, a handle on each row); the table
 * draws that order only with `columnOrder="visibleKeys"`, and warns once in development without
 * it. Unbound, the table holds that order itself, beside its visible columns. A column's `width` and
 * `minWidth` are written on its head, and a `width` beside a `truncate` column with none, which takes
 * all the room, as its least width too (`columnsHoldingWidth`); `truncate` cuts its cells to one line, and a cut cell is a
 * tab stop and names its whole text in a tooltip, only while it is cut. `class`, `headClass` and
 * `cellClass` are the caller's classes on the column's cells, after the table's own. Without
 * `visibleKeys` the table holds the visible columns itself, seeded from `defaultVisible`, and
 * still calls `onVisibleKeysChange`. `columnMenu={false}` draws no column menu, and no toolbar row
 * without a `toolbar`, whose `columnMenu` is then `null`. `sortCycle="asc-desc"` never returns to
 * no sort, and a `sortChoices` menu then has no "Clear sort". A column's `sortFirst: 'desc'` makes
 * descending the first step of its head and the first of its entries in a sort menu, the cards'
 * sort control's too; its `sortLabels` replace the table-wide direction words there and in the
 * control's name.
 *
 * ROW IDENTITY AND THE ROW MENU. `rowLabel` names a row's box (`tableSelectRowNamed`), its
 * menu's kebab (`tableRowActionsNamed`) and its carets, a panel's and a tree row's
 * (`tableExpandRowNamed` / `tableCollapseRowNamed`). `rowActions` gives each row with actions a kebab in the
 * trailing cell, after the `actions` content, and a right-click anywhere on the body row opens the
 * same menu at the pointer, except on a link, a field, editable text or selected text in the row,
 * where the browser's own menu stays. On a focused row of a `rowActivatable` table the ContextMenu
 * key and Shift+F10 open it under the kebab, and the `contextmenu` the platform raises for that
 * same press, on the keydown or the keyup, is cancelled and opens nothing (`holdKeyContextmenu`).
 * A `contextmenu` whose point lies outside the row's box is taken as raised from the keyboard and
 * opens under the kebab too (`rowMenuPoint`); one from a node a cell portals out of the row opens
 * nothing and leaves the browser's menu. One menu is open at a time across the page, shared
 * with `RowActions`; with a menu open, a right-click on another row closes it and opens that
 * row's menu at the pointer, in one gesture (`registerMenuTarget`). Opened from the row of a
 * `rowActivatable` table, the menu gives focus back to the row, and a dialog an action opens
 * returns there; otherwise to the kebab. `onNavigate` also reaches the menus' link rows.
 * With `rowLinkMenu` a right-click on the row's own link opens the row's menu as well, and with
 * Shift held the browser's; a link the caller draws in a cell stays the browser's.
 * `onRowMenuOpenChange` says that a row's menu opened or closed, for every way it does, before the
 * focus moves; a switch from one row to another is a close and an open, and a menu whose row leaves
 * is closed with it.
 *
 * A MENU THE CALLER DRAWS (`onRowContextmenu`). A body row the table opens no menu of its own for
 * (no `rowActions`, or none for that row) hands its right-click to `onRowContextmenu` with the row
 * and the native `contextmenu` event, by the same rule: a press on a link, an image, a field or
 * editable text, or inside text selected before the press, or on a node a cell portals out of the
 * row, keeps the browser's menu and calls nothing, and a card hands on a mouse's right-click only,
 * never a touch's or a pen's long press. On a row that is a stop (`rowActivatable` rows, tree rows)
 * the ContextMenu key and Shift+F10 hand on the native `keydown`. The table prevents no default
 * when it calls it: the caller calls `event.preventDefault()` to keep the browser's menu away, and
 * on the key's `keydown` that also makes the table hold the `contextmenu` the platform raises for
 * the same press (`holdKeyContextmenu`); a keydown left alone is followed by whatever the platform
 * raises, which may call it again as a `contextmenu`. Before it is called, a row that is a stop
 * takes focus unless focus is already inside it, so a dialog the caller's menu opens returns focus
 * to the row; any other row takes no focus, and focus stays where it was (the caller's menu then
 * hands it back there, or to an element the caller names). Without it nothing changes: the
 * browser's menu shows. While one of the table's own row menus is open the page is inert, so a
 * right-click on a row with no menu only closes it (`registerMenuTarget`) and calls nothing; the
 * same holds while a modal menu of the caller's is open, where a second right-click only
 * dismisses it.
 *
 * WHAT COULD NOT BE LOADED (`error`, and "Try again" with `onRetry`) is the tile grid's: without rows
 * it takes their place, as an `EmptyState` in the table's body (or the cards' box) after `loading`
 * and before the empty state, and with rows it is a line below the table, its totals and its
 * footer, outside a windowed box, and below the cards. Both are `role="alert"`. While there is an
 * error `onEndReached` asks for nothing.
 *
 * TREE ROWS (`parentKey`). A row whose `parentKey` names another row's key is drawn under it,
 * in the first drawn column: one 24px step of `padding-inline-start` per level, and the caret
 * before the content (`ExpandCaret`, out of the tab order), whose press opens or closes the row's
 * children through `openKeys` (`onOpenKeysChange`, `defaultOpenKeys`) and never activates the row; a row without children keeps the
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
 * THE FOOTER is drawn inside the table, as `TableFooter` with one cell across every column, in
 * every state. A `Pagination` is its usual content.
 *
 * THE TOTALS ROW (`footerCells`) is a second row of that `TableFooter`, before the footer's when
 * both are given: one cell per drawn column, a hidden column drawing none, each told nothing and
 * taking its column's `align` and `class` (not `cellClass`, which is the body's), its width from
 * the column's head, and an empty cell under the box, the caret and the actions columns, so it
 * lines up under a grouped table and a tree as under a flat one. It is drawn in every state while
 * a column is left, at the `TableFooter`'s `font-medium`, with no hover wash and no wash while a
 * control in it is open; under `flush` its actions cell is pinned with the head's opaque wash. It
 * is no record: no key, no box, no press, no menu, no tab stop of its own, out of the arrows,
 * `Home` and `End`, and out of every count the table says. A total is never cut: in a `truncate`
 * column its cell takes the body's `max-w-0`, so a long total never widens the column the body
 * cuts, and wraps instead.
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
 * SELECTION. Passing `selectedKeys` is the column's switch: passed, `[]` included, a box leads
 * every row and one leads the head; left out (or passed as `undefined`), the table draws, spans
 * and reports exactly what it did without it. The header box works on the PAGE KEYS, the keys
 * of the rows that are drawn (a row under a folded group is not) and that `selectable` allows.
 * Every other key in the list — another page's, a folded row's, a refused row's — is never added
 * and never removed: the table cannot see that row, so it does not decide about it. A refused row
 * whose key is in the list draws its box checked and disabled, because the list says it is chosen
 * and the table does not contradict what it was given. The arithmetic is `selection.ts`,
 * published, so a table built by hand picks by the same rules.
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
 * THE COLUMN MENU handed to `toolbar` is an element of the module-level `ColumnMenu`, made anew
 * on every render with the table's current inputs. Placed at the same spot of the caller's
 * toolbar, it is the same component instance from one render to the next, so a re-render of the
 * table (a new `rows` array, a sort change) leaves an open panel open with its search typed.
 * Wrapping it in a component defined inside a render would remount it every time.
 *
 * ESCAPE closes every expanded panel, from anywhere in the table — including from inside a
 * panel — and then stops the key, so one Escape does one thing. With nothing expanded it is
 * silent and lets the key pass to whatever encloses the table. Stopping the key is not enough on
 * its own: the shipped `Dialog` listens for Escape on the document in the capture phase, before
 * the table's React `onKeyDown` runs, and dismisses unless the key is already cancelled. So while
 * rows are expanded the table also listens on `window` in the capture phase, which runs before
 * any document listener whatever was mounted first, and cancels (`preventDefault()`) an Escape
 * whose target is inside the table's root; the dialog then stays open and the table's own handler
 * collapses the rows. A second Escape, with nothing expanded, is not cancelled and closes the
 * dialog. An Escape inside a panel portalled out of the table (the column menu, a sort menu, a
 * row's actions menu) is not inside the root: it closes that panel and nothing else. That holds
 * for the package's own shells, which end React's dispatch at their portal. A node a consumer
 * portals out of a cell or a panel with its own `createPortal` still bubbles to the table, as
 * React events follow the component tree: a press there can activate a `rowActivatable` row and
 * an Escape there collapses the rows, where the Vue table hears neither.
 *
 * THE COST of that: while rows are expanded, every handler inside the table — a consumer's
 * `onKeyDown`, a control in a cell or in a panel — sees an Escape already cancelled
 * (`defaultPrevented`), and a handler that gives up on a cancelled key gives up on this one. The
 * listener is attached only while something is expanded, and removed when that ends or the table
 * unmounts.
 *
 * ROW ACTIVATION is a press, by `isRowActivationTarget`: a press on a link, a button, a
 * field, a label, a menu row, the selection cell or the actions cell does not activate the row.
 * It is also a key, by `rowKeyAction`: with `rowActivatable` (and in a tree, below, without it)
 * the body rows are focusable with ONE
 * tab stop for the table (the row that last held focus, else the first drawn row). A table with
 * no drawn body row, empty or with every group folded, has no stop. With focus on a row itself
 * `ArrowDown` and `ArrowUp` move to the next and the previous row and stay at the ends, `Home` and
 * `End` go to the first and the last, and `Enter` calls `onRowActivate`; `Space` does nothing, a
 * key held with Alt, Control, Meta or Shift is ignored, and so is an `Enter` that is an
 * auto-repeat (`selectOnPress` gives `Space` and Shift a meaning, below). If the row that holds focus, an element in it, or a menu opened from it leaves the
 * drawn rows, focus moves to the row now at that position, else the last, and that row holds the
 * stop; a table that did not hold focus never takes it. A row that moves to another group, and
 * focus inside an expanded panel whose row leaves, are not followed: focus falls to the document.
 * A key pressed inside a
 * control in the row belongs to that control. Group headings, expanded panels and progress rows
 * are not stops. The row draws the inset focus ring.
 *
 * PER ROW. `rowActivatable` may be a function (`RowActivatable`, `isRowActivatable`), asked per
 * row on every render, so it should be cheap and pure. A row it refuses has no pointer cursor and
 * takes no press and no Enter; in a flat table it is no stop either (no `tabIndex`, no
 * `data-body-row`, no `aria-haspopup`, no ring), so the arrows, `Home` and `End` walk past it and
 * the tab stop is the first row that opens, or none. In a tree every row stays a stop. Its link
 * stays a link of its own, followed from no plain cell, and its menu opens from the kebab and a
 * right-click and gives focus back to the kebab. A row that stops opening while it holds focus is
 * treated as a row that left, and no attribute marks a refused row.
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
 * A group header folds its group from a
 * press anywhere in it but a link, a field or a label, including the caret, which carries no
 * click of its own and folds the group by bubbling.
 *
 * WORDING comes from the label contract (`tableEmpty`, `tableLoading`, `tableExpandRow`,
 * `tableCollapseRow`, `tableExpandGroup`, `tableCollapseGroup`, `tableActions`, `tableSelectRow`,
 * `tableSelectAllRows`, and the column menu's and the sort menu's). `emptyText` and
 * `loadingText` beat it for one call site. `groupLabel` names a group, and its header's caret
 * then reads `tableExpandGroupNamed` / `tableCollapseGroupNamed`; unset, or empty for a group,
 * the caret keeps the plain words. It is asked only about a group that draws a header. The `empty` prop beats `emptyText`: what it holds,
 * usually an `EmptyState`, is drawn inside the empty row's cell, so the table keeps its head,
 * its columns and its `role="status"` row, and the first load still draws the loading row. The boxes' checked state is their own
 * `aria-checked`, so one name per box is enough.
 *
 * CARDS (`cardsBelow`). While the viewport is narrower than the breakpoint named (`'md'` asks
 * `(max-width: 767px)`), or while the media query a string in parentheses matches, the rows are
 * drawn as a list of cards in the table's place: the table element is not drawn at all (core's
 * `cardsQuery`; a misspelt name throws). On the server, in jsdom and in the first render of a
 * hydrated page the table is drawn, and the cards follow once React reads the viewport. A card's
 * head line holds the panel's caret, the box, the title (`cardTitleColumn`, else `rowLinkColumn`,
 * else the first drawn column; it carries the row link), the status (`cardStatusColumn`) and the
 * `actions` render prop and kebab; every other drawn column is a labelled field (`dl`), in the
 * order the table draws them, unless it says `card: false` (`cardParts`). Values wrap; an empty
 * one prints a dash read as `descriptionEmpty`. A column with an empty label is drawn under the
 * fields with no term. `cells` draws every value in both layouts and is told which (`layout`).
 * The list is `ul role="list"` and takes the table's name; a card is an `li` with the row's
 * states, washes, press, menu and keys, its ring the recipe's outset one (inset under `flush`).
 * The heads' sort becomes one sort control in the toolbar, an outline `Button` opening the heads'
 * menu (`sortEntries`), named `tableSortNamed` while a sort is in force; the head's box becomes a
 * select-all row with `tableSelectAllRows` printed; the column menu keeps its glyph alone. Groups
 * are a band above a nested list, a panel opens inside its card, the first load and the empty state
 * are a box with the card's edge, the reload bar runs above the list and the footer sits under it;
 * the cards draw no totals row (`footerCells`). A right-click opens the row menu at the pointer
 * only from a mouse; a touch's long press is the browser's. Crossing the breakpoint while a row or
 * a card, or a control in it, holds focus moves focus to the same row in the other layout: to the
 * same control (its box, its link, its kebab, the control at the same place in its panel), else to
 * the row when it is a stop, else to its first control, else to the stop at its position; never to
 * the page. A TREE'S CARDS (`parentKey` without `treeFlat`) are every row the tree draws, in its
 * order, each level one 16px step further in on the inline start side, three steps at the most and
 * never more than `treeIndentLimit`; under `flush` the card keeps its width and its content moves,
 * so the rule, the wash, the ring and the current row's bar stay whole. A card deeper than its
 * indent prints its `rowPath`, joined by " / ", on a line above the title (without `rowPath` it
 * prints nothing, and its level is still said). The tree's caret folds a card's children from
 * the head's start, and a card with none keeps the caret's place empty. The list is the tree's
 * `treegrid`, named as the table is, each card a `row` with its level, position and expanded state
 * holding one `gridcell`, from `div`s, because a list item can say none of the three; the keys,
 * the one tab stop and the hand-over of a folded card's focus are the tree's. Selection is per
 * card, and select-all takes the drawn cards. `treeFlat` draws the flat list, the path before the
 * title. No card is dragged or takes a drop, as in a flat list: a row action is the way there. The
 * control size is the application's: with `data-brix-control-size="touch"` the box, the kebab, a
 * caret, the select-all row, the sort control and the column menu's trigger are 48px targets.
 *
 * DRAGGING ROWS (`rowDraggable`, `canDrop`). With `rowDraggable` (`true`, or a function of the
 * row, as `rowActivatable` is spelled) a body row of the table layout is `draggable`, a press on
 * any part of it starting the drag, a link or a picture included. The drag carries the row's key,
 * or, from a chosen row, every chosen key in the selection's order, the keys of rows not on this
 * page included; `dragItems` says what each key is (core's `defaultDragItems` when left out) and
 * `dragId` is the payload's source. The payload is core's (`writeDragItems`): its JSON, a line of
 * text per item, and a chip pictured under the pointer that names the row, or counts the rows
 * (`dataTableDragCount`). The rows it carries fade while it lasts; `onRowDragStart` says it began.
 * A drag that follows a touch is cancelled, so a finger scrolls the table. With `canDrop` a row it
 * answers `true` for takes what is dragged over it: the row is marked with a 10% `--primary` wash
 * inside a dashed `--primary` edge and `data-drop-target`, the drop is claimed with the row's
 * label (so a `DropArea` round the table stands back), and a drop on it calls `onRowDrop` with the
 * key and the drop's own native event, which the caller reads (`readDragItems`,
 * `readDroppedFiles`). A marked row's cells take the body ink; a caller's own
 * `text-muted-foreground` inside a cell keeps its ink, so switch it while `data-drop-target` is on
 * the row. Neither applies to the cards. The keyboard way is the caller's: a "Move to…" row action
 * and selection button (`moveTo`) opening a dialog of its own. A consumer's `onPointerDown` and
 * drag handlers run before the table's. What a draggable row costs: a native drag of a link or a
 * picture inside a row the function refuses, or after a touch press, is cancelled rather than
 * handed to the engine; a mouse cannot select text in a draggable row's cells; and in Firefox a
 * click or a selection inside a field in a draggable row may be taken by the drag (not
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
 * through every density and the touch size, so a windowed table draws one line per row, and every
 * row should have the same height: a difference below a pixel is taken as none, and one above it may
 * leave the scroll height a little off. The first
 * render draws the first `VIRTUAL_INITIAL_ROWS` rows. A flush table's header sticks to the top of
 * the box on the opaque wash its pinned actions head draws; any other windowed header sticks
 * below the box's 4px ring room, where it rests, on the surface `stickySurface` names (`'page'`, the default, or
 * `'card'`), with its 1px rule always and a lifted shadow while the box is scrolled (`data-stuck`
 * on the header row). The column widths the first window draws are measured and held
 * (`table-fixed`), and measured again when the visible columns, the box's width or the row height
 * change. The tab stop, the row whose menu is open and the row that holds focus stay drawn wherever
 * the scroll is. The keys reach rows that are not drawn: the arrows, `Home`, `End`, and `PageUp`
 * and `PageDown`, which move by the rows that fit under the header and are taken only here. The
 * header box picks every row, drawn or not; a Shift-press on a row's box sets the range from the
 * last box pressed without Shift, and Ctrl+A or Cmd+A on a row or a box picks every row, both only
 * here. While it draws rows, the table carries `aria-rowcount` (the header, the rows or `rowCount`,
 * the loading row, the totals row and the footer) and every drawn row its `aria-rowindex`, the
 * totals row and the footer's counted after every row, windowed or not: neither is windowed, and
 * both sit after the last spacer. Near the end (within a
 * page of rows) it calls `onEndReached`, once until the number of rows changes or the window leaves
 * the end, never while `loading` or `loadingMore`, and again as either ends. `loadingMore`, in any
 * table with rows, draws the loading row after the last row, and in the cards a `role="status"`
 * line (`data-slot="data-table-cards-more"`, a spinner and `loadingText`, else `tableLoading`)
 * after the list and before the footer. `virtual` is ignored, with one warning in development, with
 * `groupKey`, with a tree (`parentKey` without `treeFlat`) and with an `expanded` render prop, and
 * silently while the cards are drawn: the table is then drawn exactly as without it.
 *
 * SELECTED COUNT (`selectionCount`, with `selectedKeys`, in the table and the cards). While rows
 * are chosen the toolbar leads with "Selected: {count} of {total}" (`tableSelectedCount`; the count
 * is `selectedKeys.length`, which can pass the total when chosen keys' rows are not loaded, the
 * total `rows.length`, both grouped in the page's language) and a Clear selection button, which
 * calls `onSelectedKeysChange` with `[]` and moves focus to the header box, or where that is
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
 * them, so `onEndReached` is called again each time a page lands, until the window is covered.
 * While placeholder rows are reserved the loading row is neither drawn nor counted under
 * `loadingMore`; the hidden status line says `loadingText` (else `tableLoading`) instead, at once,
 * and is empty again when the page lands. With nothing reserved (no `rowCount`, or none above
 * `rows.length`) the ordinary loading row is drawn and counted.
 *
 * THE GLYPHS are node props (ADR 0013): `expandIcon` for every row caret and group caret,
 * `columnsIcon`, `chevronIcon` and `searchIcon` for the column menu, and `sortIcon` for the card
 * list's sort control. Anything that draws nothing falls back to the package's own glyph.
 *
 * Other attributes and `className` land on the outer element, where the Vue family's
 * fallthrough attributes land; its `data-testid` is the table's own and is written after them.
 * A consumer's `onKeyDown` runs before the table's Escape handling, and a `ref` reaches the outer
 * element.
 */
export function DataTable<T>({
    columns,
    rows,
    rowKey,
    visibleKeys,
    onVisibleKeysChange,
    sort: givenSort,
    onSortChange,
    loading = false,
    loadingText,
    emptyText,
    empty,
    rowActivatable = false,
    onRowActivate,
    selectOnPress = false,
    expandedKeys = [],
    onExpandedKeysChange,
    flush = false,
    groupKey,
    collapsedGroups = [],
    groupLabel,
    onCollapsedGroupsChange,
    selectedKeys,
    currentKey,
    onSelectedKeysChange,
    selectable,
    cells,
    footerCells,
    actions,
    actionsWrap = false,
    toolbar,
    expanded,
    group,
    expandIcon,
    columnsIcon,
    chevronIcon,
    searchIcon,
    columnMenu: drawsColumnMenu = true,
    columnOrder = 'columns',
    columnReorder = false,
    sortCycle = 'with-none',
    rowHref,
    rowLinkLabel,
    rowLinkColumn,
    rowLabel,
    rowActions,
    onNavigate,
    footer,
    parentKey,
    openKeys,
    onOpenKeysChange,
    defaultOpenKeys,
    treeFlat = false,
    rowPath,
    treeIndentLimit = 4,
    cardsBelow,
    cardTitleColumn,
    cardStatusColumn,
    virtual = false,
    virtualHeight = 'min(70vh, 40rem)',
    rowCount,
    loadingMore = false,
    error,
    onRetry,
    onEndReached,
    stickySurface = 'page',
    selectionCount = false,
    backToTop = false,
    reserveRows = false,
    sortIcon,
    className,
    onKeyDown,
    rowDraggable = false,
    dragItems,
    dragId,
    canDrop,
    onRowDrop,
    onRowDragStart,
    onRowContextmenu,
    onRowMenuOpenChange,
    rowLinkMenu = false,
    onPointerDown,
    onDragStart,
    onDragEnd,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    ref,
    ...rest
}: DataTableProps<T>) {
    const labels = useFamilyLabels(DATA_TABLE_LABELS);
    const sort = givenSort ?? null;
    const linkDoor = useLinkDoor();
    // One scope per table instance, so the same key in two tables does not share a panel id.
    const tableScope = useId();
    const rootEl = useRef<HTMLDivElement | null>(null);
    const setRoot = useCallback(
        (node: HTMLDivElement | null) => {
            rootEl.current = node;
            assignRef(ref, node);
        },
        [ref],
    );
    const loadingLabel = loadingText ?? labels.tableLoading;
    const emptyLabel = emptyText ?? labels.tableEmpty;
    const emptyContent = typeof empty === 'function' ? empty() : empty;
    const hasEmpty = hasContent(emptyContent);

    const hasActions = actions !== undefined || rowActions !== undefined;
    const hasExpansion = expanded !== undefined;
    // Passed at all, `[]` included: the switch for the box column.
    const hasSelection = selectedKeys !== undefined;

    // THE SELECTED COUNT (`selectionCount`): drawn while anything is chosen, and read by the
    // status line once the selection has rested.
    const providedLanguage = useUiLanguage();
    const countShown = selectionCount && hasSelection && (selectedKeys?.length ?? 0) > 0;
    const countLanguage =
        providedLanguage ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        undefined;
    // One formatter per language, not one per render: a scroll renders the table too.
    const countNumber = useMemo(() => new Intl.NumberFormat(countLanguage), [countLanguage]);
    const countWords = formatLabel(labels.tableSelectedCount, {
        count: countNumber.format(selectedKeys?.length ?? 0),
        total: countNumber.format(rows.length),
    });

    const expandedSet = new Set(expandedKeys);

    function isExpanded(row: T): boolean {
        return expandedSet.has(rowKey(row));
    }

    // Stable per row, so the caret can point at the panel it opens.
    function panelId(row: T): string {
        return rowPanelId(tableScope, rowKey(row));
    }

    function toggleRow(row: T): void {
        const key = rowKey(row);
        onExpandedKeysChange?.(
            isExpanded(row) ? expandedKeys.filter((k) => k !== key) : [...expandedKeys, key],
        );
    }

    // TREE ROWS. A tree is drawn with `parentKey`, unless `treeFlat` lays it out as a plain list.
    const isTree = parentKey !== undefined && !treeFlat;
    const isFlatTree = parentKey !== undefined && treeFlat;

    // CARDS. The query `cardsBelow` asks, and whether the cards are drawn. Without
    // `cardsBelow` the hook asks nothing, so a table without it opens no media query.
    const cardsMatch = useMediaQuery(cardsBelow === undefined ? null : cardsQuery(cardsBelow));
    const cardsOn = cardsBelow !== undefined && cardsMatch;
    // The switch for windowed rows (`virtual`): a flat table, drawn as a table.
    const windowed = virtual && groupKey === undefined && !isTree && !hasExpansion && !cardsOn;

    // Whether a row opens: `rowActivatable` for the whole table, or its answer for this row.
    const activates = (row: T): boolean => isRowActivatable(rowActivatable, row);
    // Whether the rows themselves choose, and not only their boxes.
    const choosesRows = selectOnPress && hasSelection;
    // Whether a keyboard reaches a row: every row of a tree and of a table whose rows choose, and
    // an activatable row of a flat table.
    const isStop = (row: T): boolean => isTree || choosesRows || activates(row);
    // Whether a row is the current row (`currentKey`): the caller's key, compared with `rowKey`.
    const isCurrent = (row: T): boolean =>
        currentKey !== undefined && currentKey !== null && rowKey(row) === currentKey;
    const [openList, setOpenList] = useControllableState({
        value: openKeys,
        defaultValue: defaultOpenKeys ?? [],
        onChange: onOpenKeysChange,
    });
    const openSet = new Set(openList);

    function setOpen(key: string | number, on: boolean): void {
        if (openList.includes(key) === on) {
            return;
        }
        setOpenList(on ? [...openList, key] : openList.filter((k) => k !== key));
    }

    const treeLimit = Math.max(1, Math.floor(treeIndentLimit) || 1);

    // The rows as the body draws them: one section per group, or a single headless section
    // holding every row when the table does not group. A tree is built inside each section, and
    // keeps the rows it draws in its order, with what `treeRows` says of each.
    const sections: { key: string | number | null; rows: T[] }[] = [];
    if (groupKey === undefined) {
        sections.push({ key: null, rows });
    } else {
        for (const row of rows) {
            const key = groupKey(row);
            const last = sections.at(-1);
            if (last !== undefined && last.key === key) {
                last.rows.push(row);
            } else {
                sections.push({ key, rows: [row] });
            }
        }
    }
    const treeInfo = new Map<string | number, TreeRow<T>>();
    if (isTree) {
        for (const section of sections) {
            const drawn = treeRows(section.rows, rowKey, parentKey, openSet);
            drawn.forEach((t) => treeInfo.set(t.key, t));
            section.rows = drawn.map((t) => t.row);
        }
    }

    function treeOf(row: T): TreeRow<T> | undefined {
        return treeInfo.get(rowKey(row));
    }

    /** The path a flat row draws before its content, or `''` for none. */
    function flatPath(row: T): string {
        return isFlatTree && rowPath !== undefined ? rowPath(row).join(' / ') : '';
    }

    // The tree's attributes on a body row: the treegrid's in tree mode, none in flat mode, where
    // the path is drawn as the cell's own text.
    function treeRowProps(row: T): Record<string, string | number | boolean | undefined> {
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
    function drawnAncestor(key: SelectionKey, drawn: readonly SelectionKey[]): SelectionKey | null {
        if (parentKey === undefined) {
            return null;
        }
        const parents = new Map(rows.map((r) => [rowKey(r), parentKey(r)]));
        let at = parents.get(key) ?? null;
        for (let step = 0; at !== null && step < rows.length; step += 1) {
            if (drawn.includes(at)) {
                return at;
            }
            at = parents.get(at) ?? null;
        }
        return null;
    }

    // A caret press opens or closes its row and puts the focus on that row, so the keys go on
    // from where the pointer acted; its pointer down is cancelled, so the caret never holds focus.
    function onTreeCaret(event: MouseEvent<HTMLButtonElement>, info: TreeRow<T>): void {
        setOpen(info.key, !info.open);
        event.currentTarget.closest<HTMLElement>('[data-body-row]')?.focus();
    }

    // A cell's own content, with a flat row's path before it in the same run of text: inside the
    // cut text of a truncating column, so the two are cut as one, and inside a row link's text.
    // It is ordinary text, read with the cell.
    function pathRun(row: T, first: boolean, content: ReactNode): ReactNode {
        const path = first ? flatPath(row) : '';
        if (path === '') {
            return content;
        }
        return (
            <>
                <span
                    data-slot="data-table-tree-path"
                    className={cn(TREE_PATH, isChosen(row) && 'text-foreground')}
                >
                    <BreakText text={`${path} / `} />
                </span>
                {content}
            </>
        );
    }

    // The first drawn column's frame: the tree cell (indent, caret, marker, content) in tree
    // mode, the path before the content in flat mode, and the content alone otherwise, so a table
    // without a tree draws exactly what it drew.
    function framed(row: T, first: boolean, content: ReactNode, wrap: boolean): ReactNode {
        if (!first) {
            return content;
        }
        const treeCell = cn(TREE_CELL, wrap && TREE_CELL_WRAP);
        const info = treeOf(row);
        if (info === undefined) {
            if (flatPath(row) === '') {
                return content;
            }
            // The path itself is in `content`, inside the cell's own text (`pathRun`).
            return (
                <span className={treeCell}>
                    <span data-slot="data-table-tree-label" className="min-w-0">
                        {content}
                    </span>
                </span>
            );
        }
        const steps = Math.min(info.level - 1, treeLimit);
        const deep = info.level - 1 > treeLimit;
        return (
            <span
                data-slot="data-table-tree-cell"
                className={treeCell}
                style={{ paddingInlineStart: `${steps * TREE_STEP_PX}px` }}
            >
                {info.hasChildren ? (
                    <ExpandCaret
                        expanded={info.open}
                        focusable={false}
                        aria-label={caretName(row, info.open)}
                        icon={expandIcon}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={(event) => onTreeCaret(event, info)}
                    />
                ) : (
                    <span
                        data-slot="data-table-tree-leaf"
                        aria-hidden="true"
                        className="size-5 shrink-0"
                    />
                )}
                {deep ? (
                    <span
                        data-slot="data-table-tree-deep"
                        aria-hidden="true"
                        title={rowPath?.(row).join(' / ')}
                        className={TREE_MUTED}
                    >
                        {TREE_DEEP_MARKER}
                    </span>
                ) : null}
                <span
                    data-slot="data-table-tree-label"
                    className={cn('min-w-0', info.hasChildren && 'font-semibold')}
                >
                    {content}
                </span>
            </span>
        );
    }

    // The table's name, `aria-label` and `aria-labelledby`, is kept off the outer box and handed
    // to `Table`, which renders it on the table element, flat or tree alike; an empty one writes
    // nothing.
    const gridNames = GRID_NAMES.map((name) => (rest[name] === '' ? undefined : rest[name]));
    const rootProps: Partial<typeof rest> = { ...rest };
    for (const name of GRID_NAMES) {
        delete rootProps[name];
    }
    const collapsed = new Set(collapsedGroups);

    function toggleGroup(key: string | number): void {
        onCollapsedGroupsChange?.(
            collapsed.has(key)
                ? collapsedGroups.filter((k) => k !== key)
                : [...collapsedGroups, key],
        );
    }

    // The whole header toggles its group, except the controls inside it (a link to the
    // group's record keeps its own click).
    function onGroupClick(event: MouseEvent<HTMLElement>, key: string | number): void {
        const target = event.target;
        if (target instanceof Element && target.closest('a, input, select, textarea, label')) {
            return;
        }
        toggleGroup(key);
    }

    // Escape closes what is open, from anywhere in the table — including from inside a panel,
    // which is where focus usually is by then. Silent when nothing is open, so the key stays
    // available to whatever encloses the table — and, on the path where it is NOT silent, it stops
    // there, so an ancestor listening in the bubble phase never sees it. The two halves are the
    // same rule, which is that one Escape does one thing. The stop does not reach a listener in
    // the capture phase, which the shipped `Dialog` is: the window listener below is what keeps a
    // dialog open (see the docblock).
    function onEscape(event: KeyboardEvent<HTMLDivElement>): void {
        if (!hasExpansion || expandedKeys.length === 0) {
            return;
        }
        onExpandedKeysChange?.([]);
        event.stopPropagation();
    }

    // While something is expanded, cancel an Escape aimed inside the table before any document
    // listener sees it: a dialog's layer dismisses only an Escape nobody cancelled. A capture
    // listener on `window` runs before every one on the document, whichever was added first.
    const guarding = hasExpansion && expandedKeys.length > 0;
    useEffect(() => {
        if (!guarding) {
            return undefined;
        }
        function cancelEscape(event: globalThis.KeyboardEvent): void {
            const root = rootEl.current;
            if (event.key === 'Escape' && root !== null && event.target instanceof Node) {
                if (root.contains(event.target)) {
                    event.preventDefault();
                }
            }
        }
        window.addEventListener('keydown', cancelEscape, { capture: true });
        return () => window.removeEventListener('keydown', cancelEscape, { capture: true });
    }, [guarding]);

    function onRootKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        if (event.key === 'Escape') {
            onEscape(event);
        }
    }

    // The visible columns the table holds itself while `visibleKeys` is not given: a choice per
    // column the user made in the menu, so a column added later shows as its `defaultVisible` says.
    const [ownChoices, setOwnChoices] = useState<Record<string, boolean>>({});
    // With `columnReorder`, the order the menu last gave; a column it does not name goes after.
    const [ownOrder, setOwnOrder] = useState<string[]>([]);
    const ownKeys = columns
        .filter(
            (c) => c.alwaysVisible === true || (ownChoices[c.key] ?? c.defaultVisible !== false),
        )
        .map((c) => c.key);
    const ownShown = new Set(ownKeys);
    const ownRanked = new Set(ownOrder);
    const effectiveKeys =
        visibleKeys ??
        (!columnReorder || ownOrder.length === 0
            ? ownKeys
            : [
                  ...ownOrder.filter((key) => ownShown.has(key)),
                  ...ownKeys.filter((key) => !ownRanked.has(key)),
              ]);

    function onMenuKeys(keys: string[]): void {
        if (visibleKeys === undefined) {
            const on = new Set(keys);
            setOwnChoices(Object.fromEntries(columns.map((c) => [c.key, on.has(c.key)])));
            if (columnReorder) {
                setOwnOrder(keys.slice());
            }
        }
        onVisibleKeysChange?.(keys);
    }

    // The menu's order is drawn only in the order of the visible keys: say so once, in development.
    // THE SORT (`sort`). Left out, the table is unsorted; a head that sorts could then only ask.
    const warnedSort = useRef(false);
    const sortsUnbound = givenSort === undefined && columns.some(columnSorts);
    useEffect(() => {
        if (sortsUnbound && !warnedSort.current && process.env.NODE_ENV !== 'production') {
            warnedSort.current = true;
            console.warn(
                'Warning: `DataTable` has a column that sorts and no `sort`, so its head never shows a sort.\n\nGive it `sort` (`null` for none) with `onSortChange`, or drop `sortable` and `sortChoices`.',
            );
        }
    }, [sortsUnbound]);
    const warnedReorder = useRef(false);
    const drawsDefinitionOrder = columnReorder && columnOrder === 'columns';
    useEffect(() => {
        if (
            drawsDefinitionOrder &&
            !warnedReorder.current &&
            process.env.NODE_ENV !== 'production'
        ) {
            warnedReorder.current = true;
            console.warn(
                "Warning: `DataTable` with `columnReorder` draws its columns in definition order.\n\nGive it `columnOrder: 'visibleKeys'`, or the order the column menu sets is not drawn.",
            );
        }
    }, [drawsDefinitionOrder]);

    // Visibility is presentational only: hidden columns are simply not rendered.
    const visibleColumns = orderedColumns(columns, effectiveKeys, columnOrder);
    // WRAPPING COLUMNS (`wrap`). A column wraps unless it is cut (`truncate` wins) or the rows are
    // windowed, which measures one row and draws every row on one line.
    const asksWrap = (column: DataTableColumn): boolean =>
        column.wrap === true && column.truncate !== true;
    const wrapsColumn = (column: DataTableColumn): boolean => asksWrap(column) && !windowed;
    // The drawn columns that wrap (`keys`), those whose head keeps the floor because the caller
    // gave no length (`floors`), whether the actions wrap, and whether any of them does (`table`),
    // which sets every cell of a row at its top.
    const wrapOn = visibleColumns.filter(wrapsColumn);
    // The actions cell wraps the caller's content; the kebab alone has no line to break.
    const asksActionsWrap = actionsWrap && actions !== undefined;
    const wrapsActions = asksActionsWrap && !windowed;
    const wrapping = {
        table: wrapOn.length > 0 || wrapsActions,
        actions: wrapsActions,
        keys: new Set(wrapOn.map((column) => column.key)),
        floors: new Set(wrapOn.filter(floorsHead).map((column) => column.key)),
    };
    const warnedWrap = useRef({ truncate: false, virtual: false, actions: false });
    const wrapTruncated = columns.some(
        (column) => column.wrap === true && column.truncate === true,
    );
    const wrapWindowed = windowed && columns.some(asksWrap);
    const actionsWindowed = windowed && asksActionsWrap;
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') {
            return;
        }
        const warned = warnedWrap.current;
        if (wrapTruncated && !warned.truncate) {
            warned.truncate = true;
            console.warn(
                'Warning: `DataTable` with a column that has both `wrap` and `truncate` cuts it to one line: `truncate` wins.\n\nDrop one of the two.',
            );
        }
        if (wrapWindowed && !warned.virtual) {
            warned.virtual = true;
            console.warn(
                'Warning: `DataTable` with `virtual` draws every row on one line, so a column with `wrap` does not wrap.\n\nGive it `truncate`, or drop `virtual`.',
            );
        }
        if (actionsWindowed && !warned.actions) {
            warned.actions = true;
            console.warn(
                'Warning: `DataTable` with `virtual` draws every row on one line, so `actionsWrap` does not wrap the actions.\n\nDrop one of the two.',
            );
        }
    }, [wrapTruncated, wrapWindowed, actionsWindowed]);

    // COLUMNS PINNED TO THE START (`pinned`). Only under `flush`, as the actions cell is pinned at the
    // other edge: the fills are opaque mixes over the card a flush table lies on. The selection box and
    // the caret come before every column, so they are pinned with the first, or it would slide over
    // them. Each pinned cell reads its inset from a property core's `watchStartPins` keeps on the
    // scroll box, so a resize draws nothing here. A column keeps its place: one before it that is not
    // pinned scrolls away under the box and the caret, and then the column sticks.
    const pinnedColumns =
        flush && !cardsOn ? visibleColumns.filter((column) => column.pinned === 'start') : [];
    const startPins = pinnedColumns.length > 0;
    const leadPins = (hasSelection ? 1 : 0) + (hasExpansion ? 1 : 0);
    /** A column's place among the start pins, or -1 for one that scrolls. */
    function pinOf(column: DataTableColumn): number {
        const at = pinnedColumns.findIndex((pinned) => pinned.key === column.key);
        return at < 0 ? at : leadPins + at;
    }
    /** What the start-pinned cell at `at` adds to its element, or nothing for a cell that scrolls. */
    function pinProps(at: number): { 'data-pinned'?: string; style?: CSSProperties } {
        return startPins && at >= 0
            ? {
                  'data-pinned': 'start',
                  style: { insetInlineStart: `var(${startPinProperty(at)}, 0px)` },
              }
            : {};
    }
    /** A head cell's classes at the start edge: pinned at `at`, or one that passes under the pins. */
    function pinnedHead(at: number): string {
        const pinned = startPins && at >= 0;
        return cn(
            pinned && [PINNED_CELL_START, PINNED_CELL_WASH],
            stickyHeadClass(sticky, surfaceSticky, stickySurface),
            startPins && sticky && (pinned ? START_PINS_STUCK_CORNER : START_PINS_STUCK_HEAD),
        );
    }
    /** A pinned body cell's washes, which follow its row's at either edge. */
    function pinnedWashes(row: T): string {
        return cn(
            PINNED_CELL_HOVER_WASH,
            hasSelection && PINNED_CELL_SELECTED_WASH,
            isMenuOf(row) && rowMenu!.open && PINNED_CELL_MENU_OPEN_WASH,
            isCurrent(row) && !isMarked(row) && PINNED_CELL_CURRENT_WASH,
            canDrop && PINNED_CELL_DROP_WASH,
        );
    }
    /** A body cell's classes at the start edge, with its drop mark. */
    function pinnedBody(row: T, at: number): string | undefined {
        if (!startPins || at < 0) {
            return isMarked(row) ? CELL_DROP_MARK : undefined;
        }
        return cn(
            PINNED_CELL_START,
            pinnedWashes(row),
            PINNED_CELL_OPEN_WASH,
            isMarked(row) && PINNED_CELL_DROP_MARK,
        );
    }
    const pinText = startPins
        ? [leadPins, hasActions, ...pinnedColumns.map((column) => column.key)].join('\u0000')
        : '';
    useEffect(() => {
        const box = rootEl.current?.querySelector(':scope > [data-slot="table-container"]');
        return pinText !== '' && box instanceof HTMLElement ? watchStartPins(box) : undefined;
    }, [pinText]);
    const warnedPins = useRef(false);
    const pinsNothing = !flush && columns.some((column) => column.pinned === 'start');
    useEffect(() => {
        if (pinsNothing && !warnedPins.current && process.env.NODE_ENV !== 'production') {
            warnedPins.current = true;
            console.warn(
                'Warning: `DataTable` with a `pinned` column and no `flush` pins nothing: a pinned cell is filled with the card a flush table lies on.\n\nGive the table `flush`, or drop `pinned`.',
            );
        }
    }, [pinsNothing]);
    // The totals row: drawn while a footer cell is given and a column is left to put it under.
    const hasTotals =
        footerCells !== undefined &&
        Object.values(footerCells).some((render) => render !== undefined) &&
        visibleColumns.length > 0;

    // A `colspan` of 0 is read as 1 by the browser; say 1, so the number the table states is the
    // number it means when no column is left.
    const colspan = Math.max(
        1,
        visibleColumns.length +
            (hasActions ? 1 : 0) +
            (hasExpansion ? 1 : 0) +
            (hasSelection ? 1 : 0),
    );

    // No column to draw means no row to draw: a row of no cells is nothing, not a record.
    const showsRows = rows.length > 0 && visibleColumns.length > 0;
    const failed = error !== undefined && error !== '';

    // THE PANEL'S WIDTH. An expanded panel is a `colSpan` cell, so it is as wide as the table, and
    // a table wider than its scroll box would carry the panel off screen with the row cells. Its
    // content sits in a sticky wrapper as wide as the scroll box's visible width (`clientWidth`, no
    // scrollbar), which one observer per table writes to `--brix-table-visible-width` on that box.
    // Before the first measure the property is unset and the wrapper is as wide as the cell, which
    // is the layout a panel had before. Built after mount, and only while the table draws panels.
    useEffect(() => {
        const box = rootEl.current?.querySelector(':scope > [data-slot="table-container"]');
        if (!hasExpansion || !(box instanceof HTMLElement)) return;
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => {
            box.style.setProperty(VISIBLE_WIDTH, `${box.clientWidth}px`);
        });
        observer.observe(box);
        return () => {
            observer.disconnect();
            box.style.removeProperty(VISIBLE_WIDTH);
        };
    }, [hasExpansion]);

    // The table element is drawn by `Table`, so the treegrid role is written on the element
    // itself, and taken off again when the tree goes. The role follows the data: it is written
    // while the table has rows to show, even with every group folded, and not round a skeleton or
    // the empty row. A tree with no name warns once in development, as `Dialog` does.
    const wroteRole = useRef(false);
    const warnedUnnamed = useRef(false);
    useLayoutEffect(() => {
        if (isTree) {
            const named = gridNames.some((value) => value !== undefined);
            if (!named && !warnedUnnamed.current && process.env.NODE_ENV !== 'production') {
                warnedUnnamed.current = true;
                console.warn(
                    'Warning: `DataTable` with `parentKey` draws a treegrid, which needs a name for ' +
                        'screen reader users.\n\nGive it an `aria-label` or an `aria-labelledby` attribute.',
                );
            }
        }
        const table = rootEl.current?.querySelector(
            ':scope > [data-slot="table-container"] > table',
        );
        if (!(table instanceof HTMLElement)) {
            return;
        }
        if (isTree && showsRows) {
            table.setAttribute('role', 'treegrid');
            wroteRole.current = true;
        } else if (wroteRole.current) {
            table.removeAttribute('role');
            wroteRole.current = false;
        }
    });

    const chosen = new Set(selectedKeys);

    function isChosen(row: T): boolean {
        return chosen.has(rowKey(row));
    }

    function isSelectable(row: T): boolean {
        return selectable === undefined || selectable(row);
    }

    // The keys the header box works on: the rows the body draws, not those under a folded group,
    // and only the rows `selectable` allows. With no row drawn (loading, empty, every column
    // hidden) there are none, and the header box is disabled.
    // A windowed table's rows are long, so its list is kept while its rows and rule stay the same.
    const windowedPageKeys = useMemo(
        () =>
            windowed && hasSelection && showsRows
                ? rows
                      .filter((row) => selectable === undefined || selectable(row))
                      .map((row) => rowKey(row))
                : null,
        [windowed, hasSelection, showsRows, rows, selectable, rowKey],
    );
    const pageKeys: SelectionKey[] =
        windowedPageKeys ??
        (!hasSelection || !showsRows
            ? []
            : sections
                  .filter((section) => section.key === null || !collapsed.has(section.key))
                  .flatMap((section) => section.rows)
                  .filter(isSelectable)
                  .map((row) => rowKey(row)));

    const head = headSelection(pageKeys, selectedKeys ?? []);

    function selectRow(row: T, on: boolean): void {
        const key = rowKey(row);
        const selected = selectedKeys ?? [];
        if (choosesRows) {
            if (shiftPress.current) {
                extendTo(stopKey ?? key, key);
            } else {
                toggleRowChoice(row);
            }
        } else if (windowed && shiftPress.current) {
            onSelectedKeysChange?.(
                withRangeSelected(selected, pageKeys, rangeAnchor.current, key, on),
            );
        } else {
            onSelectedKeysChange?.(withRowSelected(selected, key, on));
            if (windowed) {
                rangeAnchor.current = key;
            }
        }
        shiftPress.current = false;
    }

    // ROWS THAT CHOOSE (`selectOnPress`). The memory of the last choice, which the next range starts
    // from: the rows' and the boxes' are one.
    const range = useRef<TileRange | null>(null);
    function toggleRowChoice(row: T): void {
        if (!isSelectable(row)) {
            return;
        }
        const next = toggleTile(selectedKeys ?? [], rowKey(row));
        range.current = next.range;
        onSelectedKeysChange?.(next.selected);
    }
    /** The range from the last choice, else from `from`, to `to`: every drawn row between them. */
    function extendTo(from: SelectionKey, to: SelectionKey): void {
        const allowed = new Set(pageKeys);
        const next = extendTiles(selectedKeys ?? [], stopKeys, range.current, from, to, (key) =>
            allowed.has(key),
        );
        range.current = next.range;
        onSelectedKeysChange?.(next.selected);
    }
    function letSelectionGo(): void {
        range.current = null;
        onSelectedKeysChange?.([]);
    }

    // Clear selection leaves with the selection, so focus goes to the next stop first.
    function clearSelection(): void {
        focusFirstStop(rootEl.current);
        onSelectedKeysChange?.([]);
    }

    function selectPage(on: boolean): void {
        rangeAnchor.current = null;
        range.current = null;
        onSelectedKeysChange?.(withPageSelected(selectedKeys ?? [], pageKeys, on));
    }

    function cycleSort(key: string): void {
        const first = columns.find((column) => column.key === key)?.sortFirst;
        onSortChange?.(nextSort(sort, key, sortCycle, first));
    }

    // Reset restores the default-visible set; always-visible columns stay in it.
    function resetColumns(): void {
        setOwnChoices({});
        setOwnOrder([]);
        onVisibleKeysChange?.(defaultVisibleKeys(columns));
    }

    /** The row's destination, or `undefined` for a row that is not a link. */
    function linkOf(row: T): string | undefined {
        const href = rowHref?.(row);
        return href === undefined || href === '' ? undefined : href;
    }

    // The column that holds the row links: the one named, while it is drawn, else the first drawn.
    const linkColumnKey =
        rowHref === undefined
            ? null
            : ((visibleColumns.find((c) => c.key === rowLinkColumn) ?? visibleColumns[0])?.key ??
              null);

    function linkIn(row: T, column: DataTableColumn): string | undefined {
        return column.key === linkColumnKey ? linkOf(row) : undefined;
    }

    /**
     * A row's link through the link door: only an in-app path is routed, by `onNavigate` or the
     * door. An empty address was always drawn as an anchor with an empty `href`, and still is.
     */
    function rowLink(href: string | undefined): DrawnLink | null {
        if (href === undefined) return null;
        if (href === '') return { as: 'a', props: { href }, follow: () => false };
        return linkDoor(href, { onNavigate, pathOnly: true, addressOnly: true });
    }

    // A plain press on an in-app link is the consumer's to route; anything else is the browser's.
    function linkPress(link: DrawnLink | null) {
        return (event: MouseEvent<HTMLAnchorElement>): void => {
            link?.follow(event);
        };
    }

    // A row press that follows its link goes through the anchor itself, so the same path routes it.
    function followLink(rowEl: Element): void {
        rowEl.querySelector<HTMLElement>(ROW_LINK_SELECTOR)?.click();
    }

    /** The row's name from `rowLabel`, or `undefined` for none or an empty one. */
    function nameOf(row: T): string | undefined {
        const name = rowLabel?.(row);
        return name === undefined || name === '' ? undefined : name;
    }

    function selectName(row: T): string {
        const name = nameOf(row);
        return name === undefined
            ? labels.tableSelectRow
            : formatLabel(labels.tableSelectRowNamed, { row: name });
    }

    // A row's caret, a tree row's or a panel's: the open state in its words, with the row's name
    // when the table has one.
    function caretName(row: T, open: boolean): string {
        const name = nameOf(row);
        if (name === undefined) {
            return open ? labels.tableCollapseRow : labels.tableExpandRow;
        }
        return formatLabel(open ? labels.tableCollapseRowNamed : labels.tableExpandRowNamed, {
            row: name,
        });
    }

    // A group header's caret: the folded state in its words, with the group's name when the
    // caller gives one.
    function groupCaretName(key: string | number, inGroup: T[], folded: boolean): string {
        const name = groupLabel?.(key, inGroup);
        if (name === undefined || name === '') {
            return folded ? labels.tableExpandGroup : labels.tableCollapseGroup;
        }
        return formatLabel(folded ? labels.tableExpandGroupNamed : labels.tableCollapseGroupNamed, {
            group: name,
        });
    }

    function menuName(row: T): string | undefined {
        const name = nameOf(row);
        return name === undefined
            ? undefined
            : formatLabel(labels.tableRowActionsNamed, { row: name });
    }

    // THE ROW MENU. The table holds the one open row menu; the registry closes any other.
    const [rowMenu, setRowMenu] = useState<RowMenuState | null>(null);
    // Said from the handlers, before the state that draws the menu and moves the focus into it.
    const [menuReport] = useState(() => createRowMenuReport<T>());
    function sayRowMenu(row: T, open: boolean): void {
        onRowMenuOpenChange?.(row, open);
    }

    function menuActions(row: T): RowMenuAction[] {
        return rowActions?.(row) ?? [];
    }

    function isMenuOf(row: T): boolean {
        return rowMenu !== null && rowMenu.key === rowKey(row);
    }

    function openRowMenu(row: T, point: RowMenuPoint | null, rowEl: HTMLElement): void {
        menuReport.opened(rowKey(row), row, sayRowMenu);
        setRowMenu({ key: rowKey(row), point, row: rowEl, open: true });
        holdRefused(row, rowEl);
    }

    // The kebab's own toggles; an open from the kebab has no point and no row to go back to.
    function onMenuOpen(row: T, next: boolean): void {
        const key = rowKey(row);
        if (next) menuReport.opened(key, row, sayRowMenu);
        else menuReport.closed(key, sayRowMenu);
        setRowMenu((prev) =>
            next
                ? { key, point: null, row: null, open: true }
                : prev !== null && prev.key === key
                  ? { ...prev, open: false }
                  : prev,
        );
    }

    function onMenuPoint(row: T, point: RowMenuPoint | null): void {
        const key = rowKey(row);
        setRowMenu((prev) => (prev !== null && prev.key === key ? { ...prev, point } : prev));
    }

    // A menu whose row is no longer drawn with one (it left the rows, its group was folded, its
    // actions are gone) has gone with it: it is closed here, or it would open again by itself when
    // the row comes back.
    useLayoutEffect(() => {
        if (rowMenu?.open !== true) return;
        const row = rows.find((each) => rowKey(each) === rowMenu.key);
        const drawn = rootEl.current?.querySelector('[data-menu-open]') != null;
        if (row !== undefined && drawn && menuActions(row).length > 0) return;
        menuReport.closed(rowMenu.key, sayRowMenu);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- only the commit shows that the row is not drawn
        setRowMenu(null);
    });

    /**
     * The body rows with a menu, each registered as a target of the second right-click
     * (`registerMenuTarget`): with any row menu open, a right-click on one of them opens its menu
     * at the point in one gesture. Each row registers itself from its own ref, which is one
     * callback per row key for the life of the table, so a commit that leaves a row in place
     * registers nothing; a row that leaves, or whose menu empties, is taken back out by its ref's
     * cleanup. The row a right-click opens is looked up when it is opened, from the latest rows.
     */
    const [rowTargets] = useState(() => new RowTargets<T>());
    const menuOptions = { rowLink: rowLinkMenu ? ROW_LINK_SELECTOR : undefined };
    useLayoutEffect(() => {
        rowTargets.update(rows, rowKey, rowActions, openRowMenu, menuOptions.rowLink);
    });

    function menuReturn(row: T): (() => HTMLElement | null) | undefined {
        const held = isMenuOf(row) ? (rowMenu?.row ?? null) : null;
        return isStop(row) && held !== null
            ? () => (held.isConnected && held.hasAttribute('tabindex') ? held : null)
            : undefined;
    }

    // A right-click on the body row opens its menu at the pointer, except where the browser's own
    // menu belongs (`opensRowMenu`), or on a node a cell portals out of the row, which React
    // bubbles through the row although it is not inside it. One whose point lies outside the row
    // was raised from the keyboard, at a point of the platform's choosing, and opens under the
    // kebab (`rowMenuPoint`).
    // A row with no menu of its own hands the right-click to the caller (`onRowContextmenu`) by the
    // same rule, preventing nothing.
    function onRowMenuGesture(event: MouseEvent<HTMLElement>, row: T): void {
        const element = event.currentTarget;
        const own = menuActions(row).length > 0;
        if (
            (!own && onRowContextmenu === undefined) ||
            !(event.target instanceof Node) ||
            !element.contains(event.target) ||
            !opensRowMenu(event.nativeEvent, element, menuOptions)
        ) {
            return;
        }
        if (!own) {
            handRowMenu(row, element, event.nativeEvent);
            return;
        }
        event.preventDefault();
        openRowMenu(row, rowMenuPoint(event.nativeEvent, element), element);
    }

    // Hands a row's menu gesture to the caller: a row that is a stop takes focus first, unless
    // focus is already inside it, so a dialog the caller's menu opens returns focus to the row.
    function handRowMenu(
        row: T,
        element: HTMLElement,
        event: globalThis.MouseEvent | globalThis.KeyboardEvent,
    ): void {
        if (isStop(row) && !element.contains(element.ownerDocument.activeElement)) {
            element.focus();
        }
        onRowContextmenu?.(row, event);
    }

    // The press of a right-click is watched for as long as the table is drawn, so a row that hands
    // its right-click on reads a selection made before the press as `opensRowMenu` does for a row
    // menu (`watchMenuPresses`).
    useEffect(() => watchMenuPresses(rootEl.current?.ownerDocument ?? document), []);

    // ROWS FROM THE KEYBOARD (`rowActivatable` and trees only). The table keeps ONE tab stop: the
    // row that last held focus, or the first stop when that row is not a stop any more (it left
    // the data, sits in a folded group, or no longer opens). A row that is not a stop hands the
    // stop back for good, so it does not take it again if it comes back later.
    const [lastFocused, setLastFocused] = useState<{
        key: string | number;
        row: HTMLElement;
    } | null>(null);
    const lastFocusedKey = lastFocused?.key ?? null;
    // The last row `rowActivatable` refuses that took focus or opened its menu. It is no stop, so
    // it is not `lastFocused`, but focus can still sit in it (its kebab, a link, a control in a
    // cell) or in its menu, and that focus must not fall to the document when it leaves.
    const [heldRefused, setHeldRefused] = useState<{
        key: string | number;
        row: HTMLElement;
    } | null>(null);
    function holdRefused(row: T, element: HTMLElement): void {
        if (isStop(row)) {
            return;
        }
        const key = rowKey(row);
        setHeldRefused((prev) =>
            prev?.key === key && prev.row === element ? prev : { key, row: element },
        );
    }
    // A windowed table's lists are long, so they are kept between renders while the rows and the
    // rule for a stop stay the same. Its rows are drawn as given: no group, no tree.
    const windowedLists = useMemo(() => {
        if (!windowed) {
            return null;
        }
        const drawn = showsRows ? rows : [];
        return {
            drawn: drawn.map(rowKey),
            stops: drawn
                .filter((row) => choosesRows || isRowActivatable(rowActivatable, row))
                .map(rowKey),
            index: new Map<string, number>(drawn.map((row, i) => [String(rowKey(row)), i])),
        };
    }, [windowed, showsRows, rows, rowKey, rowActivatable, choosesRows]);
    const drawnRows: T[] = windowed
        ? []
        : showsRows
          ? sections
                .filter((section) => section.key === null || !collapsed.has(section.key))
                .flatMap((section) => section.rows)
          : [];
    // The drawn rows that are stops, in order, and every drawn row's key.
    const stopKeys: (string | number)[] =
        windowedLists?.stops ?? drawnRows.filter((row) => isStop(row)).map(rowKey);
    const drawnKeys: (string | number)[] = windowedLists?.drawn ?? drawnRows.map(rowKey);
    // If a drawn row held focus (the row itself, or an element inside it) when it left the drawn
    // rows, focus goes to the stop now at its position, or the last stop, so a keyboard user does
    // not lose their place to the document; with no stop left, focus is left alone. That holds for
    // a row `rowActivatable` refuses too, which is no stop itself. A menu opened from the leaving
    // row counts as the row holding focus: focus is then in the menu's panel, portalled out of the
    // row. A row that stays drawn but stops opening moves focus on only if focus is in the row
    // itself when the change is seen: with its menu open, nothing moves, and the menu gives focus
    // back to the kebab when it closes. If the kebab left with the change, focus goes to the stop
    // instead. A table that did not hold focus never takes it. The render
    // still sees the old DOM, so this is where the position is read, from the row element the
    // focus state holds; the layout effect below does the focusing once the rows are gone.
    const [pending, setPending] = useState<{
        tbody: WeakRef<Element>;
        index: number;
        toKey: SelectionKey | null;
        from: WeakRef<Element> | null;
        button: WeakRef<Element> | null;
    } | null>(null);
    // A windowed table's rows are not all drawn, so the row that leaves is noted here and its
    // position is read, once the change is committed, from the lists of the render before; the
    // stop now there is scrolled to, drawn and focused.
    const [leaveReveal, setLeaveReveal] = useState<{ key: string | number } | null>(null);
    if (lastFocused !== null && !stopKeys.includes(lastFocused.key)) {
        const { row } = lastFocused;
        const tbody = rowsBox(row);
        const gone = !drawnKeys.includes(lastFocused.key);
        const inside = row.contains(document.activeElement);
        // With the row's menu open and the row still drawn, the move only takes focus from the
        // document, where it lands when the menu's button left with the change. While that
        // button is there, the menu gives focus back to it.
        const button = inside || gone ? null : openMenuButton(row);
        if (windowed) {
            if (inside || (gone && hasOpenMenu(row))) {
                setLeaveReveal({ key: lastFocused.key });
            }
        } else if (tbody !== null && (inside || hasOpenMenu(row))) {
            setPending({
                tbody: new WeakRef(tbody),
                index: stopsBefore(tbody, row),
                toKey: isTree ? drawnAncestor(lastFocused.key, stopKeys) : null,
                from: inside ? new WeakRef(row) : null,
                button: button === null ? null : new WeakRef(button),
            });
        }
        // A row that is still drawn is now one `rowActivatable` refuses: it is held as such, so
        // focus in it or in its menu still moves on when it leaves later.
        if (!gone) {
            setHeldRefused({ key: lastFocused.key, row });
        }
        setLastFocused(null);
    }
    if (heldRefused !== null && !drawnKeys.includes(heldRefused.key)) {
        const { row } = heldRefused;
        const tbody = rowsBox(row);
        const held = row.contains(document.activeElement) || hasOpenMenu(row);
        if (windowed) {
            if (held) {
                setLeaveReveal({ key: heldRefused.key });
            }
        } else if (tbody !== null && held) {
            setPending({
                tbody: new WeakRef(tbody),
                index: stopsBefore(tbody, row),
                toKey: null,
                from: null,
                button: null,
            });
        }
        setHeldRefused(null);
    }
    useLayoutEffect(() => {
        const tbody = pending?.tbody.deref();
        if (pending !== null && tbody !== undefined) {
            settleFocus(
                tbody,
                pending.index,
                pending.toKey,
                pending.from?.deref() ?? null,
                pending.button?.deref() ?? null,
            );
        }
    }, [pending]);
    const stopKey = rowStopKey(stopKeys, lastFocusedKey, currentKey ?? null);

    // WINDOWED ROWS (`virtual`). The switch is read above, where focus that leaves is settled.
    // Every attribute, class, listener and observer below is written only while it holds, so a
    // table without it renders, listens and measures exactly as before.

    // What `virtual` cannot window: said once each, in development, while it is ignored for that.
    const warnedVirtual = useRef({ group: false, tree: false, panel: false });
    const virtualGroup = virtual && groupKey !== undefined;
    const virtualTree = virtual && isTree;
    const virtualPanel = virtual && hasExpansion;
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') {
            return;
        }
        const warned = warnedVirtual.current;
        if (virtualGroup && !warned.group) {
            warned.group = true;
            console.warn(
                'Warning: `DataTable` with `virtual` and `groupKey` draws every row: grouped rows are not windowed.\n\nDrop `virtual`, or the grouping.',
            );
        }
        if (virtualTree && !warned.tree) {
            warned.tree = true;
            console.warn(
                'Warning: `DataTable` with `virtual` and `parentKey` draws a tree, which is not windowed.\n\nGive it `treeFlat` to window its rows.',
            );
        }
        if (virtualPanel && !warned.panel) {
            warned.panel = true;
            console.warn(
                'Warning: `DataTable` with `virtual` and an `expanded` render prop draws every row: a panel row has a height of its own.\n\nDrop `virtual`, or the panels.',
            );
        }
    }, [virtualGroup, virtualTree, virtualPanel]);

    const sticky = windowed && flush;
    // A windowed head that is not flush sticks on the named surface.
    const surfaceSticky = windowed && !flush;
    // Whether the box is scrolled, set only when it flips.
    const [stuck, setStuck] = useState(false);
    // Back to top: drawn once the box is more than a box height down, and kept while it holds
    // focus, so a keyboard user is not dropped on the body.
    const [pillFar, setPillFar] = useState(false);
    const [pillFocused, setPillFocused] = useState(false);
    // Reserved rows (`reserveRows`): the window runs over `rowCount`, and its indices from
    // `rows.length` on are drawn as placeholder rows.
    const reserving = windowed && reserveRows && rowCount !== undefined && rowCount > rows.length;
    const windowCount = windowed && showsRows ? (reserving ? rowCount : rows.length) : 0;
    // The row count and the indexes are written only while rows are drawn: a loading or an empty
    // table is one with no rows to count.
    const countsRows = windowed && showsRows;
    // While placeholder rows stand for the page on its way, the loading row would sit far below
    // the view and the status line says it. With nothing reserved (no `rowCount`, or no more than
    // the rows given) the ordinary loading row is drawn.
    const loadingMoreDrawn = loadingMore && showsRows && !reserving;
    const reserveLoading = reserving && loadingMore && showsRows;

    // The hidden status line is drawn only for a table that has something to say: the loading
    // words at once under reserved rows, the count's words once the selection has rested.
    const statusDrawn = selectionCount || (windowed && reserveRows);
    const [restedCount, setRestedCount] = useState('');
    const statusText = reserveLoading ? loadingLabel : restedCount;
    // The count is said when the selection or its wording changes, never because a page landed
    // and moved the total: the key holds the count, the label and the language, and not the rows.
    const countKey = countShown
        ? [selectedKeys?.length, labels.tableSelectedCount, countLanguage].join('|')
        : '';
    const countSpoken = useRef({
        key: countKey,
        words: '',
        loading: reserveLoading,
        owed: false,
    });
    countSpoken.current.words = countShown ? countWords : '';
    countSpoken.current.loading = reserveLoading;
    useEffect(() => {
        const spoken = countSpoken.current;
        if (spoken.key === countKey) {
            return;
        }
        spoken.key = countKey;
        const timer = setTimeout(() => {
            // Said while the loading words held the line, so it is said once they leave.
            if (spoken.loading) {
                spoken.owed = true;
                return;
            }
            setRestedCount(spoken.words);
        }, SELECTION_REST_MS);
        return () => clearTimeout(timer);
    }, [countKey]);
    // When the loading words leave, the line says nothing again, unless a count was owed.
    const wasLoading = useRef(reserveLoading);
    useEffect(() => {
        if (wasLoading.current === reserveLoading) {
            return;
        }
        wasLoading.current = reserveLoading;
        if (reserveLoading) {
            return;
        }
        const spoken = countSpoken.current;
        setRestedCount(spoken.owed ? spoken.words : '');
        spoken.owed = false;
    }, [reserveLoading]);
    const rowCountValue = virtualRowCount({
        rows: rows.length,
        rowCount,
        loadingMore: loadingMoreDrawn,
        footer: hasContent(footer),
        totals: hasTotals,
    });

    // Each row's index in the data, for the rows the window keeps wherever they are, keyed on the
    // key as text, which is how a drawn row's attribute gives it back.
    const keyIndex = windowedLists?.index ?? EMPTY_INDEX;
    // A row a key is moving focus to, and the row that holds focus: both stay drawn.
    // A fresh object per request, so asking for the same row again focuses it again.
    const [pendingFocus, setPendingFocus] = useState<{ key: string | number } | null>(null);
    const [heldKey, setHeldKey] = useState<string | number | null>(null);
    const keep: number[] = [];
    if (windowed) {
        const menu = rowMenu?.open ? rowMenu.key : null;
        for (const key of [stopKey, menu, pendingFocus?.key ?? null, heldKey]) {
            const index = key === null ? undefined : keyIndex.get(String(key));
            if (index !== undefined && !keep.includes(index)) {
                keep.push(index);
            }
        }
        keep.sort((a, b) => a - b);
    }

    // The measured sizes the drawn window was computed from; `null` until measured. The live
    // sizes are a ref the handlers read, and the state moves only when the drawn rows would.
    const [geometry, setGeometry] = useState<WindowGeometry | null>(null);
    const sizes = useRef({
        rowHeight: 0,
        offset: 0,
        stickyHeight: 0,
        viewport: 0,
        scrollTop: 0,
        width: 0,
    });
    // Before anything is measured (the server, the first render, jsdom) the first rows are drawn
    // at the estimated height.
    const view: VirtualWindow | null = windowed
        ? geometry === null
            ? virtualWindow({
                  count: windowCount,
                  rowHeight: VIRTUAL_ESTIMATED_ROW_HEIGHT,
                  scrollTop: 0,
                  viewportHeight: VIRTUAL_INITIAL_ROWS * VIRTUAL_ESTIMATED_ROW_HEIGHT,
                  offset: 0,
                  overscan: 0,
                  keep,
              })
            : virtualWindow({
                  count: windowCount,
                  rowHeight: geometry.rowHeight,
                  scrollTop: geometry.scrollTop,
                  viewportHeight: geometry.viewport,
                  offset: geometry.offset,
                  keep,
              })
        : null;
    // What the handlers compare against: the run the last render drew.
    const drawnRun = useRef({ start: 0, end: 0, count: 0 });
    useLayoutEffect(() => {
        drawnRun.current =
            view === null
                ? { start: 0, end: 0, count: 0 }
                : { start: view.start, end: view.end, count: windowCount };
    });

    const measured = (): boolean => sizes.current.rowHeight > 0 && sizes.current.viewport > 0;
    // Whether a windowed table was asked to show the current row before its window was measured.
    const currentWaits = useRef(false);

    // Called from the scroll and the size handlers: a new geometry is set only when the rows in
    // view leave the drawn run, or the row height or offset moved.
    function refreshWindow(): void {
        if (!measured()) {
            return;
        }
        const now = sizes.current;
        const run = drawnRun.current;
        const inView = virtualWindow({
            count: run.count,
            rowHeight: now.rowHeight,
            scrollTop: now.scrollTop,
            viewportHeight: now.viewport,
            offset: now.offset,
            overscan: 0,
        });
        setGeometry((prev) => {
            const holds =
                prev !== null &&
                prev.rowHeight === now.rowHeight &&
                prev.offset === now.offset &&
                inView.start >= run.start &&
                inView.end <= run.end;
            return holds
                ? prev
                : {
                      rowHeight: now.rowHeight,
                      offset: now.offset,
                      viewport: now.viewport,
                      scrollTop: now.scrollTop,
                  };
        });
    }

    // `onEndReached` is read through the latest props, so a new function does not re-run anything.
    const latest = useRef({ onEndReached });
    useLayoutEffect(() => {
        latest.current = { onEndReached };
    });
    // Armed until it is called, and again when the rows change or the window leaves the end.
    const endArmed = useRef(true);
    const seenLength = useRef(rows.length);
    const viewEnd = view?.end ?? 0;
    useEffect(() => {
        if (seenLength.current !== rows.length) {
            seenLength.current = rows.length;
            endArmed.current = true;
        }
        if (!windowed) {
            return;
        }
        const now = sizes.current;
        const threshold = pageRows(
            now.viewport,
            now.stickyHeight,
            now.rowHeight || VIRTUAL_ESTIMATED_ROW_HEIGHT,
        );
        if (!reachesEnd(viewEnd, rows.length, threshold)) {
            endArmed.current = true;
        } else if (endArmed.current && rows.length > 0 && !loadingMore && !loading && !failed) {
            endArmed.current = false;
            latest.current.onEndReached?.();
        }
        // A load that ends is a moment to ask again: a list too short to scroll gets no scroll.
    }, [windowed, viewEnd, rows.length, geometry, loadingMore, loading, failed]);

    // FROZEN COLUMN WIDTHS. The automatic layout sizes columns from the rows that are drawn, so
    // they would reflow while scrolling: the widths the first measured window draws are held
    // instead (`table-fixed`), and measured again when the visible columns, the box's width or the
    // row height change. Freezing may itself change the row height (a cell that wrapped no longer
    // does), which is taken as it is rather than measured again, so one change asks for one freeze.
    const [frozen, setFrozen] = useState<Record<string, number> | null>(null);
    const justFroze = useRef(false);
    const headKeys = [
        ...(hasSelection ? ['select'] : []),
        ...visibleColumns.map((column) => column.key),
        ...(hasActions ? ['actions'] : []),
    ];
    const headKeysText = headKeys.join('\u0000');
    const [frozenFor, setFrozenFor] = useState(headKeysText);
    // Read only while windowed, so a table without `virtual` renders once per change, as before.
    if (windowed && frozenFor !== headKeysText) {
        setFrozenFor(headKeysText);
        justFroze.current = false;
        setFrozen(null);
    }

    /** A head's held width, or nothing. */
    function frozenStyle(key: string): { width: string } | undefined {
        const width = frozen?.[key];
        return width === undefined ? undefined : { width: `${width}px` };
    }
    /** A column as its head draws it: with its held width while the widths are held. */
    function frozenColumn(column: DataTableColumn): DataTableColumn {
        const width = frozen?.[column.key];
        return width === undefined ? column : { ...column, width: `${width}px` };
    }
    const holdingWidth = columnsHoldingWidth(visibleColumns);
    // A head's column, with its width held beside a column that takes all, and the floor merged first, so tailwind-merge lets a caller's own `min-w-*`
    // in `class` or `headClass` replace it.
    function headColumn(column: DataTableColumn): DataTableColumn {
        const held = frozenColumn(column);
        // Not while the widths are held: that layout is fixed and keeps every width.
        const shown =
            held === column && holdingWidth.has(column.key)
                ? { ...column, minWidth: column.width }
                : held;
        return wrapping.floors.has(column.key)
            ? { ...shown, class: cn(HEAD_WRAP_FLOOR, shown.class) }
            : shown;
    }

    // THE BOX'S MEASURES, read once mounted and on every resize of the box or the measured row.
    const boxRef = useRef<HTMLElement | null>(null);
    const measuredRow = useRef<Element | null>(null);
    // The measured row's own last height, and whether another row's height was taken since the last
    // scroll. Rows that differ would otherwise hand the height back and forth for ever: each
    // height draws another window, whose first row has another height.
    const ownRowHeight = useRef(0);
    const heightTaken = useRef(false);
    const sizeObserver = useRef<ResizeObserver | null>(null);
    const warnedUnbounded = useRef(false);

    function measureWindow(): void {
        const box = boxRef.current;
        if (box === null) {
            return;
        }
        const now = sizes.current;
        now.viewport = box.clientHeight;
        now.scrollTop = box.scrollTop;
        const first =
            box.querySelector('tbody > [data-body-row]') ??
            box.querySelector('tbody > [data-testid="data-table-row"]');
        const before = now.rowHeight;
        if (first instanceof HTMLElement) {
            const rect = first.getBoundingClientRect();
            const index = keyIndex.get(first.getAttribute('data-row-key') ?? '') ?? 0;
            if (rect.height > 0) {
                // The box's own top border is above its content, so it is not part of the offset.
                const top =
                    rect.top - box.getBoundingClientRect().top - box.clientTop + box.scrollTop;
                // The rows above this one are drawn at the height they were counted at.
                const offset = top - index * (before > 0 ? before : rect.height);
                if (before <= 0 || Math.abs(offset - now.offset) >= 0.5) now.offset = offset;
                const another = measuredRow.current !== null && first !== measuredRow.current;
                const grew = rect.height !== ownRowHeight.current;
                ownRowHeight.current = rect.height;
                if (before <= 0) {
                    now.rowHeight = rect.height;
                } else if (
                    Math.abs(rect.height - before) >= 1 &&
                    (another ? !heightTaken.current : grew)
                ) {
                    now.rowHeight = rect.height;
                    if (another) heightTaken.current = true;
                }
            }
            if (first !== measuredRow.current) {
                if (measuredRow.current !== null) {
                    sizeObserver.current?.unobserve(measuredRow.current);
                }
                sizeObserver.current?.observe(first);
                measuredRow.current = first;
            }
        }
        const thead = box.querySelector('thead');
        now.stickyHeight =
            thead === null
                ? 0
                : sticky || surfaceSticky
                  ? thead.getBoundingClientRect().height + STICKY_SURFACE_TOP
                  : 0;
        if (before > 0 && now.rowHeight !== before) {
            if (justFroze.current) {
                justFroze.current = false;
            } else {
                setFrozen(null);
            }
        }
        if (
            measured() &&
            !warnedUnbounded.current &&
            process.env.NODE_ENV !== 'production' &&
            box.scrollHeight <= box.clientHeight &&
            rows.length * now.rowHeight > window.innerHeight
        ) {
            warnedUnbounded.current = true;
            console.warn(
                'Warning: `DataTable` with `virtual` needs a bounded height.\n\nLeave `virtualHeight` to the table, or bound its box.',
            );
        }
        if (currentWaits.current && measured()) {
            showCurrentRef.current();
        }
    }

    // The handlers the listeners call are the latest render's.
    const handlers = useRef({
        measureWindow,
        refreshWindow,
        afterWindowRender,
        revealAfterLeave,
        backToTop,
    });
    useLayoutEffect(() => {
        handlers.current = {
            measureWindow,
            refreshWindow,
            afterWindowRender,
            revealAfterLeave,
            backToTop,
        };
    });

    // The scroll listener and the observers, attached while windowed; StrictMode leaves one of each.
    useLayoutEffect(() => {
        const box = windowed
            ? rootEl.current?.querySelector(':scope > [data-slot="table-container"]')
            : null;
        if (!(box instanceof HTMLElement)) {
            return;
        }
        boxRef.current = box;
        const onScroll = (): void => {
            sizes.current.scrollTop = box.scrollTop;
            sizes.current.viewport = box.clientHeight;
            heightTaken.current = false;
            setStuck(box.scrollTop > 0);
            setPillFar(handlers.current.backToTop && box.scrollTop > box.clientHeight);
            handlers.current.refreshWindow();
        };
        const onSizes = (): void => {
            handlers.current.measureWindow();
            if (box.clientWidth !== sizes.current.width) {
                sizes.current.width = box.clientWidth;
                justFroze.current = false;
                setFrozen(null);
            }
            handlers.current.refreshWindow();
        };
        box.addEventListener('scroll', onScroll, { passive: true });
        if (typeof ResizeObserver !== 'undefined') {
            sizeObserver.current = new ResizeObserver(onSizes);
            sizeObserver.current.observe(box);
        }
        sizes.current.width = box.clientWidth;
        handlers.current.measureWindow();
        // A box can mount already scrolled: the head's lift and the pill read it at once.
        setStuck(box.scrollTop > 0);
        setPillFar(handlers.current.backToTop && box.scrollTop > box.clientHeight);
        handlers.current.refreshWindow();
        return () => {
            box.removeEventListener('scroll', onScroll);
            sizeObserver.current?.disconnect();
            sizeObserver.current = null;
            boxRef.current = null;
            measuredRow.current = null;
            setFrozen(null);
            setStuck(false);
            setPillFar(false);
        };
    }, [windowed]);

    // `backToTop` turned on (or off) while the box is scrolled shows (or hides) the pill at once.
    useLayoutEffect(() => {
        const box = boxRef.current;
        if (box !== null) {
            setPillFar(backToTop && box.scrollTop > box.clientHeight);
        }
    }, [backToTop]);

    // After every render that drew rows: measure again when the measured row left or the widths
    // were just held, and hold the widths once there is a window to read them from.
    function afterWindowRender(): void {
        const box = boxRef.current;
        if (!windowed || box === null) {
            return;
        }
        const row = measuredRow.current;
        if (row === null || !row.isConnected || justFroze.current) {
            measureWindow();
            justFroze.current = false;
            refreshWindow();
        }
        if (frozen !== null || !measured()) {
            return;
        }
        const cells = Array.from(box.querySelectorAll('thead > tr:first-child > th'));
        const widths = cells.map((cell) => cell.getBoundingClientRect().width);
        if (widths.length === headKeys.length && frozenWidthsReady(widths)) {
            justFroze.current = true;
            setFrozen(Object.fromEntries(headKeys.map((key, i) => [key, widths[i]!])));
        }
    }
    // Declared after the effect that keeps `handlers` current, so it calls this render's.
    useLayoutEffect(() => {
        handlers.current.afterWindowRender();
    });

    // KEYS INTO ROWS THAT ARE NOT DRAWN. A windowed row moves by its position among the stops,
    // not among the rows drawn beside it; the target is scrolled clear of the sticky header,
    // drawn, and focused once it is in the document.
    // BACK TO TOP (`backToTop`): a press scrolls the box to the top and moves focus to the first
    // stop, else to `focusFirstStop`'s.
    function backToTopPress(): void {
        const box = boxRef.current;
        if (box !== null) {
            box.scrollTop = 0;
            sizes.current.scrollTop = 0;
        }
        setPillFar(false);
        const first = stopKeys[0];
        if (first !== undefined) {
            revealRow(first);
            return;
        }
        refreshWindow();
        focusFirstStop(rootEl.current);
    }

    function revealRow(key: string | number): void {
        setPendingFocus({ key });
        const index = keyIndex.get(String(key));
        const box = boxRef.current;
        const now = sizes.current;
        if (box !== null && index !== undefined && measured()) {
            const top = scrollTopFor({
                index,
                rowHeight: now.rowHeight,
                scrollTop: now.scrollTop,
                viewportHeight: now.viewport,
                offset: now.offset,
                stickyHeight: now.stickyHeight,
            });
            if (top !== now.scrollTop) {
                box.scrollTop = top;
                now.scrollTop = top;
            }
        }
        refreshWindow();
    }
    // A row that holds the focus, brought into view before its menu opens from a key: it may have been
    // scrolled away since. A windowed table scrolls its box first, clear of the sticky head.
    function showRow(row: T, element: HTMLElement): void {
        const index = keyIndex.get(String(rowKey(row)));
        const box = boxRef.current;
        const now = sizes.current;
        if (windowed && box !== null && index !== undefined && measured()) {
            const top = scrollTopFor({
                index,
                rowHeight: now.rowHeight,
                scrollTop: now.scrollTop,
                viewportHeight: now.viewport,
                offset: now.offset,
                stickyHeight: now.stickyHeight,
            });
            if (top !== now.scrollTop) {
                box.scrollTop = top;
                now.scrollTop = top;
                refreshWindow();
            }
        }
        element.scrollIntoView?.({ block: 'nearest' });
    }
    // THE CURRENT ROW INTO VIEW. On mount and when `currentKey` changes, never on a sort, a filter
    // or a layout change. A windowed table scrolls its box to the row's place first, clear of the
    // sticky head, so the row is drawn; any other brings the drawn row into view by the nearest
    // way. Focus is never moved, and a key that matches no drawn row, by type too, scrolls nothing.
    function showCurrent(): void {
        currentWaits.current = false;
        if (currentKey === undefined || currentKey === null) {
            return;
        }
        if (windowed) {
            // Looked up by text, and held to the comparison that marks a row: a key of another
            // type marks none, so it scrolls to none.
            const found = keyIndex.get(String(currentKey));
            const index = found !== undefined && isCurrent(rows[found]!) ? found : undefined;
            const box = boxRef.current;
            const now = sizes.current;
            // Asked before the window is measured (on mount, as a rule), it waits for the measurement.
            currentWaits.current = index !== undefined && !measured();
            if (box !== null && index !== undefined && measured()) {
                const top = scrollTopFor({
                    index,
                    rowHeight: now.rowHeight,
                    scrollTop: now.scrollTop,
                    viewportHeight: now.viewport,
                    offset: now.offset,
                    stickyHeight: now.stickyHeight,
                });
                if (top !== now.scrollTop) {
                    box.scrollTop = top;
                    now.scrollTop = top;
                }
                refreshWindow();
            }
            return;
        }
        // The rows of this table only: a table nested in a panel may have a current row of its own.
        const root = rootEl.current;
        const target = Array.from(
            root?.querySelectorAll('[data-testid="data-table-row"][aria-current="true"]') ?? [],
        ).find((el) => el.closest(ROWS_BOX)?.parentElement === root);
        if (target instanceof HTMLElement && typeof target.scrollIntoView === 'function') {
            target.scrollIntoView({ block: 'nearest' });
        }
    }
    const showCurrentRef = useRef(showCurrent);
    useLayoutEffect(() => {
        showCurrentRef.current = showCurrent;
    });
    useEffect(() => {
        showCurrentRef.current();
    }, [currentKey]);
    // The lists of the last committed render, for the position a row that leaves held in them.
    const committedLists = useRef(windowedLists);
    function revealAfterLeave(key: string | number): void {
        const before = committedLists.current;
        const target = refocusKeyAfterLeave(
            before?.stops ?? [],
            before?.drawn ?? [],
            key,
            stopKeys,
        );
        if (target !== undefined) {
            revealRow(target);
        }
    }
    // A stop that takes the place of a focused row that left the data. This runs before the lists
    // below are noted, so it reads the render before.
    useLayoutEffect(() => {
        if (leaveReveal !== null) {
            handlers.current.revealAfterLeave(leaveReveal.key);
        }
    }, [leaveReveal]);
    useLayoutEffect(() => {
        committedLists.current = windowedLists;
    }, [windowedLists]);
    useLayoutEffect(() => {
        if (pendingFocus === null) {
            return;
        }
        const target = Array.from(
            rootEl.current?.querySelectorAll('tbody > [data-body-row]') ?? [],
        ).find((el) => el.getAttribute('data-row-key') === String(pendingFocus.key));
        // The row's focus handler clears the request once the row has it, and its blur handler
        // once focus leaves it.
        if (target instanceof HTMLElement) {
            target.focus();
        }
    }, [pendingFocus]);

    /** How many rows PageUp and PageDown move by. */
    function windowedPage(): number {
        const now = sizes.current;
        return pageRows(
            now.viewport,
            now.stickyHeight,
            now.rowHeight || VIRTUAL_ESTIMATED_ROW_HEIGHT,
        );
    }
    /** Moves the focus to the stop with this key, from a row of the same table. */
    function focusStop(from: HTMLElement, key: string | number): void {
        if (windowed) {
            revealRow(key);
            return;
        }
        bodyRowsOf(rowsBox(from) ?? from)
            .find((el) => el.getAttribute('data-row-key') === String(key))
            ?.focus();
    }

    function onWindowedRowKeyDown(event: KeyboardEvent<HTMLElement>, row: T): void {
        const element = event.currentTarget;
        const action = rowKeyAction(
            event,
            stopKeys.indexOf(rowKey(row)),
            stopKeys.length,
            windowedPage(),
        );
        if (action === null || (action.type === 'activate' && !activates(row))) {
            return;
        }
        event.preventDefault();
        if (action.type === 'activate') {
            if (linkOf(row) !== undefined) {
                followLink(element);
            } else {
                onRowActivate?.(row);
            }
            return;
        }
        // A key at an end stays where it is: the row already has focus and is drawn.
        const target = stopKeys[action.index];
        if (target !== undefined && target !== rowKey(row)) {
            revealRow(target);
        }
    }

    // SELECTION ACROSS ROWS THAT ARE NOT DRAWN. The anchor is the last row box pressed without
    // Shift; a press records whether Shift was held before the box answers it.
    const rangeAnchor = useRef<SelectionKey | null>(null);
    const shiftPress = useRef(false);

    // The listeners of a box's cell: whether Shift was held, and no text selected by it. None where
    // the boxes know no range.
    const boxCellListeners =
        windowed || choosesRows
            ? {
                  // A press on a card's label presses its box a second time, perhaps with no Shift
                  // of its own, so the click only ever adds to what the pointer going down said.
                  onClickCapture: (event: MouseEvent<HTMLElement>) => {
                      shiftPress.current ||= event.shiftKey;
                  },
                  onKeyDownCapture: () => {
                      shiftPress.current = false;
                  },
                  onMouseDown: (event: MouseEvent<HTMLElement>) => {
                      shiftPress.current = event.shiftKey;
                      if (event.shiftKey) {
                          event.preventDefault();
                      }
                  },
              }
            : {};

    function isSelectAllKey(event: KeyboardEvent<HTMLElement>): boolean {
        return (
            (event.key === 'a' || event.key === 'A') &&
            (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            !event.shiftKey &&
            hasSelection
        );
    }

    function selectEveryRow(event: KeyboardEvent<HTMLElement>): void {
        event.preventDefault();
        rangeAnchor.current = null;
        range.current = null;
        const selected = selectedKeys ?? [];
        const next = withPageSelected(selected, pageKeys, true);
        if (next.length !== selected.length) {
            onSelectedKeysChange?.(next);
        }
    }

    function onWindowedRowFocus(row: T): void {
        const key = rowKey(row);
        setHeldKey(key);
        setPendingFocus((pending) => (pending?.key === key ? null : pending));
    }

    // Focus that moves into the row's own menu, which is portalled out of the row, still holds it:
    // the menu gives focus back to its kebab when it closes, and a scroll closes it.
    function onWindowedRowBlur(
        row: HTMLElement,
        to: EventTarget | null,
        key: string | number,
    ): void {
        const kept =
            to instanceof Element &&
            (row.contains(to) || to.closest('[data-slot="menu-content"]') !== null);
        if (!kept) {
            setHeldKey(null);
            setPendingFocus((pending) => (pending?.key === key ? null : pending));
        }
    }

    // The windowed body: rows (each with its actions, asked once per row per render), the
    // window's gaps, and the loading row after the last drawn section's rows.
    let lastDrawnSection = -1;
    sections.forEach((section, at) => {
        if (section.key === null || !collapsed.has(section.key)) {
            lastDrawnSection = at;
        }
    });
    function entriesOf(
        section: { key: string | number | null; rows: T[] },
        at: number,
    ): BodyEntry<T>[] {
        const out: BodyEntry<T>[] = [];
        if (view !== null) {
            let gaps = 0;
            for (const segment of view.segments) {
                if (segment.type === 'gap') {
                    out.push({ kind: 'gap', id: `gap-${gaps++}`, height: segment.height });
                    continue;
                }
                for (let i = segment.start; i < segment.end; i++) {
                    if (i >= rows.length) {
                        // Exactly the height the window counts each index at, as a gap is: a
                        // placeholder's own content (one text line) is shorter than a loaded row
                        // that holds a box or a kebab, and the scroll height would shrink under it.
                        out.push({
                            kind: 'placeholder',
                            index: i,
                            height:
                                geometry === null
                                    ? VIRTUAL_ESTIMATED_ROW_HEIGHT
                                    : geometry.rowHeight,
                        });
                        continue;
                    }
                    const row = rows[i]!;
                    out.push({ kind: 'row', row, items: menuActions(row), index: i });
                }
            }
        } else {
            for (const row of section.rows) {
                out.push({ kind: 'row', row, items: menuActions(row), index: -1 });
            }
        }
        if (loadingMoreDrawn && at === lastDrawnSection) {
            out.push({ kind: 'loading' });
        }
        return out;
    }

    // The arrows walk the body rows the table has drawn, which are the `data-body-row` children
    // of the row's own `tbody`: a group heading, a panel and a progress row are other kinds of
    // row and are not among them, and a row of a folded group is not in the document.
    function onRowKeyDown(event: KeyboardEvent<HTMLElement>, row: T): void {
        const element = event.currentTarget;
        // Ctrl+A or Cmd+A on a windowed row, or on its box, picks every row; in a field it is
        // the field's.
        if (
            (windowed || choosesRows) &&
            isSelectAllKey(event) &&
            event.target instanceof Element &&
            (event.target === element || event.target.closest('[data-selection-cell]') !== null)
        ) {
            selectEveryRow(event);
            return;
        }
        if (!isStop(row)) {
            return;
        }
        // The ContextMenu key and Shift+F10 on the row itself open its menu under the kebab, and
        // hold the `contextmenu` the platform may still raise for the same press, on keydown or
        // keyup.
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
        if (menuKey && event.target === element && onRowContextmenu !== undefined) {
            handRowMenu(row, element, event.nativeEvent);
            if (event.nativeEvent.defaultPrevented) {
                holdKeyContextmenu(element.ownerDocument);
            }
            return;
        }
        if (choosesRows) {
            const at = stopKeys.indexOf(rowKey(row));
            const chose = rowSelectKey(
                event,
                at,
                stopKeys.length,
                windowed ? windowedPage() : undefined,
            );
            if (chose !== null) {
                event.preventDefault();
                if (chose.type === 'range') {
                    const to = stopKeys[chose.index]!;
                    extendTo(rowKey(row), to);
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
                range.current = null;
            }
        }
        if (windowed) {
            onWindowedRowKeyDown(event, row);
            return;
        }
        const siblings = bodyRowsOf(rowsBox(element) ?? element);
        const info = treeOf(row);
        const plainKey =
            event.target === element &&
            !event.altKey &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey;
        const treeAction =
            info !== undefined && plainKey
                ? treeKeyAction(event.key, info, readingDir(element))
                : null;
        // A held key may move from row to row; it never opens or closes, so holding ArrowRight
        // does not open a whole branch one level per repeat.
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
                siblings
                    .find((el) => el.getAttribute('data-row-key') === String(info.parent))
                    ?.focus();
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
                onRowActivate?.(row);
            }
        } else {
            siblings[action.index]?.focus();
        }
    }

    // A row or a card that takes focus becomes the stop, or is held as a refused row. The element
    // is read by the caller before this runs: the updater may run in the render, after React has
    // cleared `currentTarget`.
    function onRowFocus(element: HTMLElement, row: T): void {
        if (!isStop(row)) {
            holdRefused(row, element);
            return;
        }
        setLastFocused((prev) =>
            prev?.key === rowKey(row) && prev.row === element
                ? prev
                : {
                      key: rowKey(row),
                      row: element,
                  },
        );
    }

    // Shift with a press would select the text between two rows, and would move the focus before the
    // range knows where it starts.
    function onRowMouseDown(event: MouseEvent<HTMLElement>): void {
        if (
            choosesRows &&
            event.shiftKey &&
            rowSelectPress(event.nativeEvent, event.currentTarget) !== null
        ) {
            event.preventDefault();
        }
    }

    // A click on a row's data cells opens the record. Genuine controls (links, the kebab
    // button + its menu items, form fields) and the trailing actions cell keep their own
    // click, so only a click on the plain cells activates the row.
    function onRowClick(event: MouseEvent<HTMLElement>, row: T): void {
        const choice = choosesRows ? rowSelectPress(event.nativeEvent, event.currentTarget) : null;
        if (choice !== null) {
            // The row's link opens no window for a press that chose.
            event.preventDefault();
            if (choice === 'range') {
                extendTo(stopKey ?? rowKey(row), rowKey(row));
            } else {
                toggleRowChoice(row);
            }
            event.currentTarget.focus({ preventScroll: true });
            return;
        }
        if (!activates(row) || !isRowActivationTarget(event.nativeEvent, event.currentTarget)) {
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
            if (plain) {
                followLink(event.currentTarget);
            }
            return;
        }
        onRowActivate?.(row);
    }

    // What a card draws of the drawn columns: its title, its status and its fields. A column with
    // no label is drawn under the fields, with no term to name it by.
    const parts = cardParts(visibleColumns, {
        titleColumn: cardTitleColumn,
        statusColumn: cardStatusColumn,
        linkColumn: rowLinkColumn,
    });
    const namedFields = parts.fields.filter((c) => c.label !== '');
    const bareFields = parts.fields.filter((c) => c.label === '');

    /** What a card draws for a column's value: the `cells` render function, told the layout. */
    function cardCell(row: T, column: DataTableColumn): ReactNode {
        return cells?.[column.key]?.({ row, layout: 'card' });
    }

    /** The path a flat tree's card draws before its title, or `''`. */
    function cardPath(row: T): string {
        const path = flatPath(row);
        return path === '' ? '' : `${path} / `;
    }

    // The sort control's entries, its words and its name.
    const sortList = sortEntries(visibleColumns);
    const sortColumn = sortEntryLabel(sort, sortList, columns);
    /** The words for a sort direction: the column's own (`sortLabels`), else the contract's. */
    function sortWords(column: string, direction: 'asc' | 'desc'): string {
        return (
            sortDirectionLabel(column, direction, columns) ??
            (direction === 'asc' ? labels.tableSortAscending : labels.tableSortDescending)
        );
    }
    const sortWord =
        sortColumn === null || sort === null
            ? null
            : {
                  column: sortColumn,
                  direction: sortWords(sort.column, sort.direction),
              };
    const sortName = sortWord === null ? undefined : formatLabel(labels.tableSortNamed, sortWord);
    function sortActive(column: string, direction: 'asc' | 'desc'): boolean {
        return sort?.column === column && sort.direction === direction;
    }
    const drawsSort = cardsOn && sortList.length > 0;

    // A press inside a card's panel belongs to the panel, as a press in a table's panel row does.
    function onCardClick(event: MouseEvent<HTMLElement>, row: T): void {
        if (
            event.target instanceof Element &&
            event.target.closest('[data-slot="data-table-panel"]')
        ) {
            return;
        }
        onRowClick(event, row);
    }

    // A right-click on a card opens its menu at the pointer from a mouse only: a touch's long press
    // raises the same event in some browsers, and stays the browser's (text selection).
    function onCardContextMenu(event: MouseEvent<HTMLElement>, row: T): void {
        const pointer = (event.nativeEvent as PointerEvent).pointerType;
        if (pointer === 'touch' || pointer === 'pen') {
            return;
        }
        if (
            event.target instanceof Element &&
            event.target.closest('[data-slot="data-table-panel"]')
        ) {
            return;
        }
        onRowMenuGesture(event, row);
    }

    // FOCUS ACROSS THE SWAP. A row or a card, or a control in it, that holds focus when the layout
    // changes hands it to the same place in the same row in the other layout (`focusSwapSpot`).
    // The render still sees the old layout, so this is where the spot is read; the layout effect
    // focuses once it is gone.
    const [drawnCards, setDrawnCards] = useState(cardsOn);
    const [swapFocus, setSwapFocus] = useState<SwapSpot | null>(null);
    if (drawnCards !== cardsOn) {
        setDrawnCards(cardsOn);
        setSwapFocus(swapSpotOf(rootEl.current));
    }
    useLayoutEffect(() => {
        if (swapFocus !== null) {
            focusSwapSpot(rootEl.current, swapFocus);
        }
    }, [swapFocus]);

    // THE CARD. It is the row with every state the row has: the stop, the washes, the press, the
    // menu, the keys and the panel, on an `li`. A tree's card is a `div` and a `row` of a `treegrid`
    // instead, with everything it draws in one `gridcell`: a list item says no level, no position
    // and no state, and a `treeitem` may not hold the box, the link and the kebab a card holds.
    /** How many steps a tree's card stands in, at most `CARD_STEPS` and the table's own limit. */
    function cardSteps(info: TreeRow<T>): number {
        return Math.min(info.level - 1, treeLimit, CARD_STEPS);
    }

    /** The path a tree's card prints above its title once it is deeper than its indent, or `''`. */
    function deepPath(row: T, info: TreeRow<T>): string {
        return info.level - 1 > cardSteps(info) ? (rowPath?.(row).join(' / ') ?? '') : '';
    }

    // The caret that folds a card's children, or its empty place on a card without any, so titles
    // of one level line up. It is the table tree's caret: no tab stop, and a press keeps the focus
    // on its card.
    function cardTreeCaret(row: T, info: TreeRow<T>): ReactNode {
        if (!info.hasChildren) {
            return (
                <span
                    data-slot="data-table-card-leaf"
                    aria-hidden="true"
                    className="size-5 shrink-0"
                />
            );
        }
        return (
            <span data-slot="data-table-card-caret" className="inline-flex shrink-0">
                <ExpandCaret
                    expanded={info.open}
                    focusable={false}
                    aria-label={caretName(row, info.open)}
                    icon={expandIcon}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => onTreeCaret(event, info)}
                />
            </span>
        );
    }

    function cardTitle(row: T, column: DataTableColumn): ReactNode {
        const path = cardPath(row);
        const run = (
            <>
                {path === '' ? null : (
                    <span
                        data-slot="data-table-tree-path"
                        className={cn(TREE_PATH, isChosen(row) && 'text-foreground')}
                    >
                        <BreakText text={path} />
                    </span>
                )}
                {cardCell(row, column)}
            </>
        );
        const href = linkOf(row);
        const link = rowLink(href);
        const RowLink: ElementType = link?.as ?? 'a';
        return (
            <span
                data-slot="data-table-card-title"
                className={cn(CARD_TITLE, column.class, column.cellClass)}
            >
                {href !== undefined ? (
                    <RowLink
                        {...link?.props}
                        data-slot="data-table-row-link"
                        aria-label={rowLinkLabel?.(row)}
                        className={ROW_LINK}
                        onClick={linkPress(link)}
                    >
                        {run}
                    </RowLink>
                ) : (
                    run
                )}
            </span>
        );
    }

    function cardHead(row: T, items: RowMenuAction[]): ReactNode {
        const { title, status } = parts;
        const info = treeOf(row);
        return (
            <div data-slot="data-table-card-head" className={CARD_HEAD}>
                {info !== undefined ? cardTreeCaret(row, info) : null}
                {hasExpansion ? (
                    <span data-slot="data-table-card-caret" className="inline-flex shrink-0">
                        <ExpandCaret
                            data-testid={`data-table-expand-${rowKey(row)}`}
                            expanded={isExpanded(row)}
                            aria-controls={isExpanded(row) ? panelId(row) : undefined}
                            aria-label={caretName(row, isExpanded(row))}
                            icon={expandIcon}
                            onClick={() => toggleRow(row)}
                        />
                    </span>
                ) : null}
                {hasSelection ? (
                    <label
                        data-slot="data-table-card-select"
                        data-selection-cell=""
                        className={CARD_SELECT}
                        {...boxCellListeners}
                    >
                        <Checkbox
                            data-testid={`data-table-select-${rowKey(row)}`}
                            aria-label={selectName(row)}
                            value={isChosen(row)}
                            disabled={!isSelectable(row)}
                            onValueChange={(on) => selectRow(row, on)}
                        />
                    </label>
                ) : null}
                {title !== null ? cardTitle(row, title) : null}
                {status !== null ? (
                    <span
                        data-slot="data-table-card-status"
                        className={cn(CARD_STATUS, status.class, status.cellClass)}
                    >
                        {cardCell(row, status)}
                    </span>
                ) : null}
                {hasActions ? (
                    <span
                        data-actions-cell=""
                        className={cn(CARD_ACTIONS, wrapping.actions && CARD_ACTIONS_WRAP)}
                    >
                        {actions?.({ row })}
                        {items.length > 0 ? (
                            <span ref={menuCellRef} data-slot="row-actions" className="inline-flex">
                                <RowActionsMenu
                                    actions={items}
                                    kebabTestid={`data-table-row-menu-${rowKey(row)}`}
                                    menuLabel={menuName(row)}
                                    open={isMenuOf(row) && rowMenu!.open}
                                    onOpenChange={(next) => onMenuOpen(row, next)}
                                    point={isMenuOf(row) ? rowMenu!.point : null}
                                    onPointChange={(next) => onMenuPoint(row, next)}
                                    returnFocus={menuReturn(row)}
                                    onNavigate={onNavigate}
                                />
                            </span>
                        ) : null}
                    </span>
                ) : null}
            </div>
        );
    }

    function cardFields(row: T): ReactNode {
        return (
            <>
                {namedFields.length > 0 ? (
                    <dl data-slot="data-table-card-fields" className={CARD_FIELDS}>
                        {namedFields.map((column) => {
                            const value = cardCell(row, column);
                            return (
                                <div key={column.key} className={CARD_FIELD}>
                                    <dt className={CARD_FIELD_LABEL}>
                                        {column.label}
                                        {column.hint ? (
                                            <span
                                                data-slot="data-table-card-hint"
                                                className={CARD_FIELD_HINT}
                                            >
                                                {column.hint}
                                            </span>
                                        ) : null}
                                    </dt>
                                    <dd
                                        className={cn(
                                            CARD_FIELD_VALUE,
                                            column.class,
                                            column.cellClass,
                                        )}
                                    >
                                        {hasContent(value) ? (
                                            value
                                        ) : (
                                            <span
                                                data-slot="description-empty"
                                                className={CARD_EMPTY}
                                            >
                                                <span aria-hidden="true">—</span>
                                                <span className="sr-only">
                                                    {labels.descriptionEmpty}
                                                </span>
                                            </span>
                                        )}
                                    </dd>
                                </div>
                            );
                        })}
                    </dl>
                ) : null}
                {bareFields.length > 0 ? (
                    <div data-slot="data-table-card-extra" className={CARD_EXTRA}>
                        {bareFields.map((column) => (
                            <span key={column.key} className={cn(column.class, column.cellClass)}>
                                {cardCell(row, column)}
                            </span>
                        ))}
                    </div>
                ) : null}
            </>
        );
    }

    function cardItem(row: T): ReactNode {
        // Asked once per card per render; every place below reads it.
        const items = menuActions(row);
        const stop = isStop(row);
        const menuOpen = isMenuOf(row) && rowMenu!.open;
        const info = treeOf(row);
        const indent = info === undefined ? 0 : cardSteps(info) * CARD_STEP_PX;
        const path = info === undefined ? '' : deepPath(row, info);
        const Card = info === undefined ? 'li' : 'div';
        // A panel under `flush` runs to the card's edges, so it takes the content's indent back.
        const content = (
            <>
                {path === '' ? null : (
                    <span
                        data-slot="data-table-tree-path"
                        className={cn(CARD_TREE_PATH, isChosen(row) && 'text-foreground')}
                    >
                        <BreakText text={path} />
                    </span>
                )}
                {cardHead(row, items)}
                {cardFields(row)}
                {hasExpansion && isExpanded(row) ? (
                    <div
                        id={panelId(row)}
                        data-slot="data-table-panel"
                        data-testid="data-table-expanded"
                        className={flush ? CARD_PANEL_FLUSH : CARD_PANEL}
                        style={
                            flush && indent > 0
                                ? {
                                      marginInlineStart: `calc(-1rem - ${indent}px)`,
                                      paddingInlineStart: `calc(1rem + ${indent}px)`,
                                  }
                                : undefined
                        }
                    >
                        {expanded?.({ row })}
                    </div>
                ) : null}
            </>
        );
        return (
            <Card
                key={reactKey(rowKey(row))}
                ref={items.length > 0 ? rowTargets.refFor(rowKey(row)) : undefined}
                role={info === undefined ? undefined : 'row'}
                {...treeRowProps(row)}
                data-testid="data-table-row"
                data-slot="data-table-card"
                style={!flush && indent > 0 ? { marginInlineStart: `${indent}px` } : undefined}
                data-body-row={stop ? '' : undefined}
                data-row-key={rowKey(row)}
                data-state={hasSelection && isChosen(row) ? 'selected' : undefined}
                tabIndex={stop ? (rowKey(row) === stopKey ? 0 : -1) : undefined}
                data-menu-open={menuOpen ? '' : undefined}
                aria-haspopup={stop && items.length > 0 ? 'menu' : undefined}
                aria-current={isCurrent(row) ? 'true' : undefined}
                className={cn(
                    flush ? CARD_FLUSH : CARD,
                    activates(row) && 'cursor-pointer',
                    activates(row) && CARD_HOVER_WASH,
                    stop && (flush ? ROW_FOCUS_RING : CARD_FOCUS_RING),
                    hasSelection && CARD_SELECTED_WASH,
                    menuOpen && CARD_MENU_OPEN_WASH,
                    isCurrent(row) && (flush ? CARD_CURRENT_FLUSH : CARD_CURRENT),
                )}
                onMouseDown={choosesRows ? onRowMouseDown : undefined}
                onClick={(event) => onCardClick(event, row)}
                onContextMenu={(event) => onCardContextMenu(event, row)}
                onKeyDown={(event) => onRowKeyDown(event, row)}
                onFocus={(event) => onRowFocus(event.currentTarget, row)}
            >
                {info === undefined ? (
                    content
                ) : (
                    <div
                        role="gridcell"
                        className={CARD_CELL}
                        style={
                            flush && indent > 0 ? { paddingInlineStart: `${indent}px` } : undefined
                        }
                    >
                        {content}
                    </div>
                )}
            </Card>
        );
    }

    // A tree's list is drawn from `div`s, because `ul` and `li` may not take the grid's roles.
    const CardList = isTree ? 'div' : 'ul';
    const CardGroup = isTree ? 'div' : 'li';

    // The ColumnMenu bound to this table: an element of the module-level component, so a
    // re-render of the table re-renders the menu and never remounts it (its panel stays open,
    // its search stays typed). The glyphs are read now, so a caller's glyph follows.
    // With `columnMenu` false it is nothing, so a toolbar that places it needs no check.
    const columnMenu = drawsColumnMenu ? (
        <ColumnMenu
            compact={cardsOn || undefined}
            columns={columns}
            visibleKeys={effectiveKeys}
            keepOrder={columnOrder === 'visibleKeys'}
            reorder={columnReorder}
            onVisibleKeysChange={onMenuKeys}
            onReset={resetColumns}
            columnsIcon={columnsIcon}
            chevronIcon={chevronIcon}
            searchIcon={searchIcon}
        />
    ) : null;

    // DRAGGING ROWS. The source side: the last pointer's type, the rows a drag carries (faded while
    // it lasts) and the chip the engine pictures. The target side: the one row marked under a drag,
    // and the presence that lets the mark go when the drag leaves or the engine loses it.
    const previewEl = useRef<HTMLDivElement | null>(null);
    const previewCountEl = useRef<HTMLSpanElement | null>(null);
    const previewLabelEl = useRef<HTMLSpanElement | null>(null);
    const [fadedKeys, setFadedKeys] = useState<ReadonlySet<string>>(EMPTY_KEYS);
    const [markedKey, setMarkedKey] = useState<string | null>(null);
    const drag = useRef<{
        lastPointer: string | null;
        presence: DragPresence | null;
        clearFaded: () => void;
        endMark: () => void;
        /** `markedKey` as the handlers last wrote it, which a drop reads before React renders. */
        marked: string | null;
    }>({
        lastPointer: null,
        presence: null,
        clearFaded: () => {},
        endMark: () => {},
        marked: null,
    });
    // A box for this table's own `Table`, so a drag finds this table's rows and no other's: a
    // caller's table in the toolbar slot comes before it under the root.
    const ownTable = useRef<HTMLDivElement | null>(null);
    const isFaded = (row: T): boolean => fadedKeys.size > 0 && fadedKeys.has(String(rowKey(row)));
    const isMarked = (row: T): boolean => markedKey !== null && markedKey === String(rowKey(row));
    const draggedItems = (keys: (string | number)[]): DraggedItem[] =>
        (dragItems ?? defaultDragItems)(keys);

    // One pair of document listeners each, stable for the table's lifetime, read through the ref.
    const clearFaded = useCallback(() => {
        setFadedKeys((now) => (now.size === 0 ? now : EMPTY_KEYS));
        document.removeEventListener('dragend', drag.current.clearFaded, true);
        document.removeEventListener('drop', drag.current.clearFaded, true);
    }, []);
    const clearMark = useCallback(() => {
        drag.current.marked = null;
        setMarkedKey(null);
        document.removeEventListener('dragend', drag.current.endMark, true);
    }, []);
    const endMark = useCallback(() => {
        drag.current.presence?.reset();
        clearMark();
    }, [clearMark]);
    useEffect(() => {
        drag.current.clearFaded = clearFaded;
        drag.current.endMark = endMark;
        return () => {
            clearFaded();
            endMark();
        };
    }, [clearFaded, endMark]);

    // The body row of THIS table an event came from, and its row in the data, or null. The row's
    // table has to sit directly in this table's own box, so a table nested in a cell or a panel,
    // or a caller's table in the toolbar slot, is not read as this one whatever `data-testid` it
    // carries.
    function dragRowOf(event: { target: EventTarget }): { el: HTMLElement; row: T } | null {
        const target = event.target instanceof Element ? event.target : null;
        const el = target?.closest<HTMLElement>('tr[data-testid="data-table-row"][data-row-key]');
        const box = ownTable.current;
        if (!el || box === null || el.closest('table')?.parentElement !== box) return null;
        const key = el.getAttribute('data-row-key');
        const at = key === null ? undefined : keyIndex.get(key);
        const row = at !== undefined ? rows[at] : rows.find((one) => String(rowKey(one)) === key);
        return row === undefined ? null : { el, row };
    }

    function ownPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
        drag.current.lastPointer = event.pointerType || null;
    }

    function ownDragStart(event: ReactDragEvent<HTMLDivElement>): void {
        if (rowDraggable === false || cardsOn) return;
        const found = dragRowOf(event);
        if (!found) return;
        if (drag.current.lastPointer === 'touch' || !isRowDraggable(rowDraggable, found.row)) {
            event.preventDefault();
            return;
        }
        const keys = dragKeys(rowKey(found.row), selectedKeys);
        const items = draggedItems(keys);
        // Filled before the write: the engine pictures the chip as it stands at `dragstart`.
        if (previewCountEl.current && previewLabelEl.current) {
            const many = keys.length > 1;
            previewCountEl.current.hidden = !many;
            previewCountEl.current.textContent = many ? String(keys.length) : '';
            previewLabelEl.current.textContent = many
                ? formatLabel(labels.dataTableDragCount, { count: keys.length })
                : (items[0]?.label ?? '');
        }
        writeDragItems(
            event.nativeEvent,
            { source: dragId ?? `data-table-${tableScope}`, items },
            { preview: previewEl.current ?? undefined },
        );
        setFadedKeys(new Set(keys.map(String)));
        document.addEventListener('dragend', drag.current.clearFaded, true);
        document.addEventListener('drop', drag.current.clearFaded, true);
        onRowDragStart?.({ keys, event: event.nativeEvent });
    }

    // A rows change that takes every faded row away lets the fade go, adjusted while rendering.
    const [fadeRows, setFadeRows] = useState(rows);
    if (fadeRows !== rows) {
        setFadeRows(rows);
        if (fadedKeys.size > 0 && !rows.some((row) => fadedKeys.has(String(rowKey(row))))) {
            setFadedKeys(EMPTY_KEYS);
        }
    }

    function onDragHover(event: ReactDragEvent<HTMLDivElement>, entering: boolean): void {
        if (!canDrop || cardsOn) return;
        drag.current.presence ??= trackDragPresence(clearMark);
        if (entering) drag.current.presence.enter();
        else drag.current.presence.over();
        // A target inside the table (a crumb in a slot, a drop area in a cell) that took the drag, or
        // a consumer's own handler on the root, has answered it, so the innermost target wins: the
        // table marks no row, claims nothing and refuses nothing.
        if (claimedDrop(event.nativeEvent) !== null || event.defaultPrevented) {
            drag.current.marked = null;
            setMarkedKey(null);
            return;
        }
        const found = dragRowOf(event);
        if (found && canDrop(found.row, event.nativeEvent)) {
            event.preventDefault();
            if (drag.current.marked === null) {
                document.addEventListener('dragend', drag.current.endMark, true);
            }
            drag.current.marked = found.el.getAttribute('data-row-key');
            setMarkedKey(drag.current.marked);
            claimDrop(event.nativeEvent, draggedItems([rowKey(found.row)])[0]?.label ?? '');
            return;
        }
        drag.current.marked = null;
        setMarkedKey(null);
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    }

    function ownDrop(event: ReactDragEvent<HTMLDivElement>): void {
        if (!canDrop || cardsOn) return;
        if (claimedDrop(event.nativeEvent) !== null || event.defaultPrevented) {
            endMark();
            return;
        }
        const found = dragRowOf(event);
        const key = found?.el.getAttribute('data-row-key') ?? null;
        if (found && key !== null && key === drag.current.marked) {
            event.preventDefault();
            const dropped = rowKey(found.row);
            claimDrop(event.nativeEvent, draggedItems([dropped])[0]?.label ?? '');
            endMark();
            onRowDrop?.({ key: dropped, event: event.nativeEvent });
            return;
        }
        endMark();
    }

    const errorState = failed ? (
        <EmptyState
            role="alert"
            variant="error"
            description={error}
            onRetry={onRetry === undefined ? undefined : () => onRetry()}
        />
    ) : null;
    function pill(place?: string): ReactNode {
        return windowed && backToTop && (pillFar || pillFocused) ? (
            <button
                type="button"
                data-slot="data-table-back-to-top"
                className={cn(BACK_TO_TOP, place)}
                onFocus={() => setPillFocused(true)}
                onBlur={() => setPillFocused(false)}
                onClick={backToTopPress}
            >
                <ArrowUpIcon aria-hidden="true" />
                {labels.tableBackToTop}
            </button>
        ) : null;
    }

    return (
        <div
            {...rootProps}
            ref={setRoot}
            data-testid="data-table"
            className={cn(
                'flex flex-col',
                flush ? 'gap-0' : 'gap-3',
                backToTop && windowed && 'relative',
                className,
            )}
            onKeyDown={onRootKeyDown}
            onPointerDown={(event) => {
                onPointerDown?.(event);
                ownPointerDown(event);
            }}
            onDragStart={(event) => {
                onDragStart?.(event);
                ownDragStart(event);
            }}
            onDragEnd={(event) => {
                onDragEnd?.(event);
                clearFaded();
            }}
            onDragEnter={(event) => {
                onDragEnter?.(event);
                onDragHover(event, true);
            }}
            onDragOver={(event) => {
                onDragOver?.(event);
                onDragHover(event, false);
            }}
            onDragLeave={(event) => {
                onDragLeave?.(event);
                if (canDrop) drag.current.presence?.leave();
            }}
            onDrop={(event) => {
                onDrop?.(event);
                ownDrop(event);
            }}
        >
            {toolbar !== undefined || drawsColumnMenu || drawsSort || countShown ? (
                <div
                    data-testid="data-table-toolbar"
                    className={cn(
                        'flex flex-wrap items-center gap-2',
                        toolbar === undefined && (drawsSort ? 'justify-between' : 'justify-end'),
                        flush && 'px-4 pb-3',
                    )}
                >
                    {/* The count and Clear selection lead; a spacer sends the rest to the end. */}
                    {countShown ? (
                        <SelectionCount
                            slot="data-table-selection"
                            words={countWords}
                            clearLabel={labels.tableClearSelection}
                            onClear={clearSelection}
                            size="xs"
                            clearTestid="data-table-clear-selection"
                        />
                    ) : null}
                    {/* The heads' sort, as one control: an outline button opening the heads' menu. */}
                    {drawsSort ? (
                        <MenuRoot>
                            <MenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    data-testid="data-table-sort-control"
                                    aria-label={sortName}
                                >
                                    {nodeOr(sortIcon, <ChevronsUpDownIcon />)}
                                    {sortWord === null ? (
                                        <span>{labels.tableSortBy}</span>
                                    ) : (
                                        <span>
                                            {sortWord.column} · {sortWord.direction}
                                        </span>
                                    )}
                                    <ChevronDownIcon className="text-muted-foreground" />
                                </Button>
                            </MenuTrigger>
                            <MenuContent
                                align="start"
                                className="min-w-52"
                                data-testid="data-table-sort-menu"
                            >
                                <MenuGroup>
                                    <MenuLabel className={menuLabelClass}>
                                        {labels.tableSortBy}
                                    </MenuLabel>
                                    {sortList.map((entry) =>
                                        sortDirections(entry.column, columns).map((dir) => (
                                            <MenuItem
                                                key={`${entry.column}-${dir}`}
                                                data-testid={`data-table-sort-${entry.column}-${dir}`}
                                                data-active={
                                                    sortActive(entry.column, dir)
                                                        ? 'true'
                                                        : undefined
                                                }
                                                className={
                                                    sortActive(entry.column, dir)
                                                        ? 'text-primary-on-wash font-bold'
                                                        : undefined
                                                }
                                                onSelect={() =>
                                                    onSortChange?.({
                                                        column: entry.column,
                                                        direction: dir,
                                                    })
                                                }
                                            >
                                                <span>
                                                    {entry.label} {sortWords(entry.column, dir)}
                                                </span>
                                                <span aria-hidden="true">
                                                    {dir === 'asc' ? '↑' : '↓'}
                                                </span>
                                            </MenuItem>
                                        )),
                                    )}
                                </MenuGroup>
                                {sortCycle !== 'asc-desc' ? (
                                    <>
                                        <MenuSeparator />
                                        <MenuItem
                                            data-testid="data-table-sort-none"
                                            disabled={sort === null}
                                            onSelect={() => onSortChange?.(null)}
                                        >
                                            {labels.tableSortClear}
                                        </MenuItem>
                                    </>
                                ) : null}
                            </MenuContent>
                        </MenuRoot>
                    ) : null}
                    {countShown && toolbar === undefined ? (
                        <span aria-hidden="true" className={SELECTION_SPACER} />
                    ) : null}
                    {toolbar === undefined ? columnMenu : toolbar({ columnMenu })}
                </div>
            ) : null}

            {/* The head's box, as a row of the toolbar with its words printed. */}
            {cardsOn && hasSelection ? (
                <label
                    data-slot="data-table-select-all"
                    className={cn(CARD_SELECT_ALL, flush && 'px-4 pb-2')}
                >
                    <Checkbox
                        data-testid="data-table-select-all"
                        value={head.checked}
                        disabled={head.disabled}
                        onValueChange={selectPage}
                    />
                    {labels.tableSelectAllRows}
                </label>
            ) : null}

            {cardsOn ? null : (
                <Table
                    ref={ownTable}
                    aria-label={gridNames[0]}
                    aria-labelledby={gridNames[1]}
                    aria-rowcount={countsRows ? rowCountValue : undefined}
                    loading={loading}
                    containerClass={
                        cn(
                            flush && 'border-t border-border',
                            windowed && VIRTUAL_BOX,
                            startPins && START_PINS_BOX,
                        ) || undefined
                    }
                    style={windowed ? { maxHeight: virtualHeight } : undefined}
                    className={
                        cn(
                            flush &&
                                '[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4',
                            frozen !== null && 'table-fixed',
                        ) || undefined
                    }
                >
                    <TableHeader className={windowed ? STICKY_HEADER : undefined}>
                        <TableRow
                            className={cn(flush && 'bg-muted/50 hover:bg-muted/50')}
                            aria-rowindex={countsRows ? 1 : undefined}
                            data-stuck={surfaceSticky && stuck ? '' : undefined}
                        >
                            {hasSelection ? (
                                <TableHead
                                    {...pinProps(0)}
                                    className={cn(SELECT_HEAD, pinnedHead(0))}
                                    style={{ ...frozenStyle('select'), ...pinProps(0).style }}
                                    onKeyDown={
                                        windowed
                                            ? (event) => {
                                                  if (isSelectAllKey(event)) {
                                                      selectEveryRow(event);
                                                  }
                                              }
                                            : undefined
                                    }
                                >
                                    <Checkbox
                                        data-testid="data-table-select-all"
                                        aria-label={labels.tableSelectAllRows}
                                        value={head.checked}
                                        disabled={head.disabled}
                                        onValueChange={selectPage}
                                    />
                                </TableHead>
                            ) : null}
                            {hasExpansion ? (
                                <TableHead
                                    {...pinProps(leadPins - 1)}
                                    className={cn(
                                        'w-px',
                                        startPins && [PINNED_CELL_START, PINNED_CELL_WASH],
                                    )}
                                >
                                    <span className="sr-only">{labels.tableExpandRow}</span>
                                </TableHead>
                            ) : null}
                            {visibleColumns.map((column) => (
                                <SortableHead
                                    key={column.key}
                                    {...pinProps(pinOf(column))}
                                    column={headColumn(column)}
                                    columns={columns}
                                    className={pinnedHead(pinOf(column))}
                                    sort={sort}
                                    clearable={sortCycle !== 'asc-desc'}
                                    onCycle={cycleSort}
                                    onChoose={(next) => onSortChange?.(next)}
                                />
                            ))}
                            {hasActions ? (
                                <TableHead
                                    data-testid="data-table-actions-head"
                                    data-pinned={startPins ? 'end' : undefined}
                                    className={cn(
                                        'w-px',
                                        wrapping.actions && HEAD_WRAP_FLOOR,
                                        flush && [PINNED_CELL, PINNED_CELL_WASH],
                                        pinnedHead(-1),
                                    )}
                                    style={frozenStyle('actions')}
                                >
                                    <span className="sr-only">{labels.tableActions}</span>
                                </TableHead>
                            ) : null}
                        </TableRow>
                        {/* Reload: stale rows stay (dimmed) and a 2px bar runs right under the header. */}
                        {loading && rows.length > 0 ? (
                            <TableProgressRow colspan={colspan} label={loadingLabel} />
                        ) : null}
                    </TableHeader>
                    <TableBody className={cn(loading && 'opacity-60 transition-opacity')}>
                        {loading && rows.length === 0 ? (
                            <TableLoadingRow colspan={colspan} label={loadingLabel} />
                        ) : failed && rows.length === 0 ? (
                            <TableRow
                                data-testid="data-table-error"
                                className="hover:bg-transparent"
                            >
                                <TableCell colSpan={colspan} className={EMPTY_SLOT_CELL}>
                                    {errorState}
                                </TableCell>
                            </TableRow>
                        ) : !showsRows ? (
                            <TableEmpty
                                data-testid="data-table-empty"
                                colspan={colspan}
                                className={hasEmpty ? EMPTY_SLOT_CELL : undefined}
                            >
                                {hasEmpty ? (
                                    emptyContent
                                ) : (
                                    <span className="text-muted-foreground">{emptyLabel}</span>
                                )}
                            </TableEmpty>
                        ) : null}
                        {showsRows
                            ? sections.map((section, at) => {
                                  const sectionKey = section.key;
                                  const folded = sectionKey !== null && collapsed.has(sectionKey);

                                  return (
                                      <Fragment
                                          key={
                                              sectionKey === null ? '__all__' : reactKey(sectionKey)
                                          }
                                      >
                                          {sectionKey !== null ? (
                                              <TableRow
                                                  data-testid="data-table-group"
                                                  data-group-key={sectionKey}
                                                  className="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                                                  onClick={(event) =>
                                                      onGroupClick(event, sectionKey)
                                                  }
                                              >
                                                  <TableCell colSpan={colspan} className="py-2">
                                                      <div className="flex items-center gap-2">
                                                          <ExpandCaret
                                                              expanded={!folded}
                                                              aria-label={groupCaretName(
                                                                  sectionKey,
                                                                  section.rows,
                                                                  folded,
                                                              )}
                                                              icon={expandIcon}
                                                          />
                                                          {group?.({
                                                              groupKey: sectionKey,
                                                              rows: section.rows,
                                                              collapsed: folded,
                                                          })}
                                                      </div>
                                                  </TableCell>
                                              </TableRow>
                                          ) : null}
                                          {folded
                                              ? null
                                              : entriesOf(section, at).map((entry) => {
                                                    if (entry.kind === 'loading') {
                                                        return (
                                                            <TableLoadingRow
                                                                key="__loading-more__"
                                                                colspan={colspan}
                                                                label={loadingLabel}
                                                                data-loading-more=""
                                                                aria-rowindex={
                                                                    windowed
                                                                        ? rows.length + 2
                                                                        : undefined
                                                                }
                                                            />
                                                        );
                                                    }
                                                    if (entry.kind === 'placeholder') {
                                                        // A row key is `n:` or `s:` and the rest,
                                                        // so `p:` meets none of them.
                                                        return (
                                                            <tr
                                                                key={`p:${entry.index}`}
                                                                aria-hidden="true"
                                                                data-slot="data-table-placeholder-row"
                                                                className={PLACEHOLDER_ROW}
                                                                style={{
                                                                    height: `${entry.height}px`,
                                                                }}
                                                            >
                                                                {hasSelection ? (
                                                                    <TableCell
                                                                        {...pinProps(0)}
                                                                        className={cn(
                                                                            'w-px',
                                                                            startPins &&
                                                                                PINNED_CELL_START,
                                                                        )}
                                                                    />
                                                                ) : null}
                                                                {visibleColumns.map(
                                                                    (column, place) => (
                                                                        <TableCell
                                                                            key={column.key}
                                                                            {...pinProps(
                                                                                pinOf(column),
                                                                            )}
                                                                            className={
                                                                                startPins &&
                                                                                pinOf(column) >= 0
                                                                                    ? PINNED_CELL_START
                                                                                    : undefined
                                                                            }
                                                                        >
                                                                            <Skeleton
                                                                                width={
                                                                                    PLACEHOLDER_WIDTHS[
                                                                                        place % 4
                                                                                    ]
                                                                                }
                                                                                className={
                                                                                    column.align ===
                                                                                    'right'
                                                                                        ? PLACEHOLDER_END
                                                                                        : undefined
                                                                                }
                                                                            />
                                                                        </TableCell>
                                                                    ),
                                                                )}
                                                                {hasActions ? (
                                                                    <TableCell className="w-px" />
                                                                ) : null}
                                                            </tr>
                                                        );
                                                    }
                                                    if (entry.kind === 'gap') {
                                                        return (
                                                            <tr
                                                                key={entry.id}
                                                                aria-hidden="true"
                                                                data-slot="data-table-spacer"
                                                                className={SPACER_ROW}
                                                            >
                                                                <td
                                                                    colSpan={colspan}
                                                                    className={SPACER_CELL}
                                                                    style={{
                                                                        height: `${entry.height}px`,
                                                                    }}
                                                                />
                                                            </tr>
                                                        );
                                                    }
                                                    // Asked once per row per render; every place below reads it.
                                                    const { row, items, index } = entry;
                                                    return (
                                                        <Fragment key={reactKey(rowKey(row))}>
                                                            <TableRow
                                                                data-testid="data-table-row"
                                                                data-body-row={
                                                                    isStop(row) ? '' : undefined
                                                                }
                                                                data-row-key={rowKey(row)}
                                                                data-state={
                                                                    hasSelection && isChosen(row)
                                                                        ? 'selected'
                                                                        : undefined
                                                                }
                                                                tabIndex={
                                                                    isStop(row)
                                                                        ? rowKey(row) === stopKey
                                                                            ? 0
                                                                            : -1
                                                                        : undefined
                                                                }
                                                                {...treeRowProps(row)}
                                                                draggable={
                                                                    !cardsOn &&
                                                                    isRowDraggable(
                                                                        rowDraggable,
                                                                        row,
                                                                    )
                                                                        ? 'true'
                                                                        : undefined
                                                                }
                                                                data-drop-target={
                                                                    isMarked(row) ? '' : undefined
                                                                }
                                                                aria-rowindex={
                                                                    windowed ? index + 2 : undefined
                                                                }
                                                                data-menu-open={
                                                                    isMenuOf(row) && rowMenu!.open
                                                                        ? ''
                                                                        : undefined
                                                                }
                                                                aria-haspopup={
                                                                    isStop(row) && items.length > 0
                                                                        ? 'menu'
                                                                        : undefined
                                                                }
                                                                aria-current={
                                                                    isCurrent(row)
                                                                        ? 'true'
                                                                        : undefined
                                                                }
                                                                ref={
                                                                    items.length > 0
                                                                        ? rowTargets.refFor(
                                                                              rowKey(row),
                                                                          )
                                                                        : undefined
                                                                }
                                                                className={cn(
                                                                    activates(row) &&
                                                                        'cursor-pointer',
                                                                    isStop(row) && ROW_FOCUS_RING,
                                                                    hasExpansion &&
                                                                        isExpanded(row) &&
                                                                        'border-b-0',
                                                                    hasSelection &&
                                                                        SELECTED_ROW_WASH,
                                                                    isMenuOf(row) &&
                                                                        rowMenu!.open &&
                                                                        MENU_OPEN_ROW_WASH,
                                                                    isCurrent(row) &&
                                                                        !isMarked(row) &&
                                                                        ROW_CURRENT,
                                                                    isCurrent(row) &&
                                                                        ROW_CURRENT_BAR,
                                                                    isFaded(row) && ROW_DRAGGED,
                                                                    isMarked(row) && ROW_DROP_MARK,
                                                                )}
                                                                onMouseDown={
                                                                    choosesRows
                                                                        ? onRowMouseDown
                                                                        : undefined
                                                                }
                                                                onClick={(event) =>
                                                                    onRowClick(event, row)
                                                                }
                                                                onContextMenu={(event) =>
                                                                    onRowMenuGesture(event, row)
                                                                }
                                                                onKeyDown={(event) =>
                                                                    onRowKeyDown(event, row)
                                                                }
                                                                onFocus={(event) => {
                                                                    onRowFocus(
                                                                        event.currentTarget,
                                                                        row,
                                                                    );
                                                                    if (windowed) {
                                                                        onWindowedRowFocus(row);
                                                                    }
                                                                }}
                                                                onBlur={
                                                                    windowed
                                                                        ? (event) =>
                                                                              onWindowedRowBlur(
                                                                                  event.currentTarget,
                                                                                  event.relatedTarget,
                                                                                  rowKey(row),
                                                                              )
                                                                        : undefined
                                                                }
                                                            >
                                                                {hasSelection ? (
                                                                    <TableCell
                                                                        {...pinProps(0)}
                                                                        className={cn(
                                                                            'w-px',
                                                                            wrapping.table &&
                                                                                CELL_TOP,
                                                                            pinnedBody(row, 0),
                                                                        )}
                                                                        data-selection-cell=""
                                                                        {...boxCellListeners}
                                                                    >
                                                                        <Checkbox
                                                                            data-testid={`data-table-select-${rowKey(row)}`}
                                                                            aria-label={selectName(
                                                                                row,
                                                                            )}
                                                                            value={isChosen(row)}
                                                                            disabled={
                                                                                !isSelectable(row)
                                                                            }
                                                                            onValueChange={(on) =>
                                                                                selectRow(row, on)
                                                                            }
                                                                        />
                                                                    </TableCell>
                                                                ) : null}
                                                                {hasExpansion ? (
                                                                    <TableCell
                                                                        {...pinProps(leadPins - 1)}
                                                                        className={cn(
                                                                            'w-px pr-0',
                                                                            wrapping.table &&
                                                                                CELL_TOP,
                                                                            pinnedBody(
                                                                                row,
                                                                                leadPins - 1,
                                                                            ),
                                                                        )}
                                                                    >
                                                                        <ExpandCaret
                                                                            data-testid={`data-table-expand-${rowKey(row)}`}
                                                                            expanded={isExpanded(
                                                                                row,
                                                                            )}
                                                                            aria-controls={
                                                                                isExpanded(row)
                                                                                    ? panelId(row)
                                                                                    : undefined
                                                                            }
                                                                            aria-label={caretName(
                                                                                row,
                                                                                isExpanded(row),
                                                                            )}
                                                                            icon={expandIcon}
                                                                            onClick={() =>
                                                                                toggleRow(row)
                                                                            }
                                                                        />
                                                                    </TableCell>
                                                                ) : null}
                                                                {visibleColumns.map(
                                                                    (column, at) => {
                                                                        const first = at === 0;
                                                                        const href = linkIn(
                                                                            row,
                                                                            column,
                                                                        );
                                                                        const RowLink: ElementType =
                                                                            rowLink(href)?.as ??
                                                                            'a';
                                                                        const content = cells?.[
                                                                            column.key
                                                                        ]?.({
                                                                            row,
                                                                            layout: 'table',
                                                                        });
                                                                        return (
                                                                            <TableCell
                                                                                key={column.key}
                                                                                {...pinProps(
                                                                                    pinOf(column),
                                                                                )}
                                                                                className={cn(
                                                                                    column.align ===
                                                                                        'right' &&
                                                                                        'text-right',
                                                                                    column.truncate &&
                                                                                        'max-w-0',
                                                                                    wrapping.table &&
                                                                                        CELL_TOP,
                                                                                    wrapping.keys.has(
                                                                                        column.key,
                                                                                    ) && CELL_WRAP,
                                                                                    column.class,
                                                                                    column.cellClass,
                                                                                    pinnedBody(
                                                                                        row,
                                                                                        pinOf(
                                                                                            column,
                                                                                        ),
                                                                                    ),
                                                                                )}
                                                                            >
                                                                                {framed(
                                                                                    row,
                                                                                    first,
                                                                                    column.truncate ? (
                                                                                        <CutCell
                                                                                            link={rowLink(
                                                                                                href,
                                                                                            )}
                                                                                            linkLabel={rowLinkLabel?.(
                                                                                                row,
                                                                                            )}
                                                                                            onLinkClick={linkPress(
                                                                                                rowLink(
                                                                                                    href,
                                                                                                ),
                                                                                            )}
                                                                                        >
                                                                                            {pathRun(
                                                                                                row,
                                                                                                first,
                                                                                                content,
                                                                                            )}
                                                                                        </CutCell>
                                                                                    ) : href !==
                                                                                      undefined ? (
                                                                                        <RowLink
                                                                                            {...rowLink(
                                                                                                href,
                                                                                            )
                                                                                                ?.props}
                                                                                            data-slot="data-table-row-link"
                                                                                            aria-label={rowLinkLabel?.(
                                                                                                row,
                                                                                            )}
                                                                                            className={cn(
                                                                                                ROW_LINK,
                                                                                                wrapping.keys.has(
                                                                                                    column.key,
                                                                                                ) &&
                                                                                                    ROW_LINK_WRAP,
                                                                                            )}
                                                                                            onClick={linkPress(
                                                                                                rowLink(
                                                                                                    href,
                                                                                                ),
                                                                                            )}
                                                                                        >
                                                                                            {pathRun(
                                                                                                row,
                                                                                                first,
                                                                                                content,
                                                                                            )}
                                                                                        </RowLink>
                                                                                    ) : (
                                                                                        pathRun(
                                                                                            row,
                                                                                            first,
                                                                                            content,
                                                                                        )
                                                                                    ),
                                                                                    wrapping.keys.has(
                                                                                        column.key,
                                                                                    ),
                                                                                )}
                                                                            </TableCell>
                                                                        );
                                                                    },
                                                                )}
                                                                {hasActions ? (
                                                                    <TableCell
                                                                        className={cn(
                                                                            'text-right',
                                                                            wrapping.actions &&
                                                                                CELL_WRAP,
                                                                            wrapping.table &&
                                                                                CELL_TOP,
                                                                            flush && [
                                                                                PINNED_CELL,
                                                                                pinnedWashes(row),
                                                                            ],
                                                                            startPins &&
                                                                                PINNED_CELL_OPEN_WASH,
                                                                            isMarked(row) &&
                                                                                (flush
                                                                                    ? PINNED_CELL_DROP_MARK
                                                                                    : CELL_DROP_MARK),
                                                                        )}
                                                                        data-actions-cell=""
                                                                    >
                                                                        {actions?.({ row })}
                                                                        {items.length > 0 ? (
                                                                            <span
                                                                                ref={menuCellRef}
                                                                                data-slot="row-actions"
                                                                                className="inline-flex"
                                                                            >
                                                                                <RowActionsMenu
                                                                                    actions={items}
                                                                                    kebabTestid={`data-table-row-menu-${rowKey(row)}`}
                                                                                    menuLabel={menuName(
                                                                                        row,
                                                                                    )}
                                                                                    open={
                                                                                        isMenuOf(
                                                                                            row,
                                                                                        ) &&
                                                                                        rowMenu!
                                                                                            .open
                                                                                    }
                                                                                    onOpenChange={(
                                                                                        next,
                                                                                    ) =>
                                                                                        onMenuOpen(
                                                                                            row,
                                                                                            next,
                                                                                        )
                                                                                    }
                                                                                    point={
                                                                                        isMenuOf(
                                                                                            row,
                                                                                        )
                                                                                            ? rowMenu!
                                                                                                  .point
                                                                                            : null
                                                                                    }
                                                                                    onPointChange={(
                                                                                        next,
                                                                                    ) =>
                                                                                        onMenuPoint(
                                                                                            row,
                                                                                            next,
                                                                                        )
                                                                                    }
                                                                                    returnFocus={menuReturn(
                                                                                        row,
                                                                                    )}
                                                                                    onNavigate={
                                                                                        onNavigate
                                                                                    }
                                                                                />
                                                                            </span>
                                                                        ) : null}
                                                                    </TableCell>
                                                                ) : null}
                                                            </TableRow>
                                                            {hasExpansion && isExpanded(row) ? (
                                                                <TableRow
                                                                    id={panelId(row)}
                                                                    data-testid="data-table-expanded"
                                                                    data-row-key={rowKey(row)}
                                                                    className="hover:bg-transparent"
                                                                >
                                                                    <TableCell
                                                                        colSpan={colspan}
                                                                        className="bg-muted/40 p-0 pb-3"
                                                                    >
                                                                        <div
                                                                            data-slot="data-table-panel"
                                                                            className={cn(
                                                                                PANEL,
                                                                                flush &&
                                                                                    PANEL_FLUSH,
                                                                            )}
                                                                        >
                                                                            {expanded?.({ row })}
                                                                        </div>
                                                                    </TableCell>
                                                                </TableRow>
                                                            ) : null}
                                                        </Fragment>
                                                    );
                                                })}
                                      </Fragment>
                                  );
                              })
                            : null}
                    </TableBody>
                    {hasTotals ? (
                        <TableFooter className={FOOTER}>
                            <TableRow
                                data-testid="data-table-totals"
                                className={TOTALS_ROW}
                                aria-rowindex={
                                    countsRows
                                        ? rowCountValue - (hasContent(footer) ? 1 : 0)
                                        : undefined
                                }
                            >
                                {hasSelection ? (
                                    <TableCell
                                        {...pinProps(0)}
                                        className={cn(
                                            'w-px',
                                            wrapping.table && CELL_TOP,
                                            startPins && [PINNED_CELL_START, PINNED_CELL_WASH],
                                        )}
                                    />
                                ) : null}
                                {hasExpansion ? (
                                    <TableCell
                                        {...pinProps(leadPins - 1)}
                                        className={cn(
                                            'w-px pr-0',
                                            wrapping.table && CELL_TOP,
                                            startPins && [PINNED_CELL_START, PINNED_CELL_WASH],
                                        )}
                                    />
                                ) : null}
                                {visibleColumns.map((column) => (
                                    <TableCell
                                        key={column.key}
                                        data-footer-cell={column.key}
                                        {...pinProps(pinOf(column))}
                                        className={cn(
                                            column.align === 'right' && 'text-right',
                                            column.truncate && TOTALS_CELL_TRUNCATE,
                                            wrapping.table && CELL_TOP,
                                            wrapping.keys.has(column.key) && CELL_WRAP,
                                            column.class,
                                            startPins &&
                                                pinOf(column) >= 0 && [
                                                    PINNED_CELL_START,
                                                    PINNED_CELL_WASH,
                                                ],
                                        )}
                                    >
                                        {footerCells?.[column.key]?.()}
                                    </TableCell>
                                ))}
                                {hasActions ? (
                                    <TableCell
                                        className={cn(
                                            'w-px',
                                            wrapping.table && CELL_TOP,
                                            flush && [PINNED_CELL, PINNED_CELL_WASH],
                                        )}
                                    />
                                ) : null}
                            </TableRow>
                            {hasContent(footer) ? (
                                <TableRow
                                    className="hover:bg-transparent"
                                    aria-rowindex={countsRows ? rowCountValue : undefined}
                                >
                                    <TableCell colSpan={colspan} className="px-2.5 py-2">
                                        <div data-slot="data-table-footer">{footer}</div>
                                    </TableCell>
                                </TableRow>
                            ) : null}
                        </TableFooter>
                    ) : hasContent(footer) ? (
                        // Without totals, the footer exactly as it was drawn before the totals
                        // row, in a branch of its own as the Vue template draws it.
                        <TableFooter className={FOOTER}>
                            <TableRow
                                className="hover:bg-transparent"
                                aria-rowindex={countsRows ? rowCountValue : undefined}
                            >
                                <TableCell colSpan={colspan} className="px-2.5 py-2">
                                    <div data-slot="data-table-footer">{footer}</div>
                                </TableCell>
                            </TableRow>
                        </TableFooter>
                    ) : null}
                </Table>
            )}

            {cardsOn ? (
                <>
                    {/* Reload: the cards stay (dimmed) and the table's 2px bar runs above the list. */}
                    {loading && rows.length > 0 ? (
                        <div
                            data-testid="data-table-progress"
                            role="progressbar"
                            aria-label={loadingLabel}
                            className="bg-primary/20 relative h-0.5 w-full overflow-hidden"
                        >
                            <span className="bg-primary animate-table-progress absolute inset-y-0 left-0 w-1/3 motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60" />
                        </div>
                    ) : null}
                    {/* The first load and the empty state: TableEmpty's states, in a box with the card's edge. */}
                    {failed && rows.length === 0 && !loading ? (
                        <div
                            data-testid="data-table-error"
                            className={flush ? CARD_STATE_FLUSH : CARD_STATE}
                        >
                            {errorState}
                        </div>
                    ) : !showsRows ? (
                        <div
                            data-testid={
                                loading && rows.length === 0
                                    ? 'data-table-loading'
                                    : 'data-table-empty'
                            }
                            aria-busy={loading || undefined}
                            className={flush ? CARD_STATE_FLUSH : CARD_STATE}
                        >
                            <div
                                data-slot="table-empty"
                                data-state={loading && rows.length === 0 ? 'loading' : 'empty'}
                                role="status"
                                className={cn(
                                    'flex items-center justify-center gap-2 py-10',
                                    loading && rows.length === 0 && 'text-muted-foreground',
                                )}
                            >
                                {loading && rows.length === 0 ? (
                                    <>
                                        <span
                                            aria-hidden="true"
                                            className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
                                        />
                                        {loadingLabel}
                                    </>
                                ) : hasEmpty ? (
                                    emptyContent
                                ) : (
                                    <span className="text-muted-foreground">{emptyLabel}</span>
                                )}
                            </div>
                        </div>
                    ) : (
                        <CardList
                            role={isTree ? 'treegrid' : 'list'}
                            data-slot="data-table-cards"
                            aria-label={gridNames[0]}
                            aria-labelledby={gridNames[1]}
                            aria-busy={loading || undefined}
                            className={cn(
                                CARDS,
                                flush && CARDS_FLUSH,
                                loading && 'opacity-60 transition-opacity',
                            )}
                        >
                            {sections.map((section) => {
                                const sectionKey = section.key;
                                if (sectionKey === null) {
                                    return (
                                        <Fragment key="__all__">
                                            {section.rows.map((row) => cardItem(row))}
                                        </Fragment>
                                    );
                                }
                                const folded = collapsed.has(sectionKey);
                                const band = (
                                    <>
                                        <ExpandCaret
                                            expanded={!folded}
                                            aria-label={groupCaretName(
                                                sectionKey,
                                                section.rows,
                                                folded,
                                            )}
                                            icon={expandIcon}
                                        />
                                        {group?.({
                                            groupKey: sectionKey,
                                            rows: section.rows,
                                            collapsed: folded,
                                        })}
                                    </>
                                );
                                return (
                                    <CardGroup
                                        key={reactKey(sectionKey)}
                                        role={isTree ? 'rowgroup' : undefined}
                                        className={CARD_GROUP}
                                    >
                                        <div
                                            role={isTree ? 'row' : undefined}
                                            data-testid="data-table-group"
                                            data-group-key={sectionKey}
                                            className={cn(
                                                CARD_GROUP_BAND,
                                                flush && 'rounded-none px-4',
                                            )}
                                            onClick={(event) => onGroupClick(event, sectionKey)}
                                        >
                                            {isTree ? (
                                                <div role="gridcell" className="contents">
                                                    {band}
                                                </div>
                                            ) : (
                                                band
                                            )}
                                        </div>
                                        {folded ? null : (
                                            <CardList
                                                role={isTree ? 'presentation' : 'list'}
                                                data-slot="data-table-card-group"
                                                className={cn(CARD_GROUP_LIST, flush && 'gap-0')}
                                            >
                                                {section.rows.map((row) => cardItem(row))}
                                            </CardList>
                                        )}
                                    </CardGroup>
                                );
                            })}
                        </CardList>
                    )}
                    {/* After the list and its groups, before the footer: more cards are on their way. */}
                    {loadingMore && showsRows ? (
                        <div
                            data-slot="data-table-cards-more"
                            role="status"
                            className={cn(CARDS_MORE, flush && 'px-4')}
                        >
                            <span aria-hidden="true" className={CARDS_MORE_SPINNER} />
                            {loadingLabel}
                        </div>
                    ) : null}
                    {hasContent(footer) ? (
                        <div
                            data-slot="data-table-footer"
                            className={cn(CARD_FOOTER, flush && 'px-4')}
                        >
                            {footer}
                        </div>
                    ) : null}
                </>
            ) : null}
            {/* Outside the table: a div inside tbody would be moved out by the HTML parser. */}
            {!cardsOn && rowDraggable !== false ? (
                <div
                    ref={previewEl}
                    data-slot="data-table-drag-preview"
                    aria-hidden="true"
                    className={DRAG_PREVIEW}
                >
                    <span
                        ref={previewCountEl}
                        data-slot="data-table-drag-count"
                        className={DRAG_PREVIEW_COUNT}
                        hidden
                    />
                    <span ref={previewLabelEl} data-slot="data-table-drag-label" />
                </div>
            ) : null}
            {/* After the box and its footer, which are inside it: the root's foot is the box's. */}
            {failed && rows.length > 0 ? (
                <div
                    data-slot="data-table-error"
                    className={cn(TABLE_ERROR, flush && TABLE_ERROR_FLUSH)}
                >
                    <div role="alert" className={TABLE_ERROR_WORDS}>
                        <span>{error}</span>
                        {onRetry !== undefined ? (
                            <Button variant="outline" size="sm" onClick={() => onRetry()}>
                                {labels.statTileRetry}
                            </Button>
                        ) : null}
                    </div>
                    {pill(BACK_TO_TOP_ABOVE_ERROR)}
                </div>
            ) : (
                pill()
            )}
            {choosesRows || statusDrawn ? (
                <>
                    {choosesRows ? (
                        <SelectionEscape
                            root={rootEl}
                            active={chosen.size > 0 && !(hasExpansion && expandedKeys.length > 0)}
                            onEscape={letSelectionGo}
                        />
                    ) : null}
                    {statusDrawn ? (
                        <span role="status" data-slot="data-table-status" className={TABLE_STATUS}>
                            {statusText}
                        </span>
                    ) : null}
                </>
            ) : null}
        </div>
    );
}
