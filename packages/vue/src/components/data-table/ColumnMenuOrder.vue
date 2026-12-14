<script setup lang="ts">
import {
    DATA_TABLE_LABELS,
    carryEscapeGuard,
    carryPlaceOf,
    carryPlaceOfTarget,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    moveItem,
    placeCarried,
    reorderKeyAction,
    reorderTarget,
    type CarryPlace,
    type DataTableColumn,
    type DragTarget,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePointerDrag } from '../../lib/pointerDrag';
import { GripVerticalIcon, LockIcon } from '../icon';
import { Keycap } from '../keycap';
import {
    COLUMN_MENU_BLANK,
    COLUMN_MENU_CONTENT,
    COLUMN_MENU_COPY,
    COLUMN_MENU_DROP,
    COLUMN_MENU_DROP_EDGE,
    COLUMN_MENU_FIXED,
    COLUMN_MENU_FIXED_ICON,
    COLUMN_MENU_HANDLE,
    COLUMN_MENU_HINT,
    COLUMN_MENU_HINT_GROUP,
    COLUMN_MENU_LIST,
    COLUMN_MENU_LIST_DRAGGING,
    COLUMN_MENU_ROW,
    COLUMN_MENU_ROW_GHOST,
    COLUMN_MENU_ROW_LIFTED,
    COLUMN_MENU_SCROLLER,
} from './columnMenuClasses';

/**
 * The lists of `ColumnMenu` with `reorder`: private, drawn only while its panel is open, so the
 * pointer drag engine and the Escape guard live exactly as long as the rows they serve.
 *
 * `rows` are the visible columns, the always-visible ones first (each a lock in the handle's place,
 * and nothing passes it), and `hidden` the rest. The carry is the sortable list's, restated over
 * columns and keyed by the column key (core's `placeCarried`): Space or Enter on a handle picks the
 * column up, ArrowUp, ArrowDown, Home and End move it and clamp, Space or Enter drops it, Tab drops
 * it before the browser moves on, and Escape from anywhere in the lists puts it back and is hidden
 * from the panel (core's `carryEscapeGuard`), which stays open. The focus leaving the handle any
 * other way puts it back. A pointer drags by the handle (core's engine): the row stays as a ghost
 * at 40%, a copy follows the pointer and a 2px line marks where it lands. `filter` (the search
 * text) draws the matching rows with no handle at all, and puts a carry back.
 *
 * `reorder` carries the keys of `rows` in their new order, once per drop that changed it; a put
 * back carries nothing. `announce` carries every line for the live region, which is the menu's.
 */
const props = defineProps<{
    /** The visible columns, the always-visible ones first. */
    rows: DataTableColumn[];
    /** The hidden columns, in definition order. */
    hidden: DataTableColumn[];
    /** The columns matching the search text, or `null` while there is none. */
    matches: DataTableColumn[] | null;
    /** The id of the menu's instructions, which every handle is described by. */
    instructionsId: string;
}>();

const emit = defineEmits<{
    (e: 'reorder', keys: string[]): void;
    (e: 'announce', text: string): void;
}>();

defineSlots<{
    /** A row's checkbox and label. */
    row(props: { column: DataTableColumn }): unknown;
}>();

const labels = useFamilyLabels(DATA_TABLE_LABELS);
const root = ref<HTMLElement | null>(null);
const list = ref<HTMLElement | null>(null);

const keyOf = (column: DataTableColumn) => column.key;
const fixedOf = (columns: readonly DataTableColumn[]) =>
    columns.map((column) => column.alwaysVisible === true);

/** The column carried, where it started and where it is now, told by its neighbours. */
const carry = shallowRef<{
    key: string;
    label: string;
    from: number;
    place: CarryPlace;
    home: CarryPlace;
    by: 'key' | 'pointer';
} | null>(null);
const carried = computed(() => {
    const current = carry.value;
    return current === null ? null : (props.rows.find((row) => row.key === current.key) ?? null);
});
/** The order the carry would drop, from the rows as they are now. */
const placed = computed<readonly DataTableColumn[]>(() => {
    const current = carry.value;
    const column = carried.value;
    if (current === null || column === null) return props.rows;
    return placeCarried(
        props.rows.filter((row) => row.key !== current.key),
        column,
        current.place,
        keyOf,
    );
});
/** The keyboard's preview order, or, while a pointer drags, the rows where they are. */
const shown = computed<readonly DataTableColumn[]>(() =>
    carry.value?.by === 'pointer' ? props.rows : placed.value,
);
const count = computed(() => shown.value.length);
const fixed = computed(() => fixedOf(shown.value));

