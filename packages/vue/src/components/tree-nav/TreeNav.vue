<script setup lang="ts">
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
    type DragPoint,
    type TreeNavCarryPlace,
    type TreeNavCountTone,
    type TreeNavLoadPhase,
    type TreeNavMove,
    type TreeNavMoveEvent,
    type TreeNavPointerTarget,
    type TreeRow,
} from '@noix-dev/brix-core';
import type { FunctionalComponent, VNode, VNodeArrayChildren, VNodeChild } from 'vue';
import {
    Comment,
    Fragment,
    Text,
    computed,
    h,
    inject,
    nextTick,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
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
import { useLinkDoor, type DrawnLink } from '../../lib/routerLink';
import type { ElementPassThrough } from '../../lib/passThrough';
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
    followsInPlace,
} from '../nav/navRegistry';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import Keycap from '../keycap/Keycap.vue';
import { CircleAlertIcon } from '../icon';
import Spinner from '../spinner/Spinner.vue';
import Tooltip from '../tooltip/Tooltip.vue';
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
import { TREE_NAV_SECTION, type TreeNavTotal } from './treeNavContext';
import type { TreeNavHandle, TreeNavMoveAnswer, TreeNavRow, TreeNavRowEndProps } from './types';
import type { TreeNavProps } from './props';

/**
 * A folder tree for the navigation column: rows given flat, each naming its parent by
 * `parentKey`, drawn as the column's rows (nav's own class strings) under `NavSidebar`, one tree
 * per `TreeNavSection` or on its own.
 *
 * ROLES. The root is a `tree` and every row a `treeitem` with its level, its place among its
 * siblings, `aria-expanded` on a folder and `aria-owns` naming its open group. The current row is
 * `aria-current="page"`; nothing is `aria-selected`, unless the tree selects (below). `current` is
 * the caller's: the family reads no router. When it changes (and on mount) the folders that hold
 * it are opened, once, through the `open` model, which the caller owns; the family stores
 * nothing.
 *
 * A TREE THAT SELECTS (`mode="select"`) picks a record rather than a page. Its root is
 * `aria-multiselectable="false"`, the `selected` model (`v-model:selected`) names the chosen row,
 * which is `aria-selected="true"` and every other row `aria-selected="false"` (a failed row
 * neither), and no row is `aria-current`: `current` is not read. A press or Enter on a row that is
 * not disabled sets the model and emits `select`; no row is a link, so `to` is not drawn. The
 * selected row takes the current row's look, its folders open as the current row's do, and it is
 * the tab stop. A folder's chevron is a named button, "Expand {name}" or "Collapse {name}"
 * (`treeNavExpand`, `treeNavCollapse`), for a pointer and for a screen reader's reading cursor; it
 * stays out of the tab order, because the tree is one tab stop and ArrowRight and ArrowLeft open
 * and shut the folder, and it never keeps the focus: a press, or focus that reaches it some other
 * way (a screen reader's cursor), puts the focus on its row. Its hit area is 24px, as in every tree, wider than the
 * glyph. Space outside a running type-ahead prefix selects the row too. The row is named by its
 * label, its spoken count and its end (`aria-labelledby`), so the chevron's name is not part of
 * the row's.
 *
 * A ROW WITH `to` is a link drawn through the application's link door, as `NavItem`; a row without
 * one, one whose route object no link can draw, and every disabled row is a `div`, which emits
 * `select` on a press and on Enter. A disabled row fades (`opacity-50`), stays focusable, still
 * opens and shuts, and takes no drop and emits nothing.
 *
 * THE KEYBOARD, on one tab stop (the current row, else the row focused last, else the first): the
 * tree view's keys from core's `treeNavKey` (ArrowUp and ArrowDown clamp, Home, End, ArrowRight
 * opens and enters, ArrowLeft shuts and climbs, following the reading direction, `*` opens the
 * siblings), type-ahead over the drawn names for half a second (Space only inside a running
 * prefix), and Shift+F10 or the ContextMenu key for a row's menu. An arrow, Home or End with Alt,
 * Ctrl or Meta is the browser's. A held key moves but never opens or shuts. Shutting a folder that
 * holds the focus hands it to the folder.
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
 * counts to the column's `waiting`.
 *
 * A NAME CUT SHORT is its row's accessible name in full, and a tooltip shows it while it is cut.
 *
 * IN THE RAIL only the top rows that carry an icon are drawn (with the `icon` slot, every top
 * row), flat, named by their label and count (a folder's sum), with no chevron, menu or drop.
 *
 * GOING TO A ROW. A template ref reaches `revealRow(key, { focus })`, which brings a drawn row into
 * view, gives it the focus on request and says whether it was there, and `list`, the `ul`.
 *
 * DROP TARGETS (`canDrop`). Something dragged from elsewhere with native drag and drop is asked
 * about on every `dragenter` and `dragover` over a row (`canDrop(row, event)`); a row that takes
 * it is marked, a refusal draws nothing and sets the drop effect to `none`, and a drop emits `drop`
 * with the row's key and the event, whose `dataTransfer` is the caller's to read. A shut folder
 * under the drag for 700 ms opens; what the drag opened shuts again if it leaves the tree or is
 * cancelled, and stays open after a drop. No row is a target in the rail, in a drawer or while
 * disabled.
 *
 * MOVING ROWS (`movable`, `true` or a predicate). A movable row (never a disabled one, and none in
 * the rail) is moved two ways, and either ends in `onMove` (written `@move`) with its key, its new
 * `parentKey` (`null` for the top), its index among its new siblings, the caller's `row` and where
 * it was (`from`); the caller writes the rows (core's `moveTreeNavRow`) for a move it keeps, and
 * answers, and writes nothing for one it refuses. A POINTER drags it (core's `createPointerDrag`):
 * the row stays as a ghost at 40%
 * with what it shows, a lifted copy follows the pointer, and over a row the top quarter places
 * it before that row, the bottom quarter after it (before the first child of an open folder) and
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
 * wants a sighted person to read it shows it, a toast say. `move` is a prop, not an emit, as on
 * `Board`: a test reads it by passing `onMove`, and `wrapper.emitted('move')` stays empty. A handler
 * that returns a value refuses by it: an inline `@move="last = $event.key"` compiles to an arrow
 * that returns the key, a string, so the move is refused with the key as its reason, and a
 * `@move="save($event)"` whose call resolves to a string, to `false` or rejects puts the row back.
 * Write such a handler as a block or a function that returns nothing to keep every move.
 *
 * FOLDERS THAT LOAD THEIR CHILDREN (stage 15). A row marked `unloaded` is a folder before `rows`
 * holds its children. When it opens (a press, ArrowRight,
 * `*`, a drag's 700 ms, the current row's folders, or open at mount) the tree emits
 * `load-children` with its key, once per opening, and draws a spinner in the chevron's place, with
 * `aria-busy`, until the caller answers by changing `rows`: children (drawn under it), the flag
 * cleared with none (a row with no children), or `loadError` (a failed row one level down, a
 * treeitem in the arrow sequence whose press or Enter emits `load-children` again and puts the
 * focus on the folder). A polite status region says "Loading {name}…" after a second (core's
 * `TREE_NAV_LOADING_SAY_MS`) and the result at once. Focus never moves by itself; shutting a
 * loading folder cancels nothing, and the rail freezes the loads until the column returns. A
 * carried row never goes into a folder that waits. Clear `unloaded` when you answer, and
 * `loadError` when Try again asks: the tree does not ask again for a folder it saw answered before
 * that folder is shut, and draws the spinner again only once the error is gone.
 *
 * THE ROW'S END (`row-end`). The caller's content after a row's label and count and before its
 * kebab: a badge, a word, a number that is not the count. It is given the row, its level, whether it
 * is current and whether it is an open folder, and adds only a box that keeps its width, so the label
 * is what is cut short. It is inside the treeitem, so its text joins the row's name, and it must hold
 * nothing that can be pressed or focused (a control inside a link is invalid, and a press on it would
 * start a drag). Its colours and their contrast are the caller's. It is drawn on every row of the
 * tree, on a row a keyboard carries and in the copy a pointer drags (a picture of the row); it is not
 * drawn in the rail, whose rows are an icon and a name, nor on a failed row.
 *
 * @slot icon { row: TreeNavRow } - The leading glyph of a row, in place of its `icon`.
 * @slot row-end { row: TreeNavRow, level: number, current: boolean, open: boolean } - The caller's
 * content at a row's end, before its kebab.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<TreeNavProps & /* @vue-ignore */ Omit<ElementPassThrough, 'onDrop' | 'onSelect'>>(),
    {
        current: undefined,
        sumShut: true,
        actions: undefined,
        canDrop: undefined,
        movable: false,
        onMove: undefined,
        countCap: undefined,
        mode: 'navigation',
    },
);

