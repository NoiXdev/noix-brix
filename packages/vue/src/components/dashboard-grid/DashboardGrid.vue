<script setup lang="ts" generic="T extends DashboardItem">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    BREAKPOINTS,
    DASHBOARD_GRID_LABELS,
    carryEscapeGuard,
    cellAt,
    clampSize,
    dashboardKeyAction,
    dashboardMoveTarget,
    dashboardResizeTarget,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    moveTo,
    normaliseLayout,
    pushedCount,
    readingOrder,
    resizeTo,
    sizeLimits,
    type DashboardCell,
    type DashboardGridKey,
    type DashboardGridLabels,
    type DashboardItem,
    type DashboardSize,
    type DashboardSizeLimit,
    type DragState,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePointerDrag } from '../../lib/pointerDrag';
import { GripVerticalIcon } from '../icon';
import { Keycap } from '../keycap';
import {
    DASHBOARD_GRID,
    DASHBOARD_GRID_CHROME,
    DASHBOARD_GRID_CONTENT,
    DASHBOARD_GRID_COPY,
    DASHBOARD_GRID_EDITING,
    DASHBOARD_GRID_EMPTY,
    DASHBOARD_GRID_EMPTY_EDITING,
    DASHBOARD_GRID_GHOST,
    DASHBOARD_GRID_GUIDE,
    DASHBOARD_GRID_HINT,
    DASHBOARD_GRID_HINT_GROUP,
    DASHBOARD_GRID_ITEM,
    DASHBOARD_GRID_ITEM_EDITING,
    DASHBOARD_GRID_ITEM_OVER,
    DASHBOARD_GRID_LIFTED,
    DASHBOARD_GRID_MOVE,
    DASHBOARD_GRID_NAME,
    DASHBOARD_GRID_NOTE,
    DASHBOARD_GRID_READOUT,
    DASHBOARD_GRID_RESIZE,
    DASHBOARD_GRID_RESIZE_GLYPH,
    DASHBOARD_GRID_ROOT,
    DASHBOARD_GRID_SLOT,
    DASHBOARD_GRID_STRIP,
    DASHBOARD_GRID_STRIP_OVER,
    dashboardGridCollapse,
} from './dashboardGridClasses';
import type { DashboardGridProps } from './props';

/**
 * A grid of widgets a person arranges: each widget placed on columns and rows with a fixed row
 * height (`{ id, x, y, w, h }` in cells, core's `DashboardItem`), the layout the caller's.
 *
 * In the plain view the grid draws nothing of its own: the widgets are the `item` slot's, each in
 * its cells, and the layout is pure CSS, so it renders on a server as it does in a browser. In edit
 * mode (`editing`) the grid is a named group with a guide down every column; each widget carries a
 * 32px strip above its content with a move handle at its start and the `chrome` slot at its end,
 * and a resize handle in its content's bottom-end corner, unless its size is fixed. The content is
 * inert while editing, and clipped to its cells. With `strip="over"` the strip lies over the top of
 * the content instead and prints the widget's label, for widgets one row high.
 *
 * Below a width of the grid itself (`collapseBelow`, `md` by default) the widgets are drawn in one
 * column in reading order, each its own height, and the handles and guides are not drawn: a note
 * says moving and resizing needs a wider screen. `narrow` in the `item` slot says so after mount.
 *
 * On a move handle, Space or Enter picks the widget up, the arrow keys move it a cell (ArrowLeft
 * and ArrowRight in the reading direction), Home and End go to the first and the last column it
 * fits, Space or Enter drops it, Escape puts everything back and is consumed (a surrounding dialog
 * or popover panel stays open), and Tab drops it before the focus moves on. A resize handle is the
 * same with the size: the arrows add or take a column or a row within the widget's limits, and a
 * readout over the corner shows the size. What the widget would overlap is pushed down while it
 * is carried, and every step is said in a polite live region in the label contract's words. A
 * pointer's click on a handle does nothing; a screen reader's own activation picks up and drops.
 *
 * A pointer drags a widget by its move handle and resizes it by its resize handle (core's
 * `createPointerDrag`, ADR 0028): a mouse or a pen after 4px of travel, a finger after a 250 ms
 * press held still. While a widget is moved, it stays at its place as a ghost at 40%, a copy
 * follows the pointer, a dashed slot marks the cell it would land on, and what is in the way is
 * pushed down live; while it is resized, it is drawn at the new size with the readout over its
 * corner. A place or a size is said once the pointer has rested on it for 300 ms, the pick-up, the
 * drop and a cancel at once, in the keyboard's words. Escape, a release more than 48px outside the
 * grid and the drag being cut off put everything back; Escape is consumed. The copy is a picture
 * of the widget built once (core's `dragCopyOf`), never the slots rendered a second time.
 *
 * The carry belongs to the widget's id, not to the array: a parent may hand over a new array and
 * the carry goes on. The widgets keep their order in the document while one is carried, so the
 * focused handle never moves under the keyboard; the drop re-sorts them. A widget that leaves the
 * model ends the carry, said as removed, and a focus it took goes to the next move handle. Edit
 * mode ending, or the grid turning narrow, cancels a carry and says so.
 *
 * A layout that overlaps or leaves the columns is drawn normalised (core's `normaliseLayout`), and
 * written back only once a person moves or resizes something: `update:modelValue` takes the
 * whole layout in the model's order, then `move` or `resize` says what changed. A cancel emits
 * nothing.
 *
 * With `compact="vertical"` every widget rises until it touches the top or a widget above it, and
 * nothing passes another widget by itself. A layout with gaps is drawn without them, on a server
 * too, and nothing is written back for that: the next drop or resize that changes something hands
 * the whole layout on as it is drawn, and a widget put down where it was emits nothing. While one is
 * carried, the preview, the slot, the words and the drop all name the row it **ends** in. A carry
 * goes from place to place: ArrowDown passes the rows the widget would rise from again and goes to
 * the next row it can stay in, and at the last one it stays and says so again; ArrowLeft and
 * ArrowRight may end higher up. "Pushed down" counts the widgets that went down; those that rose are
 * not said. A widget made narrower than what held it rises, and the words then name its new place;
 * its size is still measured from the row it began in, so its corner can leave the pointer. The
 * order in the document and the single narrow column follow the layout as it is drawn. No widget can
 * be locked to a row: equal limits fix a size, never a place.
 */
