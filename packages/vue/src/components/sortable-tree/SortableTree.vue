<script setup lang="ts">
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
    type DragPoint,
    type TreeCarryPlace,
    type TreeMoveEvent,
    type TreeNavMove,
    type TreePointerTarget,
    type TreeRow,
} from '@noix-dev/brix-core';
import type { FunctionalComponent, HTMLAttributes, VNode, VNodeChild } from 'vue';
import {
    computed,
    h,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
} from 'vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePointerDrag } from '../../lib/pointerDrag';
import type { ElementPassThrough } from '../../lib/passThrough';
import { EllipsisIcon, GripVerticalIcon, LockIcon } from '../icon';
import Keycap from '../keycap/Keycap.vue';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import Spinner from '../spinner/Spinner.vue';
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

/**
 * A tree on a page or in a card whose rows a person reorders among their siblings and moves under
 * any other row at any depth, a row with no children yet included. Rows are given flat, each
 * naming its parent by `parentKey`; the open rows and the one selected row are the caller's models.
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
 * THE ANSWER. `onMove` (written `@move`) is called once per drop that changes a row's place, with
 * its key, its new `parentKey` (`null` for the top), its index there, the caller's `row` and where
 * it was (`from`); the caller writes the rows (core's `moveTreeRow`) for a move it keeps, and
 * checks a cycle on its side as well. `true` or nothing keeps the move; `false` puts the row back;
 * a string puts it back, is said assertively and is drawn under the tree for 6 seconds or until the
 * next lift. A promise is waited for: the row is drawn at its new place, `aria-busy`, with the
 * Spinner in its buttons' place and "Moving {label}…" as its description, and no row can be lifted
 * until it settles; a rejection, or a throw, puts the row back as `false` does. `move` is a prop,
 * not an emit, as on `TreeNav`.
 *
 * AN EMPTY TREE draws one line ("Nothing here yet."), or the `empty` slot, after the tree rather
 * than in it, because a tree holds treeitems only.
 *
 * WITHOUT `onMove` nothing is movable, whatever `movable` says: no handle, no "Move", no carry,
 * because nothing could keep a move.
 *
 * @slot empty - - What an empty tree draws, in place of its line.
 * @slot row-end { row: SortableTreeNode, level: number, selected: boolean, open: boolean } - The
 * caller's content at a row's end, before its buttons. It must hold nothing that can be pressed.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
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
             * A row was moved (written `@move`): its key, its new parent (`null` for the top), its
             * index there, the row and where it was. `false` puts it back; a string puts it back
             * and is said and drawn as the reason; a promise is waited for.
             */
            onMove?: (move: SortableTreeMoveRequest) => SortableTreeMoveAnswer;
            /** The ground the tree sits on, which the dragged row's copy takes. */
            surface?: 'page' | 'card' | 'popover';
            /** The deepest level that is still indented further; below it rows keep that indent. */
            indentLimit?: number;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onSelect'>
    >(),
    {
        label: undefined,
        actions: undefined,
        movable: true,
        onMove: undefined,
        surface: 'page',
        indentLimit: 8,
    },
);

/** The keys of the open rows. */
const open = defineModel<string[]>('open', { default: () => [] });
/** The key of the selected row, or `null`. */
const selected = defineModel<string | null>('selected', { default: null });

const slots = defineSlots<{
    /** What an empty tree draws, in place of its line. */
    empty?: () => VNodeChild;
    /** The caller's content at a row's end, after its second value, before its buttons. */
    'row-end'?: (props: SortableTreeRowEndProps) => VNodeChild;
}>();

/** The menu's "Move" glyph: arrows up and down, as the tree navigation draws it. */
const MoveGlyph: FunctionalComponent = () =>
    h(
        'svg',
        {
            viewBox: '0 0 24 24',
            fill: 'none',
            stroke: 'currentColor',
            'stroke-width': '2',
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round',
            'aria-hidden': 'true',
        },
        h('path', { d: 'M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4' }),
    );

const attrs = useAttrs();
const labels = useFamilyLabels(SORTABLE_TREE_LABELS);
const uid = useId();

const byKey = computed(() => new Map(props.rows.map((row) => [row.key, row])));
const root = shallowRef<HTMLElement | null>(null);

// ---- The carry ---------------------------------------------------------------------------------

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
const carry = shallowRef<Carry | null>(null);
/** A drop the caller has not answered yet: the row is drawn where it was dropped, busy. */
const pending = shallowRef<TreeMoveEvent | null>(null);

