<script setup lang="ts" generic="T extends SortableItem">
import {
    carryEscapeGuard,
    carryPlaceOf,
    formatLabel,
    isHeldCarryKey,
    moveItem,
    placeCarried,
    reorderKeyAction,
    reorderTarget,
    type CarryPlace,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon, LockIcon } from '../icon';
import { Keycap } from '../keycap';
import type { SortableItem } from './sortableItem';
import {
    SORTABLE_CONTENT,
    SORTABLE_FIXED,
    SORTABLE_FIXED_ICON,
    SORTABLE_HANDLE,
    SORTABLE_HINT,
    SORTABLE_HINT_GROUP,
    SORTABLE_LIST,
    SORTABLE_MOVE,
    SORTABLE_ROW,
    SORTABLE_ROW_LIFTED,
    SORTABLE_ROW_RULE,
    SORTABLE_ROW_SURFACE,
} from './sortableListClasses';

/**
 * A list a person puts in order, by keyboard on each row's handle and, with `moveButtons`, by a
 * pair of buttons at the row's end. The order is the caller's: `items` in, the new order out as
 * `reorder`; the list never adds or removes an item, so a hidden item keeps its place.
 *
 * Only the handle starts a move, so a row can carry a checkbox, a switch or row actions in the
 * `item` slot. On a handle, Space or Enter picks the item up, the arrow keys move it one place,
 * Home and End go to the first and the last free place, Space or Enter drops it and emits the
 * order, Escape puts it back and is consumed (a surrounding dialog or popover panel stays open),
 * and Tab drops it before the focus moves on. While an item is carried, an Escape from anywhere in
 * the list, a row's own control included, puts it back, and the focus leaving the handle, for that
 * control too, cancels the carry. A `fixed` item draws a lock in the handle's place, and nothing
 * passes it. Every step is announced in a polite live region inside the list, in the label
 * contract's words. Pointer dragging is not part of this version.
 *
 * A carry belongs to the carried item's id, not to the array: a parent may re-render, hand over a
 * new array or change its own in place, and the carry goes on over the items as they are now. It
 * ends, announced as removed, only when that id leaves `items`, and a focus that went with it goes
 * to the row that took its place, else the one above. A held Space or Enter acts once. The dropped
 * line is said on the drop, before the caller applies the order.
 */
const props = withDefaults(
    defineProps<{
        /** The items in their current order. The caller owns it and takes the new one from `reorder`. */
        items: readonly T[];
        /** Names the list for a screen reader. */
        label: string;
        /** The ground the list sits on: rows are divided by a rule on a `card`, not in a `popover`. */
        surface?: 'card' | 'popover';
        /** Draws a move-up and a move-down button at the end of every free row. */
        moveButtons?: boolean;
        class?: string;
    }>(),
    { surface: 'card', moveButtons: false, class: undefined },
);

const emit = defineEmits<{
    /** The new order, after a drop that changed it or a press on a move button. */
    (e: 'reorder', items: T[]): void;
}>();

defineSlots<{
    /** A row's content, after the handle; the item's label when not given. */
    item?(props: { item: T; index: number; lifted: boolean }): unknown;
}>();

const labels = useUiLabels();
const uid = useId();
const root = ref<HTMLElement | null>(null);

/**
 * The item being carried, its label and where it started, and where it is now, told by its
 * neighbours (core's `CarryPlace`). The rows are worked out from `items` as
 * they are now, so a parent that hands over a new array, or changes its own in place, keeps the
 * carry, and a drop never brings back an item the caller removed meanwhile.
 */
const carry = shallowRef<{ id: string; label: string; from: number; place: CarryPlace } | null>(
    null,
);
const idOf = (item: T) => item.id;
const carried = computed(() => {
    const current = carry.value;
    if (current === null) return null;
    return props.items.find((item) => item.id === current.id) ?? null;
});
const shown = computed<readonly T[]>(() => {
    const current = carry.value;
    const item = carried.value;
    if (current === null || item === null) return props.items;
    return placeCarried(
        props.items.filter((entry) => entry.id !== current.id),
        item,
        current.place,
        idOf,
    );
});
const count = computed(() => shown.value.length);
const fixedOf = (items: readonly T[]) => items.map((item) => item.fixed === true);
const fixed = computed(() => fixedOf(shown.value));

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
/** Writes a line to the live region; the same line twice is still a change, so it is read again. */
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

// The carried item leaving the caller's items ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
        focusAfterRemoval(current.place);
    },
);

/**
 * The focus that went with a removed carried item goes to the row that took its place, else to
 * the one above it, else to the list's first handle; a focus elsewhere is left where it is.
 */
