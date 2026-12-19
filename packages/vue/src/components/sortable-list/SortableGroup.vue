<script setup lang="ts" generic="T extends SortableItem">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    SORTABLE_LIST_LABELS,
    carryEscapeGuard,
    carryPlaceOf,
    carryPlaceOfTarget,
    formatLabel,
    groupTarget,
    isHeldCarryKey,
    moveItem,
    placeCarried,
    reorderKeyAction,
    reorderTarget,
    type CarryPlace,
    type ReorderKey,
    type SortableGroupKey,
    type SortableGroupList,
    type SortableGroupPlace,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, provide, ref, shallowRef, useId, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Keycap } from '../keycap';
import {
    SORTABLE_GROUP_KEY,
    type SortableGroupContext,
    type SortableGroupEntry,
} from './sortableGroup';
import type { SortableItem, SortableMove, SortableMoveAnswer } from './sortableItem';
import { SORTABLE_HINT, SORTABLE_HINT_GROUP } from './sortableListClasses';

/**
 * Connects sortable lists, so that an item moves from one to another by the keys and by a
 * pointer. A `SortableList` inside it joins it with a `listId`; one without a `listId`, such as
 * the outer list of a list of lists, stays out of it, and its rows' nested lists may join. Item
 * ids are unique across the group: an item is found by its id in whichever list holds it.
 *
 * A grouped list emits no `reorder`: every drop that changes a place, in its own list or another,
 * and every press on a move button asks `onMove` (written `@move`), which moves the item in the
 * caller's data or answers with a reason that refuses it. A refused item goes back, the focus
 * stays on its handle, the reason is announced assertively and drawn under the list that refused
 * it for 6 seconds or until the next lift. A drop where the item started asks nothing. While an
 * answer is pending the item stays where it was dropped and no carry starts. `accepts` refuses a
 * list in advance: the keys pass it by and a pointer over it lands nowhere new.
 *
 * On a handle, ArrowUp and ArrowDown move one place and cross into the next list at a list's end,
 * ArrowLeft and ArrowRight go to the nearest place of the previous or next list in the reading
 * direction, and Home and End stay within the list; every step is said with the list's name, in
 * one polite live region of the group's. The group's hint bar is drawn under its content while
 * the keys carry, so lay the lists out in an element of your own inside the group.
 */