function canMove(row: SortableTreeNode): boolean {
    // With no `onMove` nothing could keep a move, so nothing can be lifted.
    if (row.disabled || props.onMove === undefined) return false;
    return typeof props.movable === 'function' ? props.movable(row) : props.movable;
}

/** The rows as drawn: with a keyboard carry where it would land, and a waiting drop where it was. */
const drawnRows = computed<SortableTreeNode[]>(() => {
    const current = carry.value;
    const waiting = pending.value;
    if (current === null || current.by !== 'key' || !byKey.value.has(current.key)) {
        return waiting !== null && byKey.value.has(waiting.key)
            ? moveTreeRow(props.rows, waiting)
            : props.rows;
    }
    const at = treeCarryResolve(props.rows, current.key, current.place);
    return moveTreeRow(props.rows, { key: current.key, ...at });
});
/**
 * The open rows as drawn: a row the keyboard carries is drawn shut, and the rows above it open, so
 * the carried row is always in sight.
 */
const drawnOpen = computed(() => {
    const current = carry.value;
    if (current?.by !== 'key') return open.value;
    const above = treeNavAncestors(drawnRows.value, current.key);
    return [...open.value.filter((key) => key !== current.key), ...above];
});

const visible = computed<TreeRow<SortableTreeNode>[]>(() =>
    treeNavVisible(drawnRows.value, drawnOpen.value),
);
const visibleKeys = computed(() => new Set(visible.value.map((row) => row.row.key)));

// ---- Focus -------------------------------------------------------------------------------------

const rowEls = new Map<string, HTMLElement>();
function keyOf(el: Element): string | undefined {
    for (const [key, row] of rowEls) if (row === el) return key;
    return undefined;
}
function rowAt(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const row = target.closest<HTMLElement>('[data-slot="sortable-tree-row"]');
    return row !== null && keyOf(row) !== undefined ? row : null;
}
function focusRow(key: string): void {
    rowEls.get(key)?.focus();
}

const lastFocused = ref<string>();
const entry = computed(() =>
    treeNavEntry(visible.value, selected.value ?? undefined, lastFocused.value),
);

// A row that held the focus and is no longer drawn hands it on (core's treeNavRefocus), only while
// the tree holds the focus.
watch(
    visible,
    (_now, before) => {
        if (typeof document === 'undefined') return;
        const active = document.activeElement;
        const key = active instanceof Element ? keyOf(active) : undefined;
        if (key === undefined) return;
        void nextTick(() => {
            const to = treeNavRefocus(before, props.rows, visibleKeys.value, key);
            if (to !== undefined && rowEls.get(to) !== document.activeElement) focusRow(to);
        });
    },
    { flush: 'pre' },
);

function setOpen(key: string, value: boolean): void {
    const now = open.value.includes(key);
    if (now === value) return;
    open.value = value ? [...open.value, key] : open.value.filter((other) => other !== key);
}

function select(key: string): void {
    const row = byKey.value.get(key);
    if (row === undefined || row.disabled) return;
    selected.value = key;
}

// ---- The menu ----------------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string>();

function ownActions(row: SortableTreeNode): SortableTreeAction[] {
    return row.disabled ? [] : (props.actions?.(row) ?? []);
}
/** A row's menu: "Move" first on a movable row, then the caller's actions. */
function actionsOf(key: string | undefined): RowMenuAction[] {
    const row = key === undefined ? undefined : byKey.value.get(key);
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
        label: labels.value.treeNavMove,
        icon: MoveGlyph,
        testid: 'sortable-tree-move',
        handler: () => liftByKey(row.key),
    };
    return [move, ...own];
}
const anyMenu = computed(
    () => props.actions !== undefined || (props.movable !== false && props.onMove !== undefined),
);
const menuActions = computed(() => actionsOf(menuKey.value));
const menuLabel = computed(() =>
    formatLabel(labels.value.sortableTree, {
        label: menuKey.value === undefined ? '' : (byKey.value.get(menuKey.value)?.label ?? ''),
    }),
);
function openMenu(key: string, at: { x: number; y: number }): boolean {
    if (actionsOf(key).length === 0) return false;
    menuKey.value = key;
    menuPoint.value = at;
    menuOpen.value = true;
    return true;
}
function returnFocus(): HTMLElement | null {
    const el = menuKey.value === undefined ? undefined : rowEls.get(menuKey.value);
    return el !== undefined && el.isConnected ? el : null;
}
function startOf(el: HTMLElement, edge: 'top' | 'bottom' = 'top'): { x: number; y: number } {
    const box = el.getBoundingClientRect();
    return { x: readingDir(el) === 'rtl' ? box.right : box.left, y: box[edge] };
}