const props = withDefaults(
    defineProps<DashboardGridProps<T> & /* @vue-ignore */ ElementPassThrough>(),
    {
        columns: 12,
        rowHeight: 56,
        editing: false,
        strip: 'above',
        collapseBelow: 'md',
        compact: undefined,
        labels: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The whole layout, in the model's order, after a drop or a resize that changed it. */
    (e: 'update:modelValue', value: T[]): void;
    /** A widget moved: its id, the cell it left and the cell it was put down on. */
    (e: 'move', move: { id: string; from: DashboardCell; to: DashboardCell }): void;
    /** A widget resized: its id, its size before and after. */
    (e: 'resize', resize: { id: string; from: DashboardSize; to: DashboardSize }): void;
}>();

defineSlots<{
    /** A widget's content; the widget's label when not given. */
    item?(props: { item: T; editing: boolean; narrow: boolean }): unknown;
    /** The caller's controls at the end of a widget's edit strip. */
    chrome?(props: { item: T }): unknown;
    /** What an empty grid says, inside its box. */
    empty?(props: { editing: boolean }): unknown;
}>();

const contract = useFamilyLabels(DASHBOARD_GRID_LABELS);
const labels = computed<DashboardGridLabels>(() => ({
    ...contract.value,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));
const uid = useId();
const root = ref<HTMLElement | null>(null);
const grid = ref<HTMLElement | null>(null);

type Mode = 'move' | 'resize';

/**
 * The widget being carried, by its id: how (moved or resized, by the keys or a pointer), where it
 * is now and what size, the limit the last step reached, the widgets' order in the document at the
 * pick-up, and its place then.
 */
const carry = shallowRef<{
    id: string;
    label: string;
    mode: Mode;
    by: 'key' | 'pointer';
    at: DashboardCell;
    size: DashboardSize;
    limit: DashboardSizeLimit | null;
    order: string[];
    home: DashboardItem;
} | null>(null);

/** The caller's layout, made valid: what is drawn at rest. */
const settled = computed<T[]>(() =>
    normaliseLayout(props.modelValue, props.columns, props.compact),
);
const modelOf = (id: string) => props.modelValue.find((item) => item.id === id);
/** The carried widget as the model holds it now, or `null` once it has left. */
const carried = computed(() => {
    const current = carry.value;
    return current === null ? null : (modelOf(current.id) ?? null);
});

/** The layout a carry would drop, from the caller's current model. */
function previewOf(current: NonNullable<typeof carry.value>): T[] {
    return current.mode === 'move'
        ? moveTo(props.modelValue, current.id, current.at, props.columns, props.compact)
        : resizeTo(props.modelValue, current.id, current.size, props.columns, props.compact);
}

/** The cell a moved widget would end in. */
function endOf(current: NonNullable<typeof carry.value>): DashboardCell {
    const end = previewOf(current).find((item) => item.id === current.id);
    return end === undefined ? current.at : { x: end.x, y: end.y };
}

/** The layout a carry would drop, or the caller's at rest. */
const preview = computed<T[]>(() => {
    const current = carry.value;
    return current === null || carried.value === null ? settled.value : previewOf(current);
});
/** Whether a pointer is moving a widget: it then stays at its place, and a slot shows the cell. */
const pointerMoving = computed(() => carry.value?.by === 'pointer' && carry.value.mode === 'move');
/**
 * The layout as it is drawn: the preview, but while a pointer moves a widget, that widget at its
 * place as a ghost and the others where the preview pushes them.
 */
const drawn = computed<T[]>(() => {
    const current = carry.value;
    if (!pointerMoving.value || current === null) return preview.value;
    const home = settled.value.find((item) => item.id === current.id);
    return preview.value.map((item) => (item.id === current.id && home ? home : item));
});
/** Where a pointer would put the moved widget. */
const landing = computed(() => {
    const current = carry.value;
    if (!pointerMoving.value || current === null) return null;
    return preview.value.find((item) => item.id === current.id) ?? null;
});
/** The widgets in the order they are in the document: reading order, kept while one is carried. */
const ordered = computed<T[]>(() => {
    const current = carry.value;
    const sorted = readingOrder(drawn.value);
    if (current === null) return sorted;
    const rank = new Map(current.order.map((id, index) => [id, index]));
    const late = (id: string) => rank.get(id) ?? current.order.length;
    return sorted
        .map((item, index) => ({ item, index }))
        .sort((a, b) => late(a.item.id) - late(b.item.id) || a.index - b.index)
        .map(({ item }) => item);
});

const collapse = computed(() =>
    props.collapseBelow === false ? null : dashboardGridCollapse(props.collapseBelow),
);

const gridStyle = computed(() => {
    const style: Record<string, string> = {
        '--dashboard-grid-columns': String(props.columns),
        '--dashboard-grid-row-height': `${props.rowHeight}px`,
    };
    if (props.editing) {
        const bottom = [...drawn.value, ...preview.value].reduce(
            (low, item) => Math.max(low, item.y + item.h),
            0,
        );
        style['--dashboard-grid-rows'] = String(bottom + 2);
    }
    return style;
});

function itemStyle(item: DashboardItem): Record<string, string> {
    return {
        '--dashboard-grid-column': `${item.x + 1} / span ${item.w}`,
        '--dashboard-grid-row': `${item.y + 1} / span ${item.h}`,
        '--dashboard-grid-span': `span ${item.h}`,
    };
}

function resizable(item: DashboardItem): boolean {
    const { minW, maxW, minH, maxH } = sizeLimits(item, props.columns);
    return minW !== maxW || minH !== maxH;
}

function moveName(item: DashboardItem): string {
    return formatLabel(labels.value.dashboardGridMoveHandle, {
        label: item.label,
        column: item.x + 1,
        columns: props.columns,
        row: item.y + 1,
    });
}

function resizeName(item: DashboardItem): string {
    return formatLabel(labels.value.dashboardGridResizeHandle, {
        label: item.label,
        width: item.w,
        height: item.h,
    });
}

/** Whether the grid is drawn in one column, measured after mount; never on a server. */
const measured = ref<number | null>(null);
const narrow = computed(() => {
    const below = props.collapseBelow;
    return below !== false && measured.value !== null && measured.value < BREAKPOINTS[below];
});
let observer: ResizeObserver | null = null;
onMounted(() => {
    const element = root.value;
    if (element === null || typeof ResizeObserver === 'undefined') return;
    observer = new ResizeObserver((entries) => {
        measured.value = entries[entries.length - 1]?.contentRect.width ?? null;
    });
    observer.observe(element);
});
onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
});

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
/** Writes a line to the live region; the same line twice is still a change, so it is read again. */
function say(text: string): void {
    stopRest();
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

/** How long the pointer rests on one place before a pointer drag says it. */
const POINTER_REST_MS = 300;
let restTimer: ReturnType<typeof setTimeout> | undefined;
/** Says a pointer drag's place once the pointer has rested on it, not on every cell it crosses. */
function sayAtRest(text: string): void {
    stopRest();
    restTimer = setTimeout(() => say(text), POINTER_REST_MS);
}
function stopRest(): void {
    clearTimeout(restTimer);
    restTimer = undefined;
}

const place = (item: DashboardItem) => ({
    label: item.label,
    column: item.x + 1,
    columns: props.columns,
    row: item.y + 1,
});
const size = (item: DashboardItem) => ({ label: item.label, width: item.w, height: item.h });
/** The pushed-down words for a step, when anything was. */
function pushed(after: readonly DashboardItem[], id: string): string {
    const count = pushedCount(settled.value, after, id);
    return count > 0 ? ` ${formatLabel(labels.value.dashboardGridPushed, { count })}` : '';
}

/**
 * A widget's element: a child of this grid only, never a widget of a grid a widget holds, which
 * draws the same slots inside it.
 */
const itemOf = (id: string) =>
    [...(grid.value?.children ?? [])].find(
        (element): element is HTMLElement =>
            element instanceof HTMLElement &&
            element.dataset.slot === 'dashboard-grid-item' &&
            element.dataset.item === id,
    );
/** A widget's own handle: the move handle in its strip, the resize handle beside its content. */
const handleOf = (id: string, mode: Mode) =>
    itemOf(id)?.querySelector<HTMLElement>(
        mode === 'move'
            ? ':scope > [data-slot="dashboard-grid-strip"] > [data-slot="dashboard-grid-move"]'
            : ':scope > [data-slot="dashboard-grid-resize"]',
    ) ?? null;

/** Puts the focus back on a handle after the widgets have moved around it. */
function refocus(id: string, mode: Mode): void {
    void nextTick(() => {
        const handle = handleOf(id, mode);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });
}

/** The reading direction, read when a key is pressed, never while rendering. */
function direction(): 'ltr' | 'rtl' {
    const element = root.value;
    if (element === null) return 'ltr';
    const found =
        getComputedStyle(element).direction ||
        element.closest('[dir]')?.getAttribute('dir') ||
        'ltr';
    return found === 'rtl' ? 'rtl' : 'ltr';
}

function lift(item: T, mode: Mode, by: 'key' | 'pointer' = 'key'): void {
    const at = settled.value.find((entry) => entry.id === item.id) ?? item;
    carry.value = {
        id: item.id,
        label: at.label,
        mode,
        by,
        at: { x: at.x, y: at.y },
        size: { w: at.w, h: at.h },
        limit: null,
        order: ordered.value.map((entry) => entry.id),
        home: { ...at },
    };
    say(
        mode === 'move'
            ? formatLabel(labels.value.dashboardGridPickedUp, place(at))
            : formatLabel(labels.value.dashboardGridResizing, size(at)),
    );
}

/** Drops the carry: writes the layout back when it changed, says where the widget ended up. */
function commit(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    const next = carried.value === null ? null : previewOf(current);
    carry.value = null;
    const end = next?.find((item) => item.id === current.id);
    if (next === null || end === undefined) return;
    // A compact grid is drawn without the model's gaps, so what a drop changed is read against what
    // was drawn: a widget put down where it was writes nothing.
    const before = props.compact === undefined ? props.modelValue : settled.value;
    const changed = next.some((item) => {
        const was = before.find((entry) => entry.id === item.id);
        return (
            was === undefined ||
            was.x !== item.x ||
            was.y !== item.y ||
            was.w !== item.w ||
            was.h !== item.h
        );
    });
    say(
        current.mode === 'move'
            ? formatLabel(labels.value.dashboardGridDropped, place(end))
            : `${formatLabel(labels.value.dashboardGridResizeDone, size(end))}${risen(next, current.id)}`,
    );
    if (changed) {
        emit('update:modelValue', next);
        if (current.mode === 'move') {
            emit('move', {
                id: current.id,
                from: { x: current.home.x, y: current.home.y },
                to: { x: end.x, y: end.y },
            });
        } else {
            emit('resize', {
                id: current.id,
                from: { w: current.home.w, h: current.home.h },
                to: { w: end.w, h: end.h },
            });
        }
    }
    if (focus) refocus(current.id, current.mode);
}

/** Puts everything back and says where the widget is. */
function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
    if (current.by === 'pointer') engineOf(current.mode).cancel();
    const back = settled.value.find((item) => item.id === current.id) ?? current.home;
    say(
        current.mode === 'move'
            ? formatLabel(labels.value.dashboardGridCancelled, place(back))
            : formatLabel(labels.value.dashboardGridResizeCancelled, size(back)),
    );
    if (focus) refocus(current.id, current.mode);
}