const props = withDefaults(
    defineProps<
        {
            /** Names the group, a `group` around its lists; each list keeps its own name. */
            label: string;
            /** Asked on every drop that changes a place; a string refuses it with that reason. */
            onMove?: (move: SortableMove<T>) => SortableMoveAnswer;
            /** Whether an item may land in a list; asked before a carry offers that list. */
            accepts?: (item: T, to: string) => boolean;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { onMove: undefined, accepts: undefined, class: undefined },
);

defineSlots<{
    /** The lists, laid out in an element of your own. */
    default?(): unknown;
}>();

const labels = useFamilyLabels(SORTABLE_LIST_LABELS);
const uid = useId();
const root = ref<HTMLElement | null>(null);
const idOf = (item: SortableItem) => item.id;

const entries = shallowRef<readonly SortableGroupEntry[]>([]);

/** The lists in document order, read each time, never in the order they joined. */
function ordered(): SortableGroupEntry[] {
    return entries.value.slice().sort((a, b) => {
        const one = a.list();
        const two = b.list();
        if (one === null || two === null || one === two) return 0;
        return one.compareDocumentPosition(two) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
}
const entryOf = (list: string) => entries.value.find((entry) => entry.id === list);

/**
 * The item carried, where it was lifted (`home`, its list and index among that list's items
 * without it) and where it is shown now (`at`, a list and a place told by its neighbours).
 */
interface GroupCarry {
    id: string;
    label: string;
    home: { list: string; index: number };
    at: { list: string; place: CarryPlace };
    by: 'key' | 'pointer';
}
const carry = shallowRef<GroupCarry | null>(null);
/** A drop waiting for `onMove`'s answer: the item is shown where it was dropped. */
const pending = shallowRef<GroupCarry | null>(null);

/** The item as the caller has it now, in whichever list holds it. */
function findItem(id: string): { list: string; item: SortableItem; index: number } | null {
    for (const entry of entries.value) {
        const items = entry.items();
        const index = items.findIndex((item) => item.id === id);
        if (index >= 0) return { list: entry.id, item: items[index]!, index };
    }
    return null;
}

const shownItems = (current: GroupCarry, list: string, items: readonly SortableItem[]) => {
    const found = findItem(current.id);
    if (found === null) return items;
    const others = items.filter((item) => item.id !== current.id);
    return current.at.list === list
        ? placeCarried(others, found.item, current.at.place, idOf)
        : others;
};

function shownFor(list: string, items: readonly SortableItem[]): readonly SortableItem[] {
    const current = carry.value ?? pending.value;
    if (current === null || current.by === 'pointer') return items;
    return shownItems(current, list, items);
}

/** The carried item's index among the items of the list it is shown in, the carried one left out. */
function atIndex(current: GroupCarry): number {
    const entry = entryOf(current.at.list);
    if (entry === undefined) return 0;
    const shown = shownItems(current, current.at.list, entry.items());
    const at = shown.findIndex((item) => item.id === current.id);
    return at < 0 ? 0 : at;
}

/** Where the carried item was lifted, among its home list's items as they are now. */
function homeOf(current: GroupCarry): SortableGroupPlace {
    const entry = entryOf(current.home.list);
    const at = entry?.items().findIndex((item) => item.id === current.id) ?? -1;
    return { list: current.home.list, index: at >= 0 ? at : current.home.index };
}

/** The lists as the carry reads them, with `accepts` asked once per list. */
function groupLists(current: GroupCarry): SortableGroupList[] {
    const found = findItem(current.id);
    return ordered().map((entry) => ({
        id: entry.id,
        fixed: entry
            .items()
            .filter((item) => item.id !== current.id)
            .map((item) => item.fixed === true),
        accepts:
            entry.id === current.home.list ||
            found === null ||
            (props.accepts?.(found.item as T, entry.id) ?? true),
    }));
}

/** A place among a list's items without the carried one, told by its neighbours. */
function placeIn(current: GroupCarry, list: string, index: number): CarryPlace {
    const others = (entryOf(list)?.items() ?? []).filter((item) => item.id !== current.id);
    return carryPlaceOfTarget(others, { index, before: others[index]?.id ?? null }, idOf);
}

/** A list's name and how many rows it shows with the carried item in it. */
function countIn(current: GroupCarry, list: string): number {
    const entry = entryOf(list);
    return entry === undefined ? 0 : shownItems(current, list, entry.items()).length;
}
const labelOf = (list: string) => entryOf(list)?.label() ?? list;

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
const alertText = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
function sayAlert(text: string): void {
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

/** The refusal line under the list that refused, for 6 seconds or until the next lift. */
const refusal = ref<{ list: string; text: string } | null>(null);
let refusalTimer: ReturnType<typeof setTimeout> | undefined;
function clearRefusal(): void {
    clearTimeout(refusalTimer);
    refusal.value = null;
}

// Only a grouped list's own rows and handles, in whichever list holds the item.
function rowOf(id: string): HTMLElement | null {
    for (const entry of entries.value) {
        const row = [
            ...(entry
                .list()
                ?.querySelectorAll<HTMLElement>(':scope > [data-slot="sortable-list-item"]') ?? []),
        ].find((each) => each.dataset.item === id);
        if (row !== undefined) return row;
    }
    return null;
}
const handleOf = (id: string) =>
    rowOf(id)?.querySelector<HTMLElement>(':scope > [data-slot="sortable-list-handle"]') ?? null;

/** Puts the focus back on a handle after the rows have moved, in whichever list now shows it. */
function refocus(id: string, scroll = false): void {
    void nextTick(() => {
        const handle = handleOf(id);
        if (handle !== null && document.activeElement !== handle) handle.focus();
        if (scroll) rowOf(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
}

function lift(list: string, item: SortableItem, index: number, by: GroupCarry['by']): void {
    clearRefusal();
    const items = entryOf(list)?.items() ?? [];
    const home = items.findIndex((entry) => entry.id === item.id);
    const from = home >= 0 ? home : index;
    carry.value = {
        id: item.id,
        label: item.label,
        home: { list, index: from },
        at: { list, place: carryPlaceOf(items, from, idOf) },
        by,
    };
    say(
        formatLabel(labels.value.sortableListPickedUpIn, {
            label: item.label,
            list: labelOf(list),
            position: from + 1,
            count: items.length,
        }),
    );
}

/** The cancelled line, naming the list the caller's data has the item in. */
function cancelledLine(current: GroupCarry): string {
    const found = findItem(current.id);
    const list = found?.list ?? current.home.list;
    return formatLabel(labels.value.sortableListCancelledIn, {
        label: current.label,
        list: labelOf(list),
        position: (found?.index ?? current.home.index) + 1,
        count: entryOf(list)?.items().length ?? 0,
    });
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    say(cancelledLine(current));
    if (focus) refocus(current.id);
}

/**
 * Asks the caller to make `move`, showing `shown` (the item where it was dropped) until the
 * answer. A string is a refusal, drawn under the list that refused and said assertively; a
 * rejection puts the item back as a cancel; anything else is the drop, said by `done`.
 */
async function ask(
    move: SortableMove<T>,
    shown: GroupCarry,
    done: string,
    focus: () => void,
): Promise<void> {
    pending.value = shown;
    let answer: string | void;
    try {
        answer = await props.onMove?.(move);
    } catch {
        pending.value = null;
        say(cancelledLine(shown));
        focus();
        return;
    }
    pending.value = null;
    if (typeof answer === 'string') {
        refusal.value = {
            list: move.to,
            text: formatLabel(labels.value.sortableListRefusedLine, {
                label: shown.label,
                reason: answer,
            }),
        };
        clearTimeout(refusalTimer);
        refusalTimer = setTimeout(() => (refusal.value = null), 6000);
        sayAlert(
            formatLabel(labels.value.sortableListRefused, { label: shown.label, reason: answer }),
        );
    } else {
        say(done);
    }
    focus();
}

async function drop(focus: boolean): Promise<void> {
    const current = carry.value;
    if (current === null) return;
    const found = findItem(current.id);
    if (found === null) return;
    const index = atIndex(current);
    const list = current.at.list;
    carry.value = null;
    const done = formatLabel(labels.value.sortableListDroppedIn, {
        label: current.label,
        list: labelOf(list),
        position: index + 1,
        count: countIn(current, list),
    });
    const home = homeOf(current);
    const refocusIt = () => {
        if (focus) refocus(current.id);
    };
    if (list === home.list && index === home.index) {
        say(done);
        refocusIt();
        return;
    }
    await ask(
        { item: found.item as T, from: found.list, to: list, toIndex: index },
        { ...current, by: 'key' },
        done,
        refocusIt,
    );
}

/** ArrowLeft and ArrowRight follow the reading direction of the group's root. */
function readingDirection(): 'ltr' | 'rtl' {
    const element = root.value;
    if (element === null) return 'ltr';
    const direction =
        getComputedStyle(element).direction ||
        element.closest('[dir]')?.getAttribute('dir') ||
        'ltr';
    return direction === 'rtl' ? 'rtl' : 'ltr';
}

const GROUP_KEYS = new Set<string>([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
]);

function keydown(event: KeyboardEvent, list: string, item: SortableItem, index: number): void {
    // While an answer is pending, or a pointer drags, the keys move nothing.
    if (pending.value !== null || carry.value?.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    if (isHeldCarryKey(event)) {
        event.preventDefault();
        return;
    }
    const lifted = carry.value?.id === item.id;
    // ArrowLeft and ArrowRight are the group's only while it carries.
    const action =
        lifted && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
            ? 'move'
            : reorderKeyAction(event.key, lifted);
    if (action === null || action === 'cancel') return;
    if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) return;
    switch (action) {
        case 'lift':
            event.preventDefault();
            if (carry.value !== null) cancel(false);
            lift(list, item, index, 'key');
            return;
        case 'move': {
            if (!GROUP_KEYS.has(event.key)) return;
            event.preventDefault();
            const current = carry.value!;
            const from = { list: current.at.list, index: atIndex(current) };
            const to = groupTarget(
                groupLists(current),
                from,
                event.key as SortableGroupKey,
                homeOf(current),
                readingDirection(),
            );
            const crossed = to.list !== from.list;
            if (crossed || to.index !== from.index) {
                carry.value = {
                    ...current,
                    at: { list: to.list, place: placeIn(current, to.list, to.index) },
                };
                refocus(current.id, crossed);
            }
            const now = carry.value!;
            say(
                formatLabel(labels.value.sortableListMovedIn, {
                    list: labelOf(to.list),
                    position: to.index + 1,
                    count: countIn(now, to.list),
                }),
            );
            return;
        }
        case 'drop':
            event.preventDefault();
            void drop(true);
            return;
        case 'tab-drop':
            void drop(false);
            return;
    }
}

function click(event: MouseEvent, list: string, item: SortableItem, index: number): void {
    if (pending.value !== null || carry.value?.by === 'pointer') return;
    if (carry.value?.id === item.id) {
        void drop(true);
        return;
    }
    if (carry.value !== null) cancel(false);
    lift(list, item, index, 'key');
    const handle = event.currentTarget;
    if (handle instanceof HTMLElement && document.activeElement !== handle) handle.focus();
}

function blur(id: string): void {
    const current = carry.value;
    if (current?.id !== id) return;
    // Later than the refocus after a move, even one into another list.
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== handleOf(current.id)) {
            cancel(false);
        }
    }, 0);
}

function moveBy(list: string, item: SortableItem, which: 'up' | 'down'): void {
    if (pending.value !== null) return;
    if (carry.value !== null) cancel(false);
    const items = entryOf(list)?.items() ?? [];
    const index = items.findIndex((entry) => entry.id === item.id);
    const key: ReorderKey = which === 'up' ? 'ArrowUp' : 'ArrowDown';
    const target = reorderTarget(
        index,
        key,
        items.map((entry) => entry.fixed === true),
    );
    if (index < 0 || target === index) return;
    const moved = moveItem(items, index, target);
    const shown: GroupCarry = {
        id: item.id,
        label: item.label,
        home: { list, index },
        at: { list, place: carryPlaceOf(moved, target, idOf) },
        by: 'key',
    };
    const done = formatLabel(labels.value.sortableListMovedIn, {
        list: labelOf(list),
        position: target + 1,
        count: items.length,
    });
    void ask({ item: item as T, from: list, to: list, toIndex: target }, shown, done, () => {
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
    });
}

// The carried item leaving every list ends the carry, and says so.
const gone = computed(() => carry.value !== null && findItem(carry.value.id) === null);
watch(gone, (isGone) => {
    const current = carry.value;
    if (!isGone || current === null) return;
    carry.value = null;
    say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
    const place = current.at.place;
    const list = current.at.list;
    void nextTick(() => {
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const near = [place.before, place.after]
            .map((id) => (id === null ? null : handleOf(id)))
            .find((found) => found !== null);
        (
            near ??
            entryOf(list)
                ?.list()
                ?.querySelector<HTMLElement>(':scope > li > [data-slot="sortable-list-handle"]')
        )?.focus();
    });
});

// While the keys carry, an Escape from anywhere inside the group, a row's own control included,
// ends the carry and is hidden from a dialog or a panel around it (core's `carryEscapeGuard`).
const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === handleOf(current.id));
    },
);
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(refusalTimer);
});