// Each row with a menu is a target of core's registry, so a second right-click switches to it.
const registered = new Map<HTMLElement, () => void>();
function syncTargets(): void {
    const wanted = new Set<HTMLElement>();
    if (anyMenu.value) {
        for (const el of rowEls.values()) {
            wanted.add(el);
            if (registered.has(el)) continue;
            registered.set(
                el,
                registerMenuTarget(el, (at) => {
                    const found = keyOf(el);
                    if (found === undefined || !openMenu(found, at)) return false;
                }),
            );
        }
    }
    for (const [el, release] of registered) {
        if (wanted.has(el)) continue;
        release();
        registered.delete(el);
    }
}
onMounted(syncTargets);
onUpdated(syncTargets);
watch(visible, syncTargets, { flush: 'post' });
onBeforeUnmount(() => {
    for (const release of registered.values()) release();
    registered.clear();
});

// ---- The keyboard ------------------------------------------------------------------------------

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

function readingDir(element: Element): 'ltr' | 'rtl' {
    const computed = getComputedStyle(element).direction;
    const dir = computed === '' ? element.closest('[dir]')?.getAttribute('dir') : computed;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;
function typeAhead(event: KeyboardEvent, at: string): void {
    event.preventDefault();
    prefix += event.key;
    clearTimeout(prefixTimer);
    prefixTimer = setTimeout(() => {
        prefix = '';
    }, TREE_NAV_TYPEAHEAD_MS);
    const rows = visible.value;
    const found = treeNavTypeAhead(
        rows.map((row) => row.row.label),
        rows.findIndex((row) => row.row.key === at),
        prefix,
    );
    if (found >= 0) focusRow(rows[found]!.row.key);
}

function apply(move: TreeNavMove, held: boolean): void {
    if (move.kind === 'focus') {
        focusRow(move.key);
        return;
    }
    if (held) return;
    if (move.kind === 'open') setOpen(move.key, true);
    else if (move.kind === 'close') setOpen(move.key, false);
    else open.value = [...open.value, ...move.keys.filter((key) => !open.value.includes(key))];
}

function onKeydown(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const el = rowAt(event.target);
    if (el === null || el !== event.target) return;
    const key = keyOf(el)!;
    const row = byKey.value.get(key);
    if (row === undefined) return;
    if (carry.value !== null) {
        carryKeydown(event, el);
        return;
    }
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
        if (actionsOf(key).length === 0) return;
        event.preventDefault();
        if (event.repeat) return;
        holdKeyContextmenu(el.ownerDocument);
        openMenu(key, startOf(el));
        return;
    }
    if (modified) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) select(key);
        return;
    }
    if (event.key === ' ' && prefix === '') {
        // Space lifts, outside a running type-ahead prefix, where it is a character.
        event.preventDefault();
        if (!event.repeat && lift(key, 'key')) refocusCarried(key);
        return;
    }
    const move = treeNavKey(event.key, visible.value, key, readingDir(el));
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

function onFocusin(event: Event): void {
    const el = rowAt(event.target);
    if (el !== null) lastFocused.value = keyOf(el);
}

function onContextmenu(event: Event): void {
    if (!(event instanceof MouseEvent)) return;
    const el = rowAt(event.target);
    if (el === null) return;
    if (carry.value !== null) {
        event.preventDefault();
        return;
    }
    const key = keyOf(el)!;
    if (actionsOf(key).length === 0 || keepsBrowserMenu(event, el)) return;
    event.preventDefault();
    openMenu(key, rowMenuPoint(event, el) ?? startOf(el));
}