/** One step of a carry by the keys: a cell for a move, a column or a row for a resize. */
function step(current: NonNullable<typeof carry.value>, key: DashboardGridKey): void {
    const dir = direction();
    if (current.mode === 'move') {
        const at = dashboardMoveTarget(
            settled.value,
            current.id,
            current.at,
            key,
            props.columns,
            dir,
            props.compact,
        );
        const next = { ...current, at };
        carry.value = next;
        say(movedWords(next));
        return;
    }
    const target = dashboardResizeTarget(
        settled.value,
        current.id,
        current.size,
        key,
        props.columns,
        dir,
    );
    const next = { ...current, size: { w: target.w, h: target.h }, limit: target.limit };
    carry.value = next;
    say(resizedWords(next));
}

/** A move's step in words: the place, and what it pushed down. */
function movedWords(current: NonNullable<typeof carry.value>): string {
    const after = previewOf(current);
    const end = after.find((item) => item.id === current.id) ?? current.home;
    return `${formatLabel(labels.value.dashboardGridMoved, place(end))}${pushed(after, current.id)}`;
}

/** Where a resized widget is now, when the resize itself raised it (`compact`). */
function risen(after: readonly DashboardItem[], id: string): string {
    const end = after.find((item) => item.id === id);
    const was = settled.value.find((item) => item.id === id);
    if (end === undefined || was === undefined || end.y === was.y) return '';
    return ` ${formatLabel(labels.value.dashboardGridMoved, place(end))}`;
}