const context: SortableGroupContext = {
    register(entry) {
        entries.value = [...entries.value, entry];
        return () => {
            entries.value = entries.value.filter((each) => each !== entry);
        };
    },
    shownFor,
    carriedId: () => carry.value?.id ?? null,
    liftedIn: (list, id) =>
        carry.value?.by === 'key' && carry.value.id === id && carry.value.at.list === list,
    ghostIn: () => false,
    targeted: (list) => carry.value?.by === 'key' && carry.value.at.list === list,
    dropLineFor: () => null,
    slotFor: () => false,
    refusalFor: (list) => (refusal.value?.list === list ? refusal.value.text : null),
    pointerDragging: () => false,
    // Vue watches the items itself (`gone` above).
    itemsChanged: () => undefined,
    keydown,
    click,
    blur,
    press: () => undefined,
    moveBy,
    instructionsId: `${uid}-instructions`,
};
provide(SORTABLE_GROUP_KEY, context);
</script>

<template>
    <div
        ref="root"
        role="group"
        :aria-label="props.label"
        data-slot="sortable-group"
        :class="props.class"
    >
        <slot />
        <span :id="`${uid}-instructions`" class="sr-only"
            >{{ labels.sortableListInstructions }} {{ labels.sortableListGroupInstructions }}</span
        >
        <span
            data-slot="sortable-group-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement }}</span
        >
        <span data-slot="sortable-group-alert" role="alert" aria-atomic="true" class="sr-only">{{
            alertText
        }}</span>
        <div v-if="carry?.by === 'key'" data-slot="sortable-group-hint" :class="SORTABLE_HINT">
            <span :class="SORTABLE_HINT_GROUP">
                <Keycap :keys="['↑']" />
                <Keycap :keys="['↓']" />
                {{ labels.sortableListHintMove }}
            </span>
            <span aria-hidden="true">·</span>
            <span :class="SORTABLE_HINT_GROUP">
                <Keycap :keys="['←']" />
                <Keycap :keys="['→']" />
                {{ labels.sortableListHintList }}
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
    </div>
</template>