/** The keys of the open folders. */
const open = defineModel<string[]>('open', { default: () => [] });

/** The key of the selected row, in `mode="select"`. */
const selected = defineModel<string | undefined>('selected');

const emit = defineEmits<{
    /**
     * A row without a link was pressed, or Enter was pressed on it: its key. In `mode="select"`,
     * after the `selected` model is set to it.
     */
    select: [key: string];
    /** Something was dropped on a row that takes it: the row's key and the drop event. */
    drop: [payload: { key: string; event: DragEvent }];
    /** An `unloaded` folder opened, or its failed row was pressed: the folder's key. */
    'load-children': [key: string];
}>();

const slots = defineSlots<{
    /** A row's leading glyph, in place of its `icon`. */
    icon?: (props: { row: TreeNavRow }) => VNodeChild;
    /** The caller's content at a row's end, after its label and count, before its kebab. */
    'row-end'?: (props: TreeNavRowEndProps) => VNodeChild;
}>();

/** The menu's "Move" glyph: arrows up and down, as the page draws it. */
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
const labels = useFamilyLabels(TREE_NAV_LABELS);
const linkDoor = useLinkDoor();
const uid = useId();

const collapsed = inject(NAV_COLLAPSED, ref(false));
const drawer = inject(NAV_DRAWER, ref(false));
const followed = inject(NAV_FOLLOWED, ref(null));
const columnCap = inject(NAV_COUNT_CAP, ref(undefined));
const section = inject(TREE_NAV_SECTION, null);

const byKey = computed(() => new Map(props.rows.map((row) => [row.key, row])));
const place = computed(() => new Map(props.rows.map((row, index) => [row.key, index])));
const parents = computed(
    () =>
        new Set(
            props.rows.flatMap((row) =>
                row.parentKey != null && byKey.value.has(row.parentKey) ? [row.parentKey] : [],
            ),
        ),
);
/** Every folder: a row another names as its parent, or one that waits for its children. */
const folders = computed(
    () =>
        new Set([
            ...parents.value,
            ...props.rows.flatMap((row) => (row.unloaded === true ? [row.key] : [])),
        ]),
);
const anyFolder = computed(() => folders.value.size > 0);

const root = shallowRef<HTMLElement | null>(null);

/** Whether the tree picks a record (`mode="select"`) rather than a page. */
const selecting = computed(() => props.mode === 'select');
/** The row drawn as chosen: the selected one in a tree that selects, else the current one. */
const chosen = computed(() => (selecting.value ? selected.value : props.current));

/** A row was pressed or Enter was pressed on it: a tree that selects selects it first. */
function choose(key: string): void {
    if (selecting.value) selected.value = key;
    emit('select', key);
}

// ---- The carry (movable) -----------------------------------------------------------------------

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
const carry = shallowRef<Carry | null>(null);
/** A drop the caller has not answered yet: the row is drawn where it was dropped. */
const pending = shallowRef<TreeNavMoveEvent | null>(null);

/** Whether a row can be moved: `movable` says so, it is not disabled, and the tree is not a rail. */
function canMove(row: TreeNavRow): boolean {
    if (collapsed.value || row.disabled) return false;
    return typeof props.movable === 'function' ? props.movable(row) : props.movable;
}
const movableOn = computed(() => props.movable !== false && !collapsed.value);

/**
 * The rows as drawn: during a keyboard carry, with the carried row where it would land, and while
 * a drop waits for its answer, with the row where it was dropped.
 */
const drawnRows = computed<TreeNavRow[]>(() => {
    const current = carry.value;
    const waiting = pending.value;
    if (current === null || current.by !== 'key' || !byKey.value.has(current.key)) {
        return waiting !== null && byKey.value.has(waiting.key)
            ? moveTreeNavRow(props.rows, waiting)
            : props.rows;
    }
    const at = treeNavCarryResolve(props.rows, current.key, current.place);
    return moveTreeNavRow(props.rows, { key: current.key, ...at });
});
/** The open folders as drawn: a row carried by the keyboard is drawn shut. */
const drawnOpen = computed(() => {
    const current = carry.value;
    return current?.by === 'key' ? open.value.filter((key) => key !== current.key) : open.value;
});

/** A row's icon: its own, or the slot's. In the rail only a row with one is drawn. */
function hasIcon(row: TreeNavRow): boolean {
    return row.icon !== undefined || slots.icon !== undefined;
}

/** The rows drawn, in order: the tree's, or in the rail the top rows with an icon, flat. */
const visible = computed<TreeRow<TreeNavRow>[]>(() => {
    if (!collapsed.value) return treeNavVisible(drawnRows.value, drawnOpen.value);
    const top = treeNavVisible(props.rows, []).filter((row) => hasIcon(row.row));
    return top.map((row, index) => ({
        ...row,
        level: 1,
        setSize: top.length,
        position: index + 1,
        hasChildren: false,
        open: false,
        parent: null,
    }));
});
/**
 * The folders whose load was answered in this opening (children arrived, or none did): they wait
 * for nothing more until they are shut, even if the caller left them flagged and their children
 * leave.
 */
const answered = shallowRef<ReadonlySet<string>>(new Set());
/** The folders drawn open that wait for their children: a spinner, or a failed row under them. */
const drawnPhases = computed(() => treeNavLoadPhases(visible.value, answered.value));
/** The rows drawn with a row under them, a carried row included. */
const drawnHolders = computed(
    () =>
        new Set(
            visible.value.flatMap((tree) => (tree.parent === null ? [] : [String(tree.parent)])),
        ),
);
/** The rows the keyboard walks: the drawn rows and every failed row. */
const walked = computed(() => treeNavWithFailed(visible.value, drawnPhases.value));
const visibleKeys = computed(() => new Set(walked.value.map((row) => row.row.key)));

const counts = computed(() =>
    treeNavCounts(drawnRows.value, collapsed.value ? [] : drawnOpen.value, props.sumShut),
);
const cap = computed(() => props.countCap ?? columnCap.value ?? 99);