/** A resize's step in words: the limit it reached, or the size and what it pushed down. */
function resizedWords(current: NonNullable<typeof carry.value>): string {
    const { w: width, h: height } = current.size;
    if (current.limit !== null) {
        const words = {
            atMostWide: labels.value.dashboardGridAtMostWide,
            atMostTall: labels.value.dashboardGridAtMostTall,
            atLeastWide: labels.value.dashboardGridAtLeastWide,
            atLeastTall: labels.value.dashboardGridAtLeastTall,
        }[current.limit];
        return formatLabel(words, { label: current.label, width, height });
    }
    const after = previewOf(current);
    return `${formatLabel(labels.value.dashboardGridResized, { width, height })}${risen(after, current.id)}${pushed(after, current.id)}`;
}

function onHandleKeydown(event: KeyboardEvent, item: T, mode: Mode): void {
    // While a pointer drags, the keys move nothing; Space and Enter would press the handle.
    if (carry.value?.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    // A held Space, Enter or Escape acted on its first keydown; its repeats would toggle the carry.
    if (isHeldCarryKey(event)) {
        event.preventDefault();
        return;
    }
    const lifted = carry.value?.id === item.id && carry.value.mode === mode;
    const action = dashboardKeyAction(event.key, lifted);
    // Escape while carrying never reaches the handle: the guard below takes it in the window's
    // capture phase and stops it there.
    if (action === null || action === 'cancel') return;
    // A key held with a modifier is the browser's or the system's; Tab is the grid's. A button
    // still turns that Space or Enter into a click with no pointer behind it, which must not act.
    if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) {
        if (event.key === ' ' || event.key === 'Enter') ignoreNextClick();
        return;
    }
    switch (action) {
        case 'lift':
            // A button would turn Enter into a click; the key already acted.
            event.preventDefault();
            if (carry.value !== null) cancel(false);
            lift(item, mode);
            return;
        case 'move':
            event.preventDefault();
            step(carry.value!, event.key as DashboardGridKey);
            refocus(item.id, mode);
            return;
        case 'drop':
            event.preventDefault();
            commit(true);
            return;
        case 'tab-drop':
            // Dropped where it is; the browser's own Tab then moves on.
            commit(false);
            return;
    }
}

