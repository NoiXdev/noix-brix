<script setup lang="ts" generic="T extends SortableItem">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    SORTABLE_LIST_LABELS,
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
    type DragTarget,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePointerDrag } from '../../lib/pointerDrag';
import { Button } from '../button';
import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon, LockIcon } from '../icon';
import { Keycap } from '../keycap';
import type { SortableItem } from './sortableItem';
import {
    SORTABLE_CONTENT,
    SORTABLE_COPY,
    SORTABLE_DROP,
    SORTABLE_DROP_EDGE,
    SORTABLE_FIXED,
    SORTABLE_FIXED_ICON,
    SORTABLE_HANDLE,
    SORTABLE_HINT,
    SORTABLE_HINT_GROUP,
    SORTABLE_LIST,
    SORTABLE_EMPTY,
    SORTABLE_LIST_DRAGGING,
    SORTABLE_LIST_TARGET,
    SORTABLE_MOVE,
    SORTABLE_NESTED,
    SORTABLE_ROW,
    SORTABLE_ROW_GHOST,
    SORTABLE_ROW_LIFTED,
    SORTABLE_ROW_NESTS,
    SORTABLE_ROW_RULE,
    SORTABLE_ROW_SURFACE,
    SORTABLE_REFUSAL,
    SORTABLE_SLOT,
} from './sortableListClasses';
import { useSortableGroup } from './sortableGroup';

/**
 * A list a person puts in order, by a pointer or by keyboard on each row's handle and, with
 * `moveButtons`, by a pair of buttons at the row's end. The order is the caller's: `items` in, the new order out as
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
 * contract's words.
 *
 * A pointer drags a row by its handle (core's `createPointerDrag`, ADR 0028): a mouse or a pen
 * after 4px of travel, a finger after a 250 ms press held still, so the list still scrolls under a
 * finger. The row stays where it was as a ghost at 40%, a copy drawn as the lifted row follows the
 * pointer, and a 2px drop line marks where it lands; the drop lands there, nothing passes a fixed
 * item, and the nearest scroller scrolls near its edge. The copy is a picture of the row, built
 * once when the drag begins without its ids and names: the `item` slot is not rendered a second
 * time, and nothing in it loads or runs (core's `dragCopyOf` lists what it leaves out). The drag is
 * the same carry as the keyboard's: it is said in the same words, drops in the same `reorder`, and
 * puts the focus on the handle the same way; a place is said once the pointer has rested on it for
 * 300 ms, the pick-up, the drop and a cancel at once. Escape, a release out of reach and the drag
 * being cut off (the pointer cancelled, the window left) put the item back; Escape is consumed, so
 * a surrounding dialog or popover panel stays open and the next Escape is theirs. A press on the
 * handle that does not move is a press, as it was; the click a drop's release fires is swallowed.
 *
 * A carry belongs to the carried item's id, not to the array: a parent may re-render, hand over a
 * new array or change its own in place, and the carry goes on over the items as they are now. It
 * ends, announced as removed, only when that id leaves `items`, and a focus that went with it goes
 * to the row that took its place, else the one above. A held Space or Enter acts once. The dropped
 * line is said on the drop, before the caller applies the order.
 *
 * A row can hold a list of its own under its line, through the `list` slot: put a `SortableList`
 * there for a list of lists, two levels deep. Each list reads only its own rows and handles, so a
 * key, a press or a drag in the nested list never moves the outer one, and the copy a pointer
 * drags of such a row is its line only.
 *
 * With a `listId` inside a `SortableGroup`, the list joins the group and an item moves between its
 * lists: the group carries it, asks `onMove` for every drop and draws the announcements and the
 * hint, and the list emits no `reorder`. Item ids are unique across the group. Without a
 * `listId`, or with no group around it, nothing changes.
 */
