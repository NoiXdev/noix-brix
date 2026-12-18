import {
    TREE_NAV_DRAG_OPEN_MS,
    TREE_NAV_LABELS,
    TREE_NAV_TYPEAHEAD_MS,
    formatLabel,
    holdKeyContextmenu,
    isNavCount,
    keepsBrowserMenu,
    navCountTotal,
    registerMenuTarget,
    rowMenuPoint,
    treeNavAncestors,
    treeNavCounts,
    treeNavEntry,
    treeNavKey,
    treeNavRefocus,
    treeNavTypeAhead,
    treeNavVisible,
    type TreeNavMove,
    type TreeRow,
} from '@noix-dev/brix-core';
import {
    use,
    useCallback,
    useEffect,
    useId,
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
    ReactNode,
    Ref,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import { followsInPlace } from '../../lib/linkPress';
import { useControllableState } from '../../lib/useControllableState';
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
import { Tooltip } from '../tooltip/Tooltip';
import {
    TREE_NAV,
    TREE_NAV_COUNT_YIELDS,
    TREE_NAV_LABEL_STRONG,
    TREE_NAV_MORE,
    TREE_NAV_MORE_AFTER_COUNT,
    TREE_NAV_MORE_NO_HOVER,
    TREE_NAV_ROW,
    TREE_NAV_ROW_DISABLED,
    TREE_NAV_ROW_DROP,
    TREE_NAV_TOGGLE,
    TREE_NAV_TOGGLE_GLYPH,
    TREE_NAV_TOGGLE_OPEN,
    TREE_NAV_TOGGLE_SHUT,
    TREE_NAV_TOGGLE_SPACER,
} from './treeNavClasses';
import { TREE_NAV_SECTION } from './treeNavContext';
import type { TreeNavRow } from './types';

export type TreeNavProps = Omit<
    HTMLAttributes<HTMLUListElement>,
    'onSelect' | 'onDrop' | 'children'
> & {
    /** The tree's root, the `ul`. */
    ref?: Ref<HTMLUListElement>;
    /** The rows, flat: a row names its parent by `parentKey`; siblings keep this order. */
    rows: TreeNavRow[];
    /** The key of the current page's row. */
    current?: string;
    /** Whether a shut folder draws the sum of every count below it. */
    sumShut?: boolean;
    /** A row's menu. A row whose list is empty draws no kebab and opens no menu. */
    actions?: (row: TreeNavRow) => RowMenuAction[];
    /** Whether a row takes what is dragged over it. Without it no row is a drop target. */
    canDrop?: (row: TreeNavRow, event: DragEvent) => boolean;
    /** Above it a count reads `cap+`. Unset, the column's `countCap`, else 99. */
    countCap?: number;
    /** The keys of the open folders (the Vue `v-model:open`). */
    open?: string[];
    /** Called with the keys of the open folders on every change. */
    onOpenChange?: (open: string[]) => void;
    /** The open folders while the parent gives no `open`. */
    defaultOpen?: string[];
    /** A row without a link was pressed, or Enter was pressed on it: its key. */
    onSelect?: (key: string) => void;
    /** Something was dropped on a row that takes it: the row's key and the drop event. */
    onDrop?: (payload: { key: string; event: DragEvent }) => void;
    /** A row's leading glyph, in place of its `icon` (the Vue `#icon` slot). */
    icon?: (props: { row: TreeNavRow }) => ReactNode;
    /**
     * Called for a primary press without modifier keys on a row with a string `to`, after the
     * consumer's own `onClick`. Cancel the event and route. Given here it stands in for the one
     * `NavSidebar` delivers and overrides the application's link door. React-only.
     */
    onNavigate?: NavNavigate;
};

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
 * `onOpenChange` and `defaultOpen` for the model, `onSelect` and `onDrop` for its events, and an
 * `icon` render prop for its slot.
 *
 * ROLES. The root is a `tree` and every row a `treeitem` with its level, its place among its
 * siblings, `aria-expanded` on a folder and `aria-owns` naming its open group. The current row is
 * `aria-current="page"`; nothing is `aria-selected`. `current` is the caller's: the family reads
 * no router. When it changes (and on mount) the folders that hold it are opened, once.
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
 * THE CHEVRON AND THE KEBAB are `aria-hidden` pointer targets inside the row, never tab stops. A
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
 * DROP TARGETS (`canDrop`). Something dragged from elsewhere with native drag and drop is asked
 * about on every `dragenter` and `dragover` over a row (`canDrop(row, event)`, the native event);
 * a row that takes it is marked, a refusal draws nothing and sets the drop effect to `none`, and a
 * drop calls `onDrop` with the row's key and the native event. A shut folder under the drag for
 * 700 ms opens; what the drag opened shuts again if it leaves the tree or is cancelled, and stays
 * open after a drop. No row is a target in the rail, in a drawer or while disabled.
 */
export function TreeNav({
    ref,
    rows,
    current,
    sumShut = true,
    actions,
    canDrop,
    countCap,
    open: openProp,
    onOpenChange,
    defaultOpen,
    onSelect,
    onDrop,
    icon,
    onNavigate,
    className,
    onKeyDown,
    onFocus,
    onBlur,
    onContextMenu,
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
    const anyFolder = parents.size > 0;
    const hasIcon = (row: TreeNavRow) => row.icon !== undefined || icon !== undefined;

    const visible: TreeRow<TreeNavRow>[] = useMemo(() => {
        if (!collapsed) return treeNavVisible(rows, open);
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
    }, [collapsed, rows, open, icon]);

    const counts = useMemo(
        () => treeNavCounts(rows, collapsed ? [] : open, sumShut),
        [rows, collapsed, open, sumShut],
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
        current === undefined
            ? undefined
            : [current, ...treeNavAncestors(rows, current)].join('\n');
    useLayoutEffect(() => {
        if (current === undefined) return;
        const have = new Set(openNow.current);
        const missing = treeNavAncestors(rows, current).filter((folder) => !have.has(folder));
        if (missing.length > 0) changeOpen([...openNow.current, ...missing]);
        // The chain names `current` and its folders; a new copy of the same rows changes nothing.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentChain]);

    // A row that held the focus and is no longer drawn hands it on: to its nearest drawn folder
    // when a folder above it shut, to a sibling or its parent when it left the rows (core's
    // treeNavRefocus). Only while the tree holds the focus: the row itself, or nothing at all
    // once the row's element is gone.
    const drawnBefore = useRef(visible);
    useLayoutEffect(() => {
        const before = drawnBefore.current;
        drawnBefore.current = visible;
        const key = focusedRow.current;
        if (key === undefined || before === visible) return;
        const active = document.activeElement;
        const holds =
            active === null || active === document.body || active === rowEls.current.get(key);
        if (!holds) return;
        const drawn = new Set(visible.map((row) => row.row.key));
        const to = treeNavRefocus(before, rows, drawn, key);
        if (to !== undefined && to !== key) rowEls.current.get(to)?.focus();
    }, [visible, rows]);

    const [lastFocused, setLastFocused] = useState<string>();
    const entry = treeNavEntry(visible, current, lastFocused);

    // ---- The menu ------------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string>();
    const actionsOf = (key: string | undefined): RowMenuAction[] => {
        const row = key === undefined ? undefined : byKey.get(key);
        return row !== undefined && actions !== undefined && !collapsed ? actions(row) : [];
    };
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
    const withMenus = actions !== undefined && !collapsed;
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
            visible.map((row) => row.row.label),
            visible.findIndex((row) => row.row.key === at),
            prefix.current,
        );
        if (found >= 0) focusRow(visible[found]!.row.key);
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
        const row = byKey.get(key);
        if (row === undefined) return;
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        const menuKeyPressed =
            event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified);
        if (menuKeyPressed) {
            if (actionsOf(key).length === 0) return;
            event.preventDefault();
            if (event.repeat) return;
            holdKeyContextmenu(el.ownerDocument);
            openMenu(key, startOf(el));
            return;
        }
        if (event.key === 'Enter') {
            if (!modified && el.tagName === 'DIV' && !row.disabled) onSelect?.(key);
            return;
        }
        if (modified) return;
        const move = treeNavKey(event.key, visible, key, readingDir(el));
        if (move !== null) {
            event.preventDefault();
            apply(move, event.repeat);
            return;
        }
        if (NAV_KEYS.has(event.key) || event.key === '*') {
            // An end, a leaf, a shut top row or no shut sibling: the key is the tree's and does
            // nothing.
            event.preventDefault();
            return;
        }
        if (event.key.length === 1) typeAhead(event, key);
    }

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
                parents.has(target.key) &&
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

    function countOf(key: string, withMenu: boolean): ReactNode {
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
                <span className="sr-only">{spokenCount(key)}</span>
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
        return (
            <span
                aria-hidden="true"
                data-slot="tree-nav-toggle"
                className={TREE_NAV_TOGGLE}
                onClick={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setOpen(key, !openNow.current.includes(key));
                }}
            >
                <span
                    className={cn(
                        TREE_NAV_TOGGLE_GLYPH,
                        tree.open ? TREE_NAV_TOGGLE_OPEN : TREE_NAV_TOGGLE_SHUT,
                    )}
                >
                    <CaretGlyph direction="right" strokeWidth="2" className="size-3.5" />
                </span>
            </span>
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
            return row.disabled ? undefined : () => onSelect?.(row.key);
        }
        return (event: MouseEvent<HTMLElement>) => {
            // Read before the routing, which cancels the press it routes.
            const follows = !event.defaultPrevented && followsInPlace(event);
            link.follow(event);
            if (follows) followed?.();
        };
    }

    function rowOf(tree: TreeRow<TreeNavRow>): ReactNode {
        const row = tree.row;
        const key = row.key;
        const link = row.disabled
            ? null
            : linkDoor(row.to, { onNavigate: navigate, addressOnly: true });
        const isCurrent = current === key;
        const withMenu = !collapsed && actionsOf(key).length > 0;
        const count = countOf(key, withMenu);
        const spoken = spokenCount(key);
        const railName = spoken !== '' ? `${row.label}, ${spoken}` : row.label;
        const Row = (link === null ? 'div' : link.as) as ElementType;
        const element = (
            <Row
                {...link?.props}
                ref={(el: HTMLElement | null) => {
                    if (el !== null) rowEls.current.set(key, el);
                    else rowEls.current.delete(key);
                }}
                role="treeitem"
                data-slot="tree-nav-row"
                aria-level={tree.level}
                aria-setsize={tree.setSize}
                aria-posinset={tree.position}
                aria-expanded={!collapsed && tree.hasChildren ? String(tree.open) : undefined}
                aria-owns={!collapsed && tree.open ? `${uid}-g${place.get(key)}` : undefined}
                aria-current={isCurrent ? 'page' : undefined}
                aria-disabled={row.disabled ? 'true' : undefined}
                aria-label={collapsed && link !== null ? railName : undefined}
                title={collapsed ? row.label : undefined}
                tabIndex={entry === key ? 0 : -1}
                data-menu-open={menuOpen && menuKey === key ? '' : undefined}
                className={cn(
                    navRowClass,
                    navRowDepthClass(collapsed ? 0 : tree.level - 1),
                    TREE_NAV_ROW,
                    link !== null && navRowInteractiveClass,
                    isCurrent && navRowCurrentClass,
                    collapsed && navRowCollapsedClass,
                    row.disabled && TREE_NAV_ROW_DISABLED,
                    marked === key && TREE_NAV_ROW_DROP,
                )}
                onClick={pressOf(link, row)}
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
                        data-slot="tree-nav-label"
                        className={cn(navLabelClass, row.strong && TREE_NAV_LABEL_STRONG)}
                    >
                        {row.label}
                    </span>
                ) : link === null ? (
                    <span className="sr-only">{railName}</span>
                ) : null}
                {count}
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
                <li key={tree.row.key} role="none">
                    {rowOf(tree)}
                    {!collapsed && tree.open ? (
                        <ul
                            role="group"
                            data-slot="tree-nav-group"
                            id={`${uid}-g${place.get(tree.row.key)}`}
                            className={navKidsClass(tree.level)}
                        >
                            {levelOf(tree.row.key)}
                        </ul>
                    ) : null}
                </li>
            ));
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
                data-slot="tree-nav"
                className={cn(TREE_NAV, className)}
                onKeyDown={handleKeyDown}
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
            </ul>
            {actions !== undefined ? (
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