function onHandleKeyup(event: KeyboardEvent): void {
    // Space already acted on keydown; the click a button makes on its keyup is not another press.
    if (event.key === ' ') event.preventDefault();
}

let ignoringClick: ReturnType<typeof setTimeout> | undefined;
/** The next click on a handle is a modified key's, not a screen reader's activation. */
function ignoreNextClick(): void {
    clearTimeout(ignoringClick);
    // A Space's click comes on its keyup; a second is long enough for either key's.
    ignoringClick = setTimeout(() => (ignoringClick = undefined), 1000);
}

/**
 * A pointer's click on a handle does nothing: a pointer drags. A click with no pointer behind it
 * (`detail` 0, a screen reader's own activation, which sends no key) picks up and drops as Space
 * does, so the keyboard way stays reachable from a virtual cursor.
 */
function onHandleClick(event: MouseEvent, item: T, mode: Mode): void {
    if (ignoringClick !== undefined) {
        clearTimeout(ignoringClick);
        ignoringClick = undefined;
        return;
    }
    if (event.detail !== 0 || carry.value?.by === 'pointer') return;
    if (carry.value?.id === item.id && carry.value.mode === mode) {
        commit(true);
        return;
    }
    if (carry.value !== null) cancel(false);
    lift(item, mode);
    const handle = event.currentTarget;
    if (handle instanceof HTMLElement && document.activeElement !== handle) handle.focus();
}

/** The focus leaving a carried handle by anything but Tab (a press elsewhere) puts it back. */
function onHandleBlur(item: T, mode: Mode): void {
    const current = carry.value;
    if (current?.id !== item.id || current.mode !== mode || current.by !== 'key') return;
    // Later than the refocus after a step, which happens in a microtask.
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== handleOf(current.id, mode)) {
            cancel(false);
        }
    }, 0);
}

// While a widget is carried, an Escape from anywhere inside the grid ends the carry and is hidden
// from a dialog or a panel around it (core's `carryEscapeGuard`); the next Escape is theirs.
const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === handleOf(current.id, current.mode));
    },
);
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    stopRest();
    clearTimeout(ignoringClick);
});