const props = withDefaults(
    defineProps<
        {
            /** The items in their current order. The caller owns it and takes the new one from `reorder`. */
            items: readonly T[];
            /** Names the list for a screen reader. */
            label: string;
            /** The ground the list sits on: rows are divided by a rule on a `card`, not in a `popover`. */
            surface?: 'card' | 'popover';
            /** Draws a move-up and a move-down button at the end of every free row. */
            moveButtons?: boolean;
            /** Joins the nearest `SortableGroup`; without one, nothing changes. */
            listId?: string;
            /** What an empty list in a group says; the label contract's line when not given. */
            emptyText?: string;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        surface: 'card',
        moveButtons: false,
        listId: undefined,
        emptyText: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The new order, after a drop that changed it or a press on a move button. */
    (e: 'reorder', items: T[]): void;
}>();

const slots = defineSlots<{
    /** A row's content, after the handle; the item's label when not given. */
    item?(props: { item: T; index: number; lifted: boolean }): unknown;
    /** A nested list under the row's line; put a `SortableList` here. */
    list?(props: { item: T; index: number; lifted: boolean }): unknown;
}>();

const labels = useFamilyLabels(SORTABLE_LIST_LABELS);
const uid = useId();
const root = ref<HTMLElement | null>(null);

/** The group the list joins with its `listId`; without both, the list is on its own. */
const group = useSortableGroup();
const groupId = computed(() => (group === null ? undefined : props.listId));

/**
 * The item being carried, its label and where it started, and where it is now, told by its
 * neighbours (core's `CarryPlace`). The rows are worked out from `items` as
 * they are now, so a parent that hands over a new array, or changes its own in place, keeps the
 * carry, and a drop never brings back an item the caller removed meanwhile.
 */
const carry = shallowRef<{
    id: string;
    label: string;
    from: number;
    place: CarryPlace;
    /** Where it was picked up, told by its neighbours: where a pointer drag's ghost stays. */
    home: CarryPlace;
    /** By the keys (the rows show the preview order) or by a pointer (they stay, a line shows). */
    by: 'key' | 'pointer';
} | null>(null);
const list = ref<HTMLElement | null>(null);
const idOf = (item: T) => item.id;
const carried = computed(() => {
    const current = carry.value;
    if (current === null) return null;
    return props.items.find((item) => item.id === current.id) ?? null;
});
/** The order the carry would drop, from the caller's current items. */
const placed = computed<readonly T[]>(() => {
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
/** The rows: the keyboard's preview order, or, while a pointer drags, the items where they are. */
const shown = computed<readonly T[]>(() => {
    const id = groupId.value;
    if (group !== null && id !== undefined) return group.shownFor(id, props.items) as readonly T[];
    return carry.value?.by === 'pointer' ? props.items : placed.value;
});

// A grouped list tells its group who it is; the group reads the rest live.
watch(
    groupId,
    (id, _previous, onCleanup) => {
        if (group === null || id === undefined) return;
        onCleanup(
            group.register({
                id,
                label: () => props.label,
                items: () => props.items,
                list: () => list.value,
                surface: () => props.surface,
            }),
        );
    },
    { immediate: true },
);

const count = computed(() => shown.value.length);
const fixedOf = (items: readonly T[]) => items.map((item) => item.fixed === true);
const fixed = computed(() => fixedOf(shown.value));

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
/** Writes a line to the live region; the same line twice is still a change, so it is read again. */
function say(text: string): void {
    stopRest();
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

/** How long the pointer rests on one target before a pointer drag says it. */
const POINTER_REST_MS = 300;
let restTimer: ReturnType<typeof setTimeout> | undefined;
/** Says a pointer drag's target once the pointer has rested on it, not on every row it crosses. */
function sayAtRest(text: string): void {
    stopRest();
    restTimer = setTimeout(() => say(text), POINTER_REST_MS);
}
function stopRest(): void {
    clearTimeout(restTimer);
    restTimer = undefined;
}

// The carried item leaving the caller's items ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        if (current.by === 'pointer') drag.cancel();
        say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
        // Its row is where the rows show it: the preview place, or a pointer drag's ghost.
        focusAfterRemoval(current.by === 'pointer' ? current.home : current.place);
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
            near ??
            list.value?.querySelector<HTMLElement>(
                ':scope > li > [data-slot="sortable-list-handle"]',
            )
        )?.focus();
    });
}

// Only this list's own rows and handles: a nested list's are its own.
const rowOf = (id: string) =>
    [
        ...(list.value?.querySelectorAll<HTMLElement>(
            ':scope > [data-slot="sortable-list-item"]',
        ) ?? []),
    ].find((row) => row.dataset.item === id);
const handleOf = (id: string) =>
    rowOf(id)?.querySelector<HTMLElement>(':scope > [data-slot="sortable-list-handle"]') ?? null;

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

function lift(item: T, index: number, by: 'key' | 'pointer' = 'key'): void {
    carry.value = {
        id: item.id,
        label: item.label,
        from: index,
        place: carryPlaceOf(props.items, index, idOf),
        home: carryPlaceOf(props.items, index, idOf),
        by,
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
    // The order the carry drops, from the caller's current items.
    const order = placed.value.slice();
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
    // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
    if (current.by === 'pointer') drag.cancel();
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
    if (carry.value?.by === 'pointer') return;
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
                ':scope > [data-slot="sortable-list-move"] button',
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
// A pointer drag's Escape is the engine's, taken in the same phase and stopped the same way.
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    stopRest();
});

/** Whether two targets name the same place. */
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;

/** A pointer drag has begun: it picks the item up, as Space does, and the handle takes the focus. */
function pickUpByPointer(id: string): void {
    const index = props.items.findIndex((item) => item.id === id);
    const item = props.items[index];
    if (item === undefined) return;
    if (carry.value !== null) cancel(false);
    lift(item, index, 'pointer');
    const handle = handleOf(id);
    if (handle !== null && document.activeElement !== handle) handle.focus();
}