// ---- Moving rows -------------------------------------------------------------------------------

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    stopRest();
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const alertText = ref('');
function sayAlert(text: string): void {
    stopRest();
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const POINTER_REST_MS = 300;
let restTimer: ReturnType<typeof setTimeout> | undefined;
function stopRest(): void {
    clearTimeout(restTimer);
    restTimer = undefined;
}
function sayAtRest(text: string): void {
    stopRest();
    restTimer = setTimeout(() => say(text), POINTER_REST_MS);
}

/** The line under the tree that says why the caller refused a move, for 6 seconds. */
const REFUSAL_MS = 6000;
const refusal = ref<string | null>(null);
let refusalTimer: ReturnType<typeof setTimeout> | undefined;
function clearRefusal(): void {
    clearTimeout(refusalTimer);
    refusalTimer = undefined;
    refusal.value = null;
}

type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
function carryLine(which: CarryLine, key: string, label: string, place: TreeCarryPlace): string {
    const words = treeCarryWords(props.rows, key, place);
    const text = labels.value;
    const template = words.folder === null ? text[`treeNav${which}Top`] : text[`treeNav${which}In`];
    return formatLabel(template, {
        label,
        folder: words.folder ?? '',
        position: words.position,
        count: words.count,
    });
}

/**
 * After a carry, shut every row it opened that is not `parentKey` or one of its ancestors: the
 * place the row ends at stays in sight, and nothing the carry only passed through stays open.
 */
function shutOpened(current: Carry, parentKey: string | null): void {
    if (current.opened.length === 0) return;
    const keep = new Set<string>();
    for (let at = parentKey; at !== null && !keep.has(at);) {
        keep.add(at);
        at = byKey.value.get(at)?.parentKey ?? null;
    }
    open.value = open.value.filter((key) => !current.opened.includes(key) || keep.has(key));
}

function refocusCarried(key: string): void {
    void nextTick(() => {
        const el = rowEls.get(key);
        if (el !== undefined && document.activeElement !== el) el.focus();
    });
}

function lift(key: string, by: 'key' | 'pointer'): boolean {
    const row = byKey.value.get(key);
    if (row === undefined || !canMove(row) || pending.value !== null) return false;
    if (carry.value !== null) cancel(false);
    clearRefusal();
    const home = treeCarryHome(props.rows, key);
    carry.value = {
        key,
        label: row.label,
        by,
        place: home,
        home,
        opened: [],
        dir: root.value === null ? 'ltr' : readingDir(root.value),
    };
    say(carryLine('PickedUp', key, row.label, home));
    return true;
}

function liftByKey(key: string): void {
    if (lift(key, 'key')) refocusCarried(key);
}

function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

function drop(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    stopRest();
    carry.value = null;
    stopPointerWatch();
    const row = byKey.value.get(current.key);
    if (row === undefined) return;
    const at = treeCarryResolve(props.rows, current.key, current.place);
    const from = treeCarryResolve(props.rows, current.key, treeCarryHome(props.rows, current.key));
    const dropped = carryLine('Dropped', current.key, current.label, current.place);
    const cancelled = carryLine('Cancelled', current.key, current.label, current.home);
    if (at.parentKey === from.parentKey && at.index === from.index) {
        shutOpened(current, from.parentKey);
        say(dropped);
        if (focus) refocusCarried(current.key);
        return;
    }
    let answer: SortableTreeMoveAnswer;
    try {
        answer = props.onMove?.({ key: current.key, ...at, row, from });
    } catch {
        settle(current, at.parentKey, { dropped, cancelled }, false, focus);
        return;
    }
    if (!isThenable(answer)) {
        settle(current, at.parentKey, { dropped, cancelled }, answer, focus);
        return;
    }
    pending.value = { key: current.key, ...at };
    answer.then(
        (value) => settle(current, at.parentKey, { dropped, cancelled }, value, focus),
        () => settle(current, at.parentKey, { dropped, cancelled }, false, focus),
    );
}

function settle(
    current: Carry,
    parentKey: string | null,
    lines: { dropped: string; cancelled: string },
    answer: boolean | string | void,
    focus: boolean,
): void {
    pending.value = null;
    const refused = answer === false || typeof answer === 'string';
    if (refused) {
        if (current.opened.length > 0) {
            open.value = open.value.filter((key) => !current.opened.includes(key));
        }
        if (typeof answer === 'string') {
            const text = formatLabel(labels.value.treeNavRefused, {
                label: current.label,
                reason: answer,
            });
            sayAlert(text);
            clearTimeout(refusalTimer);
            refusal.value = text;
            refusalTimer = setTimeout(() => (refusal.value = null), REFUSAL_MS);
        } else {
            say(lines.cancelled);
        }
    } else {
        shutOpened(current, parentKey);
        say(lines.dropped);
    }
    if (focus) refocusCarried(current.key);
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    stopPointerWatch();
    if (current.by === 'pointer') drag.cancel();
    if (current.opened.length > 0) {
        open.value = open.value.filter((key) => !current.opened.includes(key));
    }
    say(carryLine('Cancelled', current.key, current.label, current.home));
    if (focus) refocusCarried(current.key);
}

// The carried row leaving the caller's rows ends the carry, and says so.
watch(
    () => carry.value !== null && !byKey.value.has(carry.value.key),
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        stopPointerWatch();
        if (current.by === 'pointer') drag.cancel();
        say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
    },
);

