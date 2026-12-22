<script setup lang="ts">
import {
    TIMELINE_ROWS_LABELS,
    carryEscapeGuard,
    formatLabel,
    isHeldCarryKey,
    timelineAxis,
    timelineCarryKey,
    timelineCarryStep,
    timelineClock,
    timelineDrag,
    timelineFocusKey,
    timelineFocusMove,
    timelineFreeLane,
    timelineHourMarks,
    timelineLanes,
    timelineRowPlace,
    timelineShare,
    timelineSpan,
    timelineStep,
    timelineWords,
    type DragState,
    type TimelineDragKind,
    type TimelinePlace,
    type TimelineRowWindow,
    type TimelineSpan,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    ref,
    shallowRef,
    useId,
    useTemplateRef,
    watch,
    type HTMLAttributes,
} from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { Keycap } from '../keycap';
import {
    TIMELINE_ROWS_AXIS,
    TIMELINE_ROWS_BLOCK,
    TIMELINE_ROWS_BLOCK_GHOST,
    TIMELINE_ROWS_BLOCK_MOVABLE,
    TIMELINE_ROWS_BLOCK_OPEN,
    TIMELINE_ROWS_BLOCK_TIME,
    TIMELINE_ROWS_BLOCK_TITLE,
    TIMELINE_ROWS_BOX,
    TIMELINE_ROWS_CLOSED,
    TIMELINE_ROWS_CLOSED_AFTER,
    TIMELINE_ROWS_CLOSED_BEFORE,
    TIMELINE_ROWS_CONTENT,
    TIMELINE_ROWS_COPY,
    TIMELINE_ROWS_COPY_BLOCK,
    TIMELINE_ROWS_EDGE,
    TIMELINE_ROWS_HANDLE,
    TIMELINE_ROWS_HANDLE_BAR,
    TIMELINE_ROWS_HANDLE_END,
    TIMELINE_ROWS_HANDLE_START,
    TIMELINE_ROWS_HEAD,
    TIMELINE_ROWS_HEAD_AXIS,
    TIMELINE_ROWS_HEAD_LABEL,
    TIMELINE_ROWS_HINT,
    TIMELINE_ROWS_HINT_GROUP,
    TIMELINE_ROWS_HOUR_LABEL,
    TIMELINE_ROWS_HOUR_LINE,
    TIMELINE_ROWS_LABEL,
    TIMELINE_ROWS_LABEL_SECONDARY,
    TIMELINE_ROWS_LABEL_TEXT,
    TIMELINE_ROWS_LANE,
    TIMELINE_ROWS_LIFTED,
    TIMELINE_ROWS_PAD,
    TIMELINE_ROWS_ROOT,
    TIMELINE_ROWS_ROW,
    TIMELINE_ROWS_SCROLL,
    TIMELINE_ROWS_STATUS,
    blockTone,
} from './timelineRowsClasses';
import type {
    TimelineBlock,
    TimelineBlockScope,
    TimelineRow,
    TimelineRowsAnswer,
    TimelineRowsChange,
} from './types';