/** The carried item's place follows the drop line, said as the keys say a move. */
function followPointer(id: string, target: DragTarget): void {
    const current = carry.value;
    if (current?.by !== 'pointer' || current.id !== id) return;
    const others = props.items.filter((item) => item.id !== id);
    carry.value = { ...current, place: carryPlaceOfTarget(others, target, idOf) };
    sayAtRest(
        formatLabel(labels.value.sortableListMoved, {
            position: target.index + 1,
            count: props.items.length,
        }),
    );
}

const drag = usePointerDrag(root, {
    containers: () => {
        const element = list.value;
        if (element === null) return [];
        const rows = shown.value.flatMap((item) => {
            const row = rowOf(item.id);
            return row === undefined ? [] : [{ id: item.id, element: row }];
        });
        return [{ id: 'list', element, items: rows }];
    },
    // Nothing passes a fixed item: the line stays within the dragged item's free run.
    constrain: (target, id) => {
        const fixedNow = fixedOf(props.items);
        const from = props.items.findIndex((item) => item.id === id);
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
            // The first move may already be past a neighbour.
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
        if (current?.by !== 'pointer' || current.id !== id) return;
        const others = props.items.filter((item) => item.id !== id);
        carry.value = { ...current, place: carryPlaceOfTarget(others, to, idOf) };
        drop(true);
    },
    onCancel: ({ id, reason }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || current.id !== id) return;
        // The Escape is stopped; its repeats are too, as for a carry the keys ended.
        if (reason === 'escape') guard.holdEscape();
        cancel(true);
    },
});

// A parent that changes the items under a drag moves rows: the engine measures them again.
watch(
    () => props.items,
    () => {
        if (drag.state.value.phase === 'dragging') void nextTick(() => drag.remeasure());
    },
);

const pointerDragging = computed(
    () => carry.value?.by === 'pointer' && drag.state.value.phase === 'dragging',
);

/**
 * Where the drop line is drawn: under the item it lands after, as the mockup draws it, or over
 * the item it lands before when it lands first.
 */
const dropLine = computed<{ id: string; edge: 'before' | 'after' } | null>(() => {
    const target = drag.state.value.target;
    const current = carry.value;
    if (!pointerDragging.value || target === null || current === null) return null;
    const place = carryPlaceOfTarget(
        props.items.filter((item) => item.id !== current.id),
        target,
        idOf,
    );
    if (place.after !== null) return { id: place.after, edge: 'after' };
    return place.before === null ? null : { id: place.before, edge: 'before' };
});