/** A key while a row is carried: the carried-item rule, with a depth axis. */
function carryKeydown(event: KeyboardEvent, el: HTMLElement): void {
    const current = carry.value!;
    if (current.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    if (keyOf(el) !== current.key) return;
    if (isHeldCarryKey(event)) {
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
        props.rows,
        open.value,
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
    const into = treeCarryResolve(props.rows, current.key, step.place).parentKey;
    const opens = into !== null && !open.value.includes(into) ? into : undefined;
    if (event.repeat && opens !== undefined) return;
    if (opens !== undefined) {
        setOpen(opens, true);
        carry.value = { ...current, place: step.place, opened: [...current.opened, opens] };
    } else {
        carry.value = { ...current, place: step.place };
    }
    refocusCarried(current.key);
    say(carryLine('Moved', current.key, current.label, step.place));
}

let blurTimer: ReturnType<typeof setTimeout> | undefined;
/** The focus leaving a carried row by anything but Tab (a press elsewhere) puts it back. */
function onFocusout(event: Event): void {
    const current = carry.value;
    const el = rowAt(event.target);
    if (current?.by !== 'key' || el === null || keyOf(el) !== current.key) return;
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
        if (carry.value === current && document.activeElement !== rowEls.get(current.key)) {
            cancel(false);
        }
    }, 0);
}

/** A press on a row while one is carried by the keyboard does nothing else: on the row, it drops. */
function onClickCapture(event: Event): void {
    const current = carry.value;
    if (current?.by !== 'key') return;
    const el = rowAt(event.target);
    if (el === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (keyOf(el) === current.key) drop(true);
}

const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === rowEls.get(current.key));
    },
);
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);

// ---- The pointer -------------------------------------------------------------------------------

const pointerTarget = shallowRef<TreePointerTarget | null>(null);
let lastPoint: DragPoint | null = null;
let watchingScroll = false;

function aim(): void {
    const current = carry.value;
    const box = root.value;
    if (current?.by !== 'pointer' || lastPoint === null || box === null) {
        pointerTarget.value = null;
        return;
    }
    const outer = box.getBoundingClientRect();
    if (lastPoint.x < outer.left || lastPoint.x > outer.right) {
        pointerTarget.value = null;
        return;
    }
    const drawn = visible.value;
    const rects = drawn.map((tree) => {
        const rect = rowEls.get(tree.row.key)?.getBoundingClientRect();
        return { top: rect?.top ?? 0, bottom: rect?.bottom ?? 0 };
    });
    const before = pointerTarget.value;
    const next = treePointerPlace(props.rows, drawn, rects, lastPoint.y, current.key);
    const same =
        before !== null &&
        next !== null &&
        before.into === next.into &&
        before.line?.key === next.line?.key &&
        before.line?.edge === next.line?.edge;
    if (same) return;
    pointerTarget.value = next;
    if (next === null) return;
    carry.value = { ...current, place: next.place };
    sayAtRest(carryLine('Moved', current.key, current.label, next.place));
}
function onScrollWhileDragging(): void {
    aim();
}
function stopPointerWatch(): void {
    pointerTarget.value = null;
    lastPoint = null;
    if (watchingScroll) {
        watchingScroll = false;
        window.removeEventListener('scroll', onScrollWhileDragging, true);
    }
}

const drag = usePointerDrag(root, {
    containers: () => {
        const element = root.value;
        if (element === null) return [];
        const items = visible.value.flatMap((tree) => {
            const row = rowEls.get(tree.row.key);
            return row === undefined ? [] : [{ id: tree.row.key, element: row }];
        });
        return [{ id: 'tree', element, items }];
    },
    onChange: (state, previous) => {
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging') {
            if (!lift(state.id, 'pointer')) {
                drag.cancel();
                return;
            }
            if (!watchingScroll) {
                watchingScroll = true;
                window.addEventListener('scroll', onScrollWhileDragging, true);
            }
        }
        if (state.point !== null) {
            lastPoint = state.point;
            aim();
        }
    },
    onDrop: ({ id }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        aim();
        if (pointerTarget.value === null) cancel(false);
        else drop(false);
    },
    onCancel: ({ id, reason }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        if (reason === 'escape') guard.holdEscape();
        cancel(false);
    },
});

