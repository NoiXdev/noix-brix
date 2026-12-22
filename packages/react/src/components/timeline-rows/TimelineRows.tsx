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
    type CarryEscapeGuard,
    type DragState,
    type TimelineDragKind,
    type TimelinePlace,
    type TimelineRowWindow,
    type TimelineSpan,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag } from '../../lib/usePointerDrag';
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

export type TimelineRowsProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onChange'> & {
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
     * A block was moved or resized: its id, its row, its new start and end, how, the block and
     * where it was. `false` puts it back; a string puts it back and is said as the reason; a
     * promise is waited for.
     */
    onChange?: (change: TimelineRowsChange) => TimelineRowsAnswer;
    /** The selected block's id, which shows its edge handles (controlled). */
    selected?: string | null;
    /** The selected block's id to start with (uncontrolled). */
    defaultSelected?: string | null;
    /** A press or the focus selected a block. */
    onSelectedChange?: (id: string | null) => void;
    /** A block was opened: Enter on it at rest, or a double click. */
    onOpen?: (block: TimelineBlock) => void;
    /**
     * A block's content, in place of its title and its time: a node, or a function of the block,
     * its row, its drawn start and end and whether it is carried. It is inside the block's button:
     * it must hold nothing that can be pressed or focused.
     */
    block?: ReactNode | ((scope: TimelineBlockScope) => ReactNode);
};

interface Carry {
    id: string;
    place: TimelinePlace;
    home: TimelinePlace;
    title: string;
}

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

const samePlace = (a: TimelinePlace, b: TimelinePlace) =>
    a.rowId === b.rowId && a.start === b.start && a.end === b.end;

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** The reading direction, from the nearest `dir`, as the calendar reads it. */
const isRtl = (element: Element) => element.closest('[dir]')?.getAttribute('dir') === 'rtl';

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
 * (`onOpen`); so does a double click.
 *
 * THE ANSWER. Every drop that changes a block's place calls `onChange` once, with its id, its
 * row, its new start and end, `by` (`'pointer'` or `'key'`), the caller's block and where it was.
 * `true` or nothing keeps it; `false` puts it back and says so as Escape does; a string puts it
 * back and says "{title} was not moved: {reason}" assertively. A promise is waited for: the block
 * stays drawn where it was dropped and none can be moved until it settles, and a rejection or a
 * throw puts it back as `false` does. The rows are the caller's: a kept change is drawn once the
 * caller writes it into `blocks`. A handler written as an expression arrow returns what the
 * expression gives, so `onChange={(change) => setLast(change.id)}` returns nothing and keeps,
 * while `onChange={(change) => change.id}` refuses every change with the id as the reason.
 *
 * READ AS a group per row, named by its label and its second line (two references, so a reader
 * hears a pause between them), holding one button per block whose name is its title, its row and
 * its two times. The blocks are one tab stop with a roving `tabIndex`: ArrowLeft and ArrowRight go
 * to the block before or after in the row, ArrowUp and ArrowDown to the nearest row holding a
 * block, at the block closest in time, Home and End to the row's ends, all clamped. A press or the
 * focus selects a block (`selected`), which shows its edge handles. Buttons rather than a grid,
 * because a block is a single thing to press and move, and the time it spans is said in its name
 * rather than by cells. The hour labels, the hour lines and the closed time are hidden from
 * assistive technology; the row's second line says its window.
 */