// The column's `waiting`: every count of the tree, shown or summed, as `NavItem` registers its own.
const columnCounts = inject(NAV_COUNTS, null);
const counted = computed(() => navCountTotal(props.rows));
let uncount: (() => void) | undefined = columnCounts?.register(counted);
function uncountTree(): void {
    uncount?.();
    uncount = undefined;
}
onBeforeUnmount(uncountTree);
onDeactivated(uncountTree);
onActivated(() => {
    uncount ??= columnCounts?.register(counted);
});

// The section's heading: the tree's total, danger if any count is.
const total = computed<TreeNavTotal>(() => ({
    count: counted.value,
    tone: props.rows.some((row) => isNavCount(row.count) && row.countTone === 'danger')
        ? 'danger'
        : 'neutral',
}));
let untotal: (() => void) | undefined = section?.register(total);
function untotalTree(): void {
    untotal?.();
    untotal = undefined;
}
onBeforeUnmount(untotalTree);
onDeactivated(untotalTree);
onActivated(() => {
    untotal ??= section?.register(total);
});

// The current row's folders open once, when it is named, and again only when the rows first
// place it under folders they did not name before (rows that arrive after the key).
watch(
    () =>
        chosen.value === undefined
            ? undefined
            : [chosen.value, ...treeNavAncestors(props.rows, chosen.value)].join('\n'),
    () => {
        const key = chosen.value;
        if (key === undefined) return;
        const have = new Set(open.value);
        const missing = treeNavAncestors(props.rows, key).filter((folder) => !have.has(folder));
        if (missing.length > 0) open.value = [...open.value, ...missing];
    },
    { immediate: true },
);

// ---- Focus -------------------------------------------------------------------------------------

/** The rows' elements, by key, while they are drawn. */
const rowEls = new Map<string, HTMLElement>();
function keyOf(el: Element): string | undefined {
    for (const [key, row] of rowEls) if (row === el) return key;
    return undefined;
}
/** The row the event is on, when its target is a row or inside one. */
function rowAt(target: EventTarget | null): HTMLElement | null {
    if (!(target instanceof Element)) return null;
    const row = target.closest<HTMLElement>('[data-slot="tree-nav-row"]');
    return row !== null && keyOf(row) !== undefined ? row : null;
}
function focusRow(key: string): void {
    rowEls.get(key)?.focus();
}
function revealRow(key: string, options?: { focus?: boolean }): boolean {
    const el = byKey.value.has(key) ? rowEls.get(key) : undefined;
    if (el === undefined) return false;
    el.scrollIntoView?.({ block: 'nearest' });
    // The row the focus is on is the tab stop.
    if (options?.focus) el.focus({ preventScroll: true });
    return true;
}
defineExpose<TreeNavHandle>({
    revealRow,
    get list() {
        return root.value as HTMLUListElement | null;
    },
});

const lastFocused = ref<string>();
const entry = computed(() => treeNavEntry(walked.value, chosen.value, lastFocused.value));