/**
 * Rows of one day's time, each open in a window of its own, with blocks to move and resize. One
 * row per resource: its label at the start (a name, and a second line that is its window unless
 * the caller gives another), and a shared axis of hours above the rows. Outside a row's window the
 * axis is the muted ground, with a 1px `--muted-foreground` edge at the window's bounds, and no
 * block ever stands there. Times travel as the time picker's `'HH:MM'` on a 24-hour clock
 * (`'24:00'` is the end of the day); the axis is the whole hours round every window unless `axis`
 * is given. Blocks that overlap stack into lanes (core's `timelineLanes`), and the row grows.
 *
 * MOVING AND RESIZING. A POINTER drags a block along the axis and onto another row, and a selected
 * block's edge handles change its start or its end, all snapped to `step` minutes (15 by
 * default) and clamped to the row's window. A block lands in another row only when that row's
 * window can hold its length; over one that cannot, it stays in its own (core's
 * `timelineRowPlace`). A touch press must be held still for a moment before it drags, so a scroll
 * moves nothing (core's pointer engine). The block stays behind as a ghost and a copy shows where
 * it would land; Escape puts it back. The KEYBOARD carries it as the calendar view's hours do:
 * Space lifts it, ArrowLeft and ArrowRight move it a step in the reading direction, ArrowUp and
 * ArrowDown move it to the nearest row that way whose window holds it, Shift with ArrowLeft or
 * ArrowRight moves its end, everything clamped; Space or Enter drops, Tab drops and moves on, and
 * Escape puts it back and is cancelled in the capture phase (core's `carryEscapeGuard`), so a
 * dialog round the rows stays open. A held Space or Enter acts once. A hint bar under the rows
 * names the keys, and a polite live region says each place. Enter on a block at rest opens it
 * (`open`); so does a double click.
 *
 * THE ANSWER. Every drop that changes a block's place calls `onChange` (written `@change`) once,
 * with its id, its row, its new start and end, `by` (`'pointer'` or `'key'`), the caller's block
 * and where it was. `true` or nothing keeps it; `false` puts it back and says so as Escape does; a
 * string puts it back and says "{title} was not moved: {reason}" assertively. A promise is waited
 * for: the block stays drawn where it was dropped and none can be moved until it settles, and a
 * rejection or a throw puts it back as `false` does. The rows are the caller's: a kept change is
 * drawn once the caller writes it into `blocks`. `change` is a prop, not an emit, as on `Board`
 * and `TreeNav`, so a handler that returns a value refuses by it: an inline
 * `@change="last = $event.id"` compiles to an arrow that returns the id, a string, and refuses
 * every change with it as the reason. Write such a handler as a block or a function that returns
 * nothing.
 *
 * READ AS a group per row, named by its label and its second line (two references, so a reader
 * hears a pause between them), holding one button per block whose name is its title, its row and
 * its two times. The blocks are one tab stop with a roving `tabindex`: ArrowLeft and ArrowRight go to the block before or after in the row, ArrowUp
 * and ArrowDown to the nearest row holding a block, at the block closest in time, Home and End to
 * the row's ends, all clamped. A press or the focus selects a block (`selected`), which shows its
 * edge handles. Buttons rather than a grid, because a block is a single thing to press and move,
 * and the time it spans is said in its name rather than by cells. The hour labels, the hour lines
 * and the closed time are hidden from assistive technology; the row's second line says its window.
 *
 * @slot block { block: TimelineBlock, row: TimelineRow, start: string, end: string, moving: boolean }
 * - A block's content, in place of its title and its time. It is inside the block's button: it
 * must hold nothing that can be pressed or focused.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The rows, top to bottom. */
            rows: TimelineRow[];
            /** The blocks, each on a row by `rowId`. */
            blocks: TimelineBlock[];
            /** The minutes a move snaps to: a whole number from 1 to 1440. */
            step?: number;
            /** The shown time as `'HH:MM'`; unset, the whole hours round every row's window. */
            axis?: { start: string; end: string };
            /** Whether nothing can be moved; a block still selects and opens. */
            readonly?: boolean;
            /**
             * A block was moved or resized (written `@change`): its id, its row, its new start and
             * end, how, the block and where it was. `false` puts it back; a string puts it back and
             * is said as the reason; a promise is waited for.
             */
            onChange?: (change: TimelineRowsChange) => TimelineRowsAnswer;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onChange'>
    >(),
    { step: undefined, axis: undefined, readonly: false, onChange: undefined },
);

/** The selected block's id: the one a press or the focus chose, which shows its edge handles. */
const selected = defineModel<string | null>('selected', { default: null });

const emit = defineEmits<{
    /** A block was opened: Enter on it at rest, or a double click. */
    open: [block: TimelineBlock];
}>();

defineSlots<{
    block?(scope: TimelineBlockScope): unknown;
}>();

const labels = useFamilyLabels(TIMELINE_ROWS_LABELS);
const rootId = useId();
const instructionsId = `${rootId}-instructions`;
const root = useTemplateRef<HTMLElement>('root');
/** The box the pointer engine guards: its touch scroll and its context menu during a drag. */
const box = useTemplateRef<HTMLElement>('box');

const step = computed(() => timelineStep(props.step));

/** The rows as the maths reads them; a window that does not read is the whole day. */
const rowWindows = computed<TimelineRowWindow[]>(() =>
    props.rows.map((row) => ({
        id: row.id,
        window: timelineSpan(row.window?.start, row.window?.end) ?? { start: 0, end: 24 * 60 },
    })),
);
const windowOf = (rowId: string) => rowWindows.value.find((row) => row.id === rowId)?.window;
const rowOf = (rowId: string) => props.rows.find((row) => row.id === rowId);

