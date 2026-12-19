import {
    SORTABLE_LIST_LABELS,
    carryEscapeGuard,
    carryPlaceOf,
    carryPlaceOfTarget,
    dragCopyOf,
    formatLabel,
    groupTarget,
    isHeldCarryKey,
    moveItem,
    nearestGroupPlace,
    placeCarried,
    reorderKeyAction,
    reorderTarget,
    type CarryEscapeGuard,
    type CarryPlace,
    type DragPlace,
    type DragTarget,
    type ReorderKey,
    type SortableGroupKey,
    type SortableGroupList,
    type SortableGroupPlace,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { GripVerticalIcon } from '../icon';
import { Keycap } from '../keycap';
import {
    SortableGroupContextValue,
    type SortableGroupContext,
    type SortableGroupEntry,
} from './sortableGroupContext';
import type { SortableItem, SortableMove, SortableMoveAnswer } from './sortableItem';
import {
    SORTABLE_CONTENT,
    SORTABLE_COPY,
    SORTABLE_FIXED,
    SORTABLE_GROUP_DRAGGING,
    SORTABLE_HINT,
    SORTABLE_HINT_GROUP,
    SORTABLE_ROW,
    SORTABLE_ROW_LIFTED,
    SORTABLE_ROW_SURFACE,
} from './sortableListClasses';

export type SortableGroupProps<T extends SortableItem> = Omit<
    ComponentPropsWithRef<'div'>,
    'children'
> & {
    /** Names the group, a `group` around its lists; each list keeps its own name. */
    label: string;
    /** Asked on every drop that changes a place; a string refuses it with that reason. */
    onMove?: (move: SortableMove<T>) => SortableMoveAnswer;
    /** Whether an item may land in a list; asked before a carry offers that list. */
    accepts?: (item: T, to: string) => boolean;
    /** The lists, laid out in an element of your own. */
    children?: ReactNode;
};

/**
 * The item carried, where it was lifted (`home`, its list and index among that list's items
 * without it) and where it is shown now (`at`, a list and a place told by its neighbours).
 */
type GroupCarry = {
    id: string;
    label: string;
    home: { list: string; index: number };
    at: { list: string; place: CarryPlace };
    /** Where it was lifted, told by its neighbours: where a pointer drag's ghost stays. */
    homePlace: CarryPlace;
    by: 'key' | 'pointer';
};

/** How long the pointer rests on one target before a pointer drag says it. */
const POINTER_REST_MS = 300;

/** A carry as the engine reads it before the drag has begun: the item and where it was pressed. */
const pressedCarry = (id: string, from: DragPlace): GroupCarry => ({
    id,
    label: '',
    home: { list: from.container, index: from.index },
    at: { list: from.container, place: { after: null, before: null, slot: from.index } },
    homePlace: { after: null, before: null, slot: from.index },
    by: 'pointer',
});

/** Whether two targets name the same place. */
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const idOf = (item: SortableItem) => item.id;
const GROUP_KEYS = new Set<string>([
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
    'Home',
    'End',
]);

/**
 * Connects sortable lists, so that an item moves from one to another by the keys and by a
 * pointer. A `SortableList` inside it joins it with a `listId`; one without a `listId`, such as
 * the outer list of a list of lists, stays out of it, and its rows' nested lists may join. Item
 * ids are unique across the group: an item is found by its id in whichever list holds it.
 *
 * A grouped list calls no `onReorder`: every drop that changes a place, in its own list or
 * another, and every press on a move button asks `onMove`, which moves the item in the caller's
 * data or answers with a reason that refuses it. A refused item goes back, the focus stays on its
 * handle, the reason is announced assertively and drawn under the list that refused it for 6
 * seconds or until the next lift. A drop where the item started asks nothing. While an answer is
 * pending the item stays where it was dropped and no carry starts. `accepts` refuses a list in
 * advance: the keys pass it by and a pointer over it lands nowhere new. A grouped list needs
 * `onMove` to keep a crossing: without it nothing moves the item, so it goes back where it was
 * and the drop is said as a cancel.
 *
 * On a handle, ArrowUp and ArrowDown move one place and cross into the next list at a list's end,
 * ArrowLeft and ArrowRight go to the nearest place of the previous or next list in the reading
 * direction, and Home and End stay within the list; every step is said with the list's name, in
 * one polite live region of the group's. The group's hint bar is drawn under its content while
 * the keys carry, so lay the lists out in an element of your own inside the group.
 *
 * One pointer engine drags an item between all the lists (core's `createPointerDrag`, ADR 0028),
 * on both axes, so a list beside another is reached. The row stays where it was as a ghost, the
 * list it would land in takes the target bar and the drop line, or the dashed slot when it is
 * empty, and the copy is drawn in the group's root, so a card around a list does not clip it.
 * Over a list that does not accept the item, or that has no free place, the drop lands where the
 * item came from and asks nothing.
 *
 * The root keeps its own `role="group"` and its `aria-label` from `label` over a caller's props,
 * where the Vue twin lets a fallthrough attribute win.
 */
export function SortableGroup<T extends SortableItem>({
    label,
    onMove,
    accepts,
    children,
    className,
    ref,
    ...rest
}: SortableGroupProps<T>) {
    const labels = useFamilyLabels(SORTABLE_LIST_LABELS);
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const entries = useRef<SortableGroupEntry[]>([]);
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    /** The surface the dragged row's list draws, which its copy takes. */
    const [copySurface, setCopySurface] = useState<'card' | 'popover'>('card');
    const [carryState, setCarryState] = useState<GroupCarry | null>(null);
    const carryRef = useRef<GroupCarry | null>(null);
    /** Sets the carry, and at once the ref the handlers read between two renders. */
    const setCarry = (next: GroupCarry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const carry = carryState;
    const [pendingState, setPendingState] = useState<GroupCarry | null>(null);
    const pendingRef = useRef<GroupCarry | null>(null);
    const setPending = (next: GroupCarry | null) => {
        pendingRef.current = next;
        setPendingState(next);
    };
    const [announcement, setAnnouncement] = useState('');
    const [alertText, setAlertText] = useState('');
    const [refusal, setRefusal] = useState<{ list: string; text: string } | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** Where the focus goes after this render: a handle, or a move button of a row. */
    const pendingFocus = useRef<{
        id: string;
        which: 'handle' | 'up' | 'down';
        scroll?: boolean;
    } | null>(null);
    /** Where a carried item the caller removed was, for the focus that went with it. */
    const [removedAt, setRemovedAt] = useState<{ list: string; place: CarryPlace } | null>(null);
    const live = useRef({ onMove, accepts });
    useLayoutEffect(() => {
        live.current = { onMove, accepts };
    });

    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    const sayAlert = (text: string) =>
        setAlertText((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    const clearRefusal = () => {
        clearTimeout(refusalTimer.current);
        setRefusal(null);
    };
    useEffect(() => () => clearTimeout(refusalTimer.current), []);

    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** Says a pointer drag's target once the pointer has rested on it, not on every row it crosses. */
    const sayAtRest = (text: string) => {
        stopRest();
        restTimer.current = setTimeout(() => say(text), POINTER_REST_MS);
    };
    function stopRest(): void {
        clearTimeout(restTimer.current);
        restTimer.current = undefined;
    }
    useEffect(() => () => clearTimeout(restTimer.current), []);

    /** The lists in document order, read each time, never in the order they joined. */
    const ordered = () =>
        entries.current.slice().sort((a, b) => {
            const one = a.list();
            const two = b.list();
            if (one === null || two === null || one === two) return 0;
            return one.compareDocumentPosition(two) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
        });
    const entryOf = (list: string) => entries.current.find((entry) => entry.id === list);

    /** The item as the caller has it now, in whichever list holds it. */
    const findItem = (id: string) => {
        for (const entry of entries.current) {
            const items = entry.items();
            const index = items.findIndex((item) => item.id === id);
            if (index >= 0) return { list: entry.id, item: items[index]!, index };
        }
        return null;
    };

    const shownItems = (current: GroupCarry, list: string, items: readonly SortableItem[]) => {
        const found = findItem(current.id);
        if (found === null) return items;
        const others = items.filter((item) => item.id !== current.id);
        return current.at.list === list
            ? placeCarried(others, found.item, current.at.place, idOf)
            : others;
    };
    const atIndex = (current: GroupCarry) => {
        const entry = entryOf(current.at.list);
        if (entry === undefined) return 0;
        const at = shownItems(current, current.at.list, entry.items()).findIndex(
            (item) => item.id === current.id,
        );
        return at < 0 ? 0 : at;
    };
    const homeOf = (current: GroupCarry): SortableGroupPlace => {
        const at = entryOf(current.home.list)
            ?.items()
            .findIndex((item) => item.id === current.id);
        return {
            list: current.home.list,
            index: at !== undefined && at >= 0 ? at : current.home.index,
        };
    };
    const groupLists = (current: GroupCarry): SortableGroupList[] => {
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
                (live.current.accepts?.(found.item as T, entry.id) ?? true),
        }));
    };
    const placeIn = (current: GroupCarry, list: string, index: number): CarryPlace => {
        const others = (entryOf(list)?.items() ?? []).filter((item) => item.id !== current.id);
        return carryPlaceOfTarget(others, { index, before: others[index]?.id ?? null }, idOf);
    };
    const countIn = (current: GroupCarry, list: string) => {
        const entry = entryOf(list);
        return entry === undefined ? 0 : shownItems(current, list, entry.items()).length;
    };
    const labelOf = (list: string) => entryOf(list)?.label() ?? list;

    // Only a grouped list's own rows and handles, in whichever list holds the item.
    const rowOf = (id: string): HTMLElement | null => {
        for (const entry of entries.current) {
            const row = [
                ...(entry
                    .list()
                    ?.querySelectorAll<HTMLElement>(':scope > [data-slot="sortable-list-item"]') ??
                    []),
            ].find((each) => each.dataset.item === id);
            if (row !== undefined) return row;
        }
        return null;
    };
    const handleOf = (id: string) =>
        rowOf(id)?.querySelector<HTMLElement>(':scope > [data-slot="sortable-list-handle"]') ??
        null;
    /** The first handle of the group's lists, in document order. */
    const firstHandle = () =>
        ordered()
            .map((entry) =>
                entry
                    .list()
                    ?.querySelector<HTMLElement>(
                        ':scope > li > [data-slot="sortable-list-handle"]',
                    ),
            )
            .find((found) => found != null) ?? null;

    // Puts the focus where a move left it, after the rows have moved, in whichever list shows it.
    useLayoutEffect(() => {
        const wanted = pendingFocus.current;
        if (wanted === null) return;
        pendingFocus.current = null;
        if (wanted.which === 'handle') {
            const handle = handleOf(wanted.id);
            if (handle !== null && document.activeElement !== handle) handle.focus();
            if (wanted.scroll) {
                rowOf(wanted.id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
            }
            return;
        }
        // The same button of the moved row, or its twin where that one has just become disabled.
        const buttons = [
            ...(rowOf(wanted.id)?.querySelectorAll<HTMLButtonElement>(
                ':scope > [data-slot="sortable-list-move"] button',
            ) ?? []),
        ];
        const own = buttons[wanted.which === 'up' ? 0 : 1];
        const twin = buttons[wanted.which === 'up' ? 1 : 0];
        (own !== undefined && !own.disabled ? own : twin)?.focus();
    });

    // The focus that went with a removed carried item goes to the row that took its place, else
    // to the one above it, else to the list's first handle, else, when the list itself has left,
    // to the first handle of the group; a focus elsewhere stays where it is.
    useLayoutEffect(() => {
        if (removedAt === null) return;
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const near = [removedAt.place.before, removedAt.place.after]
            .map((id) => (id === null ? null : handleOf(id)))
            .find((found) => found !== null);
        (
            near ??
            entryOf(removedAt.list)
                ?.list()
                ?.querySelector<HTMLElement>(':scope > li > [data-slot="sortable-list-handle"]') ??
            firstHandle()
        )?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- handleOf reads the live DOM
    }, [removedAt]);

    const lift = (list: string, item: SortableItem, index: number, by: GroupCarry['by']) => {
        clearRefusal();
        const items = entryOf(list)?.items() ?? [];
        const home = items.findIndex((entry) => entry.id === item.id);
        const from = home >= 0 ? home : index;
        setCarry({
            id: item.id,
            label: item.label,
            home: { list, index: from },
            at: { list, place: carryPlaceOf(items, from, idOf) },
            homePlace: carryPlaceOf(items, from, idOf),
            by,
        });
        say(
            formatLabel(labels.sortableListPickedUpIn, {
                label: item.label,
                list: labelOf(list),
                position: from + 1,
                count: items.length,
            }),
        );
    };

    /** The cancelled line, naming the list the caller's data has the item in. */
    const cancelledLine = (current: GroupCarry) => {
        const found = findItem(current.id);
        const list = found?.list ?? current.home.list;
        return formatLabel(labels.sortableListCancelledIn, {
            label: current.label,
            list: labelOf(list),
            position: (found?.index ?? current.home.index) + 1,
            count: entryOf(list)?.items().length ?? 0,
        });
    };

    function cancel(focus: boolean): void {
        const current = carryRef.current;
        if (current === null) return;
        stopRest();
        setCarry(null);
        // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
        if (current.by === 'pointer') dragRef.current?.cancel();
        say(cancelledLine(current));
        if (focus) pendingFocus.current = { id: current.id, which: 'handle' };
    }

    /**
     * Asks the caller to make `move`, showing `shown` (the item where it was dropped) until the
     * answer. A string is a refusal, drawn under the list that refused and said assertively; a
     * rejection puts the item back as a cancel; anything else is the drop, said by `done`.
     */
    const ask = async (
        move: SortableMove<T>,
        shown: GroupCarry,
        done: string,
        focus: () => void,
    ) => {
        setPending(shown);
        let answer: string | void;
        try {
            answer = await live.current.onMove?.(move);
        } catch {
            setPending(null);
            say(cancelledLine(shown));
            focus();
            return;
        }
        setPending(null);
        if (live.current.onMove === undefined) {
            // Nothing moved the item, so it is where it was: said as a cancel, never as a drop.
            say(cancelledLine(shown));
        } else if (typeof answer === 'string') {
            const reason = answer;
            setRefusal({
                list: move.to,
                text: formatLabel(labels.sortableListRefusedLine, { label: shown.label, reason }),
            });
            clearTimeout(refusalTimer.current);
            refusalTimer.current = setTimeout(() => setRefusal(null), 6000);
            sayAlert(formatLabel(labels.sortableListRefused, { label: shown.label, reason }));
        } else {
            say(done);
        }
        focus();
    };

    const drop = async (focus: boolean) => {
        const current = carryRef.current;
        if (current === null) return;
        stopRest();
        const found = findItem(current.id);
        if (found === null) return;
        const index = atIndex(current);
        const list = current.at.list;
        setCarry(null);
        const done = formatLabel(labels.sortableListDroppedIn, {
            label: current.label,
            list: labelOf(list),
            position: index + 1,
            count: countIn(current, list),
        });
        const home = homeOf(current);
        const refocus = () => {
            if (focus) pendingFocus.current = { id: current.id, which: 'handle' };
        };
        if (list === home.list && index === home.index) {
            say(done);
            refocus();
            return;
        }
        await ask(
            { item: found.item as T, from: found.list, to: list, toIndex: index },
            { ...current, by: 'key' },
            done,
            refocus,
        );
    };

    /** ArrowLeft and ArrowRight follow the reading direction of the group's root. */
    const readingDirection = (): 'ltr' | 'rtl' => {
        const element = root.current;
        if (element === null) return 'ltr';
        const direction =
            getComputedStyle(element).direction ||
            element.closest('[dir]')?.getAttribute('dir') ||
            'ltr';
        return direction === 'rtl' ? 'rtl' : 'ltr';
    };

    // While the keys carry, an Escape from anywhere inside the group, a row's own control
    // included, ends the carry and is hidden from a dialog or a panel around it (core's
    // `carryEscapeGuard`); the next Escape is theirs.
    const onGuardEscape = useRef<(event: globalThis.KeyboardEvent) => void>(() => {});
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => root.current,
            (event) => onGuardEscape.current(event),
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const carrying = carry?.by === 'key';
    useEffect(() => {
        if (carrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [carrying]);
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(event.target === handleOf(current.id));
        };
    });

    /** The carried item's place follows the drop line, said as the keys say a move. */
    const followPointer = (target: DragTarget) => {
        const current = carryRef.current;
        if (current?.by !== 'pointer') return;
        const next = {
            ...current,
            at: { list: target.container, place: placeIn(current, target.container, target.index) },
        };
        setCarry(next);
        sayAtRest(
            formatLabel(labels.sortableListMovedIn, {
                list: labelOf(target.container),
                position: target.index + 1,
                count: countIn(next, target.container),
            }),
        );
    };

    /**
     * The element a list is reached by: its outer row when the list is nested, so a pointer over a
     * section's heading is over that section's list, but only a row inside the group that holds
     * this one list; a row that holds two lists, or one outside the group, would be one box for
     * both, so the list is its own `ul` there.
     */
    const outerOf = (element: HTMLElement): HTMLElement => {
        const row = element.closest<HTMLElement>('[data-slot="sortable-list-item"]');
        const group = root.current;
        if (row === null || group === null || !group.contains(row)) return element;
        const held = entries.current.filter((each) => {
            const list = each.list();
            return list !== null && row.contains(list);
        });
        return held.length === 1 ? row : element;
    };

    const drag = usePointerDrag(root, {
        axis: 'both',
        // Every list, in document order: a nested list is its outer row, so a pointer over a
        // section's heading is over that section's list.
        containers: () =>
            ordered().flatMap((entry) => {
                const element = entry.list();
                if (element === null) return [];
                const rows = entry.items().flatMap((item) => {
                    const row = rowOf(item.id);
                    return row === null ? [] : [{ id: item.id, element: row }];
                });
                return [{ id: entry.id, element: outerOf(element), items: rows }];
            }),
        // Never a refusal: over a list with no place for the item, it lands where it came from.
        constrain: (target, id, from) => {
            const current = carryRef.current?.id === id ? carryRef.current : pressedCarry(id, from);
            const home = homeOf(current);
            const list = groupLists(current).find((entry) => entry.id === target.container);
            const index = list === undefined ? null : nearestGroupPlace(list, target.index, home);
            return index === null
                ? { container: home.list, index: home.index }
                : { container: target.container, index };
        },
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') {
                const found = findItem(state.id);
                if (found === null) return;
                if (carryRef.current !== null) cancel(false);
                lift(found.list, found.item, found.index, 'pointer');
                setCopySurface(entryOf(found.list)?.surface() ?? 'card');
                const handle = handleOf(state.id);
                if (handle !== null && document.activeElement !== handle) handle.focus();
                // The first move may already be past a neighbour.
                const target = state.target;
                if (
                    target !== null &&
                    (target.container !== found.list || target.index !== found.index)
                ) {
                    followPointer(target);
                }
            } else if (state.target !== null && !sameTarget(state.target, previous.target)) {
                followPointer(state.target);
            }
        },
        onDrop: ({ id, to }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.id !== id) return;
            carryRef.current = {
                ...current,
                at: { list: to.container, place: placeIn(current, to.container, to.index) },
            };
            void drop(true);
        },
        onCancel: ({ id, reason }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.id !== id) return;
            // The Escape is stopped; its repeats are too, as for a carry the keys ended.
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(true);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';
    /** The list a pointer drag would land in. */
    const pointerTarget = pointerDragging ? drag.state.target : null;

    /** Where a list draws a pointer drag's line: under the row it lands after, or over the first. */
    const dropLineFor = (list: string, items: readonly SortableItem[]) => {
        if (pointerTarget === null || carry === null || pointerTarget.container !== list) {
            return null;
        }
        const place = carryPlaceOfTarget(
            items.filter((item) => item.id !== carry.id),
            pointerTarget,
            idOf,
        );
        if (place.after !== null) return { id: place.after, edge: 'after' as const };
        return place.before === null ? null : { id: place.before, edge: 'before' as const };
    };

    // The copy under the pointer, placed against the group's root: the row at the press, moved.
    const copy = useRef<HTMLDivElement | null>(null);
    const copyHost = useRef<HTMLDivElement | null>(null);
    const dragState = drag.state;
    useLayoutEffect(() => {
        const { origin, translate } = dragState;
        const element = copy.current;
        const anchor = root.current;
        const current = carryRef.current;
        if (element === null || anchor === null || origin === null || current === null) return;
        // `absolute` places from the padding box, inside the root's own border.
        const box = anchor.getBoundingClientRect();
        const nests = rowOf(current.id)?.querySelector(
            ':scope > [data-slot="sortable-list-nested"]',
        );
        element.style.left = `${origin.left - box.left - anchor.clientLeft + translate.x}px`;
        element.style.top = `${origin.top - box.top - anchor.clientTop + translate.y}px`;
        element.style.width = `${origin.width}px`;
        // A row that holds a list is copied as its line only, which sizes itself.
        if (nests == null) element.style.height = `${origin.height}px`;
    }, [dragState, pointerDragging]);
    // The copy's content: a picture of the dragged row's, built once when the copy appears
    // (core's `dragCopyOf`), never the list's `renderItem` called a second time.
    const copiedId = pointerDragging ? (carry?.id ?? null) : null;
    useLayoutEffect(() => {
        const host = copyHost.current;
        const source = copiedId === null ? null : rowOf(copiedId)?.querySelector(':scope > div');
        if (host !== null && source != null) host.replaceChildren(...dragCopyOf(source).childNodes);
    }, [copiedId]);

    // Whether the group is mounted: a removal check queued as it unmounts runs after it.
    const alive = useRef(false);
    useLayoutEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);

    /**
     * The carried item leaving every list ends the carry, and says so. Asked once the commit is
     * over, so that every list reads its new items and a list that left is out of the document:
     * an item the caller moves from one list to another is in the second one by then.
     */
    const checkRemovedSoon = () => {
        queueMicrotask(() => {
            // A group that has left with its lists has nothing to end and no one to tell.
            if (!alive.current) return;
            const current = carryRef.current;
            if (current === null || findItem(current.id) !== null) return;
            setCarry(null);
            if (current.by === 'pointer') dragRef.current?.cancel();
            say(formatLabel(labels.sortableListRemoved, { label: current.label }));
            // Its row is where the rows showed it: the preview place, or a pointer drag's ghost.
            setRemovedAt(
                current.by === 'pointer'
                    ? { list: current.home.list, place: current.homePlace }
                    : { list: current.at.list, place: current.at.place },
            );
        });
    };

    const context: SortableGroupContext = {
        register(entry) {
            entries.current = [...entries.current, entry];
            return () => {
                entries.current = entries.current.filter((each) => each !== entry);
                // A list that leaves may take the carried item with it.
                checkRemovedSoon();
            };
        },
        shownFor(list, items) {
            const current = carry ?? pendingState;
            if (current === null || current.by === 'pointer') return items;
            return shownItems(current, list, items);
        },
        carriedId: () => carry?.id ?? null,
        liftedIn: (list, id) => carry?.by === 'key' && carry.id === id && carry.at.list === list,
        ghostIn: (list, id) => pointerDragging && carry?.id === id && carry.home.list === list,
        targeted: (list) =>
            carry?.by === 'key' ? carry.at.list === list : pointerTarget?.container === list,
        dropLineFor,
        slotFor(list) {
            const entry = entryOf(list);
            if (pointerTarget?.container !== list || carry === null || entry === undefined) {
                return false;
            }
            return list !== carry.home.list && entry.items().every((item) => item.id === carry.id);
        },
        refusalFor: (list) => (refusal?.list === list ? refusal.text : null),
        pointerDragging: () => pointerDragging,
        itemsChanged() {
            // A caller that changes the items under a drag moves rows: the engine measures again.
            if (dragRef.current?.state.phase === 'dragging') {
                const engine = dragRef.current;
                queueMicrotask(() => engine.remeasure());
            }
            checkRemovedSoon();
        },
        keydown(event, list, item, index) {
            // While an answer is pending, or a pointer drags, the keys move nothing.
            if (pendingRef.current !== null || carryRef.current?.by === 'pointer') {
                if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
                return;
            }
            if (isHeldCarryKey(event)) {
                event.preventDefault();
                return;
            }
            const current = carryRef.current;
            const lifted = current?.id === item.id;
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
                    if (current !== null) cancel(false);
                    lift(list, item, index, 'key');
                    return;
                case 'move': {
                    if (!GROUP_KEYS.has(event.key) || current === null) return;
                    event.preventDefault();
                    const from = { list: current.at.list, index: atIndex(current) };
                    const to = groupTarget(
                        groupLists(current),
                        from,
                        event.key as SortableGroupKey,
                        homeOf(current),
                        readingDirection(),
                    );
                    const crossed = to.list !== from.list;
                    let now = current;
                    if (crossed || to.index !== from.index) {
                        now = {
                            ...current,
                            at: { list: to.list, place: placeIn(current, to.list, to.index) },
                        };
                        setCarry(now);
                        pendingFocus.current = { id: current.id, which: 'handle', scroll: crossed };
                    }
                    say(
                        formatLabel(labels.sortableListMovedIn, {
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
        },
        click(event, list, item, index) {
            if (pendingRef.current !== null || carryRef.current?.by === 'pointer') return;
            if (carryRef.current?.id === item.id) {
                void drop(true);
                return;
            }
            if (carryRef.current !== null) cancel(false);
            lift(list, item, index, 'key');
            const handle = event.currentTarget;
            if (document.activeElement !== handle) handle.focus();
        },
        blur(id) {
            const current = carryRef.current;
            if (current?.id !== id) return;
            // Later than the refocus after a move, even one into another list.
            setTimeout(() => {
                if (carryRef.current === current && document.activeElement !== handleOf(id)) {
                    cancel(false);
                }
            }, 0);
        },
        press(event, _list, id) {
            // No drag starts while a move waits for its answer.
            if (pendingRef.current !== null) return;
            dragRef.current?.press(event, id);
        },
        moveBy(list, item, which) {
            if (pendingRef.current !== null) return;
            if (carryRef.current !== null) cancel(false);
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
                homePlace: carryPlaceOf(items, index, idOf),
                by: 'key',
            };
            const done = formatLabel(labels.sortableListMovedIn, {
                list: labelOf(list),
                position: target + 1,
                count: items.length,
            });
            void ask(
                { item: item as T, from: list, to: list, toIndex: target },
                shown,
                done,
                () => {
                    pendingFocus.current = { id: item.id, which };
                },
            );
        },
        instructionsId: `${uid}-instructions`,
    };

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            role="group"
            aria-label={label}
            data-slot="sortable-group"
            className={cn(className, pointerDragging ? SORTABLE_GROUP_DRAGGING : undefined)}
        >
            {/* First, so that a drop line, later in tree order, paints over it in the same layer. */}
            {pointerDragging ? (
                <div
                    ref={copy}
                    data-slot="sortable-list-copy"
                    aria-hidden="true"
                    inert
                    className={cn(
                        SORTABLE_ROW,
                        SORTABLE_ROW_SURFACE[copySurface],
                        SORTABLE_ROW_LIFTED,
                        SORTABLE_COPY,
                    )}
                >
                    <span className={SORTABLE_FIXED}>
                        <GripVerticalIcon />
                    </span>
                    <div ref={copyHost} className={SORTABLE_CONTENT} />
                </div>
            ) : null}
            <SortableGroupContextValue value={context}>{children}</SortableGroupContextValue>
            <span id={`${uid}-instructions`} className="sr-only">
                {labels.sortableListInstructions} {labels.sortableListGroupInstructions}
            </span>
            <span
                data-slot="sortable-group-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {announcement}
            </span>
            <span
                data-slot="sortable-group-alert"
                role="alert"
                aria-atomic="true"
                className="sr-only"
            >
                {alertText}
            </span>
            {carry?.by === 'key' ? (
                <div data-slot="sortable-group-hint" className={SORTABLE_HINT}>
                    <span className={SORTABLE_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.sortableListHintMove}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        {labels.sortableListHintList}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={SORTABLE_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.sortableListHintCancel}
                    </span>
                </div>
            ) : null}
        </div>
    );
}