const pointerDragging = computed(
    () => carry.value?.by === 'pointer' && drag.state.value.phase === 'dragging',
);

/** The rows a pointer drags: the dragged row and every row drawn under it, left as ghosts. */
const ghosts = computed(() => {
    const current = carry.value;
    if (!pointerDragging.value || current === null) return new Set<string>();
    const out = new Set<string>();
    for (const tree of visible.value) {
        if (tree.row.key === current.key) out.add(current.key);
        else if (tree.parent !== null && out.has(String(tree.parent))) out.add(tree.row.key);
    }
    return out;
});

/** The handle's `pointerdown`: the row is pressed, unless a keyboard carry or an answer waits. */
function pressHandle(key: string): (event: PointerEvent) => void {
    return (event: PointerEvent) => {
        if (carry.value?.by === 'key' || pending.value !== null) return;
        drag.press(event, key);
    };
}

const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = root.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left + translate.x}px`,
        top: `${origin.top - box.top + translate.y}px`,
        width: `${origin.width}px`,
        height: `${origin.height}px`,
    };
});

/** The copy's content: a picture of the dragged row (core's `dragCopyOf`), built once. */
const copyHost = shallowRef<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const key = carry.value?.key;
        const source = key === undefined ? undefined : rowEls.get(key);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.remove(...SORTABLE_TREE_GHOST.split(' '));
        copy.classList.add(...SORTABLE_TREE_ROW_LIFTED.split(' '));
        host.replaceChildren(copy);
    },
    { flush: 'post' },
);

onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(blurTimer);
    clearTimeout(prefixTimer);
    clearTimeout(refusalTimer);
    stopRest();
    stopPointerWatch();
});

// ---- The root ----------------------------------------------------------------------------------

function rootAttrs(): Record<string, unknown> {
    const own: Record<string, unknown> = { ...attrs };
    if (props.label !== undefined && own['aria-label'] === undefined)
        own['aria-label'] = props.label;
    return consumerFirst(own, {
        onKeydown,
        onFocusin,
        onContextmenu,
        onFocusout,
        onClickCapture,
    });
}

// ---- The rows ----------------------------------------------------------------------------------

function toggleOf(tree: TreeRow<SortableTreeNode>): VNode {
    if (!tree.hasChildren) {
        return h('span', {
            'aria-hidden': 'true',
            'data-slot': 'sortable-tree-toggle-spacer',
            class: SORTABLE_TREE_TOGGLE_SPACER,
        });
    }
    const key = tree.row.key;
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'sortable-tree-toggle',
            class: SORTABLE_TREE_TOGGLE,
            onClick: (event: MouseEvent) => {
                event.stopPropagation();
                setOpen(key, !open.value.includes(key));
            },
        },
        h(
            'span',
            {
                class: cn(
                    SORTABLE_TREE_TOGGLE_GLYPH,
                    tree.open ? SORTABLE_TREE_TOGGLE_OPEN : SORTABLE_TREE_TOGGLE_SHUT,
                ),
            },
            h(CaretGlyph, { direction: 'right', 'stroke-width': '2', class: 'size-3.5' }),
        ),
    );
}

function handleOf(row: SortableTreeNode): VNode | null {
    // Without `onMove` no row moves, so no row draws a handle or a lock in its place.
    if (props.onMove === undefined) return null;
    if (!canMove(row)) {
        return h(
            'span',
            {
                'aria-hidden': 'true',
                'data-slot': 'sortable-tree-fixed',
                class: SORTABLE_TREE_FIXED,
            },
            h(LockIcon, { class: SORTABLE_TREE_GLYPH }),
        );
    }
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'sortable-tree-handle',
            class: SORTABLE_TREE_HANDLE,
            onPointerdown: pressHandle(row.key),
            onClick: (event: MouseEvent) => event.stopPropagation(),
        },
        h(GripVerticalIcon, { class: SORTABLE_TREE_GLYPH }),
    );
}

function endOf(row: SortableTreeNode, busy: boolean): VNodeChild[] {
    if (busy) {
        return [
            h(
                'span',
                {
                    'aria-hidden': 'true',
                    'data-slot': 'sortable-tree-busy',
                    class: SORTABLE_TREE_SPIN,
                },
                h(Spinner, { size: 'sm' }),
            ),
        ];
    }
    const own = ownActions(row);
    const out: VNodeChild[] = [];
    if (own.length > 0) {
        out.push(
            h(
                'span',
                {
                    'aria-hidden': 'true',
                    'data-slot': 'sortable-tree-actions',
                    class: cn(SORTABLE_TREE_ACTIONS, SORTABLE_TREE_ACTIONS_FOLD),
                },
                own.map((action) =>
                    h(
                        'button',
                        {
                            key: action.key,
                            type: 'button',
                            tabindex: -1,
                            title: action.label,
                            disabled: action.disabled === true ? true : undefined,
                            'data-slot': 'sortable-tree-action',
                            'data-action': action.key,
                            class: cn(
                                SORTABLE_TREE_ACTION,
                                action.danger === true && SORTABLE_TREE_ACTION_DANGER,
                            ),
                            // A press keeps the focus off the `aria-hidden` button: the row
                            // takes it, so a dialog the action opens gives the focus back there.
                            onPointerdown: (event: PointerEvent) => event.preventDefault(),
                            onClick: (event: MouseEvent) => {
                                event.stopPropagation();
                                if (action.disabled === true) return;
                                focusRow(row.key);
                                action.onSelect(row);
                            },
                        },
                        action.icon !== undefined ? [h(action.icon)] : [action.label],
                    ),
                ),
            ),
        );
    }
    if (actionsOf(row.key).length > 0) {
        out.push(
            h(
                'span',
                {
                    'aria-hidden': 'true',
                    'data-slot': 'sortable-tree-more',
                    class: SORTABLE_TREE_MORE,
                    onClick: (event: MouseEvent) => {
                        event.stopPropagation();
                        const target = event.currentTarget;
                        if (target instanceof HTMLElement) {
                            openMenu(row.key, startOf(target, 'bottom'));
                        }
                    },
                },
                h(EllipsisIcon),
            ),
        );
    }
    return out;
}

/** A drawn row's depth: its level less one, capped at `indentLimit`. */
function depthOf(key: string): number {
    const tree = visible.value.find((each) => each.row.key === key);
    return Math.min((tree?.level ?? 1) - 1, Math.max(0, props.indentLimit - 1));
}

function lineOf(key: string): VNode | null {
    const line = pointerTarget.value?.line;
    if (!pointerDragging.value || line == null || line.key !== key || ghosts.value.has(key)) {
        return null;
    }
    return h('span', {
        'aria-hidden': 'true',
        'data-slot': 'sortable-tree-drop',
        class: cn(SORTABLE_TREE_DROP, SORTABLE_TREE_DROP_EDGE[line.edge]),
        style: { insetInlineStart: sortableTreeLineStart(depthOf(line.key)) },
    });
}

/**
 * The row the drop line of an `after` edge is drawn on: the last row the target shows, so the line
 * sits under its whole drawn sub-tree.
 */
const lineRow = computed(() => {
    const line = pointerTarget.value?.line;
    if (line == null || line.edge === 'before') return line?.key;
    const drawn = visible.value;
    const at = drawn.findIndex((tree) => tree.row.key === line.key);
    if (at < 0) return line.key;
    let last = at;
    while (last + 1 < drawn.length && drawn[last + 1]!.level > drawn[at]!.level) last += 1;
    return drawn[last]!.row.key;
});

function rowOf(tree: TreeRow<SortableTreeNode>): VNode {
    const row = tree.row;
    const key = row.key;
    const isSelected = selected.value === key;
    const marked = pointerTarget.value?.into === key && pointerDragging.value;
    const busy = pending.value?.key === key;
    const depth = Math.min(tree.level - 1, Math.max(0, props.indentLimit - 1));
    const children: VNodeChild[] = [
        handleOf(row),
        toggleOf(tree),
        h('span', { 'data-slot': 'sortable-tree-label', class: SORTABLE_TREE_LABEL }, row.label),
    ];
    if (row.meta !== undefined && row.meta !== '') {
        children.push(
            h('span', { 'data-slot': 'sortable-tree-meta', class: SORTABLE_TREE_META }, row.meta),
        );
    }
    const end = slots['row-end']?.({
        row,
        level: tree.level,
        selected: isSelected,
        open: tree.open,
    });
    if (end !== undefined && end !== null) {
        children.push(
            h('span', { 'data-slot': 'sortable-tree-row-end', class: SORTABLE_TREE_ROW_END }, [
                end,
            ] as VNodeChild[]),
        );
    }
    children.push(...endOf(row, busy));
    if (busy) {
        children.push(
            h(
                'span',
                { id: `${uid}-busy`, class: 'sr-only' },
                formatLabel(labels.value.sortableTreeMoving, { label: row.label }),
            ),
        );
    }
    const line = lineRow.value === key ? lineOf(pointerTarget.value!.line!.key) : null;
    if (line !== null) children.push(line);
    let mine: HTMLElement | null = null;
    return h(
        'div',
        {
            key,
            ref: (value: unknown) => {
                if (value instanceof HTMLElement) {
                    mine = value;
                    rowEls.set(key, value);
                } else if (mine !== null && rowEls.get(key) === mine) {
                    rowEls.delete(key);
                }
            },
            role: 'treeitem',
            'data-slot': 'sortable-tree-row',
            'aria-level': tree.level,
            'aria-setsize': tree.setSize,
            'aria-posinset': tree.position,
            'aria-expanded': tree.hasChildren ? String(tree.open) : undefined,
            'aria-selected': String(isSelected),
            'aria-disabled': row.disabled ? 'true' : undefined,
            'aria-busy': busy ? 'true' : undefined,
            'aria-describedby': busy ? `${uid}-busy` : undefined,
            'data-selected': isSelected ? '' : undefined,
            'data-drop': marked ? '' : undefined,
            tabindex: entry.value === key ? 0 : -1,
            style: { paddingInlineStart: sortableTreeIndent(depth) },
            class: cn(
                SORTABLE_TREE_ROW,
                isSelected && SORTABLE_TREE_ROW_SELECTED,
                row.disabled && SORTABLE_TREE_ROW_DISABLED,
                busy && SORTABLE_TREE_ROW_BUSY,
                marked && SORTABLE_TREE_ROW_DROP,
                carry.value?.by === 'key' && carry.value.key === key && SORTABLE_TREE_ROW_LIFTED,
                ghosts.value.has(key) && SORTABLE_TREE_GHOST,
            ),
            onClick: () => select(key),
        },
        children,
    );
}

/** The rows, drawn by a render function. */
const Rows: FunctionalComponent = () => visible.value.map(rowOf);
</script>

<template>
    <div
        ref="root"
        v-bind="rootAttrs()"
        role="tree"
        data-slot="sortable-tree"
        :class="cn(SORTABLE_TREE, props.class)"
    >
        <Rows />
        <div
            v-if="copyStyle !== null"
            ref="copyHost"
            aria-hidden="true"
            data-slot="sortable-tree-copy"
            :class="cn(SORTABLE_TREE_COPY, SORTABLE_TREE_COPY_SURFACE[props.surface])"
            :style="copyStyle"
        />
    </div>
    <!-- Outside the tree: a line is no treeitem, and a tree holds treeitems only. -->
    <div v-if="props.rows.length === 0" data-slot="sortable-tree-empty">
        <slot name="empty">
            <div :class="SORTABLE_TREE_EMPTY">{{ labels.sortableTreeEmpty }}</div>
        </slot>
    </div>
    <div v-if="carry?.by === 'key'" data-slot="sortable-tree-hint" :class="SORTABLE_TREE_HINT">
        <span :class="SORTABLE_TREE_HINT_GROUP">
            <Keycap :keys="['↑']" />
            <Keycap :keys="['↓']" />
            {{ labels.treeNavHintPlace }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="SORTABLE_TREE_HINT_GROUP">
            <Keycap :keys="[carry.dir === 'rtl' ? '←' : '→']" />
            {{ labels.sortableTreeHintInto }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="SORTABLE_TREE_HINT_GROUP">
            <Keycap :keys="[carry.dir === 'rtl' ? '→' : '←']" />
            {{ labels.treeNavHintOut }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="SORTABLE_TREE_HINT_GROUP">
            <Keycap :keys="[labels.sortableListKeySpace]" />
            {{ labels.sortableListHintDrop }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="SORTABLE_TREE_HINT_GROUP">
            <Keycap :keys="['Esc']" />
            {{ labels.treeNavHintCancel }}
        </span>
    </div>
    <div v-if="refusal !== null" data-slot="sortable-tree-refusal" :class="SORTABLE_TREE_REFUSAL">
        {{ refusal }}
    </div>
    <span
        data-slot="sortable-tree-live"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        class="sr-only"
        >{{ announcement }}</span
    >
    <span data-slot="sortable-tree-alert" role="alert" aria-atomic="true" class="sr-only">{{
        alertText
    }}</span>
    <RowActionsMenu
        v-if="anyMenu"
        v-model:open="menuOpen"
        v-model:point="menuPoint"
        :kebab="false"
        :actions="menuActions"
        :menu-label="menuLabel"
        :return-focus="returnFocus"
    />
</template>