// The carried widget leaving the caller's model ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        if (current.by === 'pointer') engineOf(current.mode).cancel();
        say(formatLabel(labels.value.dashboardGridRemoved, { label: current.label }));
        focusAfterRemoval(current.id, current.order);
    },
);

/**
 * The focus that went with a removed carried widget goes to the next widget's move handle in the
 * order of the document, else the previous one's; a focus elsewhere is left where it is.
 */
function focusAfterRemoval(id: string, order: string[]): void {
    void nextTick(() => {
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const at = order.indexOf(id);
        const near = [...order.slice(at + 1), ...order.slice(0, at).reverse()]
            .map((other) => handleOf(other, 'move'))
            .find((found) => found !== null);
        near?.focus();
    });
}

// Edit mode ending puts a carried widget back, said as a cancel; with nothing carried it takes
// the last line away, and the live region with it, whatever `narrow` is. A widget removed in the
// same update has already ended its carry (the watch above), so its line goes too.
watch(
    () => props.editing,
    (editing) => {
        if (editing) return;
        if (carry.value !== null) cancel(false);
        else announcement.value = '';
    },
);
// The grid turning narrow puts a carried widget back, said as a cancel.
watch(narrow, (isNarrow) => {
    if (isNarrow && carry.value !== null) cancel(false);
});

/** The grid's gap in px, `gap-3`: core's `cellAt` steps by a cell and a gap. */
const GAP = 12;

/** A pointer drag has begun: it picks the widget up, as Space does, and its handle takes the focus. */
function pickUpByPointer(id: string, mode: Mode): void {
    const item = modelOf(id);
    if (item === undefined) return;
    if (carry.value !== null) cancel(false);
    lift(item, mode, 'pointer');
    const handle = handleOf(id, mode);
    if (handle !== null && document.activeElement !== handle) handle.focus();
}

/**
 * The carry follows the pointer: a move's start cell under the dragged widget's top-start corner,
 * a resize's end line under its bottom-end corner, in the grid's own rect and direction.
 */
function followPointer(state: DragState, mode: Mode): void {
    const current = carry.value;
    const box = grid.value;
    const origin = state.origin;
    if (current?.by !== 'pointer' || current.id !== state.id || current.mode !== mode) return;
    if (box === null || origin === null) return;
    const rect = box.getBoundingClientRect();
    const dir = direction();
    const { x: dx, y: dy } = state.translate;
    const home = current.home;
    if (mode === 'move') {
        const corner = { x: (dir === 'rtl' ? origin.right : origin.left) + dx, y: origin.top + dy };
        const cell = cellAt(corner, rect, props.columns, props.rowHeight, GAP, dir);
        const asked = {
            x: Math.min(Math.max(cell.x, 0), Math.max(0, props.columns - home.w)),
            y: Math.max(0, cell.y),
        };
        // On a compact grid many cells end in one place, which is then said once.
        const at = props.compact === undefined ? asked : endOf({ ...current, at: asked });
        if (at.x === current.at.x && at.y === current.at.y) return;
        const next = { ...current, at };
        carry.value = next;
        sayAtRest(movedWords(next));
        return;
    }
    const corner = { x: (dir === 'rtl' ? origin.left : origin.right) + dx, y: origin.bottom + dy };
    const line = cellAt(corner, rect, props.columns, props.rowHeight, GAP, dir);
    const sized = clampSize(home, { w: line.x - home.x, h: line.y - home.y }, props.columns);
    if (sized.w === current.size.w && sized.h === current.size.h && sized.limit === current.limit) {
        return;
    }
    const next = { ...current, size: { w: sized.w, h: sized.h }, limit: sized.limit };
    carry.value = next;
    sayAtRest(resizedWords(next));
}

/** One engine per handle kind, because an engine reads its cursor once. */
function engineFor(mode: Mode) {
    return usePointerDrag(root, {
        containers: () => {
            const element = grid.value;
            if (element === null) return [];
            const items = ordered.value.flatMap((item) => {
                const found = itemOf(item.id);
                return found === undefined ? [] : [{ id: item.id, element: found }];
            });
            return [{ id: 'grid', element, items }];
        },
        axis: 'both',
        reach: 48,
        cursor: mode === 'move' ? 'grabbing' : 'nwse-resize',
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') pickUpByPointer(state.id, mode);
            followPointer(state, mode);
        },
        onDrop: ({ id }) => {
            const current = carry.value;
            if (current?.by !== 'pointer' || current.id !== id || current.mode !== mode) return;
            commit(true);
        },
        onCancel: ({ id, reason }) => {
            const current = carry.value;
            if (current?.by !== 'pointer' || current.id !== id || current.mode !== mode) return;
            // The Escape is stopped; its repeats are too, as for a carry the keys ended.
            if (reason === 'escape') guard.holdEscape();
            cancel(true);
        },
    });
}
const moveDrag = engineFor('move');
const resizeDrag = engineFor('resize');
function engineOf(mode: Mode) {
    return mode === 'move' ? moveDrag : resizeDrag;
}