const axis = computed<TimelineSpan>(() => {
    const given = props.axis ? timelineSpan(props.axis.start, props.axis.end) : null;
    // A given axis that does not read falls back to the windows'.
    return timelineAxis(
        rowWindows.value.filter((row) => props.rows.some((given) => given.id === row.id)),
        given,
    );
});
const hourMarks = computed(() =>
    timelineHourMarks(axis.value)
        .filter((at) => at < axis.value.end)
        .map((at) => ({ at, text: timelineClock(at), share: share(at) })),
);
const share = (minutes: number) => `${timelineShare(minutes, axis.value) * 100}%`;

/** A block's place in its data, or `null` when its times or its row do not read. */
function dataPlace(block: TimelineBlock): TimelinePlace | null {
    const span = timelineSpan(block.start, block.end);
    if (span === null || !windowOf(block.rowId)) return null;
    return { rowId: block.rowId, ...span };
}

const byId = computed(() => new Map(props.blocks.map((block) => [String(block.id), block])));

// --- the moving block ------------------------------------------------------------------------------

interface Carry {
    id: string;
    place: TimelinePlace;
    home: TimelinePlace;
    title: string;
}
/** The keyboard's carry, held by the carried block's id. */
const carry = shallowRef<Carry | null>(null);
/** A drop the caller has not answered yet: the block is drawn where it was dropped. */
const pending = shallowRef<{ id: string; place: TimelinePlace } | null>(null);
/** The pointer drag's place, while a block is dragged. */
const dragged = shallowRef<{ id: string; place: TimelinePlace } | null>(null);

/** Where each block is drawn now: the carry's or the waiting drop's place, else its data's. */
const shownPlaces = computed(() => {
    const places = new Map<string, TimelinePlace>();
    for (const block of props.blocks) {
        const id = String(block.id);
        const data = dataPlace(block);
        if (data === null) continue;
        if (carry.value?.id === id) places.set(id, carry.value.place);
        else if (pending.value?.id === id) places.set(id, pending.value.place);
        else places.set(id, data);
    }
    return places;
});

/** The block that moves: carried, or dropped and waiting for its answer. */
const movingId = computed(() => carry.value?.id ?? pending.value?.id ?? null);

/**
 * Each row's lanes at rest, from the blocks' data. While a block moves the others keep them and it
 * takes the lowest lane free where it is drawn (core's `timelineFreeLane`), so nothing around it
 * jumps; the lanes are worked out anew once the move is settled and the caller's data has it.
 */
const restLanes = computed(
    () =>
        new Map(
            props.rows.map((row) => {
                const entries = props.blocks.flatMap((block) => {
                    const place = dataPlace(block);
                    return place !== null && place.rowId === row.id
                        ? [{ id: String(block.id), place }]
                        : [];
                });
                const rest = timelineLanes(
                    entries.map((entry) => entry.place),
                    (_, index) => entries[index]!.id,
                );
                return [row.id, rest] as const;
            }),
        ),
);

/** Each row's drawn blocks with their lanes, and its lane count. */
const layout = computed(() =>
    props.rows.map((row) => {
        const entries = props.blocks
            .map((block) => ({
                block,
                id: String(block.id),
                place: shownPlaces.value.get(String(block.id)),
            }))
            .filter(
                (entry): entry is { block: TimelineBlock; id: string; place: TimelinePlace } =>
                    entry.place !== undefined && entry.place.rowId === row.id,
            );
        const rest = restLanes.value.get(row.id);
        const still = entries
            .filter((entry) => entry.id !== movingId.value)
            .map((entry) => ({ ...entry, lane: rest?.lanes.get(entry.id) ?? 0 }));
        // In the data's order, so the moving block's element is never moved (which would blur it).
        const drawn = entries.map(
            (entry) =>
                still.find((other) => other.id === entry.id) ?? {
                    ...entry,
                    lane: timelineFreeLane(
                        still.map((other) => ({ ...other.place, lane: other.lane })),
                        entry.place,
                    ),
                },
        );
        const count = Math.max(rest?.count ?? 1, ...drawn.map((entry) => entry.lane + 1));
        return {
            row,
            window: windowOf(row.id)!,
            height: count * TIMELINE_ROWS_LANE + TIMELINE_ROWS_PAD,
            blocks: drawn,
        };
    }),
);