function focusAfterRemoval(place: CarryPlace): void {
    void nextTick(() => {
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const near = [place.before, place.after]
            .map((id) => (id === null ? null : handleOf(id)))
            .find((found) => found !== null);
        (
            near ?? root.value?.querySelector<HTMLElement>('[data-slot="sortable-list-handle"]')
        )?.focus();
    });
}

const rowOf = (id: string) =>
    [...(root.value?.querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]') ?? [])].find(
        (row) => row.dataset.item === id,
    );
const handleOf = (id: string) =>
    rowOf(id)?.querySelector<HTMLElement>('[data-slot="sortable-list-handle"]') ?? null;

/** Puts the focus back on a handle after the rows have moved around it. */
function refocus(id: string): void {
    void nextTick(() => {
        const handle = handleOf(id);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });
}

function handleName(item: T, index: number): string {
    const name = formatLabel(labels.value.sortableListHandle, {
        label: item.label,
        position: index + 1,
        count: count.value,
    });
    return item.note ? `${name}, ${item.note}` : name;
}

function lift(item: T, index: number): void {
    carry.value = {
        id: item.id,
        label: item.label,
        from: index,
        place: carryPlaceOf(props.items, index, idOf),
    };
    say(
        formatLabel(labels.value.sortableListPickedUp, {
            label: item.label,
            position: index + 1,
            count: count.value,
        }),
    );
}

function drop(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    // The order as the rows show it now, from the caller's current items.
    const order = shown.value.slice();
    carry.value = null;
    const at = order.findIndex((item) => item.id === current.id);
    if (at < 0) return;
    if (order.some((entry, index) => entry.id !== props.items[index]?.id)) {
        emit('reorder', order);
    }
    say(
        formatLabel(labels.value.sortableListDropped, {
            label: order[at]!.label,
            position: at + 1,
            count: order.length,
        }),
    );
    if (focus) refocus(current.id);
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const at = props.items.findIndex((item) => item.id === current.id);
    say(
        formatLabel(labels.value.sortableListCancelled, {
            label: current.label,
            position: (at >= 0 ? at : current.from) + 1,
            count: props.items.length,
        }),
    );
    if (focus) refocus(current.id);
}

function onHandleKeydown(event: KeyboardEvent, item: T, index: number): void {
    // A held Space, Enter or Escape acted on its first keydown; its repeats would toggle the carry.
    if (isHeldCarryKey(event)) {
        event.preventDefault();
        return;
    }
    const lifted = carry.value?.id === item.id;
    const action = reorderKeyAction(event.key, lifted);
    // Escape while carrying never reaches the handle: the guard below takes it in the window's
    // capture phase and stops it there.
    if (action === null || action === 'cancel') return;
    // A key held with a modifier is the browser's or the system's; Tab is the list's.
    if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) return;
    switch (action) {
        case 'lift':
            // A button would turn Enter into a click; the key already acted.
            event.preventDefault();
            if (carry.value !== null) cancel(false);
            lift(item, index);
            return;
        case 'move': {
            event.preventDefault();
            const current = carry.value!;
            const target = reorderTarget(index, event.key as ReorderKey, fixed.value);
            if (target !== index) {
                const next = moveItem(shown.value, index, target);
                carry.value = { ...current, place: carryPlaceOf(next, target, idOf) };
                refocus(item.id);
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
            // Dropped where it is; the browser's own Tab then moves on.
            drop(false);
            return;
    }
}

function onHandleKeyup(event: KeyboardEvent): void {
    // Space already acted on keydown; the click a button makes on its keyup is not another press.
    if (event.key === ' ') event.preventDefault();
}

/**
 * A press that is not a key (a pointer, or a screen reader's own activation) toggles too. A press
 * that lifts puts the focus on the handle, which a click does not do in every browser, so that the
 * arrows, Escape and the blur that cancels all reach it.
 */
function onHandleClick(event: MouseEvent, item: T, index: number): void {
    if (carry.value?.id === item.id) {
        drop(true);
        return;
    }
    if (carry.value !== null) cancel(false);
    lift(item, index);
    const handle = event.currentTarget;
    if (handle instanceof HTMLElement && document.activeElement !== handle) handle.focus();
}

/** The focus leaving a carried handle by anything but Tab (a press elsewhere) puts it back. */
function onHandleBlur(item: T): void {
    const current = carry.value;
    if (current?.id !== item.id) return;
    // Later than the refocus after a move, which happens in a microtask.
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== handleOf(current.id)) {
            cancel(false);
        }
    }, 0);
}

function stuck(index: number, key: ReorderKey): boolean {
    return reorderTarget(index, key, fixed.value) === index;
}

