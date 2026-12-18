<script setup lang="ts" generic="T extends DashboardItem">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    BREAKPOINTS,
    DASHBOARD_GRID_LABELS,
    carryEscapeGuard,
    dashboardKeyAction,
    dashboardMoveTarget,
    dashboardResizeTarget,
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
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { GripVerticalIcon } from '../icon';
import { Keycap } from '../keycap';
import {
    DASHBOARD_GRID,
    DASHBOARD_GRID_CHROME,
    DASHBOARD_GRID_CONTENT,
    DASHBOARD_GRID_EDITING,
    DASHBOARD_GRID_EMPTY,
    DASHBOARD_GRID_EMPTY_EDITING,
    DASHBOARD_GRID_GUIDE,
    DASHBOARD_GRID_HINT,
    DASHBOARD_GRID_HINT_GROUP,
    DASHBOARD_GRID_ITEM,
    DASHBOARD_GRID_ITEM_EDITING,
    DASHBOARD_GRID_LIFTED,
    DASHBOARD_GRID_MOVE,
    DASHBOARD_GRID_NOTE,
    DASHBOARD_GRID_READOUT,
    DASHBOARD_GRID_RESIZE,
    DASHBOARD_GRID_RESIZE_GLYPH,
    DASHBOARD_GRID_ROOT,
    DASHBOARD_GRID_STRIP,
    dashboardGridCollapse,
} from './dashboardGridClasses';

/**
 * A grid of widgets a person arranges: each widget placed on columns and rows with a fixed row
 * height (`{ id, x, y, w, h }` in cells, core's `DashboardItem`), the layout the caller's.
 *
 * In the plain view the grid draws nothing of its own: the widgets are the `item` slot's, each in
 * its cells, and the layout is pure CSS, so it renders on a server as it does in a browser. In edit
 * mode (`editing`) the grid is a named group with a guide down every column; each widget carries a
 * 32px strip above its content with a move handle at its start and the `chrome` slot at its end,
 * and a resize handle in its content's bottom-end corner, unless its size is fixed. The content is
 * inert while editing, and clipped to its cells.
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
 */
const props = withDefaults(
    defineProps<
        {
            /** The widgets and their places. The caller owns it and takes the new layout back. */
            modelValue: T[];
            /** The number of columns. */
            columns?: number;
            /** A row's height, in px. */
            rowHeight?: number;
            /** Edit mode: the guides, the strips and the handles. */
            editing?: boolean;
            /** Names the grid for a screen reader in edit mode. */
            label: string;
            /** The width of the grid below which it is drawn in one column; `false` never. */
            collapseBelow?: 'sm' | 'md' | 'lg' | false;
            /** Wording laid over the family's labels key by key. */
            labels?: Partial<DashboardGridLabels>;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        columns: 12,
        rowHeight: 56,
        editing: false,
        collapseBelow: 'md',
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
const settled = computed<T[]>(() => normaliseLayout(props.modelValue, props.columns));
const modelOf = (id: string) => props.modelValue.find((item) => item.id === id);
/** The carried widget as the model holds it now, or `null` once it has left. */
const carried = computed(() => {
    const current = carry.value;
    return current === null ? null : (modelOf(current.id) ?? null);
});

/** The layout a carry would drop, from the caller's current model. */
function previewOf(current: NonNullable<typeof carry.value>): T[] {
    return current.mode === 'move'
        ? moveTo(props.modelValue, current.id, current.at, props.columns)
        : resizeTo(props.modelValue, current.id, current.size, props.columns);
}

/** The layout as it is drawn: the caller's, made valid, or the carry's preview. */
const drawn = computed<T[]>(() => {
    const current = carry.value;
    return current === null || carried.value === null ? settled.value : previewOf(current);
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
        const bottom = drawn.value.reduce((low, item) => Math.max(low, item.y + item.h), 0);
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
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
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

const itemOf = (id: string) =>
    [
        ...(root.value?.querySelectorAll<HTMLElement>('[data-slot="dashboard-grid-item"]') ?? []),
    ].find((element) => element.dataset.item === id);
const handleOf = (id: string, mode: Mode) =>
    itemOf(id)?.querySelector<HTMLElement>(`[data-slot="dashboard-grid-${mode}"]`) ?? null;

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
    const changed = next.some((item) => {
        const was = modelOf(item.id);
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
            : formatLabel(labels.value.dashboardGridResizeDone, size(end)),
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
        );
        const next = { ...current, at };
        carry.value = next;
        const preview = previewOf(next);
        const end = preview.find((item) => item.id === current.id);
        if (end === undefined) return;
        say(
            `${formatLabel(labels.value.dashboardGridMoved, place(end))}${pushed(preview, current.id)}`,
        );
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
    if (target.limit !== null) {
        const words = {
            atMostWide: labels.value.dashboardGridAtMostWide,
            atMostTall: labels.value.dashboardGridAtMostTall,
            atLeastWide: labels.value.dashboardGridAtLeastWide,
            atLeastTall: labels.value.dashboardGridAtLeastTall,
        }[target.limit];
        say(formatLabel(words, { label: current.label, width: target.w, height: target.h }));
        return;
    }
    const preview = previewOf(next);
    say(
        `${formatLabel(labels.value.dashboardGridResized, { width: target.w, height: target.h })}${pushed(preview, current.id)}`,
    );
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
    // A key held with a modifier is the browser's or the system's; Tab is the grid's.
    if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) return;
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

/**
 * A pointer's click on a handle does nothing: a pointer drags. A click with no pointer behind it
 * (`detail` 0, a screen reader's own activation, which sends no key) picks up and drops as Space
 * does, so the keyboard way stays reachable from a virtual cursor.
 */
function onHandleClick(event: MouseEvent, item: T, mode: Mode): void {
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
onBeforeUnmount(() => guard.dispose());

// The carried widget leaving the caller's model ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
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

// Edit mode ending or the grid turning narrow puts a carried widget back, said as a cancel.
watch(
    () => props.editing && !narrow.value,
    (able) => {
        if (able) return;
        if (carry.value !== null) cancel(false);
        else if (!props.editing) announcement.value = '';
    },
);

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
                :class="
                    cn(
                        DASHBOARD_GRID_ITEM,
                        props.editing ? DASHBOARD_GRID_ITEM_EDITING : undefined,
                        carry?.id === item.id ? DASHBOARD_GRID_LIFTED : undefined,
                        collapse?.item,
                    )
                "
                :style="itemStyle(item)"
            >
                <div
                    v-if="props.editing"
                    data-slot="dashboard-grid-strip"
                    :class="DASHBOARD_GRID_STRIP"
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
                    >
                        <GripVerticalIcon />
                    </button>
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
