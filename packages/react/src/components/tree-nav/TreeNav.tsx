import {
    TREE_NAV_DRAG_OPEN_MS,
    TREE_NAV_LABELS,
    TREE_NAV_LOADING_SAY_MS,
    TREE_NAV_TYPEAHEAD_MS,
    carryEscapeGuard,
    dragCopyOf,
    formatLabel,
    holdKeyContextmenu,
    isHeldCarryKey,
    isNavCount,
    keepsBrowserMenu,
    moveTreeNavRow,
    navCountTotal,
    registerMenuTarget,
    rowMenuPoint,
    treeNavAncestors,
    treeNavCarryHome,
    treeNavCarryKey,
    treeNavCarryResolve,
    treeNavCarryWords,
    treeNavCounts,
    treeNavEntry,
    treeNavFailedKey,
    treeNavFailedOf,
    treeNavKey,
    treeNavLoadNews,
    treeNavLoadPhases,
    treeNavLoadWords,
    treeNavPointerPlace,
    treeNavRefocus,
    treeNavTypeAhead,
    treeNavVisible,
    treeNavWithFailed,
    type CarryEscapeGuard,
    type DragPoint,
    type TreeNavCarryPlace,
    type TreeNavLoadPhase,
    type TreeNavMove,
    type TreeNavMoveEvent,
    type TreeNavPointerTarget,
    type TreeRow,
} from '@noix-dev/brix-core';
import {
    Fragment,
    isValidElement,
    use,
    useCallback,
    useEffect,
    useId,
    useImperativeHandle,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type {
    DragEvent as ReactDragEvent,
    ElementType,
    FocusEvent,
    HTMLAttributes,
    KeyboardEvent,
    MouseEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
    Ref,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import { followsInPlace } from '../../lib/linkPress';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { CircleAlertIcon } from '../icon';
import { Keycap } from '../keycap/Keycap';
import {
    NAV_RAIL_NUMBER_MAX,
    navCountClass,
    navCountToneClass,
    navIconClass,
    navIconCurrentClass,
    navIconRailClass,
    navIconRestClass,
    navKidsClass,
    navLabelClass,
    navRailDotClass,
    navRailDotToneClass,
    navRailNumberClass,
    navRowClass,
    navRowCollapsedClass,
    navRowCurrentClass,
    navRowDepthClass,
    navRowInteractiveClass,
} from '../nav/navClasses';
import {
    NAV_COLLAPSED,
    NAV_COUNTS,
    NAV_COUNT_CAP,
    NAV_DRAWER,
    NAV_FOLLOWED,
    NAV_NAVIGATE,
    type NavNavigate,
} from '../nav/navRegistry';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import { Spinner } from '../spinner/Spinner';
import { Tooltip } from '../tooltip/Tooltip';
import {
    TREE_NAV,
    TREE_NAV_COPY,
    TREE_NAV_COUNT_YIELDS,
    TREE_NAV_DRAGGING,
    TREE_NAV_DROP,
    TREE_NAV_DROP_EDGE,
    TREE_NAV_FAILED,
    TREE_NAV_FAILED_GLYPH,
    TREE_NAV_FAILED_RETRY,
    TREE_NAV_FAILED_WORDS,
    TREE_NAV_GHOST,
    TREE_NAV_HINT,
    TREE_NAV_HINT_GROUP,
    TREE_NAV_ITEM_LINE,
    TREE_NAV_LABEL_STRONG,
    TREE_NAV_MORE,
    TREE_NAV_MORE_AFTER_COUNT,
    TREE_NAV_MORE_NO_HOVER,
    TREE_NAV_ROW,
    TREE_NAV_ROW_DISABLED,
    TREE_NAV_ROW_DROP,
    TREE_NAV_ROW_END,
    TREE_NAV_ROW_LIFTED,
    TREE_NAV_TOGGLE,
    TREE_NAV_TOGGLE_GLYPH,
    TREE_NAV_TOGGLE_OPEN,
    TREE_NAV_TOGGLE_SHUT,
    TREE_NAV_TOGGLE_SPACER,
    TREE_NAV_TOGGLE_SPINNER,
} from './treeNavClasses';
import { TREE_NAV_SECTION } from './treeNavContext';
import type {
    TreeNavHandle,
    TreeNavMoveAnswer,
    TreeNavMoveRequest,
    TreeNavRow,
    TreeNavRowEndProps,
} from './types';

export type TreeNavProps = Omit<
    HTMLAttributes<HTMLUListElement>,
    'onSelect' | 'onDrop' | 'children'
> & {
    /** The tree's root, the `ul`. */
    ref?: Ref<HTMLUListElement>;
    /** Reaches one row by its key (`revealRow`). `ref` stays the list. */
    handleRef?: Ref<TreeNavHandle>;
    /** The rows, flat: a row names its parent by `parentKey`; siblings keep this order. */
    rows: TreeNavRow[];
    /** The key of the current page's row. Not read in `mode="select"`, where `selected` is. */
    current?: string;
    /**
     * What a row is: a page of the application (`navigation`, the default) or a record to pick
     * (`select`), whose rows are `aria-selected`, select on a press and on Enter, and draw no link.
     */
    mode?: 'navigation' | 'select';
    /** The key of the selected row, in `mode="select"` (the Vue `v-model:selected`). */
    selected?: string;
    /** Called with the key of the row a tree that selects selects. */
    onSelectedChange?: (selected: string | undefined) => void;
    /** The selected row while the parent gives no `selected`. */
    defaultSelected?: string;
    /** Whether a shut folder draws the sum of every count below it. */
    sumShut?: boolean;
    /** A row's menu. A row whose list is empty draws no kebab and opens no menu. */
    actions?: (row: TreeNavRow) => RowMenuAction[];
    /** Whether a row takes what is dragged over it. Without it no row is a drop target. */
    canDrop?: (row: TreeNavRow, event: DragEvent) => boolean;
    /** Whether rows can be moved, by drag and by the menu's "Move": all, or by a predicate. */
    movable?: boolean | ((row: TreeNavRow) => boolean);
    /**
     * A row was moved: its key, its new parent (`null` for the top), its index there, the row and
     * where it was. `false` puts it back; a string puts it back and is said as the reason; a
     * promise is waited for.
     */
    onMove?: (move: TreeNavMoveRequest) => TreeNavMoveAnswer;
    /** Above it a count reads `cap+`. Unset, the column's `countCap`, else 99. */
    countCap?: number;
    /** The keys of the open folders (the Vue `v-model:open`). */
    open?: string[];
    /** Called with the keys of the open folders on every change. */
    onOpenChange?: (open: string[]) => void;
    /** The open folders while the parent gives no `open`. */
    defaultOpen?: string[];
    /**
     * A row without a link was pressed, or Enter was pressed on it: its key. In `mode="select"`,
     * after `onSelectedChange` is called with it.
     */
    onSelect?: (key: string) => void;
    /** Something was dropped on a row that takes it: the row's key and the drop event. */
    onDrop?: (payload: { key: string; event: DragEvent }) => void;
    /** An `unloaded` folder opened, or its failed row was pressed: the folder's key. */
    onLoadChildren?: (key: string) => void;
    /** A row's leading glyph, in place of its `icon` (the Vue `#icon` slot). */
    icon?: (props: { row: TreeNavRow }) => ReactNode;
    /** The caller's content at a row's end, after its label and count, before its kebab (the Vue `#row-end` slot). */
    rowEnd?: (props: TreeNavRowEndProps) => ReactNode;
    /**
     * Called for a primary press without modifier keys on a row with a string `to`, after the
     * consumer's own `onClick`. Cancel the event and route. Given here it stands in for the one
     * `NavSidebar` delivers and overrides the application's link door. React-only.
     */
    onNavigate?: NavNavigate;
};

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long the pointer rests on one place before a pointer drag says it. */
const POINTER_REST_MS = 300;

/** Whether a node draws anything: nothing, a boolean, empty text and empty lists draw nothing. */
function drewSomething(node: ReactNode): boolean {
    if (node === null || node === undefined || typeof node === 'boolean' || node === '') {
        return false;
    }
    if (Array.isArray(node)) return node.some((each: ReactNode) => drewSomething(each));
    if (isValidElement<{ children?: ReactNode }>(node) && node.type === Fragment) {
        return drewSomething(node.props.children);
    }
    return true;
}

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** The menu's "Move" glyph: arrows up and down, as the page draws it. */
function MoveGlyph({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            <path d="M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4" />
        </svg>
    );
}

/** A row being moved: by the keyboard (drawn where it would land) or by a pointer (a ghost). */
interface Carry {
    key: string;
    label: string;
    by: 'key' | 'pointer';
    /** Where it would land, held by its neighbours. */
    place: TreeNavCarryPlace;
    /** Where it was when it was lifted. */
    home: TreeNavCarryPlace;
    /**
     * The shut rows the keyboard opened on the way, a leaf included: shut again if the carry is
     * put back, or if the row does not end in them.
     */
    opened: string[];
    /** The reading direction when it was lifted: the side arrows follow it. */
    dir: 'ltr' | 'rtl';
}
type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const NO_KEYS: string[] = [];

// The reading direction of a row: the side arrows follow it. The computed `direction` decides;
// the nearest `dir` attribute is read only when that is empty (jsdom).
function readingDir(element: Element): 'ltr' | 'rtl' {
    const computed = getComputedStyle(element).direction;
    const dir = computed === '' ? element.closest('[dir]')?.getAttribute('dir') : computed;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

/** An element's start corner: the left edge, or the right one in a right-to-left page. */
function startOf(el: HTMLElement, edge: 'top' | 'bottom' = 'top'): RowMenuPoint {
    const box = el.getBoundingClientRect();
    return { x: readingDir(el) === 'rtl' ? box.right : box.left, y: box[edge] };
}

/**
 * A folder tree for the navigation column: rows given flat, each naming its parent by
 * `parentKey`, drawn as the column's rows (nav's own class strings) under `NavSidebar`, one tree
 * per `TreeNavSection` or on its own. The Vue `TreeNav`, in the fixed translation: `open`,
 * `onOpenChange` and `defaultOpen` for the model, `selected`, `onSelectedChange` and
 * `defaultSelected` for the selected row, `onSelect` and `onDrop` for its events, and an `icon`
 * render prop for its slot.
 *
 * ROLES. The root is a `tree` and every row a `treeitem` with its level, its place among its
 * siblings, `aria-expanded` on a folder and `aria-owns` naming its open group. The current row is
 * `aria-current="page"`; nothing is `aria-selected`, unless the tree selects (below). `current` is
 * the caller's: the family reads no router. When it changes (and on mount) the folders that hold
 * it are opened, once.
 *
 * A TREE THAT SELECTS (`mode="select"`) picks a record rather than a page. Its root is
 * `aria-multiselectable="false"`, `selected` names the chosen row, which is `aria-selected="true"`
 * and every other row `aria-selected="false"` (a failed row neither), and no row is
 * `aria-current`: `current` is not read. A press or Enter on a row that is not disabled calls
 * `onSelectedChange` and then `onSelect`; no row is a link, so `to` is not drawn. The selected
 * row takes the current row's look, its folders open as the current row's do, and it is the tab
 * stop. A folder's chevron is a named button, "Expand {name}" or "Collapse {name}"
 * (`treeNavExpand`, `treeNavCollapse`), for a pointer and for a screen reader's reading cursor; it
 * stays out of the tab order, because the tree is one tab stop and ArrowRight and ArrowLeft open
 * and shut the folder, and it never keeps the focus: a press, or focus that reaches it some other
 * way (a screen reader's cursor), puts the focus on its row. Its hit area is 24px, as in every tree, wider than the
 * glyph. Space outside a running type-ahead prefix selects the row too. The row is named by its
 * label, its spoken count and its end (`aria-labelledby`), so the chevron's name is not part of
 * the row's.
 *
 * A ROW WITH `to` is a link drawn through the application's link door, as `NavItem`, and
 * `onNavigate` (here, or the column's) routes a plain press; a row without one, one whose route
 * object no link can draw, and every disabled row is a `div`, which calls `onSelect` on a press
 * and on Enter. A disabled row fades (`opacity-50`), stays focusable, still opens and shuts, and
 * takes no drop and calls nothing.
 *
 * THE KEYBOARD, on one tab stop (the current row, else the row focused last, else the first): the
 * tree view's keys from core's `treeNavKey` (ArrowUp and ArrowDown clamp, Home, End, ArrowRight
 * opens and enters, ArrowLeft shuts and climbs, following the reading direction, `*` opens the
 * siblings), type-ahead over the drawn names for half a second, and Shift+F10 or the ContextMenu
 * key for a row's menu. An arrow, Home or End with Alt, Ctrl or Meta is the browser's. A held key
 * moves but never opens or shuts. Shutting a folder that holds the focus hands it to the folder.
 *
 * THE CHEVRON AND THE KEBAB are `aria-hidden` pointer targets inside the row, never tab stops (in
 * a tree that selects the chevron is a named button, above). A
 * press on them never follows the row's link. The kebab takes the count's place on hover, on focus
 * and while the menu is open, and opens `actions(row)`; a right-click opens the same menu. On a
 * screen with no hover the current row draws its kebab after its count.
 *
 * COUNTS are drawn as the navigation row's pill, capped by `countCap`, else the column's cap, else
 * 99. A shut folder draws the sum of every count below it (`sumShut`, on by default), danger if
 * any of them is, and a screen reader hears it with the `treeNavSum` label. The tree adds its own
 * counts to the column's `onWaitingChange`.
 *
 * A NAME CUT SHORT is its row's accessible name in full, and a tooltip shows it while it is cut.
 *
 * IN THE RAIL only the top rows that carry an icon are drawn (with the `icon` prop, every top
 * row), flat, named by their label and count (a folder's sum), with no chevron, menu or drop.
 *
 * GOING TO A ROW. `handleRef` reaches `revealRow(key, { focus })`, which brings a drawn row into
 * view, gives it the focus on request and says whether it was there, and `list`, the `ul`.
 *
 * DROP TARGETS (`canDrop`). Something dragged from elsewhere with native drag and drop is asked
 * about on every `dragenter` and `dragover` over a row (`canDrop(row, event)`, the native event);
 * a row that takes it is marked, a refusal draws nothing and sets the drop effect to `none`, and a
 * drop calls `onDrop` with the row's key and the native event. A shut folder under the drag for
 * 700 ms opens; what the drag opened shuts again if it leaves the tree or is cancelled, and stays
 * open after a drop. No row is a target in the rail, in a drawer or while disabled.
 *
 * MOVING ROWS (`movable`, `true` or a predicate). A movable row (never a disabled one, and none in
 * the rail) is moved two ways, and either ends in `onMove` with its key, its new `parentKey`
 * (`null` for the top), its index among its new siblings, the caller's `row` and where it was
 * (`from`); the caller writes the rows (core's `moveTreeNavRow`) for a move it keeps, and answers,
 * and writes nothing for one it refuses. A POINTER drags it (core's `createPointerDrag`): the row
 * stays as a ghost at 40% with what it shows, a lifted copy follows the pointer, and over a row
 * the top quarter places it before that row, the bottom quarter after it (before the first child of an open folder) and
 * the middle half into it, marked as a drop target is; the row itself and its sub-rows refuse. The
 * KEYBOARD lifts it with the row menu's "Move" (the tree adds that menu row first): the row is
 * drawn where it would land, ArrowUp and ArrowDown move it through the places and clamp, ArrowRight
 * puts it into the row above, a leaf included (opening it when it is shut) and ArrowLeft one level
 * out, following the reading direction (a held arrow never opens one), Home goes to the first
 * place and End to the last place of the top level, Space or Enter drops, Tab drops and moves
 * on, and Escape puts it back and is cancelled in the capture phase (core's `carryEscapeGuard`).
 * Type-ahead, `*` and the menu key do nothing while a row is carried, and no row menu opens. A polite live region says each place; a hint bar under the tree names the
 * keys. The carry belongs to the row's key and ends, said as removed, only when the row leaves the
 * rows. A drop that changes nothing asks nothing.
 *
 * THE ANSWER. `onMove` is called once per drop that changes a row's place, as `Board`'s is: there is
 * no second event before or after it. Its answer decides: `true` or nothing keeps the move and the
 * drop is said; `false` puts the row back and says so as Escape does; a string puts the row back and
 * says "{label} was not moved: {reason}" assertively (`treeNavRefused`). A promise is waited for:
 * the row stays drawn where it was dropped, no row can be lifted or dragged, and the drop is said
 * once it settles; a rejection, or a throw, puts the row back as `false` does. A plain answer is
 * taken at once. Putting a row back also shuts the rows a keyboard carry opened on the way, a leaf
 * included, and the focus stays on the row, in its old place; a kept drop, or one where the row
 * was, shuts those the row does not end in. The reason is only said, never drawn: a caller who
 * wants a sighted person to read it shows it, a toast say. A handler that returns a value by
 * accident (`(move) => (last = move.key)` returns the key, a string) refuses the move, so return
 * nothing to keep it.
 *
 * THE ROW'S END (`rowEnd`). The caller's content after a row's label and count and before its
 * kebab: a badge, a word, a number that is not the count. It is given the row, its level, whether it
 * is current and whether it is an open folder, and adds only a box that keeps its width, so the label
 * is what is cut short. It is inside the treeitem, so its text joins the row's name, and it must hold
 * nothing that can be pressed or focused (a control inside a link is invalid, and a press on it would
 * start a drag). Its colours and their contrast are the caller's. It is drawn on every row of the
 * tree, on a row a keyboard carries and in the copy a pointer drags (a picture of the row); it is not
 * drawn in the rail, whose rows are an icon and a name, nor on a failed row. A `rowEnd` that returns
 * `null`, `undefined`, a boolean, `''`, an empty array or an empty fragment draws nothing.
 *
 * FOLDERS THAT LOAD THEIR CHILDREN (stage 15). A row marked `unloaded` is a folder before `rows`
 * holds its children. When it opens (a press, ArrowRight,
 * `*`, a drag's 700 ms, the current row's folders, or open at mount) the tree calls
 * `onLoadChildren` with its key, once per opening, and draws a spinner in the chevron's place, with
 * `aria-busy`, until the caller answers by changing `rows`: children (drawn under it), the flag
 * cleared with none (a row with no children), or `loadError` (a failed row one level down, a
 * treeitem in the arrow sequence whose press or Enter calls `onLoadChildren` again and puts the
 * focus on the folder). A polite status region says "Loading {name}…" after a second (core's
 * `TREE_NAV_LOADING_SAY_MS`) and the result at once. Focus never moves by itself; shutting a
 * loading folder cancels nothing, and the rail freezes the loads until the column returns. A
 * carried row never goes into a folder that waits. Clear `unloaded` when you answer, and
 * `loadError` when Try again asks: the tree does not ask again for a folder it saw answered before
 * that folder is shut, and draws the spinner again only once the error is gone.
 */
export function TreeNav({
    ref,
    handleRef,
    rows,
    current,
    mode = 'navigation',
    selected: selectedProp,
    onSelectedChange,
    defaultSelected,
    sumShut = true,
    actions,
    canDrop,
    movable = false,
    onMove,
    countCap,
    open: openProp,
    onOpenChange,
    defaultOpen,
    onSelect,
    onDrop,
    onLoadChildren,
    icon,
    rowEnd,
    onNavigate,
    className,
    onKeyDown,
    onFocus,
    onBlur,
    onContextMenu,
    onClickCapture,
    onDragStart,
    onDragEnter,
    onDragOver,
    onDragLeave,
    ...rest
}: TreeNavProps) {
    const labels = useFamilyLabels(TREE_NAV_LABELS);
    const linkDoor = useLinkDoor();
    const uid = useId();
    const collapsed = use(NAV_COLLAPSED);
    const drawer = use(NAV_DRAWER);
    const followed = use(NAV_FOLLOWED);
    const delivered = use(NAV_NAVIGATE);
    const columnCap = use(NAV_COUNT_CAP);
    const columnCounts = use(NAV_COUNTS);
    const section = use(TREE_NAV_SECTION);
    const navigate = onNavigate ?? delivered;

    const [open, setOpenList] = useControllableState<string[]>({
        value: openProp,
        defaultValue: defaultOpen ?? NO_KEYS,
        onChange: onOpenChange,
    });
    const [selected, setSelected] = useControllableState<string | undefined>({
        value: selectedProp,
        defaultValue: defaultSelected,
        onChange: onSelectedChange,
    });
    /** Whether the tree picks a record (`mode="select"`) rather than a page. */
    const selecting = mode === 'select';
    /** The row drawn as chosen: the selected one in a tree that selects, else the current one. */
    const chosen = selecting ? selected : current;
    /** A row was pressed or Enter was pressed on it: a tree that selects selects it first. */
    const choose = (key: string) => {
        if (selecting) setSelected(key);
        onSelect?.(key);
    };
    // The open list as of the latest request, for several requests in one handler.
    const openNow = useRef(open);
    useLayoutEffect(() => {
        openNow.current = open;
    }, [open]);

    /** The rows' elements, by key, while they are drawn. */
    const rowEls = useRef(new Map<string, HTMLElement>());
    const rootEl = useRef<HTMLUListElement | null>(null);
    /** The row that holds the focus, kept until the focus leaves the tree for an element. */
    const focusedRow = useRef<string | undefined>(undefined);

    const keyOf = useCallback((el: Element): string | undefined => {
        for (const [key, row] of rowEls.current) if (row === el) return key;
        return undefined;
    }, []);

    const changeOpen = (next: string[]) => {
        openNow.current = next;
        setOpenList(next);
    };
    const setOpen = (key: string, value: boolean) => {
        const now = openNow.current;
        if (now.includes(key) === value) return;
        changeOpen(value ? [...now, key] : now.filter((other) => other !== key));
    };

    const byKey = useMemo(() => new Map(rows.map((row) => [row.key, row])), [rows]);
    const place = useMemo(() => new Map(rows.map((row, index) => [row.key, index])), [rows]);
    const parents = useMemo(
        () =>
            new Set(
                rows.flatMap((row) =>
                    row.parentKey != null && byKey.has(row.parentKey) ? [row.parentKey] : [],
                ),
            ),
        [rows, byKey],
    );
    /** Every folder: a row another names as its parent, or one that waits for its children. */
    const folders = useMemo(
        () =>
            new Set([
                ...parents,
                ...rows.flatMap((row) => (row.unloaded === true ? [row.key] : [])),
            ]),
        [parents, rows],
    );
    const anyFolder = folders.size > 0;

    // ---- The carry (movable) -------------------------------------------------------------------

    const [carry, setCarryState] = useState<Carry | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    /** A drop the caller has not answered yet: the row is drawn where it was dropped. */
    const [pending, setPendingState] = useState<TreeNavMoveEvent | null>(null);
    const pendingRef = useRef<TreeNavMoveEvent | null>(null);
    const setPending = (next: TreeNavMoveEvent | null) => {
        pendingRef.current = next;
        setPendingState(next);
    };
    /** Whether a row can be moved: `movable` says so, it is not disabled, the tree is no rail. */
    const canMove = (row: TreeNavRow): boolean => {
        if (collapsed || row.disabled) return false;
        return typeof movable === 'function' ? movable(row) : movable;
    };
    const movableOn = movable !== false && !collapsed;
    const keyCarry = carry !== null && carry.by === 'key' && byKey.has(carry.key) ? carry : null;
    /**
     * The rows as drawn: during a keyboard carry, with the carried row where it would land, and
     * while a drop waits for its answer, with the row where it was dropped.
     */
    const drawnRows = useMemo(() => {
        if (keyCarry === null) {
            return pending !== null && byKey.has(pending.key)
                ? moveTreeNavRow(rows, pending)
                : rows;
        }
        const at = treeNavCarryResolve(rows, keyCarry.key, keyCarry.place);
        return moveTreeNavRow(rows, { key: keyCarry.key, ...at });
    }, [rows, byKey, keyCarry, pending]);
    /** The open folders as drawn: a row carried by the keyboard is drawn shut. */
    const drawnOpen = useMemo(
        () => (keyCarry === null ? open : open.filter((key) => key !== keyCarry.key)),
        [open, keyCarry],
    );

    const hasIcon = (row: TreeNavRow) => row.icon !== undefined || icon !== undefined;

    const visible: TreeRow<TreeNavRow>[] = useMemo(() => {
        if (!collapsed) return treeNavVisible(drawnRows, drawnOpen);
        const top = treeNavVisible(rows, []).filter(
            (row) => row.row.icon !== undefined || icon !== undefined,
        );
        return top.map((row, index) => ({
            ...row,
            level: 1,
            setSize: top.length,
            position: index + 1,
            hasChildren: false,
            open: false,
            parent: null,
        }));
    }, [collapsed, rows, drawnRows, drawnOpen, icon]);

    /** The folders drawn open that wait for their children: a spinner, or a failed row under them. */
    /**
     * The folders whose load was answered in this opening (children arrived, or none did): they
     * wait for nothing more until they are shut, even if the caller left them flagged and their
     * children leave.
     */
    const [answered, setAnswered] = useState<ReadonlySet<string>>(() => new Set());
    const drawnPhases = useMemo(() => treeNavLoadPhases(visible, answered), [visible, answered]);
    /** The rows drawn with a row under them, a carried row included. */
    const drawnHolders = useMemo(
        () =>
            new Set(visible.flatMap((tree) => (tree.parent === null ? [] : [String(tree.parent)]))),
        [visible],
    );
    /** The rows the keyboard walks: the drawn rows and every failed row. */
    const walked = useMemo(() => treeNavWithFailed(visible, drawnPhases), [visible, drawnPhases]);

    const counts = useMemo(
        () => treeNavCounts(drawnRows, collapsed ? [] : drawnOpen, sumShut),
        [drawnRows, collapsed, drawnOpen, sumShut],
    );
    const cap = countCap ?? columnCap ?? 99;

    // The column's `onWaitingChange`: every count of the tree, shown or summed.
    const counted = navCountTotal(rows);
    useLayoutEffect(
        () => (counted > 0 ? columnCounts?.register(counted) : undefined),
        [columnCounts, counted],
    );

    // The section's heading: the tree's total, danger if any count is.
    const totalTone = rows.some((row) => isNavCount(row.count) && row.countTone === 'danger')
        ? 'danger'
        : 'neutral';
    useLayoutEffect(
        () => section?.register({ count: counted, tone: totalTone }),
        [section, counted, totalTone],
    );

    // The current row's folders open once, when it is named, and again only when the rows first
    // place it under folders they did not name before (rows that arrive after the key). In a
    // layout effect, so the shut folders are never painted.
    const currentChain =
        chosen === undefined ? undefined : [chosen, ...treeNavAncestors(rows, chosen)].join('\n');
    useLayoutEffect(() => {
        if (chosen === undefined) return;
        const have = new Set(openNow.current);
        const missing = treeNavAncestors(rows, chosen).filter((folder) => !have.has(folder));
        if (missing.length > 0) changeOpen([...openNow.current, ...missing]);
        // The chain names the chosen row and its folders; a new copy of the same rows changes
        // nothing.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentChain]);

    // A row that held the focus and is no longer drawn hands it on: to its nearest drawn folder
    // when a folder above it shut, to a sibling or its parent when it left the rows (core's
    // treeNavRefocus). Only while the tree holds the focus: the row itself, or nothing at all
    // once the row's element is gone.
    const drawnBefore = useRef(walked);
    useLayoutEffect(() => {
        const before = drawnBefore.current;
        drawnBefore.current = walked;
        const key = focusedRow.current;
        if (key === undefined || before === walked) return;
        const active = document.activeElement;
        const holds =
            active === null || active === document.body || active === rowEls.current.get(key);
        if (!holds) return;
        const drawn = new Set(walked.map((row) => row.row.key));
        const to = treeNavRefocus(before, rows, drawn, key);
        // A row drawn anew in another level (a move) is a new element: the focus goes back.
        const el = to === undefined ? undefined : rowEls.current.get(to);
        if (el !== undefined && el !== document.activeElement) el.focus();
    }, [walked, rows]);

    const [lastFocused, setLastFocused] = useState<string>();
    const entry = treeNavEntry(walked, chosen, lastFocused);

    // ---- The menu ------------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string>();
    /** A row's menu: the tree's own "Move" first on a movable row, then the caller's `actions`. */
    const actionsOf = (key: string | undefined): RowMenuAction[] => {
        const row = key === undefined ? undefined : byKey.get(key);
        if (row === undefined || collapsed) return [];
        const own = actions?.(row) ?? [];
        if (!canMove(row)) return own;
        const move: RowMenuAction = {
            label: labels.treeNavMove,
            icon: MoveGlyph,
            testid: 'tree-nav-move',
            handler: () => setLiftAsked(row.key),
        };
        return [move, ...own];
    };
    /** The key the menu's "Move" asked to lift; the carry below takes it after the render. */
    const [liftAsked, setLiftAsked] = useState<string | null>(null);
    /** Whether any row can have a menu: the caller's actions, or the tree's own "Move". */
    const anyMenu = actions !== undefined || movable !== false;
    const openMenu = (key: string, at: RowMenuPoint): boolean => {
        if (actionsOf(key).length === 0) return false;
        setMenuKey(key);
        setMenuPoint(at);
        setMenuOpen(true);
        return true;
    };
    const latestOpenMenu = useRef(openMenu);
    useEffect(() => {
        latestOpenMenu.current = openMenu;
    });
    const returnFocus = () => {
        const el = menuKey === undefined ? undefined : rowEls.current.get(menuKey);
        return el !== undefined && el.isConnected ? el : null;
    };

    // Each row with a menu is a target of core's registry, so a second right-click switches to it.
    const registered = useRef(new Map<HTMLElement, () => void>());
    const withMenus = anyMenu && !collapsed;
    useEffect(() => {
        const wanted = new Set<HTMLElement>();
        if (withMenus) {
            for (const el of rowEls.current.values()) {
                wanted.add(el);
                if (registered.current.has(el)) continue;
                registered.current.set(
                    el,
                    registerMenuTarget(
                        el,
                        (at) => {
                            const found = keyOf(el);
                            if (found === undefined || !latestOpenMenu.current(found, at)) {
                                return false;
                            }
                        },
                        { ownLink: true },
                    ),
                );
            }
        }
        for (const [el, release] of registered.current) {
            if (wanted.has(el)) continue;
            release();
            registered.current.delete(el);
        }
    });
    useEffect(() => {
        const held = registered.current;
        return () => {
            for (const release of held.values()) release();
            held.clear();
        };
    }, []);

    // ---- The keyboard --------------------------------------------------------------------------

    const prefix = useRef('');
    const prefixTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const focusRow = (key: string) => rowEls.current.get(key)?.focus();
    useImperativeHandle(handleRef, () => ({
        revealRow(key, options) {
            const el = byKey.has(key) ? rowEls.current.get(key) : undefined;
            if (el === undefined) return false;
            el.scrollIntoView?.({ block: 'nearest' });
            // The row the focus is on is the tab stop.
            if (options?.focus) el.focus({ preventScroll: true });
            return true;
        },
        get list() {
            return rootEl.current;
        },
    }));

    function rowAt(target: EventTarget | null): HTMLElement | null {
        if (!(target instanceof Element)) return null;
        const row = target.closest<HTMLElement>('[data-slot="tree-nav-row"]');
        return row !== null && keyOf(row) !== undefined ? row : null;
    }

    function typeAhead(event: KeyboardEvent<HTMLUListElement>, at: string) {
        if (event.key === ' ' && prefix.current === '') return;
        event.preventDefault();
        prefix.current += event.key;
        clearTimeout(prefixTimer.current);
        prefixTimer.current = setTimeout(() => {
            prefix.current = '';
        }, TREE_NAV_TYPEAHEAD_MS);
        const found = treeNavTypeAhead(
            walked.map((row) => row.row.label),
            walked.findIndex((row) => row.row.key === at),
            prefix.current,
        );
        if (found >= 0) focusRow(walked[found]!.row.key);
    }

    function apply(move: TreeNavMove, held: boolean) {
        if (move.kind === 'focus') {
            focusRow(move.key);
            return;
        }
        if (held) return;
        if (move.kind === 'open') setOpen(move.key, true);
        else if (move.kind === 'close') setOpen(move.key, false);
        else {
            const now = openNow.current;
            changeOpen([...now, ...move.keys.filter((key) => !now.includes(key))]);
        }
    }

    function handleKeyDown(event: KeyboardEvent<HTMLUListElement>) {
        onKeyDown?.(event);
        const el = rowAt(event.target);
        if (el === null || el !== event.target) return;
        const key = keyOf(el)!;
        const folder = treeNavFailedOf(key);
        if (folder !== undefined) {
            if (carryRef.current === null) failedKeyDown(event, el, key, folder);
            return;
        }
        const row = byKey.get(key);
        if (row === undefined) return;
        if (carryRef.current !== null) {
            carryKeyDown(event, el);
            return;
        }
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        const menuKeyPressed =
            event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified);
        if (menuKeyPressed) {
            if (actionsOf(key).length === 0) return;
            event.preventDefault();
            if (event.repeat) return;
            holdKeyContextmenu(el.ownerDocument);
            // The row may have been scrolled out of sight since it took the focus.
            el.scrollIntoView?.({ block: 'nearest' });
            openMenu(key, startOf(el));
            return;
        }
        if (event.key === 'Enter') {
            if (!modified && el.tagName === 'DIV' && !row.disabled) choose(key);
            return;
        }
        if (selecting && event.key === ' ' && !modified && prefix.current === '') {
            // In a tree that selects, Space outside a running type-ahead prefix selects the row.
            event.preventDefault();
            if (!event.repeat && !row.disabled) choose(key);
            return;
        }
        if (modified) return;
        walk(event, el, key);
    }

    /** The tree view's keys and type-ahead on a row, a failed row included. */
    function walk(event: KeyboardEvent<HTMLUListElement>, el: HTMLElement, key: string) {
        const move = treeNavKey(event.key, walked, key, readingDir(el));
        if (move !== null) {
            event.preventDefault();
            apply(move, event.repeat);
            return;
        }
        if (NAV_KEYS.has(event.key) || event.key === '*') {
            // An end, a leaf, a shut top row, an open folder with nothing drawn in it or no shut
            // sibling: the key is the tree's and does nothing.
            event.preventDefault();
            return;
        }
        if (event.key.length === 1) typeAhead(event, key);
    }

    /** A failed row: Enter tries again; it has no menu; the arrows and type-ahead walk on. */
    function failedKeyDown(
        event: KeyboardEvent<HTMLUListElement>,
        el: HTMLElement,
        key: string,
        folder: string,
    ) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) retry(folder);
            return;
        }
        walk(event, el, key);
    }

    // ---- Folders that load their children ------------------------------------------------------

    /**
     * The folders that wait, read from the caller's rows and `open` rather than from what is
     * drawn, so a row drawn shut while the keyboard carries it is still the opening it was.
     */
    const loadVisible = useMemo(() => treeNavVisible(rows, open), [rows, open]);
    const loadPhases = useMemo(
        () => treeNavLoadPhases(loadVisible, answered),
        [loadVisible, answered],
    );
    const phasesSeen = useRef<ReadonlyMap<string, TreeNavLoadPhase>>(new Map());
    /** The second before "Loading {name}…" is said, by folder. */
    const loadClocks = useRef(new Map<string, ReturnType<typeof setTimeout>>());
    /** The folders whose "Loading {name}…" was said in this wait: once per opening, not per clock. */
    const loadSaid = useRef(new Set<string>());
    /** What the status region says: the loads' words, never the carry's. */
    const [status, setStatus] = useState('');
    const sayStatus = (text: string) =>
        setStatus((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    const latestLoad = useRef({ onLoadChildren, byKey, labels });
    useEffect(() => {
        latestLoad.current = { onLoadChildren, byKey, labels };
    });
    // Asks for the folders that began to wait, and says what came of the ones that did. Frozen in
    // the rail, which opens nothing: a folder still loading is not asked again on the way back, a
    // failed one stays failed, and an answer that arrived meanwhile is said when the column returns.
    useEffect(() => {
        if (collapsed) return;
        const clocks = loadClocks.current;
        const saidOnce = loadSaid.current;
        const stopClock = (key: string) => {
            clearTimeout(clocks.get(key));
            clocks.delete(key);
        };
        const nameOf = (key: string) => latestLoad.current.byKey.get(key)?.label ?? '';
        const news = treeNavLoadNews(phasesSeen.current, loadPhases, loadVisible);
        phasesSeen.current = loadPhases;
        for (const key of [...clocks.keys()]) {
            if (loadPhases.get(key) !== 'loading') stopClock(key);
        }
        for (const key of [...saidOnce]) {
            if (loadPhases.get(key) !== 'loading') saidOnce.delete(key);
        }
        let nextAnswered: Set<string> | null = null;
        const openKeys = new Set(open);
        for (const key of answered) {
            if (!openKeys.has(key)) (nextAnswered ??= new Set(answered)).delete(key);
        }
        const said: string[] = [];
        for (const item of news) {
            if (item.kind === 'ask') {
                latestLoad.current.onLoadChildren?.(item.key);
            } else if (item.kind !== 'loading') {
                if (item.kind === 'loaded' || item.kind === 'empty') {
                    (nextAnswered ??= new Set(answered)).add(item.key);
                }
                said.push(treeNavLoadWords(item, nameOf(item.key), latestLoad.current.labels));
            }
        }
        // Every folder that loads has its clock, once per opening: one whose clock went with the
        // effects (StrictMode, or an Activity hidden and shown) is armed again, and said once.
        for (const [key, phase] of loadPhases) {
            if (phase !== 'loading' || clocks.has(key) || saidOnce.has(key)) continue;
            clocks.set(
                key,
                setTimeout(() => {
                    clocks.delete(key);
                    if (phasesSeen.current.get(key) !== 'loading') return;
                    saidOnce.add(key);
                    sayStatus(
                        treeNavLoadWords(
                            { kind: 'loading', key },
                            nameOf(key),
                            latestLoad.current.labels,
                        ),
                    );
                }, TREE_NAV_LOADING_SAY_MS),
            );
        }
        // The words and the answered folders follow a change of the rows, which only an effect
        // sees; one region, one render.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
        if (said.length > 0) sayStatus(said.join(' '));
        if (nextAnswered !== null) setAnswered(nextAnswered);
    }, [collapsed, loadPhases, loadVisible, open, answered]);
    useEffect(() => {
        const clocks = loadClocks.current;
        return () => {
            for (const clock of clocks.values()) clearTimeout(clock);
            clocks.clear();
        };
    }, []);

    /** A failed row's press or Enter: the focus goes to its folder, which is asked again. */
    function retry(folder: string) {
        focusRow(folder);
        onLoadChildren?.(folder);
    }

    // ---- Moving rows ---------------------------------------------------------------------------

    const [announcement, setAnnouncement] = useState('');
    /** The assertive region: the reason a caller refused a move. */
    const [alertText, setAlertText] = useState('');
    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stopRest = () => {
        clearTimeout(restTimer.current);
        restTimer.current = undefined;
    };
    const sayAlert = (text: string) => {
        stopRest();
        setAlertText((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    };
    /** Writes a line to the live region; the same line twice is still a change, read again. */
    const say = (text: string) => {
        stopRest();
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    };
    /** A pointer drag says a place once the pointer has rested on it. */
    const sayAtRest = (text: string) => {
        stopRest();
        restTimer.current = setTimeout(() => {
            if (carryRef.current?.by === 'pointer') say(text);
        }, POINTER_REST_MS);
    };

    /** A carry's line for a place: the folder's sentence, or the top's. */
    const carryLine = (
        which: CarryLine,
        key: string,
        label: string,
        place: TreeNavCarryPlace,
    ): string => {
        const words = treeNavCarryWords(rows, key, place);
        const template =
            words.folder === null ? labels[`treeNav${which}Top`] : labels[`treeNav${which}In`];
        return formatLabel(template, {
            label,
            folder: words.folder ?? '',
            position: words.position,
            count: words.count,
        });
    };

    // The carried row is focused again after it was drawn anew (a move to another level).
    const pendingFocus = useRef<string | undefined>(undefined);
    const [focusTick, setFocusTick] = useState(0);
    const refocusCarried = (key: string) => {
        pendingFocus.current = key;
        setFocusTick((tick) => tick + 1);
    };
    useLayoutEffect(() => {
        const key = pendingFocus.current;
        if (key === undefined) return;
        pendingFocus.current = undefined;
        const el = rowEls.current.get(key);
        if (el !== undefined && document.activeElement !== el) el.focus();
    });
    void focusTick;

    const dragRef = useRef<FamilyPointerDrag | null>(null);
    const [pointerTarget, setPointerTargetState] = useState<TreeNavPointerTarget | null>(null);
    const pointerTargetRef = useRef<TreeNavPointerTarget | null>(null);
    const setPointerTarget = (next: TreeNavPointerTarget | null) => {
        pointerTargetRef.current = next;
        setPointerTargetState(next);
    };
    const lastPoint = useRef<DragPoint | null>(null);
    const scrollWatch = useRef<(() => void) | null>(null);
    const stopPointerWatch = () => {
        setPointerTarget(null);
        lastPoint.current = null;
        if (scrollWatch.current !== null) {
            window.removeEventListener('scroll', scrollWatch.current, true);
            scrollWatch.current = null;
        }
    };

    function cancel(focus: boolean) {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        stopPointerWatch();
        if (current.by === 'pointer') dragRef.current?.cancel();
        if (current.opened.length > 0) {
            changeOpen(openNow.current.filter((key) => !current.opened.includes(key)));
        }
        say(carryLine('Cancelled', current.key, current.label, current.home));
        if (focus) refocusCarried(current.key);
    }

    function lift(key: string, by: 'key' | 'pointer'): boolean {
        const row = byKey.get(key);
        // No row is lifted while a drop waits for its answer.
        if (row === undefined || !canMove(row) || pendingRef.current !== null) return false;
        if (carryRef.current !== null) cancel(false);
        const home = treeNavCarryHome(rows, key);
        setCarry({
            key,
            label: row.label,
            by,
            place: home,
            home,
            opened: [],
            dir: rootEl.current === null ? 'ltr' : readingDir(rootEl.current),
        });
        say(carryLine('PickedUp', key, row.label, home));
        return true;
    }

    /**
     * The menu's "Move": the row is lifted where it is, and keeps the focus the menu gives back.
     * The row is focused again only after the menu has closed, a task later: focused while the
     * menu is still open, the menu's focus scope would take the focus back, and the blur would
     * put the row down.
     */
    function liftByKey(key: string) {
        if (!lift(key, 'key')) return;
        setTimeout(() => {
            if (carryRef.current?.key === key) refocusCarried(key);
        }, 0);
    }

    useEffect(() => {
        if (liftAsked === null) return;
        setLiftAsked(null);
        liftByKey(liftAsked);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the menu's request lifts
    }, [liftAsked]);

    /**
     * After a drop that keeps the row, shut every row the carry opened that is not `parentKey` or
     * one of its ancestors: the place the row ends at stays in sight, and nothing it only passed
     * through stays open.
     */
    function shutOpened(current: Carry, parentKey: string | null) {
        if (current.opened.length === 0) return;
        const keep = new Set(
            parentKey === null ? [] : [parentKey, ...treeNavAncestors(rows, parentKey)],
        );
        changeOpen(openNow.current.filter((key) => !current.opened.includes(key) || keep.has(key)));
    }

    function drop(focus: boolean) {
        const current = carryRef.current;
        if (current === null) return;
        // A place a pointer rested on is not said once the row is dropped, whatever the answer.
        stopRest();
        setCarry(null);
        stopPointerWatch();
        const row = byKey.get(current.key);
        if (row === undefined) return;
        const at = treeNavCarryResolve(rows, current.key, current.place);
        const from = treeNavCarryResolve(rows, current.key, treeNavCarryHome(rows, current.key));
        // Said from the rows as they are before the caller writes the move.
        const dropped = carryLine('Dropped', current.key, current.label, current.place);
        // Said from these rows too: a refused row is back where it was in them.
        const cancelled = carryLine('Cancelled', current.key, current.label, current.home);
        // A pointer drop's row that holds the focus may be drawn out of sight while the answer
        // waits (inside a shut folder); a refusal gives the focus back to it in its old place.
        const held =
            current.by === 'pointer' && document.activeElement === rowEls.current.get(current.key);
        if (at.parentKey === from.parentKey && at.index === from.index) {
            shutOpened(current, from.parentKey);
            say(dropped);
            if (focus) refocusCarried(current.key);
            return;
        }
        const settle = (answer: boolean | string | void) => {
            setPending(null);
            if (answer === false || typeof answer === 'string') {
                if (current.opened.length > 0) {
                    changeOpen(openNow.current.filter((key) => !current.opened.includes(key)));
                }
                if (typeof answer === 'string') {
                    sayAlert(
                        formatLabel(labels.treeNavRefused, {
                            label: current.label,
                            reason: answer,
                        }),
                    );
                } else {
                    say(cancelled);
                }
            } else {
                shutOpened(current, at.parentKey);
                say(dropped);
            }
            const refused = answer === false || typeof answer === 'string';
            if (focus || (refused && held)) refocusCarried(current.key);
        };
        let answer: TreeNavMoveAnswer;
        try {
            answer = onMove?.({ key: current.key, ...at, row, from });
        } catch {
            settle(false);
            return;
        }
        if (!isThenable(answer)) {
            settle(answer);
            return;
        }
        setPending({ key: current.key, ...at });
        answer.then(settle, () => settle(false));
    }

    // The carried row leaving the caller's rows ends the carry, and says so.
    const carriedGone = carry !== null && !byKey.has(carry.key);
    useLayoutEffect(() => {
        const current = carryRef.current;
        if (!carriedGone || current === null) return;
        setCarry(null);
        stopPointerWatch();
        if (current.by === 'pointer') dragRef.current?.cancel();
        say(formatLabel(labels.sortableListRemoved, { label: current.label }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the removal says it
    }, [carriedGone]);

    /** A key while a row is carried: the carried-item rule, with a depth axis. */
    function carryKeyDown(event: KeyboardEvent<HTMLUListElement>, el: HTMLElement) {
        const current = carryRef.current!;
        // While a pointer drags, the keys move nothing; Space and Enter would press the row.
        if (current.by === 'pointer') {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        if (keyOf(el) !== current.key) return;
        if (isHeldCarryKey(event.nativeEvent)) {
            event.preventDefault();
            return;
        }
        if (event.key === ' ' || event.key === 'Enter') {
            // Enter would follow the row's link; the key drops instead.
            event.preventDefault();
            drop(true);
            return;
        }
        if (event.key === 'Tab') {
            // Dropped where it is; the browser's own Tab then moves on.
            drop(false);
            return;
        }
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            // The menu key opens nothing while a row is carried, on keydown or on the contextmenu a
            // platform raises after the key comes up.
            event.preventDefault();
            if (!event.repeat) holdKeyContextmenu(el.ownerDocument);
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const step = treeNavCarryKey(
            rows,
            openNow.current,
            current.key,
            current.place,
            event.key,
            current.dir,
        );
        if (step === null) {
            // Type-ahead and `*` do nothing while a row is carried.
            if (event.key.length === 1) event.preventDefault();
            return;
        }
        event.preventDefault();
        // The row it goes into, a shut leaf included, is opened so that the row stays in sight
        // there; a held key moves but never opens one (the tree's own rule).
        const into = treeNavCarryResolve(rows, current.key, step.place).parentKey;
        const opens = into !== null && !openNow.current.includes(into) ? into : undefined;
        if (event.repeat && opens !== undefined) return;
        if (opens !== undefined) {
            setOpen(opens, true);
            setCarry({ ...current, place: step.place, opened: [...current.opened, opens] });
        } else {
            setCarry({ ...current, place: step.place });
        }
        refocusCarried(current.key);
        say(carryLine('Moved', current.key, current.label, step.place));
    }

    /** The focus leaving a carried row by anything but Tab (a press elsewhere) puts it back. */
    const carryBlurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function carryBlur(event: FocusEvent<HTMLUListElement>) {
        const current = carryRef.current;
        const el = rowAt(event.target);
        if (current?.by !== 'key' || el === null || keyOf(el) !== current.key) return;
        // Later than the refocus after a move, which happens in a layout effect.
        clearTimeout(carryBlurTimer.current);
        carryBlurTimer.current = setTimeout(() => {
            if (
                carryRef.current === current &&
                document.activeElement !== rowEls.current.get(current.key)
            ) {
                latestCancel.current(false);
            }
        }, 0);
    }
    const latestCancel = useRef(cancel);
    useLayoutEffect(() => {
        latestCancel.current = cancel;
    });

    /** A press on a row while one is carried by the keyboard follows nothing: on it, it drops. */
    function handleClickCapture(event: MouseEvent<HTMLUListElement>) {
        onClickCapture?.(event);
        const current = carryRef.current;
        if (current?.by !== 'key') return;
        const el = rowAt(event.target);
        if (el === null) return;
        event.preventDefault();
        event.stopPropagation();
        if (keyOf(el) === current.key) drop(true);
    }

    // While a row is carried by the keyboard, an Escape from anywhere inside the tree ends the
    // carry and is hidden from a dialog or a panel around it (core's `carryEscapeGuard`).
    const onGuardEscape = useRef<(event: globalThis.KeyboardEvent) => void>(() => {});
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(event.target === rowEls.current.get(current.key));
        };
    });
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => rootEl.current,
            (event) => onGuardEscape.current(event),
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const keyCarrying = carry?.by === 'key';
    useEffect(() => {
        if (keyCarrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [keyCarrying]);

    // ---- The pointer ---------------------------------------------------------------------------

    const visibleNow = useRef(visible);
    useLayoutEffect(() => {
        visibleNow.current = visible;
    });

    /** The pointer's place, worked out again from the rows' rects (after a move or a scroll). */
    function aim() {
        const current = carryRef.current;
        const box = rootEl.current;
        const point = lastPoint.current;
        if (current?.by !== 'pointer' || point === null || box === null) {
            setPointerTarget(null);
            return;
        }
        const outer = box.getBoundingClientRect();
        if (point.x < outer.left || point.x > outer.right) {
            setPointerTarget(null);
            return;
        }
        const drawn = visibleNow.current;
        const rects = drawn.map((tree) => {
            const rect = rowEls.current.get(tree.row.key)?.getBoundingClientRect();
            return { top: rect?.top ?? 0, bottom: rect?.bottom ?? 0 };
        });
        const before = pointerTargetRef.current;
        const next = treeNavPointerPlace(rows, drawn, rects, point.y, current.key);
        const same =
            before !== null &&
            next !== null &&
            before.into === next.into &&
            before.line?.key === next.line?.key &&
            before.line?.edge === next.line?.edge;
        if (same) return;
        setPointerTarget(next);
        if (next === null) return;
        setCarry({ ...current, place: next.place });
        sayAtRest(carryLine('Moved', current.key, current.label, next.place));
    }
    const latestAim = useRef(aim);
    useLayoutEffect(() => {
        latestAim.current = aim;
    });

    const drag = usePointerDrag(rootEl, {
        containers: () => {
            const element = rootEl.current;
            if (element === null) return [];
            const items = visibleNow.current.flatMap((tree) => {
                const row = rowEls.current.get(tree.row.key);
                return row === undefined ? [] : [{ id: tree.row.key, element: row }];
            });
            return [{ id: 'tree', element, items }];
        },
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') {
                if (!lift(state.id, 'pointer')) {
                    dragRef.current?.cancel();
                    return;
                }
                if (scrollWatch.current === null) {
                    const watch = () => latestAim.current();
                    scrollWatch.current = watch;
                    window.addEventListener('scroll', watch, true);
                }
            }
            if (state.point !== null) {
                lastPoint.current = state.point;
                aim();
            }
        },
        onDrop: ({ id }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            aim();
            if (pointerTargetRef.current === null) cancel(false);
            else drop(false);
        },
        onCancel: ({ id, reason }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            // The Escape is stopped; its repeats are too, as for a carry the keys ended.
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(false);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';

    /** A row's `onPointerDown`: a movable row is pressed, unless on its chevron or kebab. */
    function pressOfRow(row: TreeNavRow) {
        if (!canMove(row)) return undefined;
        return (event: ReactPointerEvent<HTMLElement>) => {
            if (carryRef.current?.by === 'key') return;
            const target = event.target;
            if (
                target instanceof Element &&
                target.closest('[data-slot="tree-nav-toggle"], [data-slot="tree-nav-more"]') !==
                    null
            ) {
                return;
            }
            drag.press(event, row.key);
        };
    }

    // The copy under the pointer: the row's rect at the press, moved by the pointer's travel. It
    // follows every state the engine publishes, a re-measure after a scroll included.
    const copyHost = useRef<HTMLLIElement | null>(null);
    const dragState = drag.state;
    const showCopy = pointerDragging && dragState.origin !== null;
    useLayoutEffect(() => {
        const { origin, translate } = dragState;
        const element = copyHost.current;
        const anchor = rootEl.current;
        if (element === null || anchor === null || origin === null) return;
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left + translate.x}px`;
        element.style.top = `${origin.top - box.top + translate.y}px`;
        element.style.width = `${origin.width}px`;
        element.style.height = `${origin.height}px`;
    }, [dragState, showCopy]);
    // The copy's content: a picture of the dragged row (core's `dragCopyOf`), built once when the
    // copy appears, never the row drawn a second time, so the rows' own elements stay the rows'.
    const copiedKey = showCopy ? (carry?.key ?? null) : null;
    useLayoutEffect(() => {
        const host = copyHost.current;
        const source = copiedKey === null ? undefined : rowEls.current.get(copiedKey);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.add(...TREE_NAV_ROW_LIFTED.split(' '));
        host.replaceChildren(copy);
    }, [copiedKey]);

    useEffect(
        () => () => {
            clearTimeout(restTimer.current);
            clearTimeout(carryBlurTimer.current);
            if (scrollWatch.current !== null) {
                window.removeEventListener('scroll', scrollWatch.current, true);
            }
        },
        [],
    );

    // ---- Cut names -----------------------------------------------------------------------------

    const [cut, setCut] = useState<ReadonlySet<string>>(() => new Set());
    function measure(el: HTMLElement) {
        const key = keyOf(el);
        const label = el.querySelector<HTMLElement>('[data-slot="tree-nav-label"]');
        if (key === undefined || label === null) return;
        const now = label.scrollWidth > label.clientWidth;
        setCut((was) => {
            if (now === was.has(key)) return was;
            const next = new Set(was);
            if (now) next.add(key);
            else next.delete(key);
            return next;
        });
    }

    // Focus that moves to an element outside the tree ends the hold at once; focus that goes to
    // nothing ends it a task later, unless the row is still the page's focus (the window lost
    // it), so a row removed while it holds the focus still hands it on.
    const blurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function handleFocus(event: FocusEvent<HTMLUListElement>) {
        onFocus?.(event);
        const el = rowAt(event.target);
        if (el === null) return;
        clearTimeout(blurTimer.current);
        focusedRow.current = keyOf(el);
        setLastFocused(focusedRow.current);
        measure(el);
    }

    function handleBlur(event: FocusEvent<HTMLUListElement>) {
        onBlur?.(event);
        carryBlur(event);
        const to = event.relatedTarget;
        if (to instanceof Node && rootEl.current?.contains(to)) return;
        clearTimeout(blurTimer.current);
        if (to !== null) focusedRow.current = undefined;
        else
            blurTimer.current = setTimeout(() => {
                // A blur that left the row the page's focus (the window lost it) keeps the hold.
                const key = focusedRow.current;
                if (key === undefined || document.activeElement !== rowEls.current.get(key)) {
                    focusedRow.current = undefined;
                }
            }, 0);
    }

    function handleContextMenu(event: MouseEvent<HTMLUListElement>) {
        onContextMenu?.(event);
        const el = rowAt(event.target);
        if (el === null) return;
        if (carryRef.current !== null) {
            // No row menu opens while a row is carried, from the menu key or a right press.
            event.preventDefault();
            return;
        }
        const key = keyOf(el)!;
        if (actionsOf(key).length === 0) return;
        if (keepsBrowserMenu(event.nativeEvent, el, { ownLink: true })) return;
        event.preventDefault();
        openMenu(key, rowMenuPoint(event.nativeEvent, el) ?? startOf(el));
    }

    // ---- Drop ----------------------------------------------------------------------------------

    const [marked, setMarked] = useState<string>();
    const markedNow = useRef<string | undefined>(undefined);
    const underDrag = useRef<string | undefined>(undefined);
    const dragTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const dragOpened = useRef(new Set<string>());
    const onDragend = useRef<(() => void) | null>(null);
    /**
     * How deep the drag is inside the tree: one up for every `dragenter` the root hears, one down
     * for every `dragleave`. The drag model fires the enter on the new element before the leave on
     * the old one, so a crossing inside the tree never brings it to 0, and no `relatedTarget` is
     * read.
     */
    const dragDepth = useRef(0);
    /**
     * The end a `dragleave` that brought the depth to 0 asks for, a task later. Only an engine
     * that fired the leave before the enter (the reverse of the model's order) needs it: its next
     * `dragenter` cancels the end.
     */
    const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** A drag that started on one of the tree's own rows: not a drop from elsewhere, so ignored. */
    const ownDragEnd = useRef<(() => void) | null>(null);

    const dropOn = canDrop !== undefined && !collapsed && !drawer;
    const mark = (key: string | undefined) => {
        markedNow.current = key;
        setMarked(key);
    };
    const stopTimer = () => {
        clearTimeout(dragTimer.current);
        dragTimer.current = undefined;
    };
    function endDrag(keepOpened: boolean) {
        stopTimer();
        dragDepth.current = 0;
        clearTimeout(leaveTimer.current);
        leaveTimer.current = undefined;
        mark(undefined);
        underDrag.current = undefined;
        if (!keepOpened && dragOpened.current.size > 0) {
            const opened = dragOpened.current;
            changeOpen(openNow.current.filter((key) => !opened.has(key)));
        }
        dragOpened.current = new Set();
        if (onDragend.current !== null) {
            document.removeEventListener('dragend', onDragend.current);
            onDragend.current = null;
        }
    }
    const latestEnd = useRef(endDrag);
    useEffect(() => {
        latestEnd.current = endDrag;
    });

    function handleDragStart(event: ReactDragEvent<HTMLUListElement>) {
        onDragStart?.(event);
        if (rowAt(event.target) === null || ownDragEnd.current !== null) return;
        const end = () => {
            document.removeEventListener('dragend', end);
            ownDragEnd.current = null;
        };
        ownDragEnd.current = end;
        document.addEventListener('dragend', end);
    }
    /**
     * A drag that carries files is never one of the tree's rows, so it ends a watch whose
     * `dragend` never came (a row removed while it was dragged hears it, detached, and the
     * document does not).
     */
    function forgetOwnDrag(event: ReactDragEvent<HTMLUListElement>) {
        const types = event.dataTransfer?.types;
        if (types !== undefined && Array.from(types).includes('Files')) ownDragEnd.current?.();
    }

    function handleDragOver(event: ReactDragEvent<HTMLUListElement>) {
        if (event.type === 'dragenter') onDragEnter?.(event);
        else onDragOver?.(event);
        forgetOwnDrag(event);
        if (!dropOn || ownDragEnd.current !== null) return;
        if (event.type === 'dragenter') {
            dragDepth.current += 1;
            clearTimeout(leaveTimer.current);
            leaveTimer.current = undefined;
        }
        if (onDragend.current === null) {
            onDragend.current = () => latestEnd.current(false);
            document.addEventListener('dragend', onDragend.current);
        }
        const el = rowAt(event.target);
        const key = el === null ? undefined : keyOf(el);
        const row = key === undefined ? undefined : byKey.get(key);
        const target = row !== undefined && !row.disabled ? row : undefined;
        if (target?.key !== underDrag.current) {
            underDrag.current = target?.key;
            stopTimer();
            if (
                target !== undefined &&
                folders.has(target.key) &&
                !openNow.current.includes(target.key)
            ) {
                const folder = target.key;
                dragTimer.current = setTimeout(() => {
                    dragTimer.current = undefined;
                    if (openNow.current.includes(folder)) return;
                    dragOpened.current.add(folder);
                    setOpen(folder, true);
                }, TREE_NAV_DRAG_OPEN_MS);
            }
        }
        if (target !== undefined && canDrop!(target, event.nativeEvent)) {
            event.preventDefault();
            mark(target.key);
        } else {
            mark(undefined);
            if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
        }
    }
    function handleDragLeave(event: ReactDragEvent<HTMLUListElement>) {
        onDragLeave?.(event);
        if (!dropOn || ownDragEnd.current !== null) return;
        // The drag has left the tree when the depth is back at 0 (see `dragDepth`).
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current > 0) return;
        clearTimeout(leaveTimer.current);
        leaveTimer.current = setTimeout(() => latestEnd.current(false), 0);
    }
    function handleDrop(event: ReactDragEvent<HTMLUListElement>) {
        // The consumer's own `onDrop` is the family's event, so a native drop listener of the
        // consumer's goes on the element through a ref.
        forgetOwnDrag(event);
        if (!dropOn || ownDragEnd.current !== null) return;
        const key = markedNow.current;
        if (key === undefined) {
            endDrag(false);
            return;
        }
        event.preventDefault();
        endDrag(true);
        onDrop?.({ key, event: event.nativeEvent });
    }
    useEffect(
        () => () => {
            clearTimeout(dragTimer.current);
            clearTimeout(prefixTimer.current);
            clearTimeout(leaveTimer.current);
            clearTimeout(blurTimer.current);
            if (onDragend.current !== null) {
                document.removeEventListener('dragend', onDragend.current);
            }
            ownDragEnd.current?.();
        },
        [],
    );

    // ---- The rows ------------------------------------------------------------------------------

    const spokenCount = (key: string): string => {
        const count = counts.get(key);
        if (count === undefined) return '';
        const row = byKey.get(key)!;
        return count.summed
            ? formatLabel(labels.treeNavSum, { count: count.count })
            : (row.countLabel ?? String(count.count));
    };

    function countOf(key: string, withMenu: boolean, id?: string): ReactNode {
        const count = counts.get(key);
        if (count === undefined) return null;
        const tone = count.tone;
        if (collapsed) {
            if (tone === 'danger' && count.count <= NAV_RAIL_NUMBER_MAX) {
                return (
                    <span aria-hidden="true" className={navRailNumberClass}>
                        {String(count.count)}
                    </span>
                );
            }
            return (
                <span
                    aria-hidden="true"
                    className={cn(navRailDotClass, navRailDotToneClass[tone])}
                />
            );
        }
        return (
            <>
                <span
                    aria-hidden="true"
                    data-slot="tree-nav-count"
                    className={cn(
                        navCountClass,
                        navCountToneClass[tone],
                        withMenu && TREE_NAV_COUNT_YIELDS,
                    )}
                >
                    {count.count > cap ? `${cap}+` : String(count.count)}
                </span>
                <span id={id} className="sr-only">
                    {spokenCount(key)}
                </span>
            </>
        );
    }

    function toggleOf(tree: TreeRow<TreeNavRow>): ReactNode {
        if (collapsed || !anyFolder) return null;
        if (!tree.hasChildren) {
            return (
                <span
                    aria-hidden="true"
                    data-slot="tree-nav-toggle-spacer"
                    className={TREE_NAV_TOGGLE_SPACER}
                />
            );
        }
        const key = tree.row.key;
        // In a tree that selects the chevron is a named button, out of the tab order: a press on
        // it hands the focus back to its row, where the tree's keys are.
        const Toggle = selecting ? 'button' : 'span';
        const named = selecting
            ? {
                  type: 'button' as const,
                  tabIndex: -1,
                  // It never keeps the focus: the row holds it, with the tree's keys and its ring.
                  onMouseDown: (event: MouseEvent<HTMLElement>) => event.preventDefault(),
                  onFocus: () => focusRow(key),
                  'aria-label': formatLabel(
                      tree.open ? labels.treeNavCollapse : labels.treeNavExpand,
                      { name: tree.row.label },
                  ),
              }
            : { 'aria-hidden': 'true' as const };
        return (
            <Toggle
                {...named}
                data-slot="tree-nav-toggle"
                className={TREE_NAV_TOGGLE}
                onClick={(event: MouseEvent<HTMLElement>) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setOpen(key, !openNow.current.includes(key));
                    if (selecting) focusRow(key);
                }}
            >
                {/* A folder that waits for its children draws the spinner in the chevron's place. */}
                {drawnPhases.get(key) === 'loading' ? (
                    <Spinner size="sm" className={TREE_NAV_TOGGLE_SPINNER} />
                ) : (
                    <span
                        className={cn(
                            TREE_NAV_TOGGLE_GLYPH,
                            tree.open ? TREE_NAV_TOGGLE_OPEN : TREE_NAV_TOGGLE_SHUT,
                        )}
                    >
                        <CaretGlyph direction="right" strokeWidth="2" className="size-3.5" />
                    </span>
                )}
            </Toggle>
        );
    }

    /** Whether an open folder draws its group: not while it waits, with nothing to put in it. */
    function groupDrawn(tree: TreeRow<TreeNavRow>): boolean {
        const phase = drawnPhases.get(tree.row.key);
        // A folder that waits draws nothing under it; one answered with no child left draws no group.
        return (
            !collapsed &&
            tree.open &&
            (phase === 'failed' || (phase === undefined && drawnHolders.has(tree.row.key)))
        );
    }

    /**
     * The failed row under a folder whose load failed: a treeitem one level down, drawn by the
     * tree, in the row's own ink with a `--destructive` glyph, and "Try again" on a second line. A
     * press or Enter puts the focus on the folder and asks for its children again.
     */
    function failedRowOf(folder: TreeRow<TreeNavRow>): ReactNode {
        const key = treeNavFailedKey(folder.row.key);
        const error = folder.row.loadError;
        let mine: HTMLElement | null = null;
        return (
            <div
                ref={(el: HTMLDivElement | null) => {
                    if (el !== null) {
                        mine = el;
                        rowEls.current.set(key, el);
                    } else if (mine !== null && rowEls.current.get(key) === mine) {
                        rowEls.current.delete(key);
                    }
                }}
                role="treeitem"
                data-slot="tree-nav-row"
                data-state="failed"
                aria-level={folder.level + 1}
                aria-setsize={1}
                aria-posinset={1}
                tabIndex={entry === key ? 0 : -1}
                className={cn(
                    navRowClass,
                    navRowDepthClass(folder.level),
                    TREE_NAV_ROW,
                    navRowInteractiveClass,
                    TREE_NAV_FAILED,
                )}
                onClick={(event) => {
                    event.preventDefault();
                    retry(folder.row.key);
                }}
            >
                <span
                    aria-hidden="true"
                    data-slot="tree-nav-toggle-spacer"
                    className={TREE_NAV_TOGGLE_SPACER}
                />
                <span data-slot="tree-nav-icon" className={cn(navIconClass, TREE_NAV_FAILED_GLYPH)}>
                    <CircleAlertIcon />
                </span>
                <span
                    data-slot="tree-nav-label"
                    className={cn(navLabelClass, TREE_NAV_FAILED_WORDS)}
                >
                    <span>
                        {typeof error === 'string' && error !== ''
                            ? error
                            : labels.treeNavLoadError}
                    </span>
                    <span className={TREE_NAV_FAILED_RETRY}>{labels.treeNavRetry}</span>
                </span>
            </div>
        );
    }

    function moreOf(key: string, isCurrent: boolean, withCount: boolean): ReactNode {
        return (
            <span
                aria-hidden="true"
                data-slot="tree-nav-more"
                className={cn(
                    TREE_NAV_MORE,
                    isCurrent && TREE_NAV_MORE_NO_HOVER,
                    isCurrent && withCount && TREE_NAV_MORE_AFTER_COUNT,
                )}
                onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    openMenu(key, startOf(event.currentTarget, 'bottom'));
                }}
            >
                <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                >
                    <path d="M5 12h.01M12 12h.01M19 12h.01" />
                </svg>
            </span>
        );
    }

    function pressOf(link: DrawnLink | null, row: TreeNavRow) {
        if (link === null) {
            return row.disabled ? undefined : () => choose(row.key);
        }
        return (event: MouseEvent<HTMLElement>) => {
            // Read before the routing, which cancels the press it routes.
            const follows = !event.defaultPrevented && followsInPlace(event);
            link.follow(event);
            if (follows) followed?.();
        };
    }

    /** The caller's content at a row's end, in a box that keeps its width; nothing when empty. */
    function rowEndOf(tree: TreeRow<TreeNavRow>, isCurrent: boolean, id?: string): ReactNode {
        if (rowEnd === undefined) return null;
        const drawn = rowEnd({
            row: tree.row,
            level: tree.level,
            current: isCurrent,
            open: tree.open,
        });
        if (!drewSomething(drawn)) return null;
        return (
            <span id={id} data-slot="tree-nav-row-end" className={TREE_NAV_ROW_END}>
                {drawn}
            </span>
        );
    }

    function rowOf(tree: TreeRow<TreeNavRow>): ReactNode {
        const row = tree.row;
        const key = row.key;
        const link =
            row.disabled || selecting
                ? null
                : linkDoor(row.to, { onNavigate: navigate, addressOnly: true });
        const isCurrent = chosen === key;
        // A tree that selects names a row by its parts, so its chevron's name stays out of the
        // row's.
        const named = selecting && !collapsed;
        const nameId = `${uid}-n${place.get(key)}`;
        const end = collapsed ? null : rowEndOf(tree, isCurrent, named ? `${nameId}-e` : undefined);
        const nameIds = named
            ? [
                  `${nameId}-l`,
                  ...(counts.has(key) ? [`${nameId}-c`] : []),
                  ...(end !== null ? [`${nameId}-e`] : []),
              ]
            : [];
        const withMenu = !collapsed && actionsOf(key).length > 0;
        const count = countOf(key, withMenu, named ? `${nameId}-c` : undefined);
        const spoken = spokenCount(key);
        const railName = spoken !== '' ? `${row.label}, ${spoken}` : row.label;
        const Row = (link === null ? 'div' : link.as) as ElementType;
        let mine: HTMLElement | null = null;
        const element = (
            <Row
                {...link?.props}
                ref={(el: HTMLElement | null) => {
                    // A row drawn anew in another level may be mounted before its old element
                    // goes, so a leaving element only forgets the key while the key names it.
                    if (el !== null) {
                        mine = el;
                        rowEls.current.set(key, el);
                    } else if (mine !== null && rowEls.current.get(key) === mine) {
                        rowEls.current.delete(key);
                    }
                }}
                role="treeitem"
                data-slot="tree-nav-row"
                aria-level={tree.level}
                aria-setsize={tree.setSize}
                aria-posinset={tree.position}
                aria-expanded={!collapsed && tree.hasChildren ? String(tree.open) : undefined}
                aria-owns={groupDrawn(tree) ? `${uid}-g${place.get(key)}` : undefined}
                aria-busy={drawnPhases.get(key) === 'loading' ? 'true' : undefined}
                aria-current={isCurrent && !selecting ? 'page' : undefined}
                aria-selected={selecting ? String(isCurrent) : undefined}
                aria-labelledby={named ? nameIds.join(' ') : undefined}
                aria-disabled={row.disabled ? 'true' : undefined}
                aria-label={collapsed && link !== null ? railName : undefined}
                title={collapsed ? row.label : undefined}
                tabIndex={entry === key ? 0 : -1}
                data-menu-open={menuOpen && menuKey === key ? '' : undefined}
                className={cn(
                    navRowClass,
                    navRowDepthClass(collapsed ? 0 : tree.level - 1),
                    TREE_NAV_ROW,
                    (link !== null || (selecting && !row.disabled)) && navRowInteractiveClass,
                    isCurrent && navRowCurrentClass,
                    collapsed && navRowCollapsedClass,
                    row.disabled && TREE_NAV_ROW_DISABLED,
                    (marked === key || pointerTarget?.into === key) && TREE_NAV_ROW_DROP,
                    carry?.by === 'key' && carry.key === key && TREE_NAV_ROW_LIFTED,
                )}
                onClick={pressOf(link, row)}
                onPointerDown={pressOfRow(row)}
                onPointerEnter={(event: MouseEvent<HTMLElement>) => measure(event.currentTarget)}
            >
                {toggleOf(tree)}
                {hasIcon(row) ? (
                    <span
                        data-slot="tree-nav-icon"
                        className={cn(
                            navIconClass,
                            isCurrent ? navIconCurrentClass : navIconRestClass,
                            collapsed && navIconRailClass,
                        )}
                    >
                        {icon !== undefined ? icon({ row }) : row.icon}
                    </span>
                ) : null}
                {!collapsed ? (
                    <span
                        id={named ? `${nameId}-l` : undefined}
                        data-slot="tree-nav-label"
                        className={cn(navLabelClass, row.strong && TREE_NAV_LABEL_STRONG)}
                    >
                        {row.label}
                    </span>
                ) : link === null ? (
                    <span className="sr-only">{railName}</span>
                ) : null}
                {count}
                {end}
                {withMenu ? moreOf(key, isCurrent, count !== null) : null}
            </Row>
        );
        if (collapsed) return element;
        return (
            <Tooltip
                as="description"
                disabled={!cut.has(key)}
                trigger={element}
                content={row.label}
            />
        );
    }

    function levelOf(parent: string | null): ReactNode[] {
        return visible
            .filter((tree) => (tree.parent === null ? null : String(tree.parent)) === parent)
            .map((tree) => (
                <li key={tree.row.key} role="none" className={itemClass(tree.row.key)}>
                    {rowOf(tree)}
                    {groupDrawn(tree) ? (
                        <ul
                            role="group"
                            data-slot="tree-nav-group"
                            id={`${uid}-g${place.get(tree.row.key)}`}
                            className={navKidsClass(tree.level)}
                        >
                            {drawnPhases.get(tree.row.key) === 'failed' ? (
                                <li key={treeNavFailedKey(tree.row.key)} role="none">
                                    {failedRowOf(tree)}
                                </li>
                            ) : (
                                levelOf(tree.row.key)
                            )}
                        </ul>
                    ) : null}
                    {lineOf(tree.row.key)}
                </li>
            ));
    }

    /** An item's class: the ghost of a row a pointer drags, and the place for a drop line. */
    function itemClass(key: string): string | undefined {
        const ghost = pointerDragging && carry?.key === key;
        const line = pointerTarget?.line?.key === key;
        const classes = cn(line && TREE_NAV_ITEM_LINE, ghost && TREE_NAV_GHOST);
        return classes === '' ? undefined : classes;
    }

    /** The drop line on an item's edge, where a pointer drag would land. */
    function lineOf(key: string): ReactNode {
        const line = pointerTarget?.line;
        if (!pointerDragging || line == null || line.key !== key) return null;
        return (
            <span
                aria-hidden="true"
                data-slot="tree-nav-drop"
                className={cn(TREE_NAV_DROP, TREE_NAV_DROP_EDGE[line.edge])}
            />
        );
    }

    // The tree's name: the caller's, else its section's heading, else in the rail the title.
    const named = rest['aria-label'] !== undefined || rest['aria-labelledby'] !== undefined;
    const sectionName =
        named || section === null
            ? {}
            : section.headingId !== undefined
              ? { 'aria-labelledby': section.headingId }
              : { 'aria-label': section.title };

    return (
        <>
            <ul
                {...sectionName}
                {...rest}
                ref={(el) => {
                    rootEl.current = el;
                    if (typeof ref === 'function') ref(el);
                    else if (ref) ref.current = el;
                }}
                role="tree"
                aria-multiselectable={selecting ? 'false' : undefined}
                data-slot="tree-nav"
                className={cn(TREE_NAV, pointerDragging && TREE_NAV_DRAGGING, className)}
                onKeyDown={handleKeyDown}
                onClickCapture={handleClickCapture}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onContextMenu={handleContextMenu}
                onDragStart={handleDragStart}
                onDragEnter={handleDragOver}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
            >
                {levelOf(null)}
                {showCopy ? (
                    <li
                        ref={copyHost}
                        role="none"
                        aria-hidden="true"
                        data-slot="tree-nav-copy"
                        className={TREE_NAV_COPY}
                    />
                ) : null}
            </ul>
            {carry?.by === 'key' ? (
                <div data-slot="tree-nav-hint" className={TREE_NAV_HINT}>
                    <span className={TREE_NAV_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.treeNavHintPlace}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={TREE_NAV_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '←' : '→']} />
                        {labels.treeNavHintInto}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={TREE_NAV_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '→' : '←']} />
                        {labels.treeNavHintOut}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={TREE_NAV_HINT_GROUP}>
                        <Keycap keys={['Enter']} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={TREE_NAV_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.treeNavHintCancel}
                    </span>
                </div>
            ) : null}
            <span
                data-slot="tree-nav-status"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {status}
            </span>
            {movableOn ? (
                <span
                    data-slot="tree-nav-live"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="sr-only"
                >
                    {announcement}
                </span>
            ) : null}
            {movableOn ? (
                <span
                    data-slot="tree-nav-alert"
                    role="alert"
                    aria-atomic="true"
                    className="sr-only"
                >
                    {alertText}
                </span>
            ) : null}
            {anyMenu ? (
                <RowActionsMenu
                    open={menuOpen}
                    onOpenChange={setMenuOpen}
                    point={menuPoint}
                    onPointChange={setMenuPoint}
                    kebab={false}
                    actions={actionsOf(menuKey)}
                    menuLabel={labels.moreActions}
                    returnFocus={returnFocus}
                    onNavigate={navigate}
                />
            ) : null}
        </>
    );
}