// The widgets moving under a drag (pushed, or the parent's) are measured again.
watch(drawn, () => {
    for (const engine of [moveDrag, resizeDrag]) {
        if (engine.state.value.phase === 'dragging') void nextTick(() => engine.remeasure());
    }
});

/** The copy under the pointer: the widget's rect at the press, moved by the pointer's travel. */
const copyStyle = computed(() => {
    const { origin, translate } = moveDrag.state.value;
    const element = grid.value;
    if (!pointerMoving.value || origin === null || element === null) return null;
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left + translate.x}px`,
        top: `${origin.top - box.top + translate.y}px`,
        width: `${origin.width}px`,
        height: `${origin.height}px`,
    };
});

/**
 * The copy's content: a picture of the moved widget, built once when the copy appears (core's
 * `dragCopyOf`), never the slots rendered a second time.
 */
const copyHost = ref<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const id = carry.value?.id;
        const source = id === undefined ? undefined : itemOf(id);
        if (host !== null && source !== undefined) {
            host.replaceChildren(...dragCopyOf(source).childNodes);
        }
    },
    { flush: 'post' },
);

/** Whether the edit strip lies over the content rather than above it. */
const over = computed(() => props.strip === 'over');

function itemClass(item: T): string {
    const current = carry.value;
    const carriedHere = current?.id === item.id;
    return cn(
        DASHBOARD_GRID_ITEM,
        props.editing && !over.value ? DASHBOARD_GRID_ITEM_EDITING : undefined,
        props.editing && over.value ? DASHBOARD_GRID_ITEM_OVER : undefined,
        carriedHere && pointerMoving.value ? DASHBOARD_GRID_GHOST : undefined,
        carriedHere && !pointerMoving.value ? DASHBOARD_GRID_LIFTED : undefined,
        collapse.value?.item,
    );
}

/** The readout's words: the size, and the limit the last step reached. */
function readout(current: NonNullable<typeof carry.value>): string {
    const { w: width, h: height } = current.size;
    if (current.limit === null) {
        return formatLabel(labels.value.dashboardGridSize, { width, height });
    }
    const limit = current.limit.startsWith('atMost')
        ? labels.value.dashboardGridAtMost
        : labels.value.dashboardGridAtLeast;
    return formatLabel(labels.value.dashboardGridSizeLimit, { width, height, limit });
}
</script>

<template>
    <div ref="root" data-slot="dashboard-grid" :class="cn(DASHBOARD_GRID_ROOT, props.class)">
        <p
            v-if="props.editing && collapse !== null"
            data-slot="dashboard-grid-note"
            :class="cn(DASHBOARD_GRID_NOTE, collapse.note)"
        >
            {{ labels.dashboardGridNarrow }}
        </p>
        <div
            ref="grid"
            data-slot="dashboard-grid-grid"
            :role="props.editing ? 'group' : undefined"
            :aria-label="props.editing ? props.label : undefined"
            :class="
                cn(
                    DASHBOARD_GRID,
                    props.editing ? DASHBOARD_GRID_EDITING : undefined,
                    collapse?.grid,
                )
            "
            :style="gridStyle"
        >
            <template v-if="props.editing">
                <div
                    v-for="column in props.columns"
                    :key="`guide-${column}`"
                    data-slot="dashboard-grid-guide"
                    aria-hidden="true"
                    :class="cn(DASHBOARD_GRID_GUIDE, collapse?.wide)"
                    :style="{ gridColumn: String(column) }"
                />
            </template>
            <div
                v-if="ordered.length === 0"
                data-slot="dashboard-grid-empty"
                :class="
                    cn(
                        DASHBOARD_GRID_EMPTY,
                        props.editing ? DASHBOARD_GRID_EMPTY_EDITING : undefined,
                    )
                "
            >
                <slot name="empty" :editing="props.editing">{{ labels.dashboardGridEmpty }}</slot>
            </div>
            <div
                v-for="item in ordered"
                :key="item.id"
                data-slot="dashboard-grid-item"
                :data-item="item.id"
                :class="itemClass(item)"
                :style="itemStyle(item)"
            >
                <div
                    v-if="props.editing"
                    data-slot="dashboard-grid-strip"
                    :data-over="over ? '' : undefined"
                    :class="cn(DASHBOARD_GRID_STRIP, over ? DASHBOARD_GRID_STRIP_OVER : undefined)"
                >
                    <button
                        type="button"
                        data-slot="dashboard-grid-move"
                        :aria-label="moveName(item)"
                        :aria-describedby="`${uid}-move`"
                        :class="cn(DASHBOARD_GRID_MOVE, collapse?.wide)"
                        @keydown="onHandleKeydown($event, item, 'move')"
                        @keyup="onHandleKeyup"
                        @click="onHandleClick($event, item, 'move')"
                        @blur="onHandleBlur(item, 'move')"
                        @pointerdown="moveDrag.press($event, item.id)"
                    >
                        <GripVerticalIcon />
                    </button>
                    <span
                        v-if="over"
                        data-slot="dashboard-grid-name"
                        aria-hidden="true"
                        :class="DASHBOARD_GRID_NAME"
                        >{{ item.label }}</span
                    >
                    <div data-slot="dashboard-grid-chrome" :class="DASHBOARD_GRID_CHROME">
                        <slot name="chrome" :item="modelOf(item.id) ?? item" />
                    </div>
                </div>
                <div
                    data-slot="dashboard-grid-content"
                    :inert="props.editing || undefined"
                    :class="DASHBOARD_GRID_CONTENT"
                >
                    <slot
                        name="item"
                        :item="modelOf(item.id) ?? item"
                        :editing="props.editing"
                        :narrow="narrow"
                        >{{ item.label }}</slot
                    >
                </div>
                <button
                    v-if="props.editing && resizable(item)"
                    type="button"
                    data-slot="dashboard-grid-resize"
                    :aria-label="resizeName(item)"
                    :aria-describedby="`${uid}-resize`"
                    :class="cn(DASHBOARD_GRID_RESIZE, collapse?.wide)"
                    @keydown="onHandleKeydown($event, item, 'resize')"
                    @keyup="onHandleKeyup"
                    @click="onHandleClick($event, item, 'resize')"
                    @blur="onHandleBlur(item, 'resize')"
                    @pointerdown="resizeDrag.press($event, item.id)"
                >
                    <svg
                        viewBox="0 0 12 12"
                        aria-hidden="true"
                        :class="DASHBOARD_GRID_RESIZE_GLYPH"
                    >
                        <path d="M11 4L4 11M11 8L8 11" />
                    </svg>
                </button>
                <span
                    v-if="carry !== null && carry.mode === 'resize' && carry.id === item.id"
                    data-slot="dashboard-grid-readout"
                    aria-hidden="true"
                    :class="DASHBOARD_GRID_READOUT"
                    >{{ readout(carry) }}</span
                >
            </div>
            <div
                v-if="landing !== null"
                data-slot="dashboard-grid-slot"
                aria-hidden="true"
                :class="cn(DASHBOARD_GRID_SLOT, collapse?.wide)"
                :style="itemStyle(landing)"
            />
            <div
                v-if="copyStyle !== null"
                ref="copyHost"
                data-slot="dashboard-grid-copy"
                aria-hidden="true"
                inert
                :class="
                    cn(
                        DASHBOARD_GRID_ITEM,
                        over ? DASHBOARD_GRID_ITEM_OVER : DASHBOARD_GRID_ITEM_EDITING,
                        DASHBOARD_GRID_LIFTED,
                        DASHBOARD_GRID_COPY,
                    )
                "
                :style="copyStyle"
            />
        </div>
        <div
            v-if="carry?.by === 'key'"
            data-slot="dashboard-grid-hint"
            :class="DASHBOARD_GRID_HINT"
        >
            <span :class="DASHBOARD_GRID_HINT_GROUP">
                <Keycap :keys="['←']" />
                <Keycap :keys="['↑']" />
                <Keycap :keys="['→']" />
                <Keycap :keys="['↓']" />
                {{
                    carry.mode === 'move'
                        ? labels.sortableListHintMove
                        : labels.dashboardGridHintResize
                }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="DASHBOARD_GRID_HINT_GROUP">
                <Keycap :keys="[labels.sortableListKeySpace]" />
                {{
                    carry.mode === 'move'
                        ? labels.sortableListHintDrop
                        : labels.dashboardGridHintDone
                }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="DASHBOARD_GRID_HINT_GROUP">
                <Keycap :keys="['Esc']" />
                {{ labels.sortableListHintCancel }}
            </span>
        </div>
        <template v-if="props.editing">
            <span :id="`${uid}-move`" class="sr-only">{{
                labels.dashboardGridMoveInstructions
            }}</span>
            <span :id="`${uid}-resize`" class="sr-only">{{
                labels.dashboardGridResizeInstructions
            }}</span>
        </template>
        <span
            v-if="props.editing || announcement !== ''"
            data-slot="dashboard-grid-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement }}</span
        >
    </div>
</template>