/** The blocks in the focus order: by row, then by start. */
const focusBlocks = computed(() =>
    layout.value.flatMap(({ row, blocks }) =>
        blocks
            .map((entry) => ({ id: entry.id, rowId: row.id, start: entry.place.start }))
            .sort((a, b) => a.start - b.start),
    ),
);
/** The block that holds the tab stop: the selected one, else the first. */
const tabStop = computed(() => {
    const ids = focusBlocks.value.map((block) => block.id);
    if (selected.value !== null && ids.includes(selected.value)) return selected.value;
    return ids[0] ?? null;
});

const movable = (block: TimelineBlock) => !props.readonly && !block.locked;

function words(block: TimelineBlock, place: TimelinePlace) {
    return timelineWords(block.title, rowOf(place.rowId)?.label ?? '', place);
}
const nameOf = (block: TimelineBlock, place: TimelinePlace) =>
    formatLabel(labels.value.timelineRowsBlock, { ...words(block, place) });
const secondLine = (row: TimelineRow) => {
    if (row.secondary !== undefined) return row.secondary;
    const window = windowOf(row.id)!;
    return formatLabel(labels.value.timelineRowsWindow, {
        start: timelineClock(window.start),
        end: timelineClock(window.end),
    });
};
const timeLine = (place: TimelineSpan) =>
    formatLabel(labels.value.timelineRowsWindow, {
        start: timelineClock(place.start),
        end: timelineClock(place.end),
    });

function blockStyle(place: TimelineSpan, lane: number) {
    return {
        insetInlineStart: share(place.start),
        width: `${(timelineShare(place.end, axis.value) - timelineShare(place.start, axis.value)) * 100}%`,
        top: `${TIMELINE_ROWS_PAD + lane * TIMELINE_ROWS_LANE}px`,
        height: `${TIMELINE_ROWS_LANE - TIMELINE_ROWS_PAD}px`,
    };
}

