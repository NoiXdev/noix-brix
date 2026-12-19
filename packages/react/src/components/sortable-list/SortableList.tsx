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
    type CarryEscapeGuard,
    type CarryPlace,
    type DragState,
    type DragTarget,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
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
import { useSortableGroup } from './sortableGroupContext';

export type SortableListProps<T extends SortableItem> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onChange'
> & {
    /** The items in their current order. The caller owns it and takes the new one from `onReorder`. */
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
    /** The new order, after a drop that changed it or a press on a move button. */
    onReorder?: (items: T[]) => void;
    /** A row's content, after the handle; the item's label when not given. */
    renderItem?: (item: T, state: { index: number; lifted: boolean }) => ReactNode;
    /** A nested list under the row's line; put a `SortableList` here. */
    renderList?: (item: T, state: { index: number; lifted: boolean }) => ReactNode;
};

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long the pointer rests on one target before a pointer drag says it. */
const POINTER_REST_MS = 300;

/**
 * The item being carried, its label and where it started, and where it is now, told by its
 * neighbours (core's `CarryPlace`), never by the array it was lifted from; where it was picked
 * up, where a pointer drag's ghost stays; and whether the keys carry it (the rows show the
 * preview order) or a pointer (they stay, and a line shows where it lands).
 */
type Carry = {
    id: string;
    label: string;
    from: number;
    place: CarryPlace;
    home: CarryPlace;
    by: 'key' | 'pointer';
};

/** Whether two targets name the same place. */
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;
const idOf = (item: SortableItem) => item.id;

/**
 * A list a person puts in order, by a pointer or by keyboard on each row's handle and, with
 * `moveButtons`, by a pair of buttons at the row's end. The order is the caller's: `items` in, the new order out as
 * `onReorder`; the list never adds or removes an item, so a hidden item keeps its place.
 *
 * Only the handle starts a move, so a row can carry a checkbox, a switch or row actions through
 * `renderItem`. On a handle, Space or Enter picks the item up, the arrow keys move it one place,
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
 * once when the drag begins without its ids and names: `renderItem` is not called for it, and
 * nothing in it loads or runs (core's `dragCopyOf` lists what it leaves out). The drag is the same
 * carry as the keyboard's: it is said in the same words, drops in the same `onReorder`, and puts
 * the focus on the handle the same way; a place is said once the pointer has rested on it for 300
 * ms, the pick-up, the drop and a cancel at once. Escape, a release out of reach and the drag being
 * cut off (the pointer cancelled, the window left) put the item back; Escape is consumed, so a
 * surrounding dialog or popover panel stays open and the next Escape is theirs. A press on the
 * handle that does not move is a press, as it was; the click a drop's release fires is swallowed.
 *
 * A carry belongs to the carried item's id, not to the array: a parent may re-render, hand over a
 * new array or change its own and render again, and the carry goes on over the items as they are
 * now. It ends, announced as removed, only when that id leaves `items`, and a focus that went
 * with it goes to the row that took its place, else the one above. A held Space or Enter acts
 * once. The dropped line is said on the drop, before the caller applies the order.
 *
 * A row can hold a list of its own under its line, through `renderList`: put a `SortableList`
 * there for a list of lists, two levels deep. Each list reads only its own rows and handles, so a
 * key, a press or a drag in the nested list never moves the outer one, and the copy a pointer
 * drags of such a row is its line only.
 *
 * With a `listId` inside a `SortableGroup`, the list joins the group and an item moves between its
 * lists: the group carries it, asks `onMove` for every drop and draws the announcements and the
 * hint, and the list calls no `onReorder`. Item ids are unique across the group. Without a
 * `listId`, or with no group around it, nothing changes.
 */
