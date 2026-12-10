<script setup lang="ts" generic="C extends BoardCard">
import {
    boardTarget,
    carryEscapeGuard,
    carryPlaceOf,
    formatLabel,
    isHeldCarryKey,
    placeCarried,
    type BoardKey,
    type CarryPlace,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { useUiLabels } from '../../labels';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
import { GripVerticalIcon } from '../icon';
import {
    BOARD,
    BOARD_CARD,
    BOARD_CARD_CONTENT,
    BOARD_CARD_LIFTED,
    BOARD_COLLAPSE,
    BOARD_COLLAPSE_ICON,
    BOARD_COLLAPSED,
    BOARD_COLLAPSED_TITLE,
    BOARD_COLUMN,
    BOARD_COLUMN_OVER,
    BOARD_COUNT,
    BOARD_EMPTY,
    BOARD_HANDLE,
    BOARD_HEADER,
    BOARD_HEADER_ROOM,
    BOARD_LIST,
    BOARD_OVER_LIMIT,
    BOARD_REFUSAL,
    BOARD_TITLE,
} from './boardClasses';
import type { BoardCard, BoardColumn, BoardMove, BoardMoveAnswer } from './types';

/**
 * Columns of cards a person moves, by keyboard in this version. The data is the caller's:
 * `columns` and `cards` in, and every drop that changes a card's place asks `onMove` (written
 * `@move`), which moves the card in the caller's data or answers with a reason that refuses it.
 * A refused card goes back, the focus stays on it, the reason is announced assertively and drawn
 * at the foot of the column that refused it for 6 seconds or until the next move.
 *
 * Each column is a tray named by its heading, with a count and, past its `limit`, the warning
 * tone and a line in words; the board never refuses on its own. A card is the family's shell
 * around the `card` slot. One tab stop per column (its last focused card), then its collapse
 * button. The arrow keys move between cards, sideways to the nearest card of the next column;
 * Space picks a card up, the arrows carry it within and across columns, Space or Enter drops it,
 * Escape puts it back and is consumed, and Enter at rest is the card's own action (`open`, also
 * on a press). Pointer dragging is not part of this version.
 *
 * Every card also draws a handle, a button named "Move <card>" that is not a tab stop: a press or
 * Space or Enter on it picks the card up and drops it, so a screen reader in browse mode or on a
 * touch screen can move a card. The keys and presses of a control the caller puts in a card are
 * that control's, but while a card is carried an Escape from anywhere in the board ends the carry
 * (the next Escape is a surrounding dialog's), and the focus moving into such a control cancels
 * it. ArrowLeft and ArrowRight follow the reading direction, and the carried card is scrolled into
 * view after every move. A carry belongs to the card's id, not to the array: a parent may
 * re-render, hand over a new array or change its own, and the carry goes on over the cards as they
 * are now; it ends when the card leaves `cards` (announced as removed) or its column goes or folds
 * (announced as cancelled), and a focus that went with the card goes to that column's strip, tab
 * stop or collapse button. A held Space or Enter acts once. An answer that rejects is not a
 * refusal with a reason: the card goes back as on Escape.
 */
const props = withDefaults(
    defineProps<{
        /** The columns, left to right. */
        columns: readonly BoardColumn[];
        /** Every card; a card's order within its column is its order here. */
        cards: readonly C[];
        /** Asked on every drop that changes a card's place; a string refuses it with that reason. */
        onMove?: (move: BoardMove<C>) => BoardMoveAnswer;
        /** A column's width in pixels. */
        columnWidth?: number;
        /** The heading level of a column's title. */
        titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        /** Gives each column a button that folds it to a strip. */
        collapsible?: boolean;
        /** The spoken name of a column's count; the label contract's words when not given. */
        countLabel?: (count: number, limit?: number) => string;
        class?: string;
    }>(),
    {
        onMove: undefined,
        columnWidth: 272,
        titleAs: 'h3',
        collapsible: false,
        countLabel: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Enter on a card at rest, or a press on it: the card's own action. */
    (e: 'open', card: C): void;
}>();

/** The ids of the folded columns. */
const collapsed = defineModel<string[]>('collapsed', { default: () => [] });

defineSlots<{
    /** A card's content inside the family's shell; the card's label when not given. */
    card?(props: { card: C; column: BoardColumn; index: number; lifted: boolean }): unknown;
}>();

const labels = useUiLabels();
const uid = useId();
const root = ref<HTMLElement | null>(null);

type Layout = C[][];
type Position = { column: number; index: number };

const layoutOf = (cards: readonly C[]): Layout =>
    props.columns.map((column) => cards.filter((card) => card.columnId === column.id));
const idOf = (card: C) => card.id;

/**
 * The card being carried, its label, the element that holds the focus while it is (the card or
 * its handle), and where it is now: a column's id and a place told by its neighbours (core's
 * `CarryPlace`). The columns are worked out from `cards` as they are now, so a parent that hands
 * over a new array, or changes its own in place, keeps the carry, and a drop never brings back a
 * card the caller removed meanwhile.
 */
const carry = shallowRef<{
    id: string;
    label: string;
    via: 'card' | 'handle';
    home: string;
    column: string;
    place: CarryPlace;
} | null>(null);
/** The columns shown while the caller has not yet answered a drop. */
const pending = shallowRef<Layout | null>(null);
const folded = computed(() => props.columns.map((column) => collapsed.value.includes(column.id)));
const carried = computed(() => {
    const current = carry.value;
    if (current === null) return null;
    const card = props.cards.find((entry) => entry.id === current.id);
    const at = props.columns.findIndex((column) => column.id === current.column);
    // The card, or the open column it is carried in, has gone: the carry is over.
    if (card === undefined || at < 0 || folded.value[at] === true) return null;
    return { card, at };
});
const layout = computed<Layout>(() => {
    const base = layoutOf(props.cards);
    const current = carry.value;
    const found = carried.value;
    if (current !== null && found !== null) {
        return base.map((cards, index) => {
            const others = cards.filter((card) => card.id !== current.id);
            return index === found.at
                ? placeCarried(others, found.card, current.place, idOf)
                : others;
        });
    }
    return pending.value ?? base;
});

function positionOf(shown: Layout, id: string): Position {
    for (let column = 0; column < shown.length; column++) {
        const index = shown[column]!.findIndex((card) => card.id === id);
        if (index >= 0) return { column, index };
    }
    return { column: -1, index: -1 };
}

function moveTo(shown: Layout, id: string, to: Position): Layout {
    const from = positionOf(shown, id);
    const next = shown.map((cards) => cards.slice());
    const [card] = next[from.column]!.splice(from.index, 1);
    next[to.column]!.splice(to.index, 0, card!);
    return next;
}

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

/** The refusal line, at the foot of the column that refused, for 6 seconds or the next move. */
const refusal = ref<{ column: string; text: string } | null>(null);
let refusalTimer: ReturnType<typeof setTimeout> | undefined;
function clearRefusal(): void {
    clearTimeout(refusalTimer);
    refusal.value = null;
}

// The carried card leaving the caller's cards, or its column going or folding, ends the carry,
// and says so. The focus, if it was on the card and so went with it, goes to the nearest stop.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        if (!props.cards.some((entry) => entry.id === current.id)) {
            carry.value = null;
            say(formatLabel(labels.value.boardRemoved, { card: current.label }));
        } else {
            cancel(false);
        }
        void nextTick(() => {
            const lost = document.activeElement;
            if (lost !== null && lost !== document.body && lost.isConnected) return;
            columnStop(current.column)?.focus();
        });
    },
);