function moveBy(item: T, which: 'up' | 'down'): void {
    if (carry.value !== null) cancel(false);
    const index = props.items.findIndex((entry) => entry.id === item.id);
    const key: ReorderKey = which === 'up' ? 'ArrowUp' : 'ArrowDown';
    const target = reorderTarget(index, key, fixedOf(props.items));
    if (index < 0 || target === index) return;
    emit('reorder', moveItem(props.items, index, target));
    say(
        formatLabel(labels.value.sortableListMoved, {
            position: target + 1,
            count: props.items.length,
        }),
    );
    // The same button of the moved row, or its twin where that one has just become disabled.
    void nextTick(() => {
        const buttons = [
            ...(rowOf(item.id)?.querySelectorAll<HTMLButtonElement>(
                '[data-slot="sortable-list-move"] button',
            ) ?? []),
        ];
        const own = buttons[which === 'up' ? 0 : 1];
        const twin = buttons[which === 'up' ? 1 : 0];
        (own !== undefined && !own.disabled ? own : twin)?.focus();
    });
}

// While an item is carried, an Escape from anywhere inside the list, a row's own control
// included, ends the carry and is hidden from a dialog or a panel around it (core's
// `carryEscapeGuard`); the next Escape is theirs.
const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === handleOf(current.id));
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => guard.dispose());

function rowClass(item: T, index: number): string {
    const lifted = carry.value?.id === item.id;
    return cn(
        SORTABLE_ROW,
        SORTABLE_ROW_SURFACE[props.surface],
        props.surface === 'card' && index > 0 && !lifted ? SORTABLE_ROW_RULE : undefined,
        lifted ? SORTABLE_ROW_LIFTED : undefined,
    );
}
</script>

<template>
    <div ref="root" data-slot="sortable-list" :class="props.class">
        <ul :aria-label="props.label" :class="SORTABLE_LIST">
            <li
                v-for="(item, index) in shown"
                :key="item.id"
                data-slot="sortable-list-item"
                :data-item="item.id"
                :class="rowClass(item, index)"
            >
                <template v-if="item.fixed">
                    <span
                        data-slot="sortable-list-fixed"
                        aria-hidden="true"
                        :class="SORTABLE_FIXED"
                    >
                        <LockIcon :class="SORTABLE_FIXED_ICON" />
                    </span>
                    <span class="sr-only">{{
                        formatLabel(labels.sortableListFixed, { label: item.label })
                    }}</span>
                </template>
                <button
                    v-else
                    type="button"
                    data-slot="sortable-list-handle"
                    :aria-label="handleName(item, index)"
                    :aria-describedby="`${uid}-instructions`"
                    :aria-pressed="carry?.id === item.id ? 'true' : 'false'"
                    :class="SORTABLE_HANDLE"
                    @keydown="onHandleKeydown($event, item, index)"
                    @keyup="onHandleKeyup"
                    @click="onHandleClick($event, item, index)"
                    @blur="onHandleBlur(item)"
                >
                    <GripVerticalIcon />
                </button>
                <div :class="SORTABLE_CONTENT">
                    <slot name="item" :item="item" :index="index" :lifted="carry?.id === item.id">{{
                        item.label
                    }}</slot>
                </div>
                <span
                    v-if="props.moveButtons && !item.fixed"
                    data-slot="sortable-list-move"
                    :class="SORTABLE_MOVE"
                >
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="formatLabel(labels.sortableListMoveUp, { label: item.label })"
                        :disabled="stuck(index, 'ArrowUp')"
                        @click="moveBy(item, 'up')"
                    >
                        <ChevronUpIcon />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="
                            formatLabel(labels.sortableListMoveDown, { label: item.label })
                        "
                        :disabled="stuck(index, 'ArrowDown')"
                        @click="moveBy(item, 'down')"
                    >
                        <ChevronDownIcon />
                    </Button>
                </span>
            </li>
        </ul>
        <span :id="`${uid}-instructions`" class="sr-only">{{
            labels.sortableListInstructions
        }}</span>
        <div v-if="carry !== null" data-slot="sortable-list-hint" :class="SORTABLE_HINT">
            <span :class="SORTABLE_HINT_GROUP">
                <Keycap :keys="['↑']" />
                <Keycap :keys="['↓']" />
                {{ labels.sortableListHintMove }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="SORTABLE_HINT_GROUP">
                <Keycap :keys="[labels.sortableListKeySpace]" />
                {{ labels.sortableListHintDrop }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="SORTABLE_HINT_GROUP">
                <Keycap :keys="['Esc']" />
                {{ labels.sortableListHintCancel }}
            </span>
        </div>
        <span
            data-slot="sortable-list-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement }}</span
        >
    </div>
</template>