export function TimelineRows({
    rows,
    blocks,
    step: stepProp,
    axis: axisProp,
    readonly = false,
    onChange,
    selected: selectedProp,
    defaultSelected = null,
    onSelectedChange,
    onOpen,
    block: blockContent,
    className,
    ref,
    ...rest
}: TimelineRowsProps) {
    const labels = useFamilyLabels(TIMELINE_ROWS_LABELS);
    const rootId = useId();
    const instructionsId = `${rootId}-instructions`;
    const rootRef = useRef<HTMLDivElement | null>(null);
    /** The box the pointer engine guards: its touch scroll and its context menu during a drag. */
    const boxRef = useRef<HTMLDivElement | null>(null);

    const [selectedValue, setSelected] = useControllableState<string | null | undefined>({
        value: selectedProp,
        defaultValue: defaultSelected,
        onChange: (next) => onSelectedChange?.(next ?? null),
    });
    const selected = selectedValue ?? null;

    const step = timelineStep(stepProp);

    /** The rows as the maths reads them; a window that does not read is the whole day. */
    const rowWindows = useMemo<TimelineRowWindow[]>(
        () =>
            rows.map((row) => ({
                id: row.id,
                window: timelineSpan(row.window?.start, row.window?.end) ?? {
                    start: 0,
                    end: 24 * 60,
                },
            })),
        [rows],
    );
    const windowOf = (rowId: string) => rowWindows.find((row) => row.id === rowId)?.window;
    const rowOf = (rowId: string) => rows.find((row) => row.id === rowId);

    // A given axis that does not read falls back to the windows'.
    const givenAxis = axisProp ? timelineSpan(axisProp.start, axisProp.end) : null;
    const axis = timelineAxis(rowWindows, givenAxis);
    const share = (minutes: number) => `${timelineShare(minutes, axis) * 100}%`;
    const hourMarks = timelineHourMarks(axis)
        .filter((at) => at < axis.end)
        .map((at) => ({ at, text: timelineClock(at), share: share(at) }));

    /** A block's place in its data, or `null` when its times or its row do not read. */
    const dataPlace = (block: TimelineBlock): TimelinePlace | null => {
        const span = timelineSpan(block.start, block.end);
        if (span === null || !windowOf(block.rowId)) return null;
        return { rowId: block.rowId, ...span };
    };
    const byId = new Map(blocks.map((block) => [String(block.id), block]));

    // --- the moving block -------------------------------------------------------------------------

    /** The keyboard's carry, held by the carried block's id. */
    const [carry, setCarryState] = useState<Carry | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    /** A drop the caller has not answered yet: the block is drawn where it was dropped. */
    const [pending, setPendingState] = useState<{ id: string; place: TimelinePlace } | null>(null);
    const pendingRef = useRef<{ id: string; place: TimelinePlace } | null>(null);
    const setPending = (next: { id: string; place: TimelinePlace } | null) => {
        pendingRef.current = next;
        setPendingState(next);
    };
    /** The pointer drag's place, while a block is dragged. */
    const [dragged, setDragged] = useState<{ id: string; place: TimelinePlace } | null>(null);
    const draggedRef = useRef<{ id: string; place: TimelinePlace } | null>(null);

    /** Where each block is drawn now: the carry's or the waiting drop's place, else its data's. */
    const shownPlaces = new Map<string, TimelinePlace>();
    for (const block of blocks) {
        const id = String(block.id);
        const data = dataPlace(block);
        if (data === null) continue;
        if (carry?.id === id) shownPlaces.set(id, carry.place);
        else if (pending?.id === id) shownPlaces.set(id, pending.place);
        else shownPlaces.set(id, data);
    }

    /** The block that moves: carried, or dropped and waiting for its answer. */
    const movingId = carry?.id ?? pending?.id ?? null;

    /**
     * Each row's lanes at rest, from the blocks' data. While a block moves the others keep them and
     * it takes the lowest lane free where it is drawn (core's `timelineFreeLane`), so nothing around
     * it jumps; the lanes are worked out anew once the move is settled and the caller's data has it.
     */
    const restLanes = new Map(
        rows.map((row) => {
            const entries = blocks.flatMap((block) => {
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
    );

    /** Each row's drawn blocks with their lanes, and its lane count. */
    const layout = rows.map((row) => {
        const entries = blocks
            .map((block) => ({
                block,
                id: String(block.id),
                place: shownPlaces.get(String(block.id)),
            }))
            .filter(
                (entry): entry is { block: TimelineBlock; id: string; place: TimelinePlace } =>
                    entry.place !== undefined && entry.place.rowId === row.id,
            );
        const rest = restLanes.get(row.id);
        const still = entries
            .filter((entry) => entry.id !== movingId)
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
    });

    /** The blocks in the focus order: by row, then by start. */
    const focusBlocks = layout.flatMap(({ row, blocks: drawn }) =>
        drawn
            .map((entry) => ({ id: entry.id, rowId: row.id, start: entry.place.start }))
            .sort((a, b) => a.start - b.start),
    );
    const focusIds = focusBlocks.map((block) => block.id);
    /** The block that holds the tab stop: the selected one, else the first. */
    const tabStop =
        selected !== null && focusIds.includes(selected) ? selected : (focusIds[0] ?? null);

    const movable = (block: TimelineBlock) => !readonly && !block.locked;

    const words = (block: TimelineBlock, place: TimelinePlace) =>
        timelineWords(block.title, rowOf(place.rowId)?.label ?? '', place);
    const nameOf = (block: TimelineBlock, place: TimelinePlace) =>
        formatLabel(labels.timelineRowsBlock, { ...words(block, place) });
    const secondLine = (row: TimelineRow) => {
        if (row.secondary !== undefined) return row.secondary;
        const window = windowOf(row.id)!;
        return formatLabel(labels.timelineRowsWindow, {
            start: timelineClock(window.start),
            end: timelineClock(window.end),
        });
    };
    const timeLine = (place: TimelineSpan) =>
        formatLabel(labels.timelineRowsWindow, {
            start: timelineClock(place.start),
            end: timelineClock(place.end),
        });

    const blockStyle = (place: TimelineSpan, lane: number) => ({
        insetInlineStart: share(place.start),
        width: `${(timelineShare(place.end, axis) - timelineShare(place.start, axis)) * 100}%`,
        top: `${TIMELINE_ROWS_PAD + lane * TIMELINE_ROWS_LANE}px`,
        height: `${TIMELINE_ROWS_LANE - TIMELINE_ROWS_PAD}px`,
    });

    // --- the live regions -------------------------------------------------------------------------

    const [announcement, setAnnouncement] = useState('');
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    /** The assertive region: the reason a caller refused a change. */
    const [alertText, setAlertText] = useState('');
    const sayAlert = (text: string) =>
        setAlertText((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));

    // --- focus ------------------------------------------------------------------------------------

    const blockElement = (id: string) =>
        [
            ...(rootRef.current?.querySelectorAll<HTMLElement>(
                '[data-slot="timeline-rows-block"]',
            ) ?? []),
        ].find((element) => element.dataset.block === id) ?? null;

    /** A block to put the focus back on once it is drawn in its new place. */
    const refocusRef = useRef<string | null>(null);
    useLayoutEffect(() => {
        const id = refocusRef.current;
        if (id === null) return;
        refocusRef.current = null;
        const element = blockElement(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });
    const [, redraw] = useState(0);
    /** Puts the focus back on a block after it was drawn in another place. */
    const refocus = (id: string) => {
        refocusRef.current = id;
        redraw((count) => count + 1);
    };

    // --- the answer -------------------------------------------------------------------------------

    /** Asks the caller about a drop that changed a block's place, and says the outcome. */
    const ask = (
        block: TimelineBlock,
        home: TimelinePlace,
        place: TimelinePlace,
        by: 'pointer' | 'key',
        focus: boolean,
    ) => {
        const id = String(block.id);
        const dropped = formatLabel(labels.timelineRowsDropped, { ...words(block, place) });
        const cancelled = formatLabel(labels.timelineRowsCancelled, { ...words(block, home) });
        const settle = (answer: boolean | string | void) => {
            setPending(null);
            if (answer === false) say(cancelled);
            else if (typeof answer === 'string') {
                sayAlert(
                    formatLabel(labels.timelineRowsRefused, {
                        title: block.title,
                        reason: answer,
                    }),
                );
            } else say(dropped);
            // Only a drop that asked for the focus takes it back, and only while nothing else holds
            // it: a Tab drop, or a reader who moved on while the answer was awaited, keeps it there.
            if (focus) {
                const active = document.activeElement;
                if (active === null || active === document.body || active === blockElement(id)) {
                    refocus(id);
                }
            }
        };
        let answer: TimelineRowsAnswer;
        try {
            answer = onChange?.({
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
        setPending({ id, place });
        answer.then(settle, () => settle(false));
    };

    // --- the keyboard carry -----------------------------------------------------------------------

    const lift = (block: TimelineBlock) => {
        const home = dataPlace(block);
        if (home === null) return;
        setCarry({ id: String(block.id), place: home, home, title: block.title });
        say(formatLabel(labels.timelineRowsPickedUp, { ...words(block, home) }));
    };

    const dropCarry = (focus: boolean) => {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        const block = byId.get(current.id);
        if (block === undefined) return;
        if (samePlace(current.place, current.home)) {
            say(formatLabel(labels.timelineRowsDropped, { ...words(block, current.place) }));
        } else {
            // Drawn where it was dropped until the caller answers.
            setPending({ id: current.id, place: current.place });
            ask(block, current.home, current.place, 'key', focus);
        }
        if (focus) refocus(current.id);
    };

    const cancelCarry = (focus: boolean) => {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        const block = byId.get(current.id);
        if (block !== undefined) {
            say(formatLabel(labels.timelineRowsCancelled, { ...words(block, current.home) }));
        }
        if (focus) refocus(current.id);
    };

    const moveCarry = (event: ReactKeyboardEvent<HTMLElement>) => {
        const current = carryRef.current;
        if (current === null) return;
        const key = timelineCarryKey(event, isRtl(event.currentTarget));
        if (key === null) return;
        event.preventDefault();
        const next = timelineCarryStep(rowWindows, current.place, key, step);
        if (samePlace(next, current.place)) return;
        setCarry({ ...current, place: next });
        const block = byId.get(current.id);
        if (block !== undefined) {
            say(formatLabel(labels.timelineRowsMoved, { ...words(block, next) }));
        }
        if (next.rowId !== current.place.rowId) refocus(current.id);
    };

    const onBlockKeyDown = (event: ReactKeyboardEvent<HTMLElement>, block: TimelineBlock) => {
        const id = String(block.id);
        const current = carryRef.current;
        if (isHeldCarryKey(event.nativeEvent) && (event.key === ' ' || current !== null)) {
            event.preventDefault();
            return;
        }
        if (current === null || current.id !== id) {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === ' ') {
                event.preventDefault();
                if (!movable(block) || pendingRef.current !== null) return;
                if (drag.state.phase !== 'idle') return;
                if (current !== null) cancelCarry(false);
                lift(block);
                return;
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                // A held Enter opens once.
                if (!event.shiftKey && !event.repeat) onOpen?.(block);
                return;
            }
            const key = timelineFocusKey(event, isRtl(event.currentTarget));
            if (key === null) return;
            event.preventDefault();
            const next = timelineFocusMove(
                rows.map((row) => row.id),
                focusBlocks,
                id,
                key,
            );
            if (next !== null && next !== id) {
                setSelected(next);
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
                moveCarry(event);
        }
    };

    /** The focus-out check that is waiting, cleared by the next one and on unmount. */
    const carryFocusCheck = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** The focus leaving the carried block, by anything but Tab, puts it back. */
    const onBlockBlur = () => {
        const current = carryRef.current;
        if (current === null) return;
        clearTimeout(carryFocusCheck.current);
        // Later than the refocus after a move to another row, which happens after its render.
        carryFocusCheck.current = setTimeout(() => {
            carryFocusCheck.current = undefined;
            if (
                carryRef.current === current &&
                document.activeElement !== blockElement(current.id)
            ) {
                cancelCarry(false);
            }
        }, 0);
    };
    useEffect(() => () => clearTimeout(carryFocusCheck.current), []);

    // The carried block leaving the blocks ends the carry, and says so.
    const carriedGone = carry !== null && !byId.has(carry.id);
    useEffect(() => {
        const current = carryRef.current;
        if (!carriedGone || current === null) return;
        setCarry(null);
        say(formatLabel(labels.timelineRowsRemoved, { title: current.title }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the carried block leaving
    }, [carriedGone]);

    // While a block is carried, an Escape from anywhere in the rows puts it back and is hidden from
    // a dialog or a panel round them (core's `carryEscapeGuard`); the next Escape is theirs.
    const cancelCarryRef = useRef(cancelCarry);
    useLayoutEffect(() => {
        cancelCarryRef.current = cancelCarry;
    });
    const carryGuard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => rootRef.current,
            (event) => {
                const current = carryRef.current;
                if (current !== null) {
                    cancelCarryRef.current(event.target === blockElement(current.id));
                }
            },
        );
        carryGuard.current = made;
        return () => {
            made.dispose();
            carryGuard.current = null;
        };
    }, []);
    const carrying = carry !== null;
    useEffect(() => {
        if (carrying) carryGuard.current?.arm();
        else carryGuard.current?.disarm();
    }, [carrying]);

    // --- the pointer ------------------------------------------------------------------------------

    const axisElements = useRef(new Map<string, HTMLElement>());
    /** The press that started a drag: the block, what it moves, the minute it was pressed at. */
    const pressed = useRef<{
        id: string;
        kind: TimelineDragKind;
        at: number;
        home: TimelinePlace;
    } | null>(null);

    /** Minutes on the axis at a viewport `x`, over `element`'s box in its reading direction. */
    const minutesAt = (element: Element | undefined, x: number): number | null => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        if (!(rect.width > 0)) return null;
        const along = isRtl(element) ? (rect.right - x) / rect.width : (x - rect.left) / rect.width;
        return axis.start + along * (axis.end - axis.start);
    };

    const draggedPlace = (state: DragState): TimelinePlace | null => {
        const press = pressed.current;
        if (press === null || state.point === null) return null;
        const at = minutesAt(axisElements.current.get(press.home.rowId), state.point.x);
        if (at === null) return null;
        const delta = at - press.at;
        const home = press.home;
        if (press.kind !== 'move') {
            return {
                rowId: home.rowId,
                ...timelineDrag(home, press.kind, delta, windowOf(home.rowId)!, step),
            };
        }
        // Snapped, then clamped into the row under the pointer when it holds the block.
        const moved = timelineDrag(home, 'move', delta, { start: -Infinity, end: Infinity }, step);
        return timelineRowPlace(
            rowWindows,
            { rowId: home.rowId, ...moved },
            state.target?.container ?? null,
        );
    };

    const showDragged = (next: { id: string; place: TimelinePlace } | null) => {
        draggedRef.current = next;
        setDragged(next);
    };

    const drag = usePointerDrag(boxRef, {
        containers: () =>
            rows.flatMap((row) => {
                const element = axisElements.current.get(row.id);
                return element ? [{ id: row.id, element, items: [] }] : [];
            }),
        axis: 'both',
        reach: Number.MAX_SAFE_INTEGER,
        cursor: 'grabbing',
        onChange: (state) => {
            const press = pressed.current;
            if (state.phase !== 'dragging' || press === null) return;
            const place = draggedPlace(state);
            if (place !== null) showDragged({ id: press.id, place });
        },
        onDrop: () => {
            const current = draggedRef.current;
            const press = pressed.current;
            showDragged(null);
            pressed.current = null;
            if (current === null || press === null) return;
            const block = byId.get(current.id);
            if (block === undefined || samePlace(current.place, press.home)) return;
            const focused = document.activeElement === blockElement(current.id);
            setPending({ id: current.id, place: current.place });
            ask(block, press.home, current.place, 'pointer', focused);
        },
        onCancel: () => {
            showDragged(null);
            pressed.current = null;
        },
    });

    const onBlockPointerDown = (event: ReactPointerEvent<HTMLElement>, block: TimelineBlock) => {
        const id = String(block.id);
        if (!movable(block) || pendingRef.current !== null || carryRef.current !== null) return;
        const home = dataPlace(block);
        const element = event.currentTarget;
        if (home === null) return;
        if (drag.state.phase === 'idle') {
            const edge =
                event.target instanceof Element
                    ? event.target.closest<HTMLElement>('[data-slot="timeline-rows-handle"]')
                          ?.dataset.edge
                    : undefined;
            const at = minutesAt(axisElements.current.get(home.rowId), event.clientX);
            if (at === null) return;
            const kind: TimelineDragKind =
                edge === 'start' ? 'start' : edge === 'end' ? 'end' : 'move';
            pressed.current = { id, kind, at, home };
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
    };

    /** A press selects; core's pointer engine swallows the click a drag's release makes. */
    const onBlockClick = (block: TimelineBlock) => {
        setSelected(String(block.id));
    };

    const copyBlock =
        dragged !== null && drag.state.phase === 'dragging' ? byId.get(dragged.id) : undefined;
    const copy =
        dragged !== null && copyBlock !== undefined
            ? { block: copyBlock, place: dragged.place }
            : null;

    const content = (scope: TimelineBlockScope, fallback: ReactNode) => {
        if (blockContent === undefined || blockContent === null) return fallback;
        return typeof blockContent === 'function' ? blockContent(scope) : blockContent;
    };

    return (
        <div
            {...rest}
            ref={(element) => {
                rootRef.current = element;
                if (typeof ref === 'function') ref(element);
                else if (ref) ref.current = element;
            }}
            data-slot="timeline-rows"
            className={cn(TIMELINE_ROWS_ROOT, className)}
        >
            <div ref={boxRef} className={TIMELINE_ROWS_BOX}>
                <div className={TIMELINE_ROWS_SCROLL}>
                    <div className={TIMELINE_ROWS_CONTENT}>
                        <div
                            aria-hidden="true"
                            data-slot="timeline-rows-head"
                            className={TIMELINE_ROWS_HEAD}
                        >
                            <div className={TIMELINE_ROWS_HEAD_LABEL} />
                            <div className={TIMELINE_ROWS_HEAD_AXIS}>
                                {hourMarks.map((mark) => (
                                    <span
                                        key={mark.at}
                                        className={TIMELINE_ROWS_HOUR_LABEL}
                                        style={{ insetInlineStart: mark.share }}
                                    >
                                        {mark.text}
                                    </span>
                                ))}
                            </div>
                        </div>
                        {layout.map((entry, rowIndex) => {
                            const second = secondLine(entry.row);
                            const nameId = `${rootId}-row-${rowIndex}`;
                            const windowId = `${rootId}-window-${rowIndex}`;
                            return (
                                <div
                                    key={entry.row.id}
                                    role="group"
                                    aria-labelledby={
                                        second !== '' ? `${nameId} ${windowId}` : nameId
                                    }
                                    data-slot="timeline-rows-row"
                                    data-row={entry.row.id}
                                    className={TIMELINE_ROWS_ROW}
                                >
                                    <div
                                        data-slot="timeline-rows-label"
                                        className={TIMELINE_ROWS_LABEL}
                                    >
                                        <span id={nameId} className={TIMELINE_ROWS_LABEL_TEXT}>
                                            {entry.row.label}
                                        </span>
                                        {second !== '' ? (
                                            <span
                                                id={windowId}
                                                className={TIMELINE_ROWS_LABEL_SECONDARY}
                                            >
                                                {second}
                                            </span>
                                        ) : null}
                                    </div>
                                    <div
                                        ref={(element) => {
                                            if (element) {
                                                axisElements.current.set(entry.row.id, element);
                                            } else axisElements.current.delete(entry.row.id);
                                        }}
                                        data-slot="timeline-rows-axis"
                                        className={TIMELINE_ROWS_AXIS}
                                        style={{ height: `${entry.height}px` }}
                                    >
                                        {hourMarks.map((mark) => (
                                            <span
                                                key={mark.at}
                                                aria-hidden="true"
                                                className={TIMELINE_ROWS_HOUR_LINE}
                                                style={{ insetInlineStart: mark.share }}
                                            />
                                        ))}
                                        {entry.window.start > axis.start ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="timeline-rows-closed"
                                                className={cn(
                                                    TIMELINE_ROWS_CLOSED,
                                                    TIMELINE_ROWS_CLOSED_BEFORE,
                                                )}
                                                style={{
                                                    insetInlineStart: 0,
                                                    width: share(entry.window.start),
                                                }}
                                            />
                                        ) : null}
                                        {entry.window.end < axis.end ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="timeline-rows-closed"
                                                className={cn(
                                                    TIMELINE_ROWS_CLOSED,
                                                    TIMELINE_ROWS_CLOSED_AFTER,
                                                )}
                                                style={{
                                                    insetInlineStart: share(entry.window.end),
                                                    insetInlineEnd: 0,
                                                }}
                                            />
                                        ) : null}
                                        {entry.blocks.map((item) => {
                                            const tone = blockTone(item.block.tone);
                                            const isSelected = selected === item.id;
                                            const isCarried = carry?.id === item.id;
                                            return (
                                                <button
                                                    key={item.id}
                                                    type="button"
                                                    data-slot="timeline-rows-block"
                                                    data-block={item.id}
                                                    data-selected={isSelected ? '' : undefined}
                                                    data-carried={isCarried ? '' : undefined}
                                                    tabIndex={tabStop === item.id ? 0 : -1}
                                                    aria-label={nameOf(item.block, item.place)}
                                                    aria-describedby={
                                                        movable(item.block)
                                                            ? instructionsId
                                                            : undefined
                                                    }
                                                    aria-busy={
                                                        pending?.id === item.id ? true : undefined
                                                    }
                                                    className={cn(
                                                        TIMELINE_ROWS_BLOCK,
                                                        tone.wash,
                                                        TIMELINE_ROWS_EDGE,
                                                        movable(item.block) &&
                                                            TIMELINE_ROWS_BLOCK_MOVABLE,
                                                        isSelected &&
                                                            movable(item.block) &&
                                                            carry === null &&
                                                            TIMELINE_ROWS_BLOCK_OPEN,
                                                        isCarried && TIMELINE_ROWS_LIFTED,
                                                        copy?.block === item.block &&
                                                            TIMELINE_ROWS_BLOCK_GHOST,
                                                    )}
                                                    style={
                                                        {
                                                            ...tone.style,
                                                            ...blockStyle(item.place, item.lane),
                                                        } as CSSProperties
                                                    }
                                                    onKeyDown={(event) =>
                                                        onBlockKeyDown(event, item.block)
                                                    }
                                                    onFocus={() => {
                                                        // As the Vue model does, an unchanged id is not reported.
                                                        if (selected !== item.id)
                                                            setSelected(item.id);
                                                    }}
                                                    onBlur={onBlockBlur}
                                                    onPointerDown={(event) =>
                                                        onBlockPointerDown(event, item.block)
                                                    }
                                                    onClick={() => onBlockClick(item.block)}
                                                    onDoubleClick={() => onOpen?.(item.block)}
                                                >
                                                    {content(
                                                        {
                                                            block: item.block,
                                                            row: entry.row,
                                                            start: timelineClock(item.place.start),
                                                            end: timelineClock(item.place.end),
                                                            moving: isCarried,
                                                        },
                                                        <>
                                                            <span
                                                                className={
                                                                    TIMELINE_ROWS_BLOCK_TITLE
                                                                }
                                                            >
                                                                {item.block.title}
                                                            </span>
                                                            <span
                                                                className={TIMELINE_ROWS_BLOCK_TIME}
                                                            >
                                                                {timeLine(item.place)}
                                                            </span>
                                                        </>,
                                                    )}
                                                    {isSelected &&
                                                    movable(item.block) &&
                                                    carry === null ? (
                                                        <>
                                                            <span
                                                                aria-hidden="true"
                                                                data-slot="timeline-rows-handle"
                                                                data-edge="start"
                                                                className={cn(
                                                                    TIMELINE_ROWS_HANDLE,
                                                                    TIMELINE_ROWS_HANDLE_START,
                                                                )}
                                                            >
                                                                <span
                                                                    className={
                                                                        TIMELINE_ROWS_HANDLE_BAR
                                                                    }
                                                                />
                                                            </span>
                                                            <span
                                                                aria-hidden="true"
                                                                data-slot="timeline-rows-handle"
                                                                data-edge="end"
                                                                className={cn(
                                                                    TIMELINE_ROWS_HANDLE,
                                                                    TIMELINE_ROWS_HANDLE_END,
                                                                )}
                                                            >
                                                                <span
                                                                    className={
                                                                        TIMELINE_ROWS_HANDLE_BAR
                                                                    }
                                                                />
                                                            </span>
                                                        </>
                                                    ) : null}
                                                </button>
                                            );
                                        })}
                                        {copy !== null && copy.place.rowId === entry.row.id ? (
                                            <div
                                                aria-hidden="true"
                                                data-slot="timeline-rows-copy"
                                                className={TIMELINE_ROWS_COPY}
                                                style={{
                                                    insetInlineStart: share(copy.place.start),
                                                    width: blockStyle(copy.place, 0).width,
                                                }}
                                            >
                                                <div
                                                    className={cn(
                                                        TIMELINE_ROWS_BLOCK,
                                                        blockTone(copy.block.tone).wash,
                                                        TIMELINE_ROWS_EDGE,
                                                        TIMELINE_ROWS_COPY_BLOCK,
                                                        TIMELINE_ROWS_LIFTED,
                                                    )}
                                                    style={
                                                        blockTone(copy.block.tone)
                                                            .style as CSSProperties
                                                    }
                                                >
                                                    {content(
                                                        {
                                                            block: copy.block,
                                                            row: entry.row,
                                                            start: timelineClock(copy.place.start),
                                                            end: timelineClock(copy.place.end),
                                                            moving: true,
                                                        },
                                                        <>
                                                            <span
                                                                className={
                                                                    TIMELINE_ROWS_BLOCK_TITLE
                                                                }
                                                            >
                                                                {copy.block.title}
                                                            </span>
                                                            <span
                                                                className={TIMELINE_ROWS_BLOCK_TIME}
                                                            >
                                                                {timeLine(copy.place)}
                                                            </span>
                                                        </>,
                                                    )}
                                                </div>
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
            {carry !== null ? (
                <div
                    aria-hidden="true"
                    data-slot="timeline-rows-hint"
                    className={TIMELINE_ROWS_HINT}
                >
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        {labels.sortableListHintMove}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.timelineRowsHintRow}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['Shift']} />
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        {labels.timelineRowsHintEnd}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.sortableListHintCancel}
                    </span>
                </div>
            ) : null}
            <span id={instructionsId} hidden>
                {labels.timelineRowsInstructions}
            </span>
            <span
                data-slot="timeline-rows-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={TIMELINE_ROWS_STATUS}
            >
                {announcement}
            </span>
            <span
                data-slot="timeline-rows-alert"
                role="alert"
                aria-atomic="true"
                className={TIMELINE_ROWS_STATUS}
            >
                {alertText}
            </span>
        </div>
    );
}
