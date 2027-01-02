import {
    SORTABLE_TREE_LABELS,
    TREE_NAV_TYPEAHEAD_MS,
    carryEscapeGuard,
    dragCopyOf,
    formatLabel,
    holdKeyContextmenu,
    isHeldCarryKey,
    keepsBrowserMenu,
    moveTreeRow,
    registerMenuTarget,
    rowMenuPoint,
    treeCarryHome,
    treeCarryKey,
    treeCarryResolve,
    treeCarryWords,
    treeNavAncestors,
    treeNavEntry,
    treeNavKey,
    treeNavRefocus,
    treeNavTypeAhead,
    treeNavVisible,
    treePointerPlace,
    type CarryEscapeGuard,
    type DragPoint,
    type TreeCarryPlace,
    type TreeMoveEvent,
    type TreeNavMove,
    type TreePointerTarget,
    type TreeRow,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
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
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { hasContent } from '../../lib/slotContent';
import { EllipsisIcon, GripVerticalIcon, LockIcon } from '../icon';
import { Keycap } from '../keycap/Keycap';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import { Spinner } from '../spinner/Spinner';
import {
    SORTABLE_TREE,
    SORTABLE_TREE_ACTION,
    SORTABLE_TREE_ACTIONS,
    SORTABLE_TREE_ACTIONS_FOLD,
    SORTABLE_TREE_ACTION_DANGER,
    SORTABLE_TREE_COPY,
    SORTABLE_TREE_COPY_SURFACE,
    SORTABLE_TREE_DROP,
    SORTABLE_TREE_DROP_EDGE,
    SORTABLE_TREE_EMPTY,
    SORTABLE_TREE_FIXED,
    SORTABLE_TREE_GHOST,
    SORTABLE_TREE_GLYPH,
    SORTABLE_TREE_HANDLE,
    SORTABLE_TREE_HINT,
    SORTABLE_TREE_HINT_GROUP,
    SORTABLE_TREE_LABEL,
    SORTABLE_TREE_META,
    SORTABLE_TREE_MORE,
    SORTABLE_TREE_REFUSAL,
    SORTABLE_TREE_ROW,
    SORTABLE_TREE_ROW_BUSY,
    SORTABLE_TREE_ROW_DISABLED,
    SORTABLE_TREE_ROW_DROP,
    SORTABLE_TREE_ROW_END,
    SORTABLE_TREE_ROW_LIFTED,
    SORTABLE_TREE_ROW_SELECTED,
    SORTABLE_TREE_SPIN,
    SORTABLE_TREE_TOGGLE,
    SORTABLE_TREE_TOGGLE_GLYPH,
    SORTABLE_TREE_TOGGLE_OPEN,
    SORTABLE_TREE_TOGGLE_SHUT,
    sortableTreeIndent,
    sortableTreeLineStart,
    SORTABLE_TREE_TOGGLE_SPACER,
} from './sortableTreeClasses';
import type {
    SortableTreeAction,
    SortableTreeMoveAnswer,
    SortableTreeMoveRequest,
    SortableTreeNode,
    SortableTreeRowEndProps,
} from './types';

export type SortableTreeProps = Omit<
    HTMLAttributes<HTMLDivElement>,
    'onSelect' | 'children' | 'defaultValue'
> & {
    /** The tree's root, the element with the `tree` role. */
    ref?: Ref<HTMLDivElement>;
    /** The rows, flat: a row names its parent by `parentKey`; siblings keep this order. */
    rows: SortableTreeNode[];
    /** The tree's name, as a screen reader hears it. */
    label?: string;
    /** A row's actions: buttons at its end and rows of its menu. */
    actions?: (row: SortableTreeNode) => SortableTreeAction[];
    /**
     * Whether rows can be moved, by the handle, Space and the menu's "Move": all, or by a
     * predicate. Nothing is movable without `onMove`.
     */
    movable?: boolean | ((row: SortableTreeNode) => boolean);
    /**
     * A row was moved: its key, its new parent (`null` for the top), its index there, the row and
     * where it was. `false` puts it back; a string puts it back and is said and drawn as the
     * reason; a promise is waited for.
     */
    onMove?: (move: SortableTreeMoveRequest) => SortableTreeMoveAnswer;
    /** The ground the tree sits on, which the dragged row's copy takes. */
    surface?: 'page' | 'card' | 'popover';
    /** The deepest level that is still indented further; below it rows keep that indent. */
    indentLimit?: number;
    /** The keys of the open rows (the Vue `v-model:open`). */
    open?: string[];
    /** Called with the keys of the open rows on every change. */
    onOpenChange?: (open: string[]) => void;
    /** The open rows while the parent gives no `open`. */
    defaultOpen?: string[];
    /** The key of the selected row, or `null` (the Vue `v-model:selected`). */
    selected?: string | null;
    /** Called with the key of the selected row when it changes. */
    onSelectedChange?: (selected: string | null) => void;
    /** The selected row while the parent gives no `selected`. */
    defaultSelected?: string | null;
    /** What an empty tree draws, in place of its line (the Vue `#empty` slot). */
    empty?: ReactNode;
    /**
     * The caller's content at a row's end, after its second value, before its buttons (the Vue
     * `#row-end` slot). It must hold nothing that can be pressed.
     */
    rowEnd?: (props: SortableTreeRowEndProps) => ReactNode;
};

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long the pointer rests on one place before a pointer drag says it. */
const POINTER_REST_MS = 300;
/** How long the line under the tree says why the caller refused a move. */
const REFUSAL_MS = 6000;
const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const NO_KEYS: string[] = [];

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** The menu's "Move" glyph: arrows up and down, as the tree navigation draws it. */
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
    place: TreeCarryPlace;
    home: TreeCarryPlace;
    /** The rows the keyboard opened on the way, shut again if the carry is put back. */
    opened: string[];
    dir: 'ltr' | 'rtl';
}
type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';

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
 * A tree on a page or in a card whose rows a person reorders among their siblings and moves under
 * any other row at any depth, a row with no children yet included. The Vue `SortableTree`, in the
 * fixed translation: `open`, `onOpenChange` and `defaultOpen`, and `selected`, `onSelectedChange`
 * and `defaultSelected`, for its two models, and `empty` and `rowEnd` for its slots.
 *
 * ROLES. The root is a `tree` named by `label`, and every row a `treeitem` with its level, its
 * place among its siblings, `aria-expanded` on a row with children and `aria-selected`.
 *
 * THE KEYBOARD, on one tab stop (the selected row, else the row focused last, else the first): the
 * tree view's keys from core's `treeNavKey` (ArrowUp and ArrowDown clamp, Home, End, ArrowRight
 * opens and enters, ArrowLeft shuts and climbs, following the reading direction, `*` opens the
 * siblings), type-ahead over the drawn labels for half a second, Shift+F10 or the ContextMenu key
 * for the row's menu, Enter to select. An arrow, Home or End with Alt, Ctrl or Meta is the
 * browser's. The selection never follows the focus by itself.
 *
 * THE ROW'S PARTS. The handle at its start is the only thing a pointer drags by, and a lock stands
 * in its place on a row that cannot be lifted (it still takes rows beside it and into it). The
 * chevron opens and shuts. The caller's `actions(row)` are buttons at the row's end, `aria-hidden`
 * pointer targets with no tab stop, each mirrored as a row of the row's menu, which "Move" heads on
 * a movable row; below `sm` and where there is no hover they fold into a kebab, also `aria-hidden`,
 * that opens the same menu. A right-click opens it too. A press anywhere else on the row selects
 * it. A disabled row fades and stays focusable: it opens and shuts, and is never selected, lifted
 * or acted on.
 *
 * MOVING ROWS (`movable`, `true` by default, or a predicate, and only with `onMove`). The KEYBOARD
 * lifts a row with Space (inside a running type-ahead prefix Space is a character of it) or the
 * menu's "Move": the row is drawn where it would land, ArrowUp and ArrowDown walk the places at the
 * depth they reach and clamp, ArrowRight puts it into the row above, a leaf included, opening it (a
 * held key never opens one), ArrowLeft takes it one level out, following the reading direction,
 * Home goes to the first place and End to the last place of the top level, Space or Enter drops,
 * Tab drops and moves on, and Escape puts it back (a row the carry opened is shut again, unless the
 * row ends in it) and is cancelled in the capture phase (core's `carryEscapeGuard`). Type-ahead,
 * `*` and the menu key do nothing while a row is carried. A POINTER drags it by the handle past
 * core's threshold: the row stays as a ghost at 40%, a copy follows the pointer, and over a row the
 * top quarter places it before that row, the bottom quarter after it, and the middle half into it,
 * drawn with the "into" mark; a shut row the pointer rests on does not open. Over the dragged row
 * or its sub-tree there is no target, and a release there puts it back. A polite live region says
 * each place, and a hint bar under the tree names the keys.
 *
 * THE ANSWER. `onMove` is called once per drop that changes a row's place, with its key, its new
 * `parentKey` (`null` for the top), its index there, the caller's `row` and where it was (`from`);
 * the caller writes the rows (core's `moveTreeRow`) for a move it keeps, and checks a cycle on its
 * side as well. `true` or nothing keeps the move; `false` puts the row back; a string puts it back,
 * is said assertively and is drawn under the tree for 6 seconds or until the next lift. A promise
 * is waited for: the row is drawn at its new place, `aria-busy`, with the Spinner in its buttons'
 * place and "Moving {label}…" as its description, and no row can be lifted until it settles; a
 * rejection, or a throw, puts the row back as `false` does.
 *
 * AN EMPTY TREE draws one line ("Nothing here yet."), or `empty`, after the tree rather than in it,
 * because a tree holds treeitems only.
 *
 * WITHOUT `onMove` nothing is movable, whatever `movable` says: no handle, no "Move", no carry,
 * because nothing could keep a move.
 */
export function SortableTree({
    ref,
    rows,
    label,
    actions,
    movable = true,
    onMove,
    surface = 'page',
    indentLimit = 8,
    open: openProp,
    onOpenChange,
    defaultOpen,
    selected: selectedProp,
    onSelectedChange,
    defaultSelected,
    empty,
    rowEnd,
    className,
    onKeyDown,
    onFocus,
    onBlur,
    onContextMenu,
    onClickCapture,
    ...rest
}: SortableTreeProps) {
    const labels = useFamilyLabels(SORTABLE_TREE_LABELS);
    const uid = useId();

    const [open, setOpenList] = useControllableState<string[]>({
        value: openProp,
        defaultValue: defaultOpen ?? NO_KEYS,
        onChange: onOpenChange,
    });
    const openNow = useRef(open);
    useLayoutEffect(() => {
        openNow.current = open;
    }, [open]);
    const changeOpen = (next: string[]) => {
        openNow.current = next;
        setOpenList(next);
    };
    const setOpen = (key: string, value: boolean) => {
        const now = openNow.current;
        if (now.includes(key) === value) return;
        changeOpen(value ? [...now, key] : now.filter((other) => other !== key));
    };

    const [selected, setSelected] = useControllableState<string | null>({
        value: selectedProp,
        defaultValue: defaultSelected ?? null,
        onChange: onSelectedChange,
    });

    const rowEls = useRef(new Map<string, HTMLElement>());
    const rootEl = useRef<HTMLDivElement | null>(null);
    const setRoot = (element: HTMLDivElement | null) => {
        rootEl.current = element;
        if (typeof ref === 'function') ref(element);
        else if (ref !== null && ref !== undefined) ref.current = element;
    };
    const keyOf = (el: Element): string | undefined => {
        for (const [key, row] of rowEls.current) if (row === el) return key;
        return undefined;
    };
    function rowAt(target: EventTarget | null): HTMLElement | null {
        if (!(target instanceof Element)) return null;
        const row = target.closest<HTMLElement>('[data-slot="sortable-tree-row"]');
        return row !== null && keyOf(row) !== undefined ? row : null;
    }
    const focusRow = (key: string) => rowEls.current.get(key)?.focus();

    const byKey = useMemo(() => new Map(rows.map((row) => [row.key, row])), [rows]);

    // ---- The carry -----------------------------------------------------------------------------

    const [carry, setCarryState] = useState<Carry | null>(null);
    const [liftAsked, setLiftAsked] = useState<string | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const [pending, setPendingState] = useState<TreeMoveEvent | null>(null);
    const pendingRef = useRef<TreeMoveEvent | null>(null);
    const setPending = (next: TreeMoveEvent | null) => {
        pendingRef.current = next;
        setPendingState(next);
    };
    const canMove = (row: SortableTreeNode): boolean => {
        // With no `onMove` nothing could keep a move, so nothing can be lifted.
        if (row.disabled || onMove === undefined) return false;
        return typeof movable === 'function' ? movable(row) : movable;
    };
    const keyCarry = carry !== null && carry.by === 'key' && byKey.has(carry.key) ? carry : null;
    /** The rows as drawn: with a keyboard carry where it would land, and a waiting drop where it was. */
    const drawnRows = useMemo(() => {
        if (keyCarry === null) {
            return pending !== null && byKey.has(pending.key) ? moveTreeRow(rows, pending) : rows;
        }
        const at = treeCarryResolve(rows, keyCarry.key, keyCarry.place);
        return moveTreeRow(rows, { key: keyCarry.key, ...at });
    }, [rows, byKey, keyCarry, pending]);
    /** The open rows as drawn: a carried row shut, the rows above it open, so it stays in sight. */
    const drawnOpen = useMemo(() => {
        if (keyCarry === null) return open;
        const above = treeNavAncestors(drawnRows, keyCarry.key);
        return [...open.filter((key) => key !== keyCarry.key), ...above];
    }, [open, keyCarry, drawnRows]);
    const visible: TreeRow<SortableTreeNode>[] = useMemo(
        () => treeNavVisible(drawnRows, drawnOpen),
        [drawnRows, drawnOpen],
    );
    const visibleNow = useRef(visible);
    useLayoutEffect(() => {
        visibleNow.current = visible;
    });

    // ---- Focus ---------------------------------------------------------------------------------

    const focusedRow = useRef<string | undefined>(undefined);
    const [lastFocused, setLastFocused] = useState<string>();
    const entry = treeNavEntry(visible, selected ?? undefined, lastFocused);

    // A row that held the focus and is no longer drawn hands it on (core's treeNavRefocus).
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
        const el = to === undefined ? undefined : rowEls.current.get(to);
        if (el !== undefined && el !== document.activeElement) el.focus();
    }, [visible, rows]);

    const select = (key: string) => {
        const row = byKey.get(key);
        if (row === undefined || row.disabled) return;
        setSelected(key);
    };

    // ---- The menu ------------------------------------------------------------------------------

    const [menuOpen, setMenuOpen] = useState(false);
    const [menuPoint, setMenuPoint] = useState<RowMenuPoint | null>(null);
    const [menuKey, setMenuKey] = useState<string>();
    const ownActions = (row: SortableTreeNode): SortableTreeAction[] =>
        row.disabled ? [] : (actions?.(row) ?? []);
    /** A row's menu: "Move" first on a movable row, then the caller's actions. */
    const actionsOf = (key: string | undefined): RowMenuAction[] => {
        const row = key === undefined ? undefined : byKey.get(key);
        if (row === undefined) return [];
        const own: RowMenuAction[] = ownActions(row).map((action) => ({
            label: action.label,
            icon: action.icon,
            danger: action.danger,
            disabled: action.disabled,
            testid: `sortable-tree-action-${action.key}`,
            handler: () => action.onSelect(row),
        }));
        if (!canMove(row)) return own;
        const move: RowMenuAction = {
            label: labels.treeNavMove,
            icon: MoveGlyph,
            testid: 'sortable-tree-move',
            handler: () => setLiftAsked(row.key),
        };
        return [move, ...own];
    };
    const anyMenu = actions !== undefined || (movable !== false && onMove !== undefined);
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
    useEffect(() => {
        const wanted = new Set<HTMLElement>();
        if (anyMenu) {
            for (const el of rowEls.current.values()) {
                wanted.add(el);
                if (registered.current.has(el)) continue;
                registered.current.set(
                    el,
                    registerMenuTarget(el, (at) => {
                        const found = keyOf(el);
                        if (found === undefined || !latestOpenMenu.current(found, at)) return false;
                    }),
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
    function typeAhead(event: KeyboardEvent<HTMLDivElement>, at: string) {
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

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        onKeyDown?.(event);
        const el = rowAt(event.target);
        if (el === null || el !== event.target) return;
        const key = keyOf(el)!;
        if (!byKey.has(key)) return;
        if (carryRef.current !== null) {
            carryKeyDown(event, el);
            return;
        }
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
            if (actionsOf(key).length === 0) return;
            event.preventDefault();
            if (event.repeat) return;
            holdKeyContextmenu(el.ownerDocument);
            // The row may have been scrolled out of sight since it took the focus.
            el.scrollIntoView?.({ block: 'nearest' });
            openMenu(key, startOf(el));
            return;
        }
        if (modified) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat) select(key);
            return;
        }
        if (event.key === ' ' && prefix.current === '') {
            // Space lifts, outside a running type-ahead prefix, where it is a character.
            event.preventDefault();
            if (!event.repeat && lift(key, 'key')) refocusCarried(key);
            return;
        }
        const move = treeNavKey(event.key, visible, key, readingDir(el));
        if (move !== null) {
            event.preventDefault();
            apply(move, event.repeat);
            return;
        }
        if (NAV_KEYS.has(event.key) || event.key === '*') {
            event.preventDefault();
            return;
        }
        if (event.key.length === 1) typeAhead(event, key);
    }

    function handleContextMenu(event: MouseEvent<HTMLDivElement>) {
        onContextMenu?.(event);
        const el = rowAt(event.target);
        if (el === null) return;
        if (carryRef.current !== null) {
            event.preventDefault();
            return;
        }
        const key = keyOf(el)!;
        if (actionsOf(key).length === 0 || keepsBrowserMenu(event.nativeEvent, el)) return;
        event.preventDefault();
        openMenu(key, rowMenuPoint(event.nativeEvent, el) ?? startOf(el));
    }

    // ---- Moving rows ---------------------------------------------------------------------------

    const [announcement, setAnnouncement] = useState('');
    const [alertText, setAlertText] = useState('');
    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stopRest = () => {
        clearTimeout(restTimer.current);
        restTimer.current = undefined;
    };
    const say = (text: string) => {
        stopRest();
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    };
    const sayAlert = (text: string) => {
        stopRest();
        setAlertText((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    };
    const sayAtRest = (text: string) => {
        stopRest();
        restTimer.current = setTimeout(() => {
            if (carryRef.current?.by === 'pointer') say(text);
        }, POINTER_REST_MS);
    };

    /** The line under the tree that says why the caller refused a move, for 6 seconds. */
    const [refusal, setRefusal] = useState<string | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const clearRefusal = () => {
        clearTimeout(refusalTimer.current);
        refusalTimer.current = undefined;
        setRefusal(null);
    };

    const carryLine = (
        which: CarryLine,
        key: string,
        name: string,
        place: TreeCarryPlace,
    ): string => {
        const words = treeCarryWords(rows, key, place);
        const template =
            words.folder === null ? labels[`treeNav${which}Top`] : labels[`treeNav${which}In`];
        return formatLabel(template, {
            label: name,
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
    const [pointerTarget, setPointerTargetState] = useState<TreePointerTarget | null>(null);
    const pointerTargetRef = useRef<TreePointerTarget | null>(null);
    const setPointerTarget = (next: TreePointerTarget | null) => {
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
        if (row === undefined || !canMove(row) || pendingRef.current !== null) return false;
        if (carryRef.current !== null) cancel(false);
        clearRefusal();
        const home = treeCarryHome(rows, key);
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
     * The menu's "Move": the row is lifted where it is, and focused again a task later, once the
     * menu has closed and given the focus back, so its focus scope does not take it again.
     */
    function liftByKey(key: string) {
        if (!lift(key, 'key')) return;
        setTimeout(() => {
            if (carryRef.current?.key === key) refocusCarried(key);
        }, 0);
    }

    useEffect(() => {
        if (liftAsked === null) return;
        // The menu asks in its own handler; the lift runs once the menu has rendered shut.
        // eslint-disable-next-line react-hooks/set-state-in-effect -- the request is read once
        setLiftAsked(null);
        liftByKey(liftAsked);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the menu's request lifts
    }, [liftAsked]);

    /**
     * After a carry, shut every row it opened that is not `parentKey` or one of its ancestors: the
     * place the row ends at stays in sight, and nothing the carry only passed through stays open.
     */
    function shutOpened(current: Carry, parentKey: string | null) {
        if (current.opened.length === 0) return;
        const keep = new Set<string>();
        for (let at = parentKey; at !== null && !keep.has(at);) {
            keep.add(at);
            at = byKey.get(at)?.parentKey ?? null;
        }
        changeOpen(openNow.current.filter((key) => !current.opened.includes(key) || keep.has(key)));
    }

    function drop(focus: boolean) {
        const current = carryRef.current;
        if (current === null) return;
        stopRest();
        setCarry(null);
        stopPointerWatch();
        const row = byKey.get(current.key);
        if (row === undefined) return;
        const at = treeCarryResolve(rows, current.key, current.place);
        const from = treeCarryResolve(rows, current.key, treeCarryHome(rows, current.key));
        const dropped = carryLine('Dropped', current.key, current.label, current.place);
        const cancelled = carryLine('Cancelled', current.key, current.label, current.home);
        if (at.parentKey === from.parentKey && at.index === from.index) {
            shutOpened(current, from.parentKey);
            say(dropped);
            if (focus) refocusCarried(current.key);
            return;
        }
        const settle = (answer: boolean | string | void) => {
            setPending(null);
            const refused = answer === false || typeof answer === 'string';
            if (refused) {
                if (current.opened.length > 0) {
                    changeOpen(openNow.current.filter((key) => !current.opened.includes(key)));
                }
                if (typeof answer === 'string') {
                    const text = formatLabel(labels.treeNavRefused, {
                        label: current.label,
                        reason: answer,
                    });
                    sayAlert(text);
                    clearTimeout(refusalTimer.current);
                    setRefusal(text);
                    refusalTimer.current = setTimeout(() => setRefusal(null), REFUSAL_MS);
                } else {
                    say(cancelled);
                }
            } else {
                shutOpened(current, at.parentKey);
                say(dropped);
            }
            if (focus) refocusCarried(current.key);
        };
        let answer: SortableTreeMoveAnswer;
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
    function carryKeyDown(event: KeyboardEvent<HTMLDivElement>, el: HTMLElement) {
        const current = carryRef.current!;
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
            event.preventDefault();
            drop(true);
            return;
        }
        if (event.key === 'Tab') {
            drop(false);
            return;
        }
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
            event.preventDefault();
            if (!event.repeat) holdKeyContextmenu(el.ownerDocument);
            return;
        }
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const step = treeCarryKey(
            rows,
            openNow.current,
            current.key,
            current.place,
            event.key,
            current.dir,
        );
        if (step === null) {
            if (event.key.length === 1) event.preventDefault();
            return;
        }
        event.preventDefault();
        // The row it goes into, a leaf included, is opened so that the row stays in sight there; a
        // held key moves but never opens one.
        const into = treeCarryResolve(rows, current.key, step.place).parentKey;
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

    const carryBlurTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const latestCancel = useRef(cancel);
    useLayoutEffect(() => {
        latestCancel.current = cancel;
    });
    /** The focus leaving a carried row by anything but Tab (a press elsewhere) puts it back. */
    function carryBlur(event: FocusEvent<HTMLDivElement>) {
        const current = carryRef.current;
        const el = rowAt(event.target);
        if (current?.by !== 'key' || el === null || keyOf(el) !== current.key) return;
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

    /** A press on a row while one is carried by the keyboard does nothing else: on it, it drops. */
    function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
        onClickCapture?.(event);
        const current = carryRef.current;
        if (current?.by !== 'key') return;
        const el = rowAt(event.target);
        if (el === null) return;
        event.preventDefault();
        event.stopPropagation();
        if (keyOf(el) === current.key) drop(true);
    }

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
        const next = treePointerPlace(rows, drawn, rects, point.y, current.key);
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
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(false);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';

    /** The rows a pointer drags: the dragged row and every row drawn under it, left as ghosts. */
    const ghosts = useMemo(() => {
        const out = new Set<string>();
        if (!pointerDragging || carry === null) return out;
        for (const tree of visible) {
            if (tree.row.key === carry.key) out.add(carry.key);
            else if (tree.parent !== null && out.has(String(tree.parent))) out.add(tree.row.key);
        }
        return out;
    }, [pointerDragging, carry, visible]);

    /** The handle's `onPointerDown`: the row is pressed, unless a keyboard carry or an answer waits. */
    const pressHandle = (key: string) => (event: ReactPointerEvent<HTMLElement>) => {
        if (carryRef.current?.by === 'key' || pendingRef.current !== null) return;
        drag.press(event, key);
    };

    const copyHost = useRef<HTMLDivElement | null>(null);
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
    // The copy's content: a picture of the dragged row (core's `dragCopyOf`), built once.
    const copiedKey = showCopy ? (carry?.key ?? null) : null;
    useLayoutEffect(() => {
        const host = copyHost.current;
        const source = copiedKey === null ? undefined : rowEls.current.get(copiedKey);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.remove(...SORTABLE_TREE_GHOST.split(' '));
        copy.classList.add(...SORTABLE_TREE_ROW_LIFTED.split(' '));
        host.replaceChildren(copy);
    }, [copiedKey]);

    useEffect(
        () => () => {
            clearTimeout(restTimer.current);
            clearTimeout(carryBlurTimer.current);
            clearTimeout(prefixTimer.current);
            clearTimeout(refusalTimer.current);
            if (scrollWatch.current !== null) {
                window.removeEventListener('scroll', scrollWatch.current, true);
            }
        },
        [],
    );

    function handleFocus(event: FocusEvent<HTMLDivElement>) {
        onFocus?.(event);
        const el = rowAt(event.target);
        if (el === null) return;
        focusedRow.current = keyOf(el);
        setLastFocused(focusedRow.current);
    }
    function handleBlur(event: FocusEvent<HTMLDivElement>) {
        onBlur?.(event);
        carryBlur(event);
        const to = event.relatedTarget;
        if (to instanceof Node && rootEl.current?.contains(to)) return;
        if (to !== null) focusedRow.current = undefined;
    }

    // ---- The rows ------------------------------------------------------------------------------

    /**
     * The row the drop line of an `after` edge is drawn on: the last row the target shows, so the
     * line sits under its whole drawn sub-tree.
     */
    const line = pointerDragging ? (pointerTarget?.line ?? null) : null;
    /** A drawn row's depth: its level less one, capped at `indentLimit`. */
    const depthOf = (key: string): number => {
        const tree = visible.find((each) => each.row.key === key);
        return Math.min((tree?.level ?? 1) - 1, Math.max(0, indentLimit - 1));
    };
    let lineRow: string | undefined;
    if (line !== null) {
        lineRow = line.key;
        if (line.edge === 'after') {
            const at = visible.findIndex((tree) => tree.row.key === line.key);
            if (at >= 0) {
                let last = at;
                while (last + 1 < visible.length && visible[last + 1]!.level > visible[at]!.level) {
                    last += 1;
                }
                lineRow = visible[last]!.row.key;
            }
        }
    }

    function toggleOf(tree: TreeRow<SortableTreeNode>) {
        if (!tree.hasChildren) {
            return (
                <span
                    aria-hidden="true"
                    data-slot="sortable-tree-toggle-spacer"
                    className={SORTABLE_TREE_TOGGLE_SPACER}
                />
            );
        }
        const key = tree.row.key;
        return (
            <span
                aria-hidden="true"
                data-slot="sortable-tree-toggle"
                className={SORTABLE_TREE_TOGGLE}
                onClick={(event) => {
                    event.stopPropagation();
                    setOpen(key, !openNow.current.includes(key));
                }}
            >
                <span
                    className={cn(
                        SORTABLE_TREE_TOGGLE_GLYPH,
                        tree.open ? SORTABLE_TREE_TOGGLE_OPEN : SORTABLE_TREE_TOGGLE_SHUT,
                    )}
                >
                    <CaretGlyph direction="right" strokeWidth="2" className="size-3.5" />
                </span>
            </span>
        );
    }

    function handleOf(row: SortableTreeNode) {
        // Without `onMove` no row moves, so no row draws a handle or a lock in its place.
        if (onMove === undefined) return null;
        if (!canMove(row)) {
            return (
                <span
                    aria-hidden="true"
                    data-slot="sortable-tree-fixed"
                    className={SORTABLE_TREE_FIXED}
                >
                    <LockIcon className={SORTABLE_TREE_GLYPH} />
                </span>
            );
        }
        return (
            <span
                aria-hidden="true"
                data-slot="sortable-tree-handle"
                className={SORTABLE_TREE_HANDLE}
                onPointerDown={pressHandle(row.key)}
                onClick={(event) => event.stopPropagation()}
            >
                <GripVerticalIcon className={SORTABLE_TREE_GLYPH} />
            </span>
        );
    }

    function endOf(row: SortableTreeNode, busy: boolean) {
        if (busy) {
            return (
                <span
                    aria-hidden="true"
                    data-slot="sortable-tree-busy"
                    className={SORTABLE_TREE_SPIN}
                >
                    <Spinner size="sm" />
                </span>
            );
        }
        const own = ownActions(row);
        return (
            <>
                {own.length > 0 ? (
                    <span
                        aria-hidden="true"
                        data-slot="sortable-tree-actions"
                        className={cn(SORTABLE_TREE_ACTIONS, SORTABLE_TREE_ACTIONS_FOLD)}
                    >
                        {own.map((action) => {
                            const Icon = action.icon;
                            return (
                                <button
                                    key={action.key}
                                    type="button"
                                    tabIndex={-1}
                                    title={action.label}
                                    disabled={action.disabled === true ? true : undefined}
                                    data-slot="sortable-tree-action"
                                    data-action={action.key}
                                    className={cn(
                                        SORTABLE_TREE_ACTION,
                                        action.danger === true && SORTABLE_TREE_ACTION_DANGER,
                                    )}
                                    // A press keeps the focus off the `aria-hidden` button: the row
                                    // takes it, so a dialog the action opens gives it back there.
                                    onPointerDown={(event) => event.preventDefault()}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                        if (action.disabled === true) return;
                                        focusRow(row.key);
                                        action.onSelect(row);
                                    }}
                                >
                                    {Icon !== undefined ? <Icon /> : action.label}
                                </button>
                            );
                        })}
                    </span>
                ) : null}
                {actionsOf(row.key).length > 0 ? (
                    <span
                        aria-hidden="true"
                        data-slot="sortable-tree-more"
                        className={SORTABLE_TREE_MORE}
                        onClick={(event) => {
                            event.stopPropagation();
                            openMenu(row.key, startOf(event.currentTarget, 'bottom'));
                        }}
                    >
                        <EllipsisIcon />
                    </span>
                ) : null}
            </>
        );
    }

    function rowOf(tree: TreeRow<SortableTreeNode>) {
        const row = tree.row;
        const key = row.key;
        const isSelected = selected === key;
        const marked = pointerDragging && pointerTarget?.into === key;
        const busy = pending?.key === key;
        const depth = Math.min(tree.level - 1, Math.max(0, indentLimit - 1));
        const end = rowEnd?.({ row, level: tree.level, selected: isSelected, open: tree.open });
        const drawLine = line !== null && lineRow === key && !ghosts.has(line.key);
        return (
            <div
                key={key}
                ref={(element) => {
                    if (element !== null) rowEls.current.set(key, element);
                    else rowEls.current.delete(key);
                }}
                role="treeitem"
                data-slot="sortable-tree-row"
                aria-level={tree.level}
                aria-setsize={tree.setSize}
                aria-posinset={tree.position}
                aria-expanded={tree.hasChildren ? tree.open : undefined}
                aria-selected={isSelected}
                aria-disabled={row.disabled ? true : undefined}
                aria-busy={busy ? true : undefined}
                aria-describedby={busy ? `${uid}-busy` : undefined}
                data-selected={isSelected ? '' : undefined}
                data-drop={marked ? '' : undefined}
                tabIndex={entry === key ? 0 : -1}
                style={{ paddingInlineStart: sortableTreeIndent(depth) }}
                className={cn(
                    SORTABLE_TREE_ROW,
                    isSelected && SORTABLE_TREE_ROW_SELECTED,
                    row.disabled && SORTABLE_TREE_ROW_DISABLED,
                    busy && SORTABLE_TREE_ROW_BUSY,
                    marked && SORTABLE_TREE_ROW_DROP,
                    carry?.by === 'key' && carry.key === key && SORTABLE_TREE_ROW_LIFTED,
                    ghosts.has(key) && SORTABLE_TREE_GHOST,
                )}
                onClick={() => select(key)}
            >
                {handleOf(row)}
                {toggleOf(tree)}
                <span data-slot="sortable-tree-label" className={SORTABLE_TREE_LABEL}>
                    {row.label}
                </span>
                {row.meta !== undefined && row.meta !== '' ? (
                    <span data-slot="sortable-tree-meta" className={SORTABLE_TREE_META}>
                        {row.meta}
                    </span>
                ) : null}
                {end !== undefined && end !== null && end !== false ? (
                    <span data-slot="sortable-tree-row-end" className={SORTABLE_TREE_ROW_END}>
                        {end}
                    </span>
                ) : null}
                {endOf(row, busy)}
                {busy ? (
                    <span id={`${uid}-busy`} className="sr-only">
                        {formatLabel(labels.sortableTreeMoving, { label: row.label })}
                    </span>
                ) : null}
                {drawLine ? (
                    <span
                        aria-hidden="true"
                        data-slot="sortable-tree-drop"
                        className={cn(SORTABLE_TREE_DROP, SORTABLE_TREE_DROP_EDGE[line.edge])}
                        style={{ insetInlineStart: sortableTreeLineStart(depthOf(line.key)) }}
                    />
                ) : null}
            </div>
        );
    }

    return (
        <>
            <div
                {...rest}
                ref={setRoot}
                role="tree"
                aria-label={rest['aria-label'] ?? label}
                data-slot="sortable-tree"
                className={cn(SORTABLE_TREE, className)}
                onKeyDown={handleKeyDown}
                onFocus={handleFocus}
                onBlur={handleBlur}
                onContextMenu={handleContextMenu}
                onClickCapture={handleClickCapture}
            >
                {visible.map(rowOf)}
                {showCopy ? (
                    <div
                        ref={copyHost}
                        aria-hidden="true"
                        data-slot="sortable-tree-copy"
                        className={cn(SORTABLE_TREE_COPY, SORTABLE_TREE_COPY_SURFACE[surface])}
                    />
                ) : null}
            </div>
            {/* Outside the tree: a line is no treeitem, and a tree holds treeitems only. */}
            {rows.length === 0 ? (
                <div data-slot="sortable-tree-empty">
                    {hasContent(empty) ? (
                        empty
                    ) : (
                        <div className={SORTABLE_TREE_EMPTY}>{labels.sortableTreeEmpty}</div>
                    )}
                </div>
            ) : null}
            {carry?.by === 'key' ? (
                <div data-slot="sortable-tree-hint" className={SORTABLE_TREE_HINT}>
                    <span className={SORTABLE_TREE_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.treeNavHintPlace}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_TREE_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '←' : '→']} />
                        {labels.sortableTreeHintInto}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_TREE_HINT_GROUP}>
                        <Keycap keys={[carry.dir === 'rtl' ? '→' : '←']} />
                        {labels.treeNavHintOut}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_TREE_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_TREE_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.treeNavHintCancel}
                    </span>
                </div>
            ) : null}
            {refusal !== null ? (
                <div data-slot="sortable-tree-refusal" className={SORTABLE_TREE_REFUSAL}>
                    {refusal}
                </div>
            ) : null}
            <span
                data-slot="sortable-tree-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {announcement}
            </span>
            <span
                data-slot="sortable-tree-alert"
                role="alert"
                aria-atomic="true"
                className="sr-only"
            >
                {alertText}
            </span>
            {anyMenu ? (
                <RowActionsMenu
                    open={menuOpen}
                    onOpenChange={setMenuOpen}
                    point={menuPoint}
                    onPointChange={setMenuPoint}
                    kebab={false}
                    actions={actionsOf(menuKey)}
                    menuLabel={formatLabel(labels.sortableTree, {
                        label: menuKey === undefined ? '' : (byKey.get(menuKey)?.label ?? ''),
                    })}
                    returnFocus={returnFocus}
                />
            ) : null}
        </>
    );
}