const POINTER_REST_MS = 300;
let restTimer: ReturnType<typeof setTimeout> | undefined;
function say(text: string): void {
    stopRest();
    emit('announce', text);
}
function sayAtRest(text: string): void {
    stopRest();
    restTimer = setTimeout(() => say(text), POINTER_REST_MS);
}
function stopRest(): void {
    clearTimeout(restTimer);
    restTimer = undefined;
}

const rowOf = (key: string) =>
    [...(list.value?.querySelectorAll<HTMLElement>('[data-slot="column-menu-row"]') ?? [])].find(
        (row) => row.dataset.item === key,
    );
const handleOf = (key: string) =>
    rowOf(key)?.querySelector<HTMLElement>('[data-slot="column-menu-handle"]') ?? null;

function refocus(key: string): void {
    void nextTick(() => {
        const handle = handleOf(key);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });
}

// The carried column leaving the visible ones (the caller hid it) ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        if (current.by === 'pointer') drag.cancel();
        say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
    },
);

// Search text puts a carry back: a filtered list has no unambiguous places.
watch(
    () => props.matches !== null,
    (filtering) => {
        if (filtering) cancel(false);
    },
);

function handleName(column: DataTableColumn, index: number): string {
    return formatLabel(labels.value.sortableListHandle, {
        label: column.label,
        position: index + 1,
        count: count.value,
    });
}

function lift(column: DataTableColumn, index: number, by: 'key' | 'pointer' = 'key'): void {
    const home = carryPlaceOf(props.rows, index, keyOf);
    carry.value = { key: column.key, label: column.label, from: index, place: home, home, by };
    say(
        formatLabel(labels.value.sortableListPickedUp, {
            label: column.label,
            position: index + 1,
            count: count.value,
        }),
    );
}

function drop(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    const order = placed.value.slice();
    carry.value = null;
    const at = order.findIndex((row) => row.key === current.key);
    if (at < 0) return;
    if (order.some((row, index) => row.key !== props.rows[index]?.key)) {
        emit('reorder', order.map(keyOf));
    }
    say(
        formatLabel(labels.value.sortableListDropped, {
            label: current.label,
            position: at + 1,
            count: order.length,
        }),
    );
    if (focus) refocus(current.key);
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    if (current.by === 'pointer') drag.cancel();
    const at = props.rows.findIndex((row) => row.key === current.key);
    say(
        formatLabel(labels.value.sortableListCancelled, {
            label: current.label,
            position: (at >= 0 ? at : current.from) + 1,
            count: props.rows.length,
        }),
    );
    if (focus) refocus(current.key);
}

function onHandleKeydown(event: KeyboardEvent, column: DataTableColumn, index: number): void {
    // While a pointer drags, the keys move nothing; Space and Enter would press the handle.
    if (carry.value?.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    // A held Space or Enter acted on its first keydown; its repeats would toggle the carry.
    if (isHeldCarryKey(event)) {
        event.preventDefault();
        return;
    }
    const action = reorderKeyAction(event.key, carry.value?.key === column.key);
    // Escape while carrying never reaches the handle: the guard takes it in the window's capture
    // phase. Every key the handle does not take goes on to the panel, whose arrows move the focus.
    if (action === null || action === 'cancel') return;
    if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) return;
    switch (action) {
        case 'lift':
            event.preventDefault();
            if (carry.value !== null) cancel(false);
            lift(column, index);
            return;
        case 'move': {
            // Cancelled, which is how the panel knows the arrow moved the row and not the focus.
            event.preventDefault();
            const current = carry.value!;
            const target = reorderTarget(index, event.key as ReorderKey, fixed.value);
            if (target !== index) {
                const next = moveItem(shown.value, index, target);
                carry.value = { ...current, place: carryPlaceOf(next, target, keyOf) };
                refocus(column.key);
            }
            say(
                formatLabel(labels.value.sortableListMoved, {
                    position: target + 1,
                    count: count.value,
                }),
            );
            return;
        }
        case 'drop':
            event.preventDefault();
            drop(true);
            return;
        case 'tab-drop':
            // Dropped where it is; the panel's own Tab then closes it, as Tab always does.
            drop(false);
            return;
    }
}

function onHandleKeyup(event: KeyboardEvent): void {
    // Space already acted on keydown; the click a button makes on its keyup is not another press.
    if (event.key === ' ') event.preventDefault();
}