// --- the live regions --------------------------------------------------------------------------------

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
/** The assertive region: the reason a caller refused a change. */
const alertText = ref('');
function sayAlert(text: string): void {
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

// --- focus -------------------------------------------------------------------------------------------

const blockElement = (id: string) =>
    [
        ...(root.value?.querySelectorAll<HTMLElement>('[data-slot="timeline-rows-block"]') ?? []),
    ].find((element) => element.dataset.block === id) ?? null;

/** Puts the focus back on a block after it was drawn in another place. */
function refocus(id: string): void {
    void nextTick(() => {
        const element = blockElement(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });
}

/** The reading direction, from the nearest `dir`, as the calendar reads it. */
const isRtl = (element: Element) => element.closest('[dir]')?.getAttribute('dir') === 'rtl';

// --- the answer ----------------------------------------------------------------------------------------

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** Asks the caller about a drop that changed a block's place, and says the outcome. */
function ask(
    block: TimelineBlock,
    home: TimelinePlace,
    place: TimelinePlace,
    by: 'pointer' | 'key',
    focus: boolean,
) {
    const id = String(block.id);
    const dropped = formatLabel(labels.value.timelineRowsDropped, { ...words(block, place) });
    const cancelled = formatLabel(labels.value.timelineRowsCancelled, { ...words(block, home) });
    const settle = (answer: boolean | string | void) => {
        pending.value = null;
        if (answer === false) say(cancelled);
        else if (typeof answer === 'string') {
            sayAlert(
                formatLabel(labels.value.timelineRowsRefused, {
                    title: block.title,
                    reason: answer,
                }),
            );
        } else say(dropped);
        // Only a drop that asked for the focus takes it back, and only while nothing else holds it:
        // a Tab drop, or a reader who moved on while the answer was awaited, keeps the focus there.
        if (focus) {
            const active = document.activeElement;
            if (active === null || active === document.body || active === blockElement(id)) {
                refocus(id);
            }
        }
    };
    let answer: TimelineRowsAnswer;
    try {
        answer = props.onChange?.({
            id,
            rowId: place.rowId,
            start: timelineClock(place.start),
            end: timelineClock(place.end),
            by,
            block,
            from: {
                rowId: home.rowId,
                start: timelineClock(home.start),
                end: timelineClock(home.end),
            },
        });
    } catch {
        settle(false);
        return;
    }
    if (!isThenable(answer)) {
        settle(answer);
        return;
    }
    pending.value = { id, place };
    answer.then(settle, () => settle(false));
}

const samePlace = (a: TimelinePlace, b: TimelinePlace) =>
    a.rowId === b.rowId && a.start === b.start && a.end === b.end;

// --- the keyboard carry --------------------------------------------------------------------------------

function lift(block: TimelineBlock): void {
    const home = dataPlace(block);
    if (home === null) return;
    const id = String(block.id);
    carry.value = { id, place: home, home, title: block.title };
    say(formatLabel(labels.value.timelineRowsPickedUp, { ...words(block, home) }));
}

function dropCarry(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const block = byId.value.get(current.id);
    if (block === undefined) return;
    if (samePlace(current.place, current.home)) {
        say(formatLabel(labels.value.timelineRowsDropped, { ...words(block, current.place) }));
    } else {
        // Drawn where it was dropped until the caller answers.
        pending.value = { id: current.id, place: current.place };
        ask(block, current.home, current.place, 'key', focus);
    }
    if (focus) refocus(current.id);
}

function cancelCarry(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const block = byId.value.get(current.id);
    if (block !== undefined) {
        say(formatLabel(labels.value.timelineRowsCancelled, { ...words(block, current.home) }));
    }
    if (focus) refocus(current.id);
}

function moveCarry(event: KeyboardEvent, target: HTMLElement): void {
    const current = carry.value;
    if (current === null) return;
    const key = timelineCarryKey(event, isRtl(target));
    if (key === null) return;
    event.preventDefault();
    const next = timelineCarryStep(rowWindows.value, current.place, key, step.value);
    if (samePlace(next, current.place)) return;
    carry.value = { ...current, place: next };
    const block = byId.value.get(current.id);
    if (block !== undefined) {
        say(formatLabel(labels.value.timelineRowsMoved, { ...words(block, next) }));
    }
    if (next.rowId !== current.place.rowId) refocus(current.id);
}

function onBlockKeydown(event: KeyboardEvent, block: TimelineBlock): void {
    const id = String(block.id);
    const target = event.currentTarget as HTMLElement;
    const current = carry.value;
    if (isHeldCarryKey(event) && (event.key === ' ' || current !== null)) {
        event.preventDefault();
        return;
    }
    if (current === null || current.id !== id) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === ' ') {
            event.preventDefault();
            if (!movable(block) || pending.value !== null) return;
            if (drag.state.value.phase !== 'idle') return;
            if (current !== null) cancelCarry(false);
            lift(block);
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            // A held Enter opens once.
            if (!event.shiftKey && !event.repeat) emit('open', block);
            return;
        }
        const key = timelineFocusKey(event, isRtl(target));
        if (key === null) return;
        event.preventDefault();
        const next = timelineFocusMove(
            props.rows.map((row) => row.id),
            focusBlocks.value,
            id,
            key,
        );
        if (next !== null && next !== id) {
            selected.value = next;
            blockElement(next)?.focus();
        }
        return;
    }
    switch (event.key) {
        case ' ':
        case 'Enter':
            event.preventDefault();
            dropCarry(true);
            return;
        case 'Tab':
            dropCarry(false);
            return;
        case 'Home':
        case 'End':
        case 'PageUp':
        case 'PageDown':
            event.preventDefault();
            return;
        default:
            moveCarry(event, target);
    }
}

/** The focus-out check that is waiting, cleared by the next one and on unmount. */
let carryFocusCheck: ReturnType<typeof setTimeout> | undefined;
/** The focus leaving the carried block, by anything but Tab, puts it back. */
function onBlockFocusout(): void {
    const current = carry.value;
    if (current === null) return;
    clearTimeout(carryFocusCheck);
    // Later than the refocus after a move to another row, which happens in a microtask.
    carryFocusCheck = setTimeout(() => {
        carryFocusCheck = undefined;
        if (carry.value === current && document.activeElement !== blockElement(current.id)) {
            cancelCarry(false);
        }
    }, 0);
}

// The carried block leaving the blocks ends the carry, and says so.
watch(
    () => carry.value !== null && !byId.value.has(carry.value.id),
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        say(formatLabel(labels.value.timelineRowsRemoved, { title: current.title }));
    },
);

// While a block is carried, an Escape from anywhere in the rows puts it back and is hidden from a
// dialog or a panel round them (core's `carryEscapeGuard`); the next Escape is theirs.
const carryGuard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancelCarry(event.target === blockElement(current.id));
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? carryGuard.arm() : carryGuard.disarm()),
);