export function SortableList<T extends SortableItem>({
    items,
    label,
    surface = 'card',
    moveButtons = false,
    onReorder,
    renderItem,
    renderList,
    listId,
    emptyText,
    className,
    ref,
    ...rest
}: SortableListProps<T>) {
    const labels = useFamilyLabels(SORTABLE_LIST_LABELS);
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const list = useRef<HTMLUListElement | null>(null);
    const copy = useRef<HTMLLIElement | null>(null);
    const copyHost = useRef<HTMLDivElement | null>(null);
    /** The pointer drag, for the calls made before it is declared below. */
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    const [carryState, setCarryState] = useState<Carry | null>(null);
    const carriedItem =
        carryState === null ? undefined : items.find((item) => item.id === carryState.id);
    // The rows are worked out from the items as they are now; a carry whose item has gone is over.
    const carry = carriedItem === undefined ? null : carryState;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    /** Sets the carry, and at once the ref the pointer's callbacks read between two renders. */
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    /** The group the list joins with its `listId`; without both, the list is on its own. */
    const groupFound = useSortableGroup();
    const group = listId === undefined ? null : groupFound;
    const own = useRef({ label, items, surface });
    useLayoutEffect(() => {
        own.current = { label, items, surface };
    });
    // A grouped list tells its group who it is; the group reads the rest live.
    useLayoutEffect(() => {
        if (group === null || listId === undefined) return;
        return group.register({
            id: listId,
            label: () => own.current.label,
            items: () => own.current.items,
            list: () => list.current,
            surface: () => own.current.surface,
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the group's value is per render
    }, [groupFound === null, listId]);
    // The group checks, after every change of the items, that its carried item is still in one.
    useLayoutEffect(() => {
        group?.itemsChanged();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the items say it
    }, [items]);
    const shown: readonly T[] = group
        ? (group.shownFor(listId!, items) as readonly T[])
        : carry === null || carriedItem === undefined || carry.by === 'pointer'
          ? items
          : placeCarried(
                items.filter((item) => item.id !== carry.id),
                carriedItem,
                carry.place,
                idOf,
            );
    const count = shown.length;
    const fixedOf = (list: readonly T[]) => list.map((item) => item.fixed === true);
    const fixed = fixedOf(shown);
    const [announcement, setAnnouncement] = useState('');
    const pendingFocus = useRef<{ id: string; which: 'handle' | 'up' | 'down' } | null>(null);
    /** Where the last carried item the caller removed was, for the focus that went with it. */
    const [removedAt, setRemovedAt] = useState<CarryPlace | null>(null);

    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stopRest = () => {
        clearTimeout(restTimer.current);
        restTimer.current = undefined;
    };
    /** Writes a line to the live region; the same line twice is still a change, so it is read again. */
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    /**
     * Says a pointer drag's target once the pointer has rested on it, not on every row it crosses;
     * a drop, a cancel or a new carry stops it, and a drag that ended meanwhile says nothing.
     */
    const sayAtRest = (text: string) => {
        stopRest();
        restTimer.current = setTimeout(() => {
            if (carryRef.current?.by === 'pointer') say(text);
        }, POINTER_REST_MS);
    };
    useEffect(() => stopRest, []);

    // The carried item leaving the caller's items ends the carry, and says so.
    if (carryState !== null && carriedItem === undefined) {
        setCarryState(null);
        say(formatLabel(labels.sortableListRemoved, { label: carryState.label }));
        // Its row is where the rows show it: the preview place, or a pointer drag's ghost.
        setRemovedAt(carryState.by === 'pointer' ? carryState.home : carryState.place);
    }

    // Only this list's own rows and handles: a nested list's are its own.
    const rowOf = (id: string) =>
        [
            ...(list.current?.querySelectorAll<HTMLElement>(
                ':scope > [data-slot="sortable-list-item"]',
            ) ?? []),
        ].find((row) => row.dataset.item === id);
    const handleOf = (id: string) =>
        rowOf(id)?.querySelector<HTMLElement>(':scope > [data-slot="sortable-list-handle"]') ??
        null;

    // The focus that went with a removed carried item goes to the row that took its place, else to
    // the one above it, else to the list's first handle; a focus elsewhere stays where it is.
    useLayoutEffect(() => {
        // Runs once per removal: each one sets a place of its own.
        if (removedAt === null) return;
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const near = [removedAt.before, removedAt.after]
            .map((id) => (id === null ? null : handleOf(id)))
            .find((found) => found !== null);
        (
            near ??
            list.current?.querySelector<HTMLElement>(
                ':scope > li > [data-slot="sortable-list-handle"]',
            )
        )?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- handleOf reads the live DOM
    }, [removedAt]);

    // Puts the focus back where a move left it, after the rows have moved around it.
    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (pending === null) return;
        pendingFocus.current = null;
        if (pending.which === 'handle') {
            const handle = handleOf(pending.id);
            if (handle !== null && document.activeElement !== handle) handle.focus();
            return;
        }
        // The same move button of the moved row, or its twin where that one has just become disabled.
        const buttons = [
            ...(rowOf(pending.id)?.querySelectorAll<HTMLButtonElement>(
                ':scope > [data-slot="sortable-list-move"] button',
            ) ?? []),
        ];
        const own = buttons[pending.which === 'up' ? 0 : 1];
        const twin = buttons[pending.which === 'up' ? 1 : 0];
        (own !== undefined && !own.disabled ? own : twin)?.focus();
    });

    // While an item is carried, an Escape from anywhere inside the list, a row's own control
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
    // A pointer drag's Escape is the engine's, taken in the same phase and stopped the same way.
    const carrying = carry?.by === 'key';
    useEffect(() => {
        if (carrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [carrying]);

    const handleName = (item: T, index: number) => {
        const name = formatLabel(labels.sortableListHandle, {
            label: item.label,
            position: index + 1,
            count,
        });
        return item.note ? `${name}, ${item.note}` : name;
    };

    const lift = (item: T, index: number, by: Carry['by'] = 'key', place?: CarryPlace) => {
        stopRest();
        const home = carryPlaceOf(items, index, idOf);
        setCarry({ id: item.id, label: item.label, from: index, place: place ?? home, home, by });
        say(
            formatLabel(labels.sortableListPickedUp, {
                label: item.label,
                position: index + 1,
                count: items.length,
            }),
        );
    };

    const drop = (current: Carry, focus: boolean) => {
        stopRest();
        setCarry(null);
        // The order the carry drops, from the caller's current items.
        const item = items.find((entry) => entry.id === current.id);
        if (item === undefined) return;
        const order = placeCarried(
            items.filter((entry) => entry.id !== current.id),
            item,
            current.place,
            idOf,
        );
        const at = order.findIndex((item) => item.id === current.id);
        if (at < 0) return;
        if (order.some((entry, index) => entry.id !== items[index]?.id)) {
            onReorder?.(order);
        }
        say(
            formatLabel(labels.sortableListDropped, {
                label: order[at]!.label,
                position: at + 1,
                count: order.length,
            }),
        );
        if (focus) pendingFocus.current = { id: current.id, which: 'handle' };
    };

    function cancel(current: Carry, focus: boolean): void {
        stopRest();
        setCarry(null);
        // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
        if (current.by === 'pointer') dragRef.current?.cancel();
        const at = items.findIndex((item) => item.id === current.id);
        say(
            formatLabel(labels.sortableListCancelled, {
                label: current.label,
                position: (at >= 0 ? at : current.from) + 1,
                count: items.length,
            }),
        );
        if (focus) pendingFocus.current = { id: current.id, which: 'handle' };
    }
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(current, event.target === handleOf(current.id));
        };
    });

    const onHandleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, item: T, index: number) => {
        // While a pointer drags, the keys move nothing; Space and Enter would press the handle.
        if (carry?.by === 'pointer') {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        // A held Space, Enter or Escape acted on its first keydown; its repeats would toggle it.
        if (isHeldCarryKey(event)) {
            event.preventDefault();
            return;
        }
        const lifted = carry?.id === item.id;
        const action = reorderKeyAction(event.key, lifted);
        // Escape while carrying never reaches the handle: the guard takes it in the window's
        // capture phase and stops it there.
        if (action === null || action === 'cancel') return;
        // A key held with a modifier is the browser's or the system's; Tab is the list's.
        if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) return;
        switch (action) {
            case 'lift':
                // A button would turn Enter into a click; the key already acted.
                event.preventDefault();
                if (carry !== null) cancel(carry, false);
                lift(item, index);
                return;
            case 'move': {
                event.preventDefault();
                const target = reorderTarget(index, event.key as ReorderKey, fixed);
                if (target !== index && carry !== null) {
                    const next = moveItem(shown, index, target);
                    setCarry({ ...carry, place: carryPlaceOf(next, target, idOf) });
                    pendingFocus.current = { id: item.id, which: 'handle' };
                }
                say(formatLabel(labels.sortableListMoved, { position: target + 1, count }));
                return;
            }
            case 'drop':
                event.preventDefault();
                if (carry !== null) drop(carry, true);
                return;
            case 'tab-drop':
                // Dropped where it is; the browser's own Tab then moves on.
                if (carry !== null) drop(carry, false);
                return;
        }
    };

    /**
     * A press that is not a key (a pointer, or a screen reader's own activation) toggles too. A
     * press that lifts puts the focus on the handle, which a click does not do in every browser,
     * so that the arrows, Escape and the blur that cancels all reach it.
     */
    const onHandleClick = (handle: HTMLElement, item: T, index: number) => {
        if (carry?.by === 'pointer') return;
        if (carry?.id === item.id) {
            drop(carry, true);
            return;
        }
        if (carry !== null) cancel(carry, false);
        lift(item, index);
        if (document.activeElement !== handle) handle.focus();
    };

    /** The focus leaving a carried handle by anything but Tab (a press elsewhere) puts it back. */
    const onHandleBlur = (item: T) => {
        const current = carryRef.current;
        if (current?.id !== item.id) return;
        // Later than the refocus after a move, which happens as the rows are committed.
        setTimeout(() => {
            if (carryRef.current === current && document.activeElement !== handleOf(current.id)) {
                cancel(current, false);
            }
        }, 0);
    };

    const stuck = (index: number, key: ReorderKey) => reorderTarget(index, key, fixed) === index;

    const moveBy = (item: T, which: 'up' | 'down') => {
        if (carry !== null) cancel(carry, false);
        const index = items.findIndex((entry) => entry.id === item.id);
        const key: ReorderKey = which === 'up' ? 'ArrowUp' : 'ArrowDown';
        const target = reorderTarget(index, key, fixedOf(items));
        if (index < 0 || target === index) return;
        onReorder?.(moveItem(items, index, target));
        say(formatLabel(labels.sortableListMoved, { position: target + 1, count: items.length }));
        pendingFocus.current = { id: item.id, which };
    };

    /** The place a pointer target names, among the items without the dragged one. */
    const placeOf = (id: string, target: DragTarget) =>
        carryPlaceOfTarget(
            items.filter((item) => item.id !== id),
            target,
            idOf,
        );

    /** The carried item's place follows the drop line, said as the keys say a move. */
    const followPointer = (current: Carry, target: DragTarget) => {
        setCarry({ ...current, place: placeOf(current.id, target) });
        sayAtRest(
            formatLabel(labels.sortableListMoved, {
                position: target.index + 1,
                count: items.length,
            }),
        );
    };

    /** A pointer drag has begun: it picks the item up, as Space does, and the handle takes the focus. */
    const pickUpByPointer = (state: DragState) => {
        const index = items.findIndex((item) => item.id === state.id);
        const item = items[index];
        if (item === undefined) return;
        if (carryRef.current !== null) cancel(carryRef.current, false);
        lift(item, index, 'pointer');
        const current = carryRef.current as Carry | null;
        // The first move may already be past a neighbour.
        if (current !== null && state.target !== null && state.target.index !== index) {
            followPointer(current, state.target);
        }
        const handle = handleOf(item.id);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    };

    const drag = usePointerDrag(root, {
        containers: () => {
            const element = list.current;
            if (element === null) return [];
            const rows = shown.flatMap((item) => {
                const row = rowOf(item.id);
                return row === undefined ? [] : [{ id: item.id, element: row }];
            });
            return [{ id: 'list', element, items: rows }];
        },
        // Nothing passes a fixed item: the line stays within the dragged item's free run.
        constrain: (target, id) => {
            const fixedNow = fixedOf(items);
            const from = items.findIndex((item) => item.id === id);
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
                pickUpByPointer(state);
                return;
            }
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.id !== state.id) return;
            if (state.target !== null && !sameTarget(state.target, previous.target)) {
                followPointer(current, state.target);
            }
        },
        onDrop: ({ id, to }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.id !== id) return;
            drop({ ...current, place: placeOf(id, to) }, true);
        },
        onCancel: ({ id, reason }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.id !== id) return;
            // The Escape is stopped; its repeats are too, as for a carry the keys ended.
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(current, true);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });
    // The parent removing the dragged item ends the drag as well.
    useLayoutEffect(() => {
        if (removedAt !== null) dragRef.current?.cancel();
    }, [removedAt]);
    // A parent that changes the items under a drag moves rows: the engine measures them again.
    useLayoutEffect(() => {
        if (dragRef.current?.state.phase === 'dragging') dragRef.current.remeasure();
    }, [items]);

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';
    const targeted = group !== null && group.targeted(listId!);
    const nests = renderList !== undefined;
    const target = drag.state.target;
    /**
     * Where the drop line is drawn: under the item it lands after, as the mockup draws it, or over
     * the item it lands before when it lands first.
     */
    let dropLine: { id: string; edge: 'before' | 'after' } | null = null;
    if (pointerDragging && target !== null && carry !== null) {
        const place = placeOf(carry.id, target);
        if (place.after !== null) dropLine = { id: place.after, edge: 'after' };
        else if (place.before !== null) dropLine = { id: place.before, edge: 'before' };
    }
    const line = group ? group.dropLineFor(listId!, items) : dropLine;
    // The copy under the pointer: the row's rect at the press, moved by the pointer's travel.
    // It follows every state the engine publishes, a re-measure after a scroll included.
    const dragState = drag.state;
    useLayoutEffect(() => {
        const { origin, translate } = dragState;
        const element = copy.current;
        const anchor = list.current;
        if (element === null || anchor === null || origin === null) return;
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left + translate.x}px`;
        element.style.top = `${origin.top - box.top + translate.y}px`;
        element.style.width = `${origin.width}px`;
        // A row that holds a list is copied as its line only, which sizes itself.
        if (!nests) element.style.height = `${origin.height}px`;
    }, [dragState, pointerDragging, nests]);
    // The copy's content: a picture of the dragged row's, built once when the copy appears
    // (core's `dragCopyOf`), never `renderItem` called a second time.
    const copiedId = pointerDragging ? (carry?.id ?? null) : null;
    useLayoutEffect(() => {
        const host = copyHost.current;
        const source = copiedId === null ? null : rowOf(copiedId)?.querySelector(':scope > div');
        if (host !== null && source != null) host.replaceChildren(...dragCopyOf(source).childNodes);
    }, [copiedId]);

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="sortable-list"
            className={className}
        >
            <ul
                ref={list}
                aria-label={label}
                className={cn(
                    SORTABLE_LIST,
                    pointerDragging || targeted ? SORTABLE_LIST_DRAGGING : undefined,
                    targeted ? SORTABLE_LIST_TARGET : undefined,
                )}
            >
                {/* First, so that a drop line, later in tree order, paints over it in the same layer. */}
                {pointerDragging && carriedItem !== undefined ? (
                    <li
                        ref={copy}
                        data-slot="sortable-list-copy"
                        aria-hidden="true"
                        inert
                        className={cn(
                            SORTABLE_ROW,
                            SORTABLE_ROW_SURFACE[surface],
                            SORTABLE_ROW_LIFTED,
                            SORTABLE_COPY,
                        )}
                    >
                        <span className={SORTABLE_FIXED}>
                            <GripVerticalIcon />
                        </span>
                        <div ref={copyHost} className={SORTABLE_CONTENT} />
                    </li>
                ) : null}
                {shown.map((item, index) => {
                    const carried = group ? group.carriedId() === item.id : carry?.id === item.id;
                    const lifted = group
                        ? group.liftedIn(listId!, item.id)
                        : carried && carry?.by === 'key';
                    const ghost = group ? group.ghostIn(listId!, item.id) : carried && !lifted;
                    return (
                        <li
                            key={item.id}
                            data-slot="sortable-list-item"
                            data-item={item.id}
                            className={cn(
                                SORTABLE_ROW,
                                SORTABLE_ROW_SURFACE[surface],
                                surface === 'card' && index > 0 && !lifted
                                    ? SORTABLE_ROW_RULE
                                    : undefined,
                                lifted ? SORTABLE_ROW_LIFTED : undefined,
                                ghost ? SORTABLE_ROW_GHOST : undefined,
                                nests ? SORTABLE_ROW_NESTS : undefined,
                            )}
                        >
                            {item.fixed ? (
                                <>
                                    <span
                                        data-slot="sortable-list-fixed"
                                        aria-hidden="true"
                                        className={SORTABLE_FIXED}
                                    >
                                        <LockIcon className={SORTABLE_FIXED_ICON} />
                                    </span>
                                    <span className="sr-only">
                                        {formatLabel(labels.sortableListFixed, {
                                            label: item.label,
                                        })}
                                    </span>
                                </>
                            ) : (
                                <button
                                    type="button"
                                    data-slot="sortable-list-handle"
                                    aria-label={handleName(item, index)}
                                    aria-describedby={
                                        group ? group.instructionsId : `${uid}-instructions`
                                    }
                                    aria-pressed={carried ? 'true' : 'false'}
                                    className={SORTABLE_HANDLE}
                                    onKeyDown={(event) =>
                                        group
                                            ? group.keydown(event, listId!, item, index)
                                            : onHandleKeyDown(event, item, index)
                                    }
                                    onKeyUp={(event) => {
                                        // Space already acted on keydown; the click a button makes
                                        // on its keyup is not another press.
                                        if (event.key === ' ') event.preventDefault();
                                    }}
                                    onClick={(event) =>
                                        group
                                            ? group.click(event, listId!, item, index)
                                            : onHandleClick(event.currentTarget, item, index)
                                    }
                                    onBlur={() =>
                                        group ? group.blur(item.id) : onHandleBlur(item)
                                    }
                                    onPointerDown={(event) =>
                                        group
                                            ? group.press(event, listId!, item.id)
                                            : drag.press(event, item.id)
                                    }
                                >
                                    <GripVerticalIcon />
                                </button>
                            )}
                            <div className={SORTABLE_CONTENT}>
                                {renderItem
                                    ? renderItem(item, { index, lifted: carried })
                                    : item.label}
                            </div>
                            {moveButtons && !item.fixed ? (
                                <span data-slot="sortable-list-move" className={SORTABLE_MOVE}>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label={formatLabel(labels.sortableListMoveUp, {
                                            label: item.label,
                                        })}
                                        disabled={stuck(index, 'ArrowUp')}
                                        onClick={() =>
                                            group
                                                ? group.moveBy(listId!, item, 'up')
                                                : moveBy(item, 'up')
                                        }
                                    >
                                        <ChevronUpIcon />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label={formatLabel(labels.sortableListMoveDown, {
                                            label: item.label,
                                        })}
                                        disabled={stuck(index, 'ArrowDown')}
                                        onClick={() =>
                                            group
                                                ? group.moveBy(listId!, item, 'down')
                                                : moveBy(item, 'down')
                                        }
                                    >
                                        <ChevronDownIcon />
                                    </Button>
                                </span>
                            ) : null}
                            {renderList ? (
                                <div data-slot="sortable-list-nested" className={SORTABLE_NESTED}>
                                    {renderList(item, { index, lifted: carried })}
                                </div>
                            ) : null}
                            {line !== null && line.id === item.id ? (
                                <span
                                    data-slot="sortable-list-drop"
                                    aria-hidden="true"
                                    className={cn(SORTABLE_DROP, SORTABLE_DROP_EDGE[line.edge])}
                                />
                            ) : null}
                        </li>
                    );
                })}
                {group && shown.length === 0 ? (
                    group.slotFor(listId!) ? (
                        <li
                            data-slot="sortable-list-slot"
                            aria-hidden="true"
                            className={SORTABLE_SLOT}
                        />
                    ) : (
                        <li data-slot="sortable-list-empty" className={SORTABLE_EMPTY}>
                            {emptyText ?? labels.sortableListEmpty}
                        </li>
                    )
                ) : null}
            </ul>
            {group && group.refusalFor(listId!) !== null ? (
                <div data-slot="sortable-list-refusal" className={SORTABLE_REFUSAL}>
                    {group.refusalFor(listId!)}
                </div>
            ) : null}
            {/* A grouped list's instructions, hint and live regions are its group's. */}
            {group ? null : (
                <>
                    <span id={`${uid}-instructions`} className="sr-only">
                        {labels.sortableListInstructions}
                    </span>
                    {carry?.by === 'key' ? (
                        <div data-slot="sortable-list-hint" className={SORTABLE_HINT}>
                            <span className={SORTABLE_HINT_GROUP}>
                                <Keycap keys={['↑']} />
                                <Keycap keys={['↓']} />
                                {labels.sortableListHintMove}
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
                    <span
                        data-slot="sortable-list-live"
                        role="status"
                        aria-live="polite"
                        aria-atomic="true"
                        className="sr-only"
                    >
                        {announcement}
                    </span>
                </>
            )}
        </div>
    );
}