/** A press that is not a key toggles too, and puts the focus on the handle. */
function onHandleClick(event: MouseEvent, column: DataTableColumn, index: number): void {
    if (carry.value?.by === 'pointer') return;
    if (carry.value?.key === column.key) {
        drop(true);
        return;
    }
    if (carry.value !== null) cancel(false);
    lift(column, index);
    const handle = event.currentTarget;
    if (handle instanceof HTMLElement && document.activeElement !== handle) handle.focus();
}

/** The focus leaving a carried handle by anything but Tab puts the column back. */
function onHandleBlur(column: DataTableColumn): void {
    const current = carry.value;
    if (current?.key !== column.key) return;
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== handleOf(current.key)) {
            cancel(false);
        }
    }, 0);
}

const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === handleOf(current.key));
    },
);
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    // The panel closing or the search text taking the rows away puts a carry back.
    cancel(false);
    guard.dispose();
    stopRest();
});

const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;

function pickUpByPointer(key: string): void {
    const index = props.rows.findIndex((row) => row.key === key);
    const column = props.rows[index];
    if (column === undefined) return;
    if (carry.value !== null) cancel(false);
    lift(column, index, 'pointer');
    const handle = handleOf(key);
    if (handle !== null && document.activeElement !== handle) handle.focus();
}

function followPointer(key: string, target: DragTarget): void {
    const current = carry.value;
    if (current?.by !== 'pointer' || current.key !== key) return;
    const others = props.rows.filter((row) => row.key !== key);
    carry.value = { ...current, place: carryPlaceOfTarget(others, target, keyOf) };
    sayAtRest(
        formatLabel(labels.value.sortableListMoved, {
            position: target.index + 1,
            count: props.rows.length,
        }),
    );
}

const drag = usePointerDrag(root, {
    containers: () => {
        const element = list.value;
        if (element === null) return [];
        const items = shown.value.flatMap((column) => {
            const row = rowOf(column.key);
            return row === undefined ? [] : [{ id: column.key, element: row }];
        });
        return [{ id: 'columns', element, items }];
    },
    // Nothing passes an always-visible column: the line stays below them.
    constrain: (target, key) => {
        const fixedNow = fixedOf(props.rows);
        const from = props.rows.findIndex((row) => row.key === key);
        const first = reorderTarget(from, 'Home', fixedNow);
        const last = reorderTarget(from, 'End', fixedNow);
        return {
            container: target.container,
            index: Math.max(first, Math.min(last, target.index)),
        };
    },
    onChange: (state, previous) => {
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging') {
            pickUpByPointer(state.id);
            const from = carry.value?.from;
            if (state.target !== null && state.target.index !== from) {
                followPointer(state.id, state.target);
            }
        } else if (state.target !== null && !sameTarget(state.target, previous.target)) {
            followPointer(state.id, state.target);
        }
    },
    onDrop: ({ id, to }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        const others = props.rows.filter((row) => row.key !== id);
        carry.value = { ...current, place: carryPlaceOfTarget(others, to, keyOf) };
        drop(true);
    },
    onCancel: ({ id, reason }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.key !== id) return;
        if (reason === 'escape') guard.holdEscape();
        cancel(true);
    },
});

watch(
    () => props.rows,
    () => {
        if (drag.state.value.phase === 'dragging') void nextTick(() => drag.remeasure());
    },
);

const pointerDragging = computed(
    () => carry.value?.by === 'pointer' && drag.state.value.phase === 'dragging',
);

const dropLine = computed<{ key: string; edge: 'before' | 'after' } | null>(() => {
    const target = drag.state.value.target;
    const current = carry.value;
    if (!pointerDragging.value || target === null || current === null) return null;
    const place = carryPlaceOfTarget(
        props.rows.filter((row) => row.key !== current.key),
        target,
        keyOf,
    );
    if (place.after !== null) return { key: place.after, edge: 'after' };
    return place.before === null ? null : { key: place.before, edge: 'before' };
});