// --- the pointer -------------------------------------------------------------------------------------

const axisElements = new Map<string, HTMLElement>();
function setAxis(rowId: string, element: unknown): void {
    if (element instanceof HTMLElement) axisElements.set(rowId, element);
    else axisElements.delete(rowId);
}
/** The press that started a drag: the block, what it moves, the minute it was pressed at. */
let pressed: { id: string; kind: TimelineDragKind; at: number; home: TimelinePlace } | null = null;

/** Minutes on the axis at a viewport `x`, over `element`'s box in its reading direction. */
function minutesAt(element: Element | undefined, x: number): number | null {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (!(rect.width > 0)) return null;
    const along = isRtl(element) ? (rect.right - x) / rect.width : (x - rect.left) / rect.width;
    return axis.value.start + along * (axis.value.end - axis.value.start);
}

function draggedPlace(state: DragState): TimelinePlace | null {
    if (pressed === null || state.point === null) return null;
    const at = minutesAt(axisElements.get(pressed.home.rowId), state.point.x);
    if (at === null) return null;
    const delta = at - pressed.at;
    const home = pressed.home;
    if (pressed.kind !== 'move') {
        return {
            rowId: home.rowId,
            ...timelineDrag(home, pressed.kind, delta, windowOf(home.rowId)!, step.value),
        };
    }
    // Snapped, then clamped into the row under the pointer when it holds the block.
    const moved = timelineDrag(
        home,
        'move',
        delta,
        { start: -Infinity, end: Infinity },
        step.value,
    );
    return timelineRowPlace(
        rowWindows.value,
        { rowId: home.rowId, ...moved },
        state.target?.container ?? null,
    );
}

const drag = usePointerDrag(box, {
    containers: () =>
        props.rows.flatMap((row) => {
            const element = axisElements.get(row.id);
            return element ? [{ id: row.id, element, items: [] }] : [];
        }),
    axis: 'both',
    reach: Number.MAX_SAFE_INTEGER,
    cursor: 'grabbing',
    onChange: (state) => {
        if (state.phase !== 'dragging' || pressed === null) return;
        const place = draggedPlace(state);
        if (place !== null) dragged.value = { id: pressed.id, place };
    },
    onDrop: () => {
        const current = dragged.value;
        const press = pressed;
        dragged.value = null;
        pressed = null;
        if (current === null || press === null) return;
        const block = byId.value.get(current.id);
        if (block === undefined || samePlace(current.place, press.home)) return;
        const focused = document.activeElement === blockElement(current.id);
        pending.value = { id: current.id, place: current.place };
        ask(block, press.home, current.place, 'pointer', focused);
    },
    onCancel: () => {
        dragged.value = null;
        pressed = null;
    },
});

function onBlockPointerdown(event: PointerEvent, block: TimelineBlock): void {
    const id = String(block.id);
    if (!movable(block) || pending.value !== null || carry.value !== null) return;
    const home = dataPlace(block);
    const element = event.currentTarget;
    if (home === null || !(element instanceof HTMLElement)) return;
    if (drag.state.value.phase === 'idle') {
        const edge =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>('[data-slot="timeline-rows-handle"]')?.dataset
                      .edge
                : undefined;
        const at = minutesAt(axisElements.get(home.rowId), event.clientX);
        if (at === null) return;
        const kind: TimelineDragKind = edge === 'start' ? 'start' : edge === 'end' ? 'end' : 'move';
        pressed = { id, kind, at, home };
    }
    const rect = element.getBoundingClientRect();
    drag.press(event, id, {
        origin: {
            container: home.rowId,
            rect: {
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height,
            },
        },
    });
}

/** A press selects; core's pointer engine swallows the click a drag's release makes. */
function onBlockClick(block: TimelineBlock): void {
    selected.value = String(block.id);
}

const copy = computed(() => {
    const current = dragged.value;
    if (current === null || drag.state.value.phase !== 'dragging') return null;
    const block = byId.value.get(current.id);
    return block === undefined ? null : { block, place: current.place };
});

onBeforeUnmount(() => {
    carryGuard.dispose();
    clearTimeout(carryFocusCheck);
    carryFocusCheck = undefined;
});

const rootClass = computed(() => cn(TIMELINE_ROWS_ROOT, props.class));
</script>