/** The last focused card of each column, its tab stop. */
const active = ref<Record<string, string>>({});

function isStop(columnIndex: number, card: C, index: number): boolean {
    const cards = layout.value[columnIndex]!;
    if (carry.value !== null && cards.some((entry) => entry.id === carry.value!.id)) {
        return card.id === carry.value.id;
    }
    const remembered = active.value[props.columns[columnIndex]!.id];
    const stop = cards.some((entry) => entry.id === remembered) ? remembered : cards[0]?.id;
    return card.id === stop || (stop === undefined && index === 0);
}

const cardOf = (id: string) =>
    [...(root.value?.querySelectorAll<HTMLElement>('[data-slot="board-card"]') ?? [])].find(
        (element) => element.dataset.card === id,
    ) ?? null;
const handleOf = (id: string) =>
    cardOf(id)?.querySelector<HTMLElement>('[data-slot="board-card-handle"]') ?? null;
const focusTarget = (id: string, via: 'card' | 'handle') =>
    via === 'handle' ? handleOf(id) : cardOf(id);

/**
 * Puts the focus back on a card or its handle after the columns have moved around it, and with
 * `scroll` brings the card into view in both scrollers (its column's and the board's): the focus
 * alone does not, because a card that kept the focus through a move is not focused again.
 */
