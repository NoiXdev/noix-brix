<script setup lang="ts" generic="C extends BoardCard">
import { boardTarget, formatLabel, type BoardKey } from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, watch } from 'vue';
import { useUiLabels } from '../../labels';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
import {
    BOARD,
    BOARD_CARD,
    BOARD_CARD_LIFTED,
    BOARD_COLLAPSE,
    BOARD_COLLAPSE_ICON,
    BOARD_COLLAPSED,
    BOARD_COLLAPSED_TITLE,
    BOARD_COLUMN,
    BOARD_COLUMN_OVER,
    BOARD_COUNT,
    BOARD_EMPTY,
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
 */
const props = withDefaults(
    defineProps<{
        /** The columns, left to right. */
        columns: readonly BoardColumn[];
        /** Every card; a card's order within its column is its order here. */
        cards: readonly C[];
        /** Asked on every drop that changes a card's place; a string refuses it with that reason. */
        onMove?: (move: BoardMove) => BoardMoveAnswer;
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

/** The card being carried, where it started, and the columns the board shows while it is. */
const carry = shallowRef<{ id: string; card: C; from: Position; layout: Layout } | null>(null);
/** The columns shown while the caller has not yet answered a drop. */
const pending = shallowRef<Layout | null>(null);
const layout = computed<Layout>(
    () => carry.value?.layout ?? pending.value ?? layoutOf(props.cards),
);
const folded = computed(() => props.columns.map((column) => collapsed.value.includes(column.id)));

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

// A new set of cards from the caller ends a carry: the caller's data is what the board shows.
watch(
    () => props.cards,
    () => {
        carry.value = null;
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

function refocus(id: string): void {
    void nextTick(() => {
        const element = cardOf(id);
        if (element !== null && document.activeElement !== element) element.focus();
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

function lift(card: C): void {
    clearRefusal();
    const from = positionOf(layout.value, card.id);
    carry.value = { id: card.id, card, from, layout: layout.value.map((cards) => cards.slice()) };
    say(
        formatLabel(labels.value.boardPickedUp, {
            card: card.label,
            column: props.columns[from.column]!.title,
            position: from.index + 1,
            count: layout.value[from.column]!.length,
        }),
    );
}

function carryBy(key: BoardKey): void {
    const current = carry.value!;
    clearRefusal();
    const at = positionOf(current.layout, current.id);
    const counts = current.layout.map((cards) => cards.length);
    const target = boardTarget(at, key, counts, folded.value, true);
    if (target.column !== at.column || target.index !== at.index) {
        carry.value = { ...current, layout: moveTo(current.layout, current.id, target) };
        refocus(current.id);
    }
    const column = props.columns[target.column]!;
    const count = carry.value!.layout[target.column]!.length;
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

async function drop(focus: boolean): Promise<void> {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const at = positionOf(current.layout, current.id);
    const column = props.columns[at.column]!;
    const dropped = formatLabel(labels.value.boardDropped, {
        card: current.card.label,
        column: column.title,
        position: at.index + 1,
        count: current.layout[at.column]!.length,
    });
    if (at.column === current.from.column && at.index === current.from.index) {
        say(dropped);
        if (focus) refocus(current.id);
        return;
    }
    const move: BoardMove = {
        card: current.card,
        from: props.columns[current.from.column]!.id,
        to: column.id,
        toIndex: at.index,
    };
    pending.value = current.layout;
    let answer: string | void;
    try {
        answer = await props.onMove?.(move);
    } finally {
        pending.value = null;
    }
    if (typeof answer === 'string') {
        refusal.value = {
            column: column.id,
            text: formatLabel(labels.value.boardRefusedLine, {
                card: current.card.label,
                reason: answer,
            }),
        };
        clearTimeout(refusalTimer);
        refusalTimer = setTimeout(() => (refusal.value = null), 6000);
        sayAlert(
            formatLabel(labels.value.boardRefused, { card: current.card.label, reason: answer }),
        );
    } else {
        say(dropped);
    }
    if (focus) refocus(current.id);
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    say(
        formatLabel(labels.value.boardCancelled, {
            card: current.card.label,
            column: props.columns[current.from.column]!.title,
        }),
    );
    if (focus) refocus(current.id);
}

const ARROWS = new Set<string>(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

function onCardKeydown(event: KeyboardEvent, card: C): void {
    if (pending.value !== null) return;
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (carry.value?.id === card.id) {
        if (event.key === 'Escape') {
            // Consumed: a dialog or a popover panel around the board stays open.
            event.preventDefault();
            event.stopPropagation();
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
            carryBy(event.key as BoardKey);
        }
        return;
    }
    if (modified) return;
    if (event.key === ' ') {
        event.preventDefault();
        if (carry.value !== null) cancel(false);
        lift(card);
    } else if (event.key === 'Enter') {
        event.preventDefault();
        emit('open', card);
    } else if (ARROWS.has(event.key)) {
        event.preventDefault();
        const at = positionOf(layout.value, card.id);
        const counts = layout.value.map((cards) => cards.length);
        const target = boardTarget(at, event.key as BoardKey, counts, folded.value, false);
        const next = layout.value[target.column]?.[target.index];
        if (next !== undefined && next.id !== card.id) cardOf(next.id)?.focus();
    }
}

function onCardClick(card: C): void {
    if (pending.value !== null) return;
    if (carry.value?.id === card.id) void drop(true);
    else emit('open', card);
}

function onCardFocus(columnIndex: number, card: C): void {
    active.value = { ...active.value, [props.columns[columnIndex]!.id]: card.id };
}

/** The focus leaving a carried card by anything but Tab (a press elsewhere) puts it back. */
function onCardBlur(card: C): void {
    const current = carry.value;
    if (current?.id !== card.id) return;
    // Later than the refocus after a move, which happens in a microtask.
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== cardOf(current.id)) {
            cancel(false);
        }
    }, 0);
}

function fold(column: BoardColumn): void {
    collapsed.value = [...collapsed.value, column.id];
}
function unfold(column: BoardColumn): void {
    collapsed.value = collapsed.value.filter((id) => id !== column.id);
}

// While a card is carried, an Escape aimed inside the board is cancelled before any listener of
// the page sees it: a dialog's or a panel's layer dismisses only an Escape nobody cancelled.
function guardEscape(event: KeyboardEvent): void {
    if (
        event.key === 'Escape' &&
        event.target instanceof Node &&
        root.value?.contains(event.target) === true
    ) {
        event.preventDefault();
    }
}
watch(
    () => carry.value !== null,
    (carrying) => {
        if (carrying) window.addEventListener('keydown', guardEscape, true);
        else window.removeEventListener('keydown', guardEscape, true);
    },
);
onBeforeUnmount(() => {
    window.removeEventListener('keydown', guardEscape, true);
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
                        @click="onCardClick(card)"
                        @focus="onCardFocus(columnIndex, card)"
                        @blur="onCardBlur(card)"
                    >
                        <slot
                            name="card"
                            :card="card"
                            :column="column"
                            :index="index"
                            :lifted="carry?.id === card.id"
                            >{{ card.label }}</slot
                        >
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