<template>
    <div ref="root" v-bind="$attrs" data-slot="timeline-rows" :class="rootClass">
        <div ref="box" :class="TIMELINE_ROWS_BOX">
            <div :class="TIMELINE_ROWS_SCROLL">
                <div :class="TIMELINE_ROWS_CONTENT">
                    <div
                        aria-hidden="true"
                        data-slot="timeline-rows-head"
                        :class="TIMELINE_ROWS_HEAD"
                    >
                        <div :class="TIMELINE_ROWS_HEAD_LABEL" />
                        <div :class="TIMELINE_ROWS_HEAD_AXIS">
                            <span
                                v-for="mark in hourMarks"
                                :key="mark.at"
                                :class="TIMELINE_ROWS_HOUR_LABEL"
                                :style="{ insetInlineStart: mark.share }"
                                >{{ mark.text }}</span
                            >
                        </div>
                    </div>
                    <div
                        v-for="(entry, rowIndex) in layout"
                        :key="entry.row.id"
                        role="group"
                        :aria-labelledby="
                            secondLine(entry.row) !== ''
                                ? `${rootId}-row-${rowIndex} ${rootId}-window-${rowIndex}`
                                : `${rootId}-row-${rowIndex}`
                        "
                        data-slot="timeline-rows-row"
                        :data-row="entry.row.id"
                        :class="TIMELINE_ROWS_ROW"
                    >
                        <div data-slot="timeline-rows-label" :class="TIMELINE_ROWS_LABEL">
                            <span
                                :id="`${rootId}-row-${rowIndex}`"
                                :class="TIMELINE_ROWS_LABEL_TEXT"
                                >{{ entry.row.label }}</span
                            >
                            <span
                                v-if="secondLine(entry.row) !== ''"
                                :id="`${rootId}-window-${rowIndex}`"
                                :class="TIMELINE_ROWS_LABEL_SECONDARY"
                                >{{ secondLine(entry.row) }}</span
                            >
                        </div>
                        <div
                            :ref="(element) => setAxis(entry.row.id, element)"
                            data-slot="timeline-rows-axis"
                            :class="TIMELINE_ROWS_AXIS"
                            :style="{ height: `${entry.height}px` }"
                        >
                            <span
                                v-for="mark in hourMarks"
                                :key="mark.at"
                                aria-hidden="true"
                                :class="TIMELINE_ROWS_HOUR_LINE"
                                :style="{ insetInlineStart: mark.share }"
                            />
                            <span
                                v-if="entry.window.start > axis.start"
                                aria-hidden="true"
                                data-slot="timeline-rows-closed"
                                :class="cn(TIMELINE_ROWS_CLOSED, TIMELINE_ROWS_CLOSED_BEFORE)"
                                :style="{ insetInlineStart: 0, width: share(entry.window.start) }"
                            />
                            <span
                                v-if="entry.window.end < axis.end"
                                aria-hidden="true"
                                data-slot="timeline-rows-closed"
                                :class="cn(TIMELINE_ROWS_CLOSED, TIMELINE_ROWS_CLOSED_AFTER)"
                                :style="{
                                    insetInlineStart: share(entry.window.end),
                                    insetInlineEnd: 0,
                                }"
                            />
                            <button
                                v-for="item in entry.blocks"
                                :key="item.id"
                                type="button"
                                data-slot="timeline-rows-block"
                                :data-block="item.id"
                                :data-selected="selected === item.id ? '' : undefined"
                                :data-carried="carry?.id === item.id ? '' : undefined"
                                :tabindex="tabStop === item.id ? 0 : -1"
                                :aria-label="nameOf(item.block, item.place)"
                                :aria-describedby="movable(item.block) ? instructionsId : undefined"
                                :aria-busy="pending?.id === item.id ? 'true' : undefined"
                                :class="
                                    cn(
                                        TIMELINE_ROWS_BLOCK,
                                        blockTone(item.block.tone).wash,
                                        TIMELINE_ROWS_EDGE,
                                        movable(item.block) && TIMELINE_ROWS_BLOCK_MOVABLE,
                                        selected === item.id &&
                                            movable(item.block) &&
                                            carry === null &&
                                            TIMELINE_ROWS_BLOCK_OPEN,
                                        carry?.id === item.id && TIMELINE_ROWS_LIFTED,
                                        copy?.block === item.block && TIMELINE_ROWS_BLOCK_GHOST,
                                    )
                                "
                                :style="{
                                    ...blockTone(item.block.tone).style,
                                    ...blockStyle(item.place, item.lane),
                                }"
                                @keydown="onBlockKeydown($event, item.block)"
                                @focus="selected = item.id"
                                @focusout="onBlockFocusout"
                                @pointerdown="onBlockPointerdown($event, item.block)"
                                @click="onBlockClick(item.block)"
                                @dblclick="emit('open', item.block)"
                            >
                                <slot
                                    name="block"
                                    :block="item.block"
                                    :row="entry.row"
                                    :start="timelineClock(item.place.start)"
                                    :end="timelineClock(item.place.end)"
                                    :moving="carry?.id === item.id"
                                >
                                    <span :class="TIMELINE_ROWS_BLOCK_TITLE">{{
                                        item.block.title
                                    }}</span>
                                    <span :class="TIMELINE_ROWS_BLOCK_TIME">{{
                                        timeLine(item.place)
                                    }}</span>
                                </slot>
                                <template
                                    v-if="
                                        selected === item.id &&
                                        movable(item.block) &&
                                        carry === null
                                    "
                                >
                                    <span
                                        aria-hidden="true"
                                        data-slot="timeline-rows-handle"
                                        data-edge="start"
                                        :class="
                                            cn(TIMELINE_ROWS_HANDLE, TIMELINE_ROWS_HANDLE_START)
                                        "
                                        ><span :class="TIMELINE_ROWS_HANDLE_BAR"
                                    /></span>
                                    <span
                                        aria-hidden="true"
                                        data-slot="timeline-rows-handle"
                                        data-edge="end"
                                        :class="cn(TIMELINE_ROWS_HANDLE, TIMELINE_ROWS_HANDLE_END)"
                                        ><span :class="TIMELINE_ROWS_HANDLE_BAR"
                                    /></span>
                                </template>
                            </button>
                            <div
                                v-if="copy !== null && copy.place.rowId === entry.row.id"
                                aria-hidden="true"
                                data-slot="timeline-rows-copy"
                                :class="TIMELINE_ROWS_COPY"
                                :style="{
                                    insetInlineStart: share(copy.place.start),
                                    width: blockStyle(copy.place, 0).width,
                                }"
                            >
                                <div
                                    :class="
                                        cn(
                                            TIMELINE_ROWS_BLOCK,
                                            blockTone(copy.block.tone).wash,
                                            TIMELINE_ROWS_EDGE,
                                            TIMELINE_ROWS_COPY_BLOCK,
                                            TIMELINE_ROWS_LIFTED,
                                        )
                                    "
                                    :style="blockTone(copy.block.tone).style"
                                >
                                    <slot
                                        name="block"
                                        :block="copy.block"
                                        :row="entry.row"
                                        :start="timelineClock(copy.place.start)"
                                        :end="timelineClock(copy.place.end)"
                                        :moving="true"
                                    >
                                        <span :class="TIMELINE_ROWS_BLOCK_TITLE">{{
                                            copy.block.title
                                        }}</span>
                                        <span :class="TIMELINE_ROWS_BLOCK_TIME">{{
                                            timeLine(copy.place)
                                        }}</span>
                                    </slot>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div
            v-if="carry !== null"
            aria-hidden="true"
            data-slot="timeline-rows-hint"
            :class="TIMELINE_ROWS_HINT"
        >
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['←']" />
                <Keycap :keys="['→']" />
                {{ labels.sortableListHintMove }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['↑']" />
                <Keycap :keys="['↓']" />
                {{ labels.timelineRowsHintRow }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['Shift']" />
                <Keycap :keys="['←']" />
                <Keycap :keys="['→']" />
                {{ labels.timelineRowsHintEnd }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="[labels.sortableListKeySpace]" />
                {{ labels.sortableListHintDrop }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['Esc']" />
                {{ labels.sortableListHintCancel }}
            </span>
        </div>
        <span :id="instructionsId" hidden>{{ labels.timelineRowsInstructions }}</span>
        <span
            data-slot="timeline-rows-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            :class="TIMELINE_ROWS_STATUS"
            >{{ announcement }}</span
        >
        <span
            data-slot="timeline-rows-alert"
            role="alert"
            aria-atomic="true"
            :class="TIMELINE_ROWS_STATUS"
            >{{ alertText }}</span
        >
    </div>
</template>