// A row that held the focus and is no longer drawn hands it on: to its nearest drawn folder when
// a folder above it shut, to a sibling or its parent when it left the rows (core's
// treeNavRefocus). Only while the tree holds the focus.
watch(
    walked,
    (_now, before) => {
        if (typeof document === 'undefined') return;
        const active = document.activeElement;
        const key = active instanceof Element ? keyOf(active) : undefined;
        if (key === undefined) return;
        void nextTick(() => {
            const to = treeNavRefocus(before, props.rows, visibleKeys.value, key);
            // A row drawn anew in another level (a move) is a new element: the focus goes back.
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

// ---- The menu ----------------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string>();
/** A row's menu: the tree's own "Move" first on a movable row, then the caller's `actions`. */
function actionsOf(key: string | undefined): RowMenuAction[] {
    const row = key === undefined ? undefined : byKey.value.get(key);
    if (row === undefined || collapsed.value) return [];
    const own = props.actions?.(row) ?? [];
    if (!canMove(row)) return own;
    const move: RowMenuAction = {
        label: labels.value.treeNavMove,
        icon: MoveGlyph,
        testid: 'tree-nav-move',
        handler: () => liftByKey(row.key),
    };
    return [move, ...own];
}
/** Whether any row can have a menu: the caller's actions, or the tree's own "Move". */
const anyMenu = computed(() => props.actions !== undefined || props.movable !== false);
const menuActions = computed(() => actionsOf(menuKey.value));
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
/** An element's start corner: the left edge, or the right one in a right-to-left page. */
function startOf(el: HTMLElement, edge: 'top' | 'bottom' = 'top'): { x: number; y: number } {
    const box = el.getBoundingClientRect();
    return { x: readingDir(el) === 'rtl' ? box.right : box.left, y: box[edge] };
}

// Each row with a menu is a target of core's registry, so a second right-click switches to it.
const registered = new Map<HTMLElement, () => void>();
function syncTargets(): void {
    const wanted = new Set<HTMLElement>();
    if (anyMenu.value && !collapsed.value) {
        for (const el of rowEls.values()) {
            wanted.add(el);
            if (registered.has(el)) continue;
            registered.set(
                el,
                registerMenuTarget(
                    el,
                    (at) => {
                        const found = keyOf(el);
                        if (found === undefined || !openMenu(found, at)) return false;
                    },
                    { ownLink: true },
                ),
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
// The rows are drawn by a component of their own, so a change only they draw (the tree's own
// open state) does not update this one.
watch(visible, syncTargets, { flush: 'post' });
onBeforeUnmount(() => {
    for (const release of registered.values()) release();
    registered.clear();
});

// ---- The keyboard ------------------------------------------------------------------------------

const NAV_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

// The reading direction of a row: the side arrows follow it. The computed `direction` decides;
// the nearest `dir` attribute is read only when that is empty (jsdom).
function readingDir(element: Element): 'ltr' | 'rtl' {
    const computed = getComputedStyle(element).direction;
    const dir = computed === '' ? element.closest('[dir]')?.getAttribute('dir') : computed;
    return dir === 'rtl' ? 'rtl' : 'ltr';
}

let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;
function typeAhead(event: KeyboardEvent, at: string): void {
    if (event.key === ' ' && prefix === '') return;
    event.preventDefault();
    prefix += event.key;
    clearTimeout(prefixTimer);
    prefixTimer = setTimeout(() => {
        prefix = '';
    }, TREE_NAV_TYPEAHEAD_MS);
    const rows = walked.value;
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
    const folder = treeNavFailedOf(key);
    if (folder !== undefined) {
        if (carry.value === null) failedKeydown(event, el, key, folder);
        return;
    }
    const row = byKey.value.get(key);
    if (row === undefined) return;
    if (carry.value !== null) {
        carryKeydown(event, el);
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
    if (selecting.value && event.key === ' ' && !modified && prefix === '') {
        // In a tree that selects, Space outside a running type-ahead prefix selects the row.
        event.preventDefault();
        if (!event.repeat && !row.disabled) choose(key);
        return;
    }
    if (modified) return;
    walk(event, el, key);
}

/** The tree view's keys and type-ahead on a row, a failed row included. */
function walk(event: KeyboardEvent, el: HTMLElement, key: string): void {
    const move = treeNavKey(event.key, walked.value, key, readingDir(el));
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

/** A failed row: Enter tries again; it has no menu; the arrows and type-ahead walk on from it. */
function failedKeydown(event: KeyboardEvent, el: HTMLElement, key: string, folder: string): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat) retry(folder);
        return;
    }
    walk(event, el, key);
}

function onFocusin(event: Event): void {
    const el = rowAt(event.target);
    if (el === null) return;
    lastFocused.value = keyOf(el);
    measure(el);
}

function onContextmenu(event: Event): void {
    if (!(event instanceof MouseEvent)) return;
    if (carry.value !== null && rowAt(event.target) !== null) {
        // No row menu opens while a row is carried, from the menu key or a right press.
        event.preventDefault();
        return;
    }
    const el = rowAt(event.target);
    if (el === null) return;
    const key = keyOf(el)!;
    if (actionsOf(key).length === 0 || keepsBrowserMenu(event, el, { ownLink: true })) return;
    event.preventDefault();
    openMenu(key, rowMenuPoint(event, el) ?? startOf(el));
}

// ---- Drop --------------------------------------------------------------------------------------

const marked = ref<string>();
let underDrag: string | undefined;
let dragTimer: ReturnType<typeof setTimeout> | undefined;
const dragOpened = new Set<string>();
let watchingEnd = false;
/**
 * How deep the drag is inside the tree: one up for every `dragenter` the root hears, one down for
 * every `dragleave`. The drag model fires the enter on the new element before the leave on the
 * old one, so a crossing inside the tree never brings it to 0, and no `relatedTarget` is read.
 */
let dragDepth = 0;
/**
 * The end a `dragleave` that brought the depth to 0 asks for, a task later. Only an engine that
 * fired the leave before the enter (the reverse of the model's order) needs it: its next
 * `dragenter` cancels the end.
 */
let leaveTimer: ReturnType<typeof setTimeout> | undefined;
/** A drag that started on one of the tree's own rows: not a drop from elsewhere, so ignored. */
let ownDrag = false;

function dropOn(): boolean {
    return props.canDrop !== undefined && !collapsed.value && !drawer.value;
}
function stopTimer(): void {
    clearTimeout(dragTimer);
    dragTimer = undefined;
}
function endDrag(keepOpened: boolean): void {
    stopTimer();
    dragDepth = 0;
    clearTimeout(leaveTimer);
    leaveTimer = undefined;
    marked.value = undefined;
    underDrag = undefined;
    if (!keepOpened && dragOpened.size > 0) {
        open.value = open.value.filter((key) => !dragOpened.has(key));
    }
    dragOpened.clear();
    if (watchingEnd) {
        watchingEnd = false;
        document.removeEventListener('dragend', onDragend);
    }
}
function onDragend(): void {
    endDrag(false);
}
function onOwnDragEnd(): void {
    ownDrag = false;
    document.removeEventListener('dragend', onOwnDragEnd);
}
function onDragstart(event: Event): void {
    if (rowAt(event.target) === null || ownDrag) return;
    ownDrag = true;
    document.addEventListener('dragend', onOwnDragEnd);
}
/**
 * A drag that carries files is never one of the tree's rows, so it ends a watch whose `dragend`
 * never came (a row removed while it was dragged hears it, detached, and the document does not).
 */
function forgetOwnDrag(event: Event): void {
    if (!ownDrag) return;
    const types = (event as DragEvent).dataTransfer?.types;
    if (types !== undefined && Array.from(types).includes('Files')) onOwnDragEnd();
}

function onDragOver(event: Event): void {
    forgetOwnDrag(event);
    if (!dropOn() || ownDrag) return;
    if (event.type === 'dragenter') {
        dragDepth += 1;
        clearTimeout(leaveTimer);
        leaveTimer = undefined;
    }
    const drag = event as DragEvent;
    if (!watchingEnd) {
        watchingEnd = true;
        document.addEventListener('dragend', onDragend);
    }
    const el = rowAt(event.target);
    const key = el === null ? undefined : keyOf(el);
    const row = key === undefined ? undefined : byKey.value.get(key);
    const target = row !== undefined && !row.disabled ? row : undefined;
    if (target?.key !== underDrag) {
        underDrag = target?.key;
        stopTimer();
        if (
            target !== undefined &&
            folders.value.has(target.key) &&
            !open.value.includes(target.key)
        ) {
            const folder = target.key;
            dragTimer = setTimeout(() => {
                dragTimer = undefined;
                if (open.value.includes(folder)) return;
                dragOpened.add(folder);
                setOpen(folder, true);
            }, TREE_NAV_DRAG_OPEN_MS);
        }
    }
    if (target !== undefined && props.canDrop!(target, drag)) {
        event.preventDefault();
        marked.value = target.key;
    } else {
        marked.value = undefined;
        if (drag.dataTransfer) drag.dataTransfer.dropEffect = 'none';
    }
}
// The drag has left the tree when the depth is back at 0 (see `dragDepth`).
function onDragleave(): void {
    if (!dropOn() || ownDrag) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth > 0) return;
    clearTimeout(leaveTimer);
    leaveTimer = setTimeout(() => endDrag(false), 0);
}
function onDrop(event: Event): void {
    forgetOwnDrag(event);
    if (!dropOn() || ownDrag) return;
    const key = marked.value;
    if (key === undefined) {
        endDrag(false);
        return;
    }
    event.preventDefault();
    endDrag(true);
    emit('drop', { key, event: event as DragEvent });
}
onBeforeUnmount(() => {
    stopTimer();
    clearTimeout(prefixTimer);
    clearTimeout(leaveTimer);
    if (watchingEnd) document.removeEventListener('dragend', onDragend);
    if (ownDrag) onOwnDragEnd();
});

// ---- Folders that load their children -----------------------------------------------------------

/**
 * The folders that wait, read from the caller's rows and `open` rather than from what is drawn, so
 * a row drawn shut while the keyboard carries it is still the opening it was.
 */
const loadVisible = computed(() => treeNavVisible(props.rows, open.value));
const loadPhases = computed(() => treeNavLoadPhases(loadVisible.value, answered.value));
let phasesSeen: ReadonlyMap<string, TreeNavLoadPhase> = new Map();
let mounted = false;
/** The second before "Loading {name}…" is said, by folder. */
const loadClocks = new Map<string, ReturnType<typeof setTimeout>>();
/** The folders whose "Loading {name}…" was said in this wait: once per opening, not per clock. */
const loadSaid = new Set<string>();
function stopClock(key: string): void {
    clearTimeout(loadClocks.get(key));
    loadClocks.delete(key);
}

/** What the status region says: the loads' words, never the carry's. */
const status = ref('');
function sayStatus(text: string): void {
    status.value = status.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
function nameOf(key: string): string {
    return byKey.value.get(key)?.label ?? '';
}

/**
 * Asks for the folders that began to wait, and says what came of the ones that did. Frozen in the
 * rail, which opens nothing: a folder still loading is not asked again on the way back, a failed one
 * stays failed, and an answer that arrived meanwhile is said when the column returns.
 */
function syncLoads(): void {
    if (collapsed.value) return;
    const after = loadPhases.value;
    const news = treeNavLoadNews(phasesSeen, after, loadVisible.value);
    phasesSeen = after;
    for (const key of [...loadClocks.keys()]) {
        if (after.get(key) !== 'loading') stopClock(key);
    }
    for (const key of [...loadSaid]) {
        if (after.get(key) !== 'loading') loadSaid.delete(key);
    }
    let nextAnswered: Set<string> | null = null;
    const openKeys = new Set(open.value);
    for (const key of answered.value) {
        if (!openKeys.has(key)) (nextAnswered ??= new Set(answered.value)).delete(key);
    }
    const said: string[] = [];
    for (const item of news) {
        if (item.kind === 'ask') {
            emit('load-children', item.key);
        } else if (item.kind !== 'loading') {
            if (item.kind === 'loaded' || item.kind === 'empty') {
                (nextAnswered ??= new Set(answered.value)).add(item.key);
            }
            said.push(treeNavLoadWords(item, nameOf(item.key), labels.value));
        }
    }
    // Every folder that loads has its clock, once per opening; one re-armed after the clocks were
    // stopped is the same wait, and is said once.
    for (const [key, phase] of after) {
        if (phase !== 'loading' || loadClocks.has(key) || loadSaid.has(key)) continue;
        loadClocks.set(
            key,
            setTimeout(() => {
                loadClocks.delete(key);
                if (phasesSeen.get(key) !== 'loading') return;
                loadSaid.add(key);
                sayStatus(treeNavLoadWords({ kind: 'loading', key }, nameOf(key), labels.value));
            }, TREE_NAV_LOADING_SAY_MS),
        );
    }
    if (said.length > 0) sayStatus(said.join(' '));
    if (nextAnswered !== null) answered.value = nextAnswered;
}
onMounted(() => {
    mounted = true;
    syncLoads();
});
watch([loadPhases, collapsed, open], () => {
    if (mounted) syncLoads();
});
onBeforeUnmount(() => {
    for (const key of [...loadClocks.keys()]) stopClock(key);
});

/** A failed row's press or Enter: the focus goes to its folder, which is asked again. */
function retry(folder: string): void {
    focusRow(folder);
    emit('load-children', folder);
}

// ---- Moving rows -------------------------------------------------------------------------------

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
/** Writes a line to the live region; the same line twice is still a change, so it is read again. */
function say(text: string): void {
    stopRest();
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
/** The assertive region: the reason a caller refused a move. */
const alertText = ref('');
function sayAlert(text: string): void {
    stopRest();
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
/** How long the pointer rests on one place before a pointer drag says it. */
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

type CarryLine = 'PickedUp' | 'Moved' | 'Dropped' | 'Cancelled';
/** A carry's line for a place: the folder's sentence, or the top's. */
function carryLine(which: CarryLine, key: string, label: string, place: TreeNavCarryPlace): string {
    const words = treeNavCarryWords(props.rows, key, place);
    const text = labels.value;
    const template = words.folder === null ? text[`treeNav${which}Top`] : text[`treeNav${which}In`];
    return formatLabel(template, {
        label,
        folder: words.folder ?? '',
        position: words.position,
        count: words.count,
    });
}

/** Puts the focus back on the carried row after it was drawn anew. */
function refocusCarried(key: string): void {
    void nextTick(() => {
        const el = rowEls.get(key);
        if (el !== undefined && document.activeElement !== el) el.focus();
    });
}

function lift(key: string, by: 'key' | 'pointer'): boolean {
    const row = byKey.value.get(key);
    // No row is lifted while a drop waits for its answer.
    if (row === undefined || !canMove(row) || pending.value !== null) return false;
    if (carry.value !== null) cancel(false);
    const home = treeNavCarryHome(props.rows, key);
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

/** The menu's "Move": the row is lifted where it is, and keeps the focus the menu gives back. */
function liftByKey(key: string): void {
    if (lift(key, 'key')) refocusCarried(key);
}

function drop(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    // A place a pointer rested on is not said once the row is dropped, whatever the answer.
    stopRest();
    carry.value = null;
    stopPointerWatch();
    const row = byKey.value.get(current.key);
    if (row === undefined) return;
    const at = treeNavCarryResolve(props.rows, current.key, current.place);
    const from = treeNavCarryResolve(
        props.rows,
        current.key,
        treeNavCarryHome(props.rows, current.key),
    );
    // Said from the rows as they are before the caller writes the move.
    const dropped = carryLine('Dropped', current.key, current.label, current.place);
    // Said from these rows too: a refused row is back where it was in them.
    const cancelled = carryLine('Cancelled', current.key, current.label, current.home);
    // A pointer drop's row that holds the focus may be drawn out of sight while the answer waits
    // (inside a shut folder); a refusal gives the focus back to it in its old place.
    const held =
        current.by === 'pointer' &&
        typeof document !== 'undefined' &&
        document.activeElement === rowEls.get(current.key);
    const lines = { dropped, cancelled, held, parentKey: at.parentKey };
    if (at.parentKey === from.parentKey && at.index === from.index) {
        shutOpened(current, from.parentKey);
        say(dropped);
        if (focus) refocusCarried(current.key);
        return;
    }
    let answer: TreeNavMoveAnswer;
    try {
        answer = props.onMove?.({ key: current.key, ...at, row, from });
    } catch {
        settle(current, lines, false, focus);
        return;
    }
    if (!isThenable(answer)) {
        settle(current, lines, answer, focus);
        return;
    }
    pending.value = { key: current.key, ...at };
    answer.then(
        (value) => settle(current, lines, value, focus),
        () => settle(current, lines, false, focus),
    );
}

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/**
 * After a drop that keeps the row, shut every row the carry opened that is not `parentKey` or one
 * of its ancestors: the place the row ends at stays in sight, and nothing it only passed through
 * stays open.
 */
function shutOpened(current: Carry, parentKey: string | null): void {
    if (current.opened.length === 0) return;
    const keep = new Set(
        parentKey === null ? [] : [parentKey, ...treeNavAncestors(props.rows, parentKey)],
    );
    open.value = open.value.filter((key) => !current.opened.includes(key) || keep.has(key));
}

/** The caller's answer to a drop: kept and said, or the row put back and the reason said. */
function settle(
    current: Carry,
    lines: { dropped: string; cancelled: string; held: boolean; parentKey: string | null },
    answer: boolean | string | void,
    focus: boolean,
): void {
    pending.value = null;
    if (answer === false || typeof answer === 'string') {
        if (current.opened.length > 0) {
            open.value = open.value.filter((key) => !current.opened.includes(key));
        }
        if (typeof answer === 'string') {
            sayAlert(
                formatLabel(labels.value.treeNavRefused, { label: current.label, reason: answer }),
            );
        } else {
            say(lines.cancelled);
        }
    } else {
        shutOpened(current, lines.parentKey);
        say(lines.dropped);
    }
    const refused = answer === false || typeof answer === 'string';
    if (focus) refocusCarried(current.key);
    // After the tree's own refocus, which handed the focus on while the row was out of sight.
    else if (refused && lines.held) void nextTick(() => refocusCarried(current.key));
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
    // While a pointer drags, the keys move nothing; Space and Enter would press the row.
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
        props.rows,
        open.value,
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
    // The row it goes into, a shut leaf included, is opened so that the row stays in sight there;
    // a held key moves but never opens one (the tree's own rule).
    const into = treeNavCarryResolve(props.rows, current.key, step.place).parentKey;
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
    if (current?.by !== 'key' || rowAt(event.target) === null) return;
    if (keyOf(rowAt(event.target)!) !== current.key) return;
    // Later than the refocus after a move, which happens in a microtask.
    clearTimeout(blurTimer);
    blurTimer = setTimeout(() => {
        if (carry.value === current && document.activeElement !== rowEls.get(current.key)) {
            cancel(false);
        }
    }, 0);
}

/** A press on a row while one is carried by the keyboard follows nothing: on the row, it drops. */
function onClickCapture(event: Event): void {
    const current = carry.value;
    if (current?.by !== 'key') return;
    const el = rowAt(event.target);
    if (el === null) return;
    event.preventDefault();
    event.stopPropagation();
    if (keyOf(el) === current.key) drop(true);
}

// While a row is carried by the keyboard, an Escape from anywhere inside the tree ends the carry
// and is hidden from a dialog or a panel around it (core's `carryEscapeGuard`).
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

/** Where a pointer drag would land, and the line or the mark it draws. */
const pointerTarget = shallowRef<TreeNavPointerTarget | null>(null);
let lastPoint: DragPoint | null = null;
let watchingScroll = false;

/** The pointer's place, worked out again from the rows' rects (after a move or a scroll). */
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
    const next = treeNavPointerPlace(props.rows, drawn, rects, lastPoint.y, current.key);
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
        // The Escape is stopped; its repeats are too, as for a carry the keys ended.
        if (reason === 'escape') guard.holdEscape();
        cancel(false);
    },
});

const pointerDragging = computed(
    () => carry.value?.by === 'pointer' && drag.state.value.phase === 'dragging',
);

/** A row's `pointerdown`: a movable row is pressed, unless the press is on its chevron or kebab. */
function pressOfRow(row: TreeNavRow): ((event: PointerEvent) => void) | undefined {
    if (!canMove(row)) return undefined;
    return (event: PointerEvent) => {
        if (carry.value?.by === 'key') return;
        const target = event.target;
        if (
            target instanceof Element &&
            target.closest('[data-slot="tree-nav-toggle"], [data-slot="tree-nav-more"]') !== null
        ) {
            return;
        }
        drag.press(event, row.key);
    };
}

/** The copy under the pointer: the row's rect at the press, moved by the pointer's travel. */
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

/**
 * The copy's content: a picture of the dragged row (core's `dragCopyOf`), built once when the copy
 * appears, never the row drawn a second time, so the rows' own elements stay the rows'.
 */
const copyHost = shallowRef<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const key = carry.value?.key;
        const source = key === undefined ? undefined : rowEls.get(key);
        if (host === null || source === undefined) return;
        const copy = dragCopyOf(source);
        copy.classList.add(...TREE_NAV_ROW_LIFTED.split(' '));
        host.replaceChildren(copy);
    },
    { flush: 'post' },
);

onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(blurTimer);
    stopRest();
    stopPointerWatch();
});

// ---- Cut names ---------------------------------------------------------------------------------

const cut = ref<ReadonlySet<string>>(new Set());
function measure(el: HTMLElement): void {
    const key = keyOf(el);
    const label = el.querySelector<HTMLElement>('[data-slot="tree-nav-label"]');
    if (key === undefined || label === null) return;
    const now = label.scrollWidth > label.clientWidth;
    if (now === cut.value.has(key)) return;
    const next = new Set(cut.value);
    if (now) next.add(key);
    else next.delete(key);
    cut.value = next;
}

// ---- The root ----------------------------------------------------------------------------------

function rootAttrs(): Record<string, unknown> {
    const own = { ...attrs };
    const named = own['aria-label'] !== undefined || own['aria-labelledby'] !== undefined;
    if (!named && section !== null) {
        const id = section.headingId.value;
        if (id !== undefined) own['aria-labelledby'] = id;
        else own['aria-label'] = section.title.value;
    }
    return consumerFirst(own, {
        onKeydown,
        onFocusin,
        onContextmenu,
        onFocusout,
        onClickCapture,
        onDragstart,
        onDragenter: onDragOver,
        onDragover: onDragOver,
        onDragleave,
        onDrop,
    });
}

// ---- The rows ----------------------------------------------------------------------------------

interface CountPart {
    key: string;
    class: string;
    text?: string;
    spoken?: boolean;
}

function spokenCount(key: string): string {
    const count = counts.value.get(key);
    if (count === undefined) return '';
    const row = byKey.value.get(key)!;
    return count.summed
        ? formatLabel(labels.value.treeNavSum, { count: count.count })
        : (row.countLabel ?? String(count.count));
}

function countParts(key: string, withMenu: boolean): CountPart[] {
    const count = counts.value.get(key);
    if (count === undefined) return [];
    const tone: TreeNavCountTone = count.tone;
    if (collapsed.value) {
        if (tone === 'danger' && count.count <= NAV_RAIL_NUMBER_MAX) {
            return [{ key: 'number', class: navRailNumberClass, text: String(count.count) }];
        }
        return [{ key: 'dot', class: cn(navRailDotClass, navRailDotToneClass[tone]) }];
    }
    const shown = count.count > cap.value ? `${cap.value}+` : String(count.count);
    return [
        {
            key: 'count',
            class: cn(navCountClass, navCountToneClass[tone], withMenu && TREE_NAV_COUNT_YIELDS),
            text: shown,
        },
        { key: 'spoken', class: 'sr-only', text: spokenCount(key), spoken: true },
    ];
}

function iconOf(row: TreeNavRow, current: boolean): VNode | null {
    if (!hasIcon(row)) return null;
    return h(
        'span',
        {
            'data-slot': 'tree-nav-icon',
            class: cn(
                navIconClass,
                current ? navIconCurrentClass : navIconRestClass,
                collapsed.value && navIconRailClass,
            ),
        },
        [slots.icon ? slots.icon({ row }) : row.icon ? h(row.icon) : null] as VNodeArrayChildren,
    );
}

function toggleOf(tree: TreeRow<TreeNavRow>): VNode | null {
    if (collapsed.value || !anyFolder.value) return null;
    if (!tree.hasChildren) {
        return h('span', {
            'aria-hidden': 'true',
            'data-slot': 'tree-nav-toggle-spacer',
            class: TREE_NAV_TOGGLE_SPACER,
        });
    }
    const key = tree.row.key;
    // In a tree that selects the chevron is a named button, out of the tab order: a press on it
    // hands the focus back to its row, where the tree's keys are.
    const named = selecting.value
        ? {
              type: 'button',
              tabindex: -1,
              // It never keeps the focus: the row holds it, with the tree's keys and its ring.
              onMousedown: (event: MouseEvent) => event.preventDefault(),
              onFocus: () => focusRow(key),
              'aria-label': formatLabel(
                  tree.open ? labels.value.treeNavCollapse : labels.value.treeNavExpand,
                  { name: tree.row.label },
              ),
          }
        : { 'aria-hidden': 'true' };
    return h(
        selecting.value ? 'button' : 'span',
        {
            ...named,
            'data-slot': 'tree-nav-toggle',
            class: TREE_NAV_TOGGLE,
            onClick: (event: MouseEvent) => {
                event.preventDefault();
                event.stopPropagation();
                setOpen(key, !open.value.includes(key));
                if (selecting.value) focusRow(key);
            },
        },
        // A folder that waits for its children draws the spinner in the chevron's place.
        drawnPhases.value.get(key) === 'loading'
            ? h(Spinner, { size: 'sm', class: TREE_NAV_TOGGLE_SPINNER })
            : h(
                  'span',
                  {
                      class: cn(
                          TREE_NAV_TOGGLE_GLYPH,
                          tree.open ? TREE_NAV_TOGGLE_OPEN : TREE_NAV_TOGGLE_SHUT,
                      ),
                  },
                  h(CaretGlyph, { direction: 'right', 'stroke-width': '2', class: 'size-3.5' }),
              ),
    );
}

/** Whether an open folder draws its group: not while it waits, with nothing to put in it. */
function groupDrawn(tree: TreeRow<TreeNavRow>): boolean {
    const phase = drawnPhases.value.get(tree.row.key);
    // A folder that waits draws nothing under it; one answered with no child left draws no group.
    return (
        !collapsed.value &&
        tree.open &&
        (phase === 'failed' || (phase === undefined && drawnHolders.value.has(tree.row.key)))
    );
}

/**
 * The failed row under a folder whose load failed: a treeitem one level down, drawn by the tree,
 * in the row's own ink with a `--destructive` glyph, and "Try again" on a second line. A press or
 * Enter puts the focus on the folder and asks for its children again.
 */
function failedRowOf(folder: TreeRow<TreeNavRow>): VNode {
    const key = treeNavFailedKey(folder.row.key);
    const error = folder.row.loadError;
    let mine: HTMLElement | null = null;
    return h(
        'div',
        {
            ref: (value: unknown) => {
                if (value instanceof HTMLElement) {
                    mine = value;
                    rowEls.set(key, value);
                } else if (mine !== null && rowEls.get(key) === mine) {
                    rowEls.delete(key);
                }
            },
            role: 'treeitem',
            'data-slot': 'tree-nav-row',
            'data-state': 'failed',
            'aria-level': folder.level + 1,
            'aria-setsize': 1,
            'aria-posinset': 1,
            tabindex: entry.value === key ? 0 : -1,
            class: cn(
                navRowClass,
                navRowDepthClass(folder.level),
                TREE_NAV_ROW,
                navRowInteractiveClass,
                TREE_NAV_FAILED,
            ),
            onClick: (event: MouseEvent) => {
                event.preventDefault();
                retry(folder.row.key);
            },
        },
        [
            h('span', {
                'aria-hidden': 'true',
                'data-slot': 'tree-nav-toggle-spacer',
                class: TREE_NAV_TOGGLE_SPACER,
            }),
            h(
                'span',
                { 'data-slot': 'tree-nav-icon', class: cn(navIconClass, TREE_NAV_FAILED_GLYPH) },
                h(CircleAlertIcon),
            ),
            h(
                'span',
                { 'data-slot': 'tree-nav-label', class: cn(navLabelClass, TREE_NAV_FAILED_WORDS) },
                [
                    h(
                        'span',
                        typeof error === 'string' && error !== ''
                            ? error
                            : labels.value.treeNavLoadError,
                    ),
                    h('span', { class: TREE_NAV_FAILED_RETRY }, labels.value.treeNavRetry),
                ],
            ),
        ],
    );
}

function moreOf(key: string, current: boolean, withCount: boolean): VNode {
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'tree-nav-more',
            class: cn(
                TREE_NAV_MORE,
                current && TREE_NAV_MORE_NO_HOVER,
                current && withCount && TREE_NAV_MORE_AFTER_COUNT,
            ),
            onClick: (event: MouseEvent) => {
                event.preventDefault();
                event.stopPropagation();
                const target = event.currentTarget;
                if (target instanceof HTMLElement) openMenu(key, startOf(target, 'bottom'));
            },
        },
        h(
            'svg',
            {
                viewBox: '0 0 24 24',
                fill: 'none',
                stroke: 'currentColor',
                'stroke-width': '2.6',
                'stroke-linecap': 'round',
            },
            h('path', { d: 'M5 12h.01M12 12h.01M19 12h.01' }),
        ),
    );
}

/** Whether a slot drew anything: a slot that rendered only comments or empty text drew nothing. */
function drewSomething(nodes: VNodeArrayChildren): boolean {
    return nodes.some((node) => {
        if (node === null || node === undefined || typeof node === 'boolean') return false;
        if (typeof node === 'string' || typeof node === 'number') return String(node) !== '';
        if (Array.isArray(node)) return drewSomething(node);
        if (node.type === Comment) return false;
        if (node.type === Text) return String(node.children ?? '') !== '';
        if (node.type === Fragment)
            return drewSomething((node.children ?? []) as VNodeArrayChildren);
        return true;
    });
}

/** The caller's content at a row's end, in a box that keeps its width; nothing when it is empty. */
function rowEndOf(tree: TreeRow<TreeNavRow>, current: boolean, id?: string): VNode | null {
    const slot = slots['row-end'];
    if (slot === undefined) return null;
    const drawn = slot({ row: tree.row, level: tree.level, current, open: tree.open });
    const nodes = (Array.isArray(drawn) ? drawn : [drawn]) as VNodeArrayChildren;
    if (!drewSomething(nodes)) return null;
    return h('span', { id, 'data-slot': 'tree-nav-row-end', class: TREE_NAV_ROW_END }, nodes);
}

function linkOf(row: TreeNavRow): DrawnLink | null {
    return row.disabled || selecting.value ? null : linkDoor(row.to, {});
}

function pressOf(link: DrawnLink | null, key: string): ((event: Event) => void) | undefined {
    if (link === null) {
        const row = byKey.value.get(key);
        return row?.disabled ? undefined : () => choose(key);
    }
    const tell = followed.value;
    const press = link.on.onClick;
    if (!tell && !press) return undefined;
    return (event: Event) => {
        // Read before the door's own press, which cancels the event it routes.
        const follows = tell !== null && followsInPlace(event, link.router);
        press?.(event);
        if (follows) tell();
    };
}

function rowOf(tree: TreeRow<TreeNavRow>): VNode {
    const row = tree.row;
    const key = row.key;
    const rail = collapsed.value;
    const link = linkOf(row);
    const current = chosen.value === key;
    const withMenu = !rail && actionsOf(key).length > 0;
    const parts = countParts(key, withMenu);
    const spoken = spokenCount(key);
    const railName = spoken !== '' ? `${row.label}, ${spoken}` : row.label;
    const groupId = `${uid}-g${place.value.get(key)}`;
    // A tree that selects names a row by its parts, so its chevron's name stays out of the
    // row's.
    const named = selecting.value && !rail;
    const nameId = `${uid}-n${place.value.get(key)}`;
    const nameIds: string[] = [];
    const children: VNodeChild[] = [toggleOf(tree), iconOf(row, current)];
    if (!rail) {
        if (named) nameIds.push(`${nameId}-l`);
        children.push(
            h(
                'span',
                {
                    id: named ? `${nameId}-l` : undefined,
                    'data-slot': 'tree-nav-label',
                    class: cn(navLabelClass, row.strong && TREE_NAV_LABEL_STRONG),
                },
                row.label,
            ),
        );
    } else if (link === null) {
        children.push(h('span', { class: 'sr-only' }, railName));
    }
    for (const part of parts) {
        if (part.spoken) {
            if (named) nameIds.push(`${nameId}-c`);
            children.push(
                h(
                    'span',
                    { key: part.key, id: named ? `${nameId}-c` : undefined, class: part.class },
                    part.text,
                ),
            );
        } else if (part.key === 'count') {
            children.push(
                h(
                    'span',
                    {
                        key: part.key,
                        'aria-hidden': 'true',
                        'data-slot': 'tree-nav-count',
                        class: part.class,
                    },
                    part.text,
                ),
            );
        } else {
            children.push(
                h('span', { key: part.key, 'aria-hidden': 'true', class: part.class }, part.text),
            );
        }
    }
    if (!rail) {
        const end = rowEndOf(tree, current, named ? `${nameId}-e` : undefined);
        if (end !== null && named) nameIds.push(`${nameId}-e`);
        children.push(end);
    }
    if (withMenu) children.push(moreOf(key, current, parts.length > 0));
    let mine: HTMLElement | null = null;
    const element = h(
        (link?.is ?? 'div') as never,
        {
            ...link?.bind,
            ref: (value: unknown) => {
                const el =
                    value instanceof HTMLElement
                        ? value
                        : ((value as { $el?: unknown } | null)?.$el ?? null);
                // A row drawn anew in another level is mounted before its old element goes, so a
                // leaving element only forgets the key while the key still names it.
                if (el instanceof HTMLElement) {
                    mine = el;
                    rowEls.set(key, el);
                } else if (mine !== null && rowEls.get(key) === mine) {
                    rowEls.delete(key);
                }
            },
            role: 'treeitem',
            'data-slot': 'tree-nav-row',
            'aria-level': tree.level,
            'aria-setsize': tree.setSize,
            'aria-posinset': tree.position,
            'aria-expanded': !rail && tree.hasChildren ? String(tree.open) : undefined,
            'aria-owns': groupDrawn(tree) ? groupId : undefined,
            'aria-busy': drawnPhases.value.get(key) === 'loading' ? 'true' : undefined,
            'aria-current': current && !selecting.value ? 'page' : undefined,
            'aria-selected': selecting.value ? String(current) : undefined,
            'aria-labelledby': named ? nameIds.join(' ') : undefined,
            'aria-disabled': row.disabled ? 'true' : undefined,
            'aria-label': rail && link !== null ? railName : undefined,
            title: rail ? row.label : undefined,
            tabindex: entry.value === key ? 0 : -1,
            'data-menu-open': menuOpen.value && menuKey.value === key ? '' : undefined,
            class: cn(
                navRowClass,
                navRowDepthClass(rail ? 0 : tree.level - 1),
                TREE_NAV_ROW,
                (link !== null || (selecting.value && !row.disabled)) && navRowInteractiveClass,
                current && navRowCurrentClass,
                rail && navRowCollapsedClass,
                row.disabled && TREE_NAV_ROW_DISABLED,
                (marked.value === key || pointerTarget.value?.into === key) && TREE_NAV_ROW_DROP,
                carry.value?.by === 'key' && carry.value.key === key && TREE_NAV_ROW_LIFTED,
            ),
            onClick: pressOf(link, key),
            onPointerdown: pressOfRow(byKey.value.get(key) ?? row),
            onPointerenter: (event: PointerEvent) => {
                if (event.currentTarget instanceof HTMLElement) measure(event.currentTarget);
            },
        },
        // A link component takes its content as a default slot; an element as children.
        link !== null && typeof link.is !== 'string' ? { default: () => children } : children,
    );
    if (rail) return element;
    return h(
        Tooltip,
        { as: 'description', disabled: !cut.value.has(key) },
        { trigger: () => element, content: () => row.label },
    );
}

function levelOf(parent: string | null): VNode[] {
    return visible.value
        .filter((tree) => (tree.parent === null ? null : String(tree.parent)) === parent)
        .map((tree) =>
            h('li', itemAttrs(tree.row.key), [
                rowOf(tree),
                groupDrawn(tree)
                    ? h(
                          'ul',
                          {
                              role: 'group',
                              'data-slot': 'tree-nav-group',
                              id: `${uid}-g${place.value.get(tree.row.key)}`,
                              class: navKidsClass(tree.level),
                          },
                          drawnPhases.value.get(tree.row.key) === 'failed'
                              ? [
                                    h(
                                        'li',
                                        { key: treeNavFailedKey(tree.row.key), role: 'none' },
                                        failedRowOf(tree),
                                    ),
                                ]
                              : levelOf(tree.row.key),
                      )
                    : null,
                lineOf(tree.row.key),
            ]),
        );
}

/** An item's attributes: the ghost of a row a pointer drags, and the place for a drop line. */
function itemAttrs(key: string): Record<string, unknown> {
    const ghost = pointerDragging.value && carry.value?.key === key;
    const line = pointerTarget.value?.line?.key === key;
    const classes = cn(line && TREE_NAV_ITEM_LINE, ghost && TREE_NAV_GHOST);
    return { key, role: 'none', class: classes === '' ? undefined : classes };
}

/** The drop line on an item's edge, where a pointer drag would land. */
function lineOf(key: string): VNode | null {
    const line = pointerTarget.value?.line;
    if (!pointerDragging.value || line == null || line.key !== key) return null;
    return h('span', {
        'aria-hidden': 'true',
        'data-slot': 'tree-nav-drop',
        class: cn(TREE_NAV_DROP, TREE_NAV_DROP_EDGE[line.edge]),
    });
}

/** The tree's rows, drawn by a render function because a level holds the levels below it. */
const Rows: FunctionalComponent = () => levelOf(null);
</script>

<template>
    <ul
        ref="root"
        v-bind="rootAttrs()"
        role="tree"
        :aria-multiselectable="selecting ? 'false' : undefined"
        data-slot="tree-nav"
        :class="cn(TREE_NAV, pointerDragging && TREE_NAV_DRAGGING, props.class)"
    >
        <Rows />
        <li
            v-if="copyStyle !== null"
            ref="copyHost"
            role="none"
            aria-hidden="true"
            data-slot="tree-nav-copy"
            :class="TREE_NAV_COPY"
            :style="copyStyle"
        />
    </ul>
    <div v-if="carry?.by === 'key'" data-slot="tree-nav-hint" :class="TREE_NAV_HINT">
        <span :class="TREE_NAV_HINT_GROUP">
            <Keycap :keys="['↑']" />
            <Keycap :keys="['↓']" />
            {{ labels.treeNavHintPlace }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="TREE_NAV_HINT_GROUP">
            <Keycap :keys="[carry.dir === 'rtl' ? '←' : '→']" />
            {{ labels.treeNavHintInto }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="TREE_NAV_HINT_GROUP">
            <Keycap :keys="[carry.dir === 'rtl' ? '→' : '←']" />
            {{ labels.treeNavHintOut }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="TREE_NAV_HINT_GROUP">
            <Keycap :keys="['Enter']" />
            {{ labels.sortableListHintDrop }}
        </span>
        <span aria-hidden="true">·</span>
        <span :class="TREE_NAV_HINT_GROUP">
            <Keycap :keys="['Esc']" />
            {{ labels.treeNavHintCancel }}
        </span>
    </div>
    <span
        data-slot="tree-nav-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        class="sr-only"
        >{{ status }}</span
    >
    <span
        v-if="movableOn"
        data-slot="tree-nav-live"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        class="sr-only"
        >{{ announcement }}</span
    >
    <span
        v-if="movableOn"
        data-slot="tree-nav-alert"
        role="alert"
        aria-atomic="true"
        class="sr-only"
        >{{ alertText }}</span
    >
    <RowActionsMenu
        v-if="anyMenu"
        v-model:open="menuOpen"
        v-model:point="menuPoint"
        :kebab="false"
        :actions="menuActions"
        :menu-label="labels.moreActions"
        :return-focus="returnFocus"
    />
</template>
