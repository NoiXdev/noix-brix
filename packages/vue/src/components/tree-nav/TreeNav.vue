<script setup lang="ts">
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
    type TreeNavCountTone,
    type TreeNavMove,
    type TreeRow,
} from '@noix-dev/brix-core';
import type {
    FunctionalComponent,
    HTMLAttributes,
    VNode,
    VNodeArrayChildren,
    VNodeChild,
} from 'vue';
import {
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
import Tooltip from '../tooltip/Tooltip.vue';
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
import { TREE_NAV_SECTION, type TreeNavTotal } from './treeNavContext';
import type { TreeNavRow } from './types';

/**
 * A folder tree for the navigation column: rows given flat, each naming its parent by
 * `parentKey`, drawn as the column's rows (nav's own class strings) under `NavSidebar`, one tree
 * per `TreeNavSection` or on its own.
 *
 * ROLES. The root is a `tree` and every row a `treeitem` with its level, its place among its
 * siblings, `aria-expanded` on a folder and `aria-owns` naming its open group. The current row is
 * `aria-current="page"`; nothing is `aria-selected`. `current` is the caller's: the family reads
 * no router. When it changes (and on mount) the folders that hold it are opened, once, through the
 * `open` model, which the caller owns; the family stores nothing.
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
 * THE CHEVRON AND THE KEBAB are `aria-hidden` pointer targets inside the row, never tab stops. A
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
 * DROP TARGETS (`canDrop`). Something dragged from elsewhere with native drag and drop is asked
 * about on every `dragenter` and `dragover` over a row (`canDrop(row, event)`); a row that takes
 * it is marked, a refusal draws nothing and sets the drop effect to `none`, and a drop emits `drop`
 * with the row's key and the event, whose `dataTransfer` is the caller's to read. A shut folder
 * under the drag for 700 ms opens; what the drag opened shuts again if it leaves the tree or is
 * cancelled, and stays open after a drop. No row is a target in the rail, in a drawer or while
 * disabled.
 *
 * @slot icon { row: TreeNavRow } - The leading glyph of a row, in place of its `icon`.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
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
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onDrop' | 'onSelect'>
    >(),
    {
        current: undefined,
        sumShut: true,
        actions: undefined,
        canDrop: undefined,
        countCap: undefined,
    },
);

/** The keys of the open folders. */
const open = defineModel<string[]>('open', { default: () => [] });

const emit = defineEmits<{
    /** A row without a link was pressed, or Enter was pressed on it: its key. */
    select: [key: string];
    /** Something was dropped on a row that takes it: the row's key and the drop event. */
    drop: [payload: { key: string; event: DragEvent }];
}>();

const slots = defineSlots<{
    /** A row's leading glyph, in place of its `icon`. */
    icon?: (props: { row: TreeNavRow }) => VNodeChild;
}>();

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
const anyFolder = computed(() => parents.value.size > 0);

/** A row's icon: its own, or the slot's. In the rail only a row with one is drawn. */
function hasIcon(row: TreeNavRow): boolean {
    return row.icon !== undefined || slots.icon !== undefined;
}

/** The rows drawn, in order: the tree's, or in the rail the top rows with an icon, flat. */
const visible = computed<TreeRow<TreeNavRow>[]>(() => {
    if (!collapsed.value) return treeNavVisible(props.rows, open.value);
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
const visibleKeys = computed(() => new Set(visible.value.map((row) => row.row.key)));

const counts = computed(() =>
    treeNavCounts(props.rows, collapsed.value ? [] : open.value, props.sumShut),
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
        props.current === undefined
            ? undefined
            : [props.current, ...treeNavAncestors(props.rows, props.current)].join('\n'),
    () => {
        const key = props.current;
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

const lastFocused = ref<string>();
const entry = computed(() => treeNavEntry(visible.value, props.current, lastFocused.value));

// A row that held the focus and is no longer drawn hands it on: to its nearest drawn folder when
// a folder above it shut, to a sibling or its parent when it left the rows (core's
// treeNavRefocus). Only while the tree holds the focus.
watch(
    visible,
    (_now, before) => {
        if (typeof document === 'undefined') return;
        const active = document.activeElement;
        const key = active instanceof Element ? keyOf(active) : undefined;
        if (key === undefined) return;
        void nextTick(() => {
            const to = treeNavRefocus(before, props.rows, visibleKeys.value, key);
            if (to !== undefined && to !== key) focusRow(to);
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
function actionsOf(key: string | undefined): RowMenuAction[] {
    const row = key === undefined ? undefined : byKey.value.get(key);
    return row !== undefined && props.actions !== undefined && !collapsed.value
        ? props.actions(row)
        : [];
}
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
    if (props.actions !== undefined && !collapsed.value) {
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
        if (!modified && el.tagName === 'DIV' && !row.disabled) emit('select', key);
        return;
    }
    if (modified) return;
    const move = treeNavKey(event.key, visible.value, key, readingDir(el));
    if (move !== null) {
        event.preventDefault();
        apply(move, event.repeat);
        return;
    }
    if (NAV_KEYS.has(event.key) || event.key === '*') {
        // An end, a leaf, a shut top row or no shut sibling: the key is the tree's and does nothing.
        event.preventDefault();
        return;
    }
    if (event.key.length === 1) typeAhead(event, key);
}

function onFocusin(event: Event): void {
    const el = rowAt(event.target);
    if (el === null) return;
    lastFocused.value = keyOf(el);
    measure(el);
}

function onContextmenu(event: Event): void {
    if (!(event instanceof MouseEvent)) return;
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
            parents.value.has(target.key) &&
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

const root = shallowRef<HTMLElement | null>(null);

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
    return h(
        'span',
        {
            'aria-hidden': 'true',
            'data-slot': 'tree-nav-toggle',
            class: TREE_NAV_TOGGLE,
            onClick: (event: MouseEvent) => {
                event.preventDefault();
                event.stopPropagation();
                setOpen(key, !open.value.includes(key));
            },
        },
        h(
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

function linkOf(row: TreeNavRow): DrawnLink | null {
    return row.disabled ? null : linkDoor(row.to, {});
}

function pressOf(link: DrawnLink | null, key: string): ((event: Event) => void) | undefined {
    if (link === null) {
        const row = byKey.value.get(key);
        return row?.disabled ? undefined : () => emit('select', key);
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
    const current = props.current === key;
    const withMenu = !rail && actionsOf(key).length > 0;
    const parts = countParts(key, withMenu);
    const spoken = spokenCount(key);
    const railName = spoken !== '' ? `${row.label}, ${spoken}` : row.label;
    const groupId = `${uid}-g${place.value.get(key)}`;
    const children: VNodeChild[] = [toggleOf(tree), iconOf(row, current)];
    if (!rail) {
        children.push(
            h(
                'span',
                {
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
            children.push(h('span', { key: part.key, class: part.class }, part.text));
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
    if (withMenu) children.push(moreOf(key, current, parts.length > 0));
    const element = h(
        (link?.is ?? 'div') as never,
        {
            ...link?.bind,
            ref: (value: unknown) => {
                const el =
                    value instanceof HTMLElement
                        ? value
                        : ((value as { $el?: unknown } | null)?.$el ?? null);
                if (el instanceof HTMLElement) rowEls.set(key, el);
                else rowEls.delete(key);
            },
            role: 'treeitem',
            'data-slot': 'tree-nav-row',
            'aria-level': tree.level,
            'aria-setsize': tree.setSize,
            'aria-posinset': tree.position,
            'aria-expanded': !rail && tree.hasChildren ? String(tree.open) : undefined,
            'aria-owns': !rail && tree.open ? groupId : undefined,
            'aria-current': current ? 'page' : undefined,
            'aria-disabled': row.disabled ? 'true' : undefined,
            'aria-label': rail && link !== null ? railName : undefined,
            title: rail ? row.label : undefined,
            tabindex: entry.value === key ? 0 : -1,
            'data-menu-open': menuOpen.value && menuKey.value === key ? '' : undefined,
            class: cn(
                navRowClass,
                navRowDepthClass(rail ? 0 : tree.level - 1),
                TREE_NAV_ROW,
                link !== null && navRowInteractiveClass,
                current && navRowCurrentClass,
                rail && navRowCollapsedClass,
                row.disabled && TREE_NAV_ROW_DISABLED,
                marked.value === key && TREE_NAV_ROW_DROP,
            ),
            onClick: pressOf(link, key),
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
            h('li', { key: tree.row.key, role: 'none' }, [
                rowOf(tree),
                !collapsed.value && tree.open
                    ? h(
                          'ul',
                          {
                              role: 'group',
                              'data-slot': 'tree-nav-group',
                              id: `${uid}-g${place.value.get(tree.row.key)}`,
                              class: navKidsClass(tree.level),
                          },
                          levelOf(tree.row.key),
                      )
                    : null,
            ]),
        );
}

/** The tree's rows, drawn by a render function because a level holds the levels below it. */
const Rows: FunctionalComponent = () => levelOf(null);
</script>

<template>
    <ul
        ref="root"
        v-bind="rootAttrs()"
        role="tree"
        data-slot="tree-nav"
        :class="cn(TREE_NAV, props.class)"
    >
        <Rows />
    </ul>
    <RowActionsMenu
        v-if="actions !== undefined"
        v-model:open="menuOpen"
        v-model:point="menuPoint"
        :kebab="false"
        :actions="menuActions"
        :menu-label="labels.moreActions"
        :return-focus="returnFocus"
    />
</template>