/** The copy under the pointer: the row's rect at the press, moved by the pointer's travel. */
const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = list.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left + translate.x}px`,
        top: `${origin.top - box.top + translate.y}px`,
        width: `${origin.width}px`,
        // A row that holds a list is copied as its line only, which sizes itself.
        ...(slots.list === undefined ? { height: `${origin.height}px` } : {}),
    };
});

/**
 * The copy's content: a picture of the dragged row's, built once when the copy appears (core's
 * `dragCopyOf`), never the `item` slot rendered a second time.
 */
const copyHost = ref<HTMLElement | null>(null);
watch(
    copyHost,
    (host) => {
        const id = carry.value?.id;
        const source = id === undefined ? undefined : rowOf(id)?.querySelector(':scope > div');
        if (host !== null && source != null) host.replaceChildren(...dragCopyOf(source).childNodes);
    },
    { flush: 'post' },
);

/** Whether the item is carried now, by this list or by its group. */
function isCarried(item: T): boolean {
    return group !== null && groupId.value !== undefined
        ? group.carriedId() === item.id
        : carry.value?.id === item.id;
}

/** Whether the carry is over this grouped list: the bar on its start edge. */
const targeted = computed(() => {
    const id = groupId.value;
    return group !== null && id !== undefined && group.targeted(id);
});

/** The drop line, the list's own or, in a group, the one the group's drag puts here. */
const line = computed(() => {
    const id = groupId.value;
    return group !== null && id !== undefined ? group.dropLineFor(id, props.items) : dropLine.value;
});

// A grouped handle routes to the group, a list on its own to its own carry.
function onKeydown(event: KeyboardEvent, item: T, index: number): void {
    const id = groupId.value;
    if (group !== null && id !== undefined) group.keydown(event, id, item, index);
    else onHandleKeydown(event, item, index);
}
function onClick(event: MouseEvent, item: T, index: number): void {
    const id = groupId.value;
    if (group !== null && id !== undefined) group.click(event, id, item, index);
    else onHandleClick(event, item, index);
}
function onBlur(item: T): void {
    if (group !== null && groupId.value !== undefined) group.blur(item.id);
    else onHandleBlur(item);
}
function onPointerdown(event: PointerEvent, item: T): void {
    const id = groupId.value;
    if (group !== null && id !== undefined) group.press(event, id, item.id);
    else drag.press(event, item.id);
}
function onMoveBy(item: T, which: 'up' | 'down'): void {
    const id = groupId.value;
    if (group !== null && id !== undefined) group.moveBy(id, item, which);
    else moveBy(item, which);
}

function rowClass(item: T, index: number): string {
    const id = groupId.value;
    const inGroup = group !== null && id !== undefined;
    const carried = isCarried(item);
    const lifted = inGroup ? group.liftedIn(id, item.id) : carried && carry.value?.by === 'key';
    const ghost = inGroup ? group.ghostIn(id, item.id) : carried && !lifted;
    return cn(
        SORTABLE_ROW,
        SORTABLE_ROW_SURFACE[props.surface],
        props.surface === 'card' && index > 0 && !lifted ? SORTABLE_ROW_RULE : undefined,
        lifted ? SORTABLE_ROW_LIFTED : undefined,
        ghost ? SORTABLE_ROW_GHOST : undefined,
        slots.list === undefined ? undefined : SORTABLE_ROW_NESTS,
    );
}
</script>

<template>
    <div ref="root" data-slot="sortable-list" :class="props.class">
        <ul
            ref="list"
            :aria-label="props.label"
            :class="
                cn(
                    SORTABLE_LIST,
                    pointerDragging || targeted ? SORTABLE_LIST_DRAGGING : undefined,
                    targeted ? SORTABLE_LIST_TARGET : undefined,
                )
            "
        >
            <!-- First, so that a drop line, later in tree order, paints over it in the same layer. -->
            <li
                v-if="copyStyle !== null && carried !== null"
                data-slot="sortable-list-copy"
                aria-hidden="true"
                inert
                :class="
                    cn(
                        SORTABLE_ROW,
                        SORTABLE_ROW_SURFACE[props.surface],
                        SORTABLE_ROW_LIFTED,
                        SORTABLE_COPY,
                    )
                "
                :style="copyStyle"
            >
                <span :class="SORTABLE_FIXED"><GripVerticalIcon /></span>
                <div ref="copyHost" :class="SORTABLE_CONTENT" />
            </li>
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
                    :aria-describedby="
                        group !== null && groupId !== undefined
                            ? group.instructionsId
                            : `${uid}-instructions`
                    "
                    :aria-pressed="isCarried(item) ? 'true' : 'false'"
                    :class="SORTABLE_HANDLE"
                    @keydown="onKeydown($event, item, index)"
                    @keyup="onHandleKeyup"
                    @click="onClick($event, item, index)"
                    @blur="onBlur(item)"
                    @pointerdown="onPointerdown($event, item)"
                >
                    <GripVerticalIcon />
                </button>
                <div :class="SORTABLE_CONTENT">
                    <slot name="item" :item="item" :index="index" :lifted="isCarried(item)">{{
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
                        @click="onMoveBy(item, 'up')"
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
                        @click="onMoveBy(item, 'down')"
                    >
                        <ChevronDownIcon />
                    </Button>
                </span>
                <div v-if="slots.list" data-slot="sortable-list-nested" :class="SORTABLE_NESTED">
                    <slot name="list" :item="item" :index="index" :lifted="isCarried(item)" />
                </div>
                <span
                    v-if="line !== null && line.id === item.id"
                    data-slot="sortable-list-drop"
                    aria-hidden="true"
                    :class="cn(SORTABLE_DROP, SORTABLE_DROP_EDGE[line.edge])"
                />
            </li>
            <template v-if="groupId !== undefined && shown.length === 0">
                <li
                    v-if="group?.slotFor(groupId)"
                    data-slot="sortable-list-slot"
                    aria-hidden="true"
                    :class="SORTABLE_SLOT"
                />
                <li v-else data-slot="sortable-list-empty" :class="SORTABLE_EMPTY">
                    {{ props.emptyText ?? labels.sortableListEmpty }}
                </li>
            </template>
        </ul>
        <div
            v-if="groupId !== undefined && group?.refusalFor(groupId)"
            data-slot="sortable-list-refusal"
            :class="SORTABLE_REFUSAL"
        >
            {{ group.refusalFor(groupId) }}
        </div>
        <!-- A grouped list's instructions, hint and live regions are its group's. -->
        <template v-if="groupId === undefined">
            <span :id="`${uid}-instructions`" class="sr-only">{{
                labels.sortableListInstructions
            }}</span>
            <div v-if="carry?.by === 'key'" data-slot="sortable-list-hint" :class="SORTABLE_HINT">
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
        </template>
    </div>
</template>