function refocus(id: string, via: 'card' | 'handle', scroll = false): void {
    void nextTick(() => {
        const element = focusTarget(id, via);
        if (element !== null && document.activeElement !== element) element.focus();
        if (scroll) cardOf(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    });
}

function countName(count: number, limit: number | undefined): string {
    if (props.countLabel) return props.countLabel(count, limit);
    return limit === undefined
        ? formatLabel(labels.value.boardCount, { count })
        : formatLabel(labels.value.boardCountLimit, { count, limit });
}

const overBy = (columnIndex: number) => {
    const limit = props.columns[columnIndex]!.limit;
    const count = layout.value[columnIndex]!.length;
    return limit !== undefined && count > limit ? count - limit : 0;
};

function lift(card: C, via: 'card' | 'handle'): void {
    clearRefusal();
    const from = positionOf(layout.value, card.id);
    const column = props.columns[from.column]!;
    carry.value = {
        id: card.id,
        label: card.label,
        via,
        home: column.title,
        column: column.id,
        place: carryPlaceOf(layout.value[from.column]!, from.index, idOf),
    };
    say(
        formatLabel(labels.value.boardPickedUp, {
            card: card.label,
            column: column.title,
            position: from.index + 1,
            count: layout.value[from.column]!.length,
        }),
    );
}

function carryBy(key: BoardKey): void {
    const current = carry.value!;
    clearRefusal();
    const shown = layout.value;
    const at = positionOf(shown, current.id);
    const counts = shown.map((cards) => cards.length);
    const target = boardTarget(at, key, counts, folded.value, true);
    let next = shown;
    if (target.column !== at.column || target.index !== at.index) {
        next = moveTo(shown, current.id, target);
        carry.value = {
            ...current,
            column: props.columns[target.column]!.id,
            place: carryPlaceOf(next[target.column]!, target.index, idOf),
        };
    }
    refocus(current.id, current.via, true);
    const column = props.columns[target.column]!;
    const count = next[target.column]!.length;
    const line = formatLabel(labels.value.boardMovedTo, {
        column: column.title,
        position: target.index + 1,
        count,
    });
    say(
        column.limit !== undefined && count > column.limit
            ? `${line} ${formatLabel(labels.value.boardOverLimitMove, { column: column.title, limit: column.limit })}`
            : line,
    );
}

/** The column a card is in in the caller's data, as the board shows it at rest. */
const homeOf = (id: string) => positionOf(layoutOf(props.cards), id);

async function drop(focus: boolean): Promise<void> {
    const current = carry.value;
    const found = carried.value;
    if (current === null || found === null) return;
    // The columns as the board shows them now, from the caller's current cards.
    const shown = layout.value;
    carry.value = null;
    const at = positionOf(shown, current.id);
    const home = homeOf(current.id);
    const column = props.columns[at.column]!;
    const dropped = formatLabel(labels.value.boardDropped, {
        card: current.label,
        column: column.title,
        position: at.index + 1,
        count: shown[at.column]!.length,
    });
    if (at.column === home.column && at.index === home.index) {
        say(dropped);
        if (focus) refocus(current.id, current.via);
        return;
    }
    const move: BoardMove<C> = {
        card: found.card,
        from: found.card.columnId,
        to: column.id,
        toIndex: at.index,
    };
    pending.value = shown;
    let answer: string | void;
    try {
        answer = await props.onMove?.(move);
    } catch {
        // A rejection is not a refusal with a reason: the card goes back, as on Escape.
        pending.value = null;
        say(cancelledLine(current));
        if (focus) refocus(current.id, current.via);
        return;
    }
    pending.value = null;
    if (typeof answer === 'string') {
        refusal.value = {
            column: column.id,
            text: formatLabel(labels.value.boardRefusedLine, {
                card: current.label,
                reason: answer,
            }),
        };
        clearTimeout(refusalTimer);
        refusalTimer = setTimeout(() => (refusal.value = null), 6000);
        sayAlert(formatLabel(labels.value.boardRefused, { card: current.label, reason: answer }));
    } else {
        say(dropped);
    }
    if (focus) refocus(current.id, current.via);
}

/** The cancelled line, naming the column the card is in in the caller's data, or was lifted from. */
function cancelledLine(current: { id: string; label: string; home: string }): string {
    const card = props.cards.find((entry) => entry.id === current.id);
    const column = props.columns.find((entry) => entry.id === card?.columnId);
    return formatLabel(labels.value.boardCancelled, {
        card: current.label,
        column: column?.title ?? current.home,
    });
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    say(cancelledLine(current));
    if (focus) refocus(current.id, current.via);
}

const ARROWS = new Set<string>(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/** ArrowLeft and ArrowRight in the reading direction: in a right-to-left board, left is next. */
function readingKey(key: BoardKey): BoardKey {
    const element = root.value;
    if (element === null || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return key;
    const direction =
        getComputedStyle(element).direction ||
        element.closest('[dir]')?.getAttribute('dir') ||
        'ltr';
    if (direction !== 'rtl') return key;
    return key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
}

const isHandle = (target: EventTarget | null): target is HTMLElement =>
    target instanceof HTMLElement && target.dataset.slot === 'board-card-handle';

/** What a press inside a card counts as: none of a control the caller put in it is the card's. */
const CONTROLS =
    'a[href], button, input, select, textarea, summary, [contenteditable], [role="button"], [role="link"], [tabindex]';

function onCardKeydown(event: KeyboardEvent, card: C): void {
    // Only the card itself and its handle: a control inside the card keeps its own keys.
    if (event.target !== event.currentTarget && !isHandle(event.target)) return;
    if (pending.value !== null) return;
    // A held Space, Enter or Escape acted on its first keydown; its repeats would toggle it.
    if (isHeldCarryKey(event)) {
        event.preventDefault();
        return;
    }
    const via: 'card' | 'handle' = isHandle(event.target) ? 'handle' : 'card';
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (carry.value?.id === card.id) {
        if (carry.value.via !== via) carry.value = { ...carry.value, via };
        if (event.key === 'Escape') {
            // Consumed: a dialog or a popover panel around the board stays open, also while the
            // key is held down.
            event.preventDefault();
            event.stopPropagation();
            guard.holdEscape();
            cancel(true);
        } else if (event.key === 'Tab') {
            // Dropped where it is; the browser's own Tab then moves on.
            void drop(false);
        } else if (modified) {
            return;
        } else if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            void drop(true);
        } else if (ARROWS.has(event.key)) {
            event.preventDefault();
            carryBy(readingKey(event.key as BoardKey));
        }
        return;
    }
    if (modified) return;
    if (event.key === ' ' || (event.key === 'Enter' && via === 'handle')) {
        event.preventDefault();
        if (carry.value !== null) cancel(false);
        lift(card, via);
    } else if (event.key === 'Enter') {
        event.preventDefault();
        emit('open', card);
    } else if (ARROWS.has(event.key)) {
        event.preventDefault();
        const at = positionOf(layout.value, card.id);
        const counts = layout.value.map((cards) => cards.length);
        const key = readingKey(event.key as BoardKey);
        const target = boardTarget(at, key, counts, folded.value, false);
        const next = layout.value[target.column]?.[target.index];
        if (next !== undefined && next.id !== card.id) cardOf(next.id)?.focus();
    }
}

function onCardKeyup(event: KeyboardEvent): void {
    // Space already acted on keydown; the click the handle makes on its keyup is not another press.
    if (event.key === ' ' && isHandle(event.target)) event.preventDefault();
}

/**
 * A press on the handle picks the card up or drops it, and puts the focus on the handle, which a
 * click does not do in every browser; a press on the card itself drops a carried card or opens
 * it; a press on a control the caller put in the card is that control's.
 */
function onCardClick(event: MouseEvent, card: C): void {
    if (pending.value !== null) return;
    const target = event.target instanceof Element ? event.target : null;
    const control = target?.closest(CONTROLS) ?? null;
    if (control !== null && control !== event.currentTarget) {
        if (!isHandle(control)) return;
        if (carry.value?.id === card.id) {
            void drop(true);
            return;
        }
        if (carry.value !== null) cancel(false);
        lift(card, 'handle');
        if (document.activeElement !== control) control.focus();
        return;
    }
    if (carry.value?.id === card.id) void drop(true);
    else emit('open', card);
}

function onCardFocus(columnIndex: number, card: C): void {
    active.value = { ...active.value, [props.columns[columnIndex]!.id]: card.id };
}

/**
 * The focus leaving a carried card and its handle by anything but Tab puts it back, and that
 * includes the focus moving into a control the caller put in the card: the carry is cancelled and
 * said so, and the focus stays in the control, whose keys are its own.
 */
function onCardFocusout(card: C): void {
    const current = carry.value;
    if (current?.id !== card.id) return;
    // Later than the refocus after a move, which happens in a microtask.
    setTimeout(() => {
        const focused = document.activeElement;
        const element = cardOf(current.id);
        if (carry.value !== current || focused === element || focused === handleOf(current.id)) {
            return;
        }
        // A control in the card: the card going back to its place draws it anew, and the focus
        // follows it to the same control there.
        const controls = [...(element?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])];
        const at = focused instanceof HTMLElement ? controls.indexOf(focused) : -1;
        cancel(false);
        if (at < 0) return;
        void nextTick(() => {
            if (document.activeElement !== document.body) return;
            cardOf(current.id)?.querySelectorAll<HTMLElement>(CONTROLS)[at]?.focus();
        });
    }, 0);
}

const columnElement = (slot: 'board-column' | 'board-collapsed', id: string) =>
    [...(root.value?.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`) ?? [])].find(
        (element) => element.dataset.column === id,
    ) ?? null;
const collapseOf = (id: string) =>
    columnElement('board-column', id)?.querySelector<HTMLElement>(
        '[data-slot="board-collapse"] button',
    ) ?? null;
const stripOf = (id: string) => columnElement('board-collapsed', id);
/** A column's nearest stop: its strip when folded, else its tab stop card, else its collapse button. */
const columnStop = (id: string) =>
    stripOf(id) ??
    columnElement('board-column', id)?.querySelector<HTMLElement>(
        '[data-slot="board-card"][tabindex="0"]',
    ) ??
    collapseOf(id) ??
    root.value?.querySelector<HTMLElement>('[data-slot="board-card"][tabindex="0"]') ??
    null;

/** Folds a column; the focus goes to the strip that takes the pressed button's place. */
function fold(column: BoardColumn): void {
    collapsed.value = [...collapsed.value, column.id];
    void nextTick(() => stripOf(column.id)?.focus());
}
/** Opens a column; the focus goes to its collapse button, else to the column's tab stop. */
function unfold(column: BoardColumn): void {
    collapsed.value = collapsed.value.filter((id) => id !== column.id);
    void nextTick(() => {
        const target =
            collapseOf(column.id) ??
            columnElement('board-column', column.id)?.querySelector<HTMLElement>(
                '[data-slot="board-card"][tabindex="0"]',
            ) ??
            null;
        target?.focus();
    });
}

// While a card is carried, an Escape from anywhere inside the board, a control in a card
// included, ends the carry and is hidden from a dialog or a panel around it (core's
// `carryEscapeGuard`); the next Escape is theirs.
const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current === null) return;
        const own = event.target === cardOf(current.id) || event.target === handleOf(current.id);
        cancel(own);
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(refusalTimer);
});

function countText(count: number, limit: number | undefined): string {
    return limit === undefined ? String(count) : `${count} / ${limit}`;
}
</script>

<template>
    <div ref="root" data-slot="board" :class="cn(BOARD, props.class)">
        <template v-for="(column, columnIndex) in props.columns" :key="column.id">
            <button
                v-if="folded[columnIndex]"
                type="button"
                data-slot="board-collapsed"
                :data-column="column.id"
                aria-expanded="false"
                :aria-label="
                    formatLabel(labels.boardCollapsed, {
                        column: column.title,
                        count: countName(layout[columnIndex]!.length, column.limit),
                    })
                "
                :class="BOARD_COLLAPSED"
                @click="unfold(column)"
            >
                <span data-slot="board-count" :class="cn(BOARD_COUNT, stateToneClasses.neutral)">{{
                    countText(layout[columnIndex]!.length, column.limit)
                }}</span>
                <span :class="BOARD_COLLAPSED_TITLE">{{ column.title }}</span>
            </button>
            <section
                v-else
                data-slot="board-column"
                :data-column="column.id"
                :aria-labelledby="`${uid}-title-${columnIndex}`"
                :class="cn(BOARD_COLUMN, overBy(columnIndex) > 0 ? BOARD_COLUMN_OVER : undefined)"
                :style="{ width: `${props.columnWidth}px` }"
            >
                <header
                    data-slot="board-column-header"
                    :class="cn(BOARD_HEADER, props.collapsible ? BOARD_HEADER_ROOM : undefined)"
                >
                    <component
                        :is="props.titleAs"
                        :id="`${uid}-title-${columnIndex}`"
                        :class="BOARD_TITLE"
                        >{{ column.title }}</component
                    >
                    <span
                        data-slot="board-count"
                        :class="
                            cn(
                                BOARD_COUNT,
                                overBy(columnIndex) > 0
                                    ? stateToneClasses.warning
                                    : stateToneClasses.neutral,
                            )
                        "
                        ><span aria-hidden="true">{{
                            countText(layout[columnIndex]!.length, column.limit)
                        }}</span
                        ><span class="sr-only">{{
                            countName(layout[columnIndex]!.length, column.limit)
                        }}</span></span
                    >
                </header>
                <p
                    v-if="overBy(columnIndex) > 0"
                    data-slot="board-over-limit"
                    :class="BOARD_OVER_LIMIT"
                >
                    {{
                        formatLabel(labels.boardOverLimit, {
                            over: overBy(columnIndex),
                            limit: column.limit!,
                        })
                    }}
                </p>
                <ul v-if="layout[columnIndex]!.length > 0" :class="BOARD_LIST">
                    <li
                        v-for="(card, index) in layout[columnIndex]"
                        :key="card.id"
                        data-slot="board-card"
                        :data-card="card.id"
                        :tabindex="isStop(columnIndex, card, index) ? 0 : -1"
                        :aria-describedby="`${uid}-instructions`"
                        :class="
                            cn(BOARD_CARD, carry?.id === card.id ? BOARD_CARD_LIFTED : undefined)
                        "
                        @keydown="onCardKeydown($event, card)"
                        @click="onCardClick($event, card)"
                        @focus="onCardFocus(columnIndex, card)"
                        @keyup="onCardKeyup"
                        @focusout="onCardFocusout(card)"
                    >
                        <button
                            type="button"
                            tabindex="-1"
                            data-slot="board-card-handle"
                            :aria-label="formatLabel(labels.boardHandle, { card: card.label })"
                            :aria-describedby="`${uid}-instructions`"
                            :aria-pressed="carry?.id === card.id ? 'true' : 'false'"
                            :class="BOARD_HANDLE"
                        >
                            <GripVerticalIcon />
                        </button>
                        <div :class="BOARD_CARD_CONTENT">
                            <slot
                                name="card"
                                :card="card"
                                :column="column"
                                :index="index"
                                :lifted="carry?.id === card.id"
                                >{{ card.label }}</slot
                            >
                        </div>
                    </li>
                </ul>
                <div v-else data-slot="board-empty" :class="BOARD_EMPTY">
                    {{ column.emptyText ?? labels.boardEmpty }}
                </div>
                <p
                    v-if="refusal !== null && refusal.column === column.id"
                    data-slot="board-refusal"
                    :class="BOARD_REFUSAL"
                >
                    {{ refusal.text }}
                </p>
                <span v-if="props.collapsible" data-slot="board-collapse" :class="BOARD_COLLAPSE">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="formatLabel(labels.boardCollapse, { column: column.title })"
                        @click="fold(column)"
                    >
                        <CaretGlyph direction="down" :class="BOARD_COLLAPSE_ICON" />
                    </Button>
                </span>
            </section>
        </template>
        <span :id="`${uid}-instructions`" class="sr-only">{{ labels.boardInstructions }}</span>
        <span
            data-slot="board-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement }}</span
        >
        <span data-slot="board-alert" role="alert" aria-atomic="true" class="sr-only">{{
            alertText
        }}</span>
    </div>
</template>