const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = list.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left + translate.x}px`,
        top: `${origin.top - box.top + translate.y}px`,
        width: `${origin.width}px`,
        height: `${origin.height}px`,
    };
});

// The copy's content: a picture of the dragged row's label (core's `dragCopyOf`), built once.
const copyHost = ref<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const key = carry.value?.key;
        const source = key === undefined ? undefined : rowOf(key)?.querySelector(':scope > div');
        if (host !== null && source != null) host.replaceChildren(...dragCopyOf(source).childNodes);
    },
    { flush: 'post' },
);

function rowClass(column: DataTableColumn): string {
    const isCarried = carry.value?.key === column.key;
    const lifted = isCarried && carry.value?.by === 'key';
    return cn(
        COLUMN_MENU_ROW,
        lifted ? COLUMN_MENU_ROW_LIFTED : undefined,
        isCarried && !lifted ? COLUMN_MENU_ROW_GHOST : undefined,
    );
}
</script>

<template>
    <div ref="root" data-slot="column-menu-order">
        <ul v-if="props.matches !== null" :class="COLUMN_MENU_SCROLLER">
            <li v-for="column in props.matches" :key="column.key">
                <slot name="row" :column="column" />
            </li>
            <li
                v-if="props.matches.length === 0"
                data-testid="column-menu-empty"
                class="text-muted-foreground px-2 py-1.5 text-xs"
            >
                {{ labels.noMatches }}
            </li>
        </ul>
        <div v-else :class="COLUMN_MENU_SCROLLER">
            <ul
                ref="list"
                data-slot="column-menu-list"
                :class="
                    cn(COLUMN_MENU_LIST, pointerDragging ? COLUMN_MENU_LIST_DRAGGING : undefined)
                "
            >
                <li
                    v-for="(column, index) in shown"
                    :key="column.key"
                    data-slot="column-menu-row"
                    :data-item="column.key"
                    :class="rowClass(column)"
                >
                    <span
                        v-if="column.alwaysVisible"
                        data-slot="column-menu-fixed"
                        aria-hidden="true"
                        :class="COLUMN_MENU_FIXED"
                    >
                        <LockIcon :class="COLUMN_MENU_FIXED_ICON" />
                    </span>
                    <button
                        v-else
                        type="button"
                        data-slot="column-menu-handle"
                        :aria-label="handleName(column, index)"
                        :aria-describedby="props.instructionsId"
                        :aria-pressed="carry?.key === column.key ? 'true' : 'false'"
                        :class="COLUMN_MENU_HANDLE"
                        @keydown="onHandleKeydown($event, column, index)"
                        @keyup="onHandleKeyup"
                        @click="onHandleClick($event, column, index)"
                        @blur="onHandleBlur(column)"
                        @pointerdown="drag.press($event, column.key)"
                    >
                        <GripVerticalIcon />
                    </button>
                    <div :class="COLUMN_MENU_CONTENT"><slot name="row" :column="column" /></div>
                    <span
                        v-if="dropLine !== null && dropLine.key === column.key"
                        data-slot="column-menu-drop"
                        aria-hidden="true"
                        :class="cn(COLUMN_MENU_DROP, COLUMN_MENU_DROP_EDGE[dropLine.edge])"
                    />
                </li>
                <li
                    v-if="copyStyle !== null && carried !== null"
                    data-slot="column-menu-copy"
                    aria-hidden="true"
                    inert
                    :class="cn(COLUMN_MENU_ROW, COLUMN_MENU_ROW_LIFTED, COLUMN_MENU_COPY)"
                    :style="copyStyle"
                >
                    <span :class="COLUMN_MENU_FIXED"><GripVerticalIcon /></span>
                    <div ref="copyHost" :class="COLUMN_MENU_CONTENT" />
                </li>
            </ul>
            <ul v-if="props.hidden.length > 0" data-slot="column-menu-hidden">
                <li v-for="column in props.hidden" :key="column.key" :class="COLUMN_MENU_ROW">
                    <span aria-hidden="true" :class="COLUMN_MENU_BLANK" />
                    <div :class="COLUMN_MENU_CONTENT"><slot name="row" :column="column" /></div>
                </li>
            </ul>
        </div>
        <div v-if="carry?.by === 'key'" data-slot="column-menu-hint" :class="COLUMN_MENU_HINT">
            <span :class="COLUMN_MENU_HINT_GROUP">
                <Keycap :keys="['↑']" />
                <Keycap :keys="['↓']" />
                {{ labels.sortableListHintMove }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="COLUMN_MENU_HINT_GROUP">
                <Keycap :keys="[labels.sortableListKeySpace]" />
                {{ labels.sortableListHintDrop }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="COLUMN_MENU_HINT_GROUP">
                <Keycap :keys="['Esc']" />
                {{ labels.sortableListHintCancel }}
            </span>
        </div>
    </div>
</template>
