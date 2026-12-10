import {
    carryEscapeGuard,
    carryPlaceOf,
    formatLabel,
    isHeldCarryKey,
    moveItem,
    placeCarried,
    reorderKeyAction,
    reorderTarget,
    type CarryEscapeGuard,
    type CarryPlace,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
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
    /** The new order, after a drop that changed it or a press on a move button. */
    onReorder?: (items: T[]) => void;
    /** A row's content, after the handle; the item's label when not given. */
    renderItem?: (item: T, state: { index: number; lifted: boolean }) => ReactNode;
};

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/**
 * The item being carried, its label and where it started, and where it is now, told by its
 * neighbours (core's `CarryPlace`), never by the array it was lifted from.
 */
type Carry = { id: string; label: string; from: number; place: CarryPlace };
const idOf = (item: SortableItem) => item.id;

/**
 * A list a person puts in order, by keyboard on each row's handle and, with `moveButtons`, by a
 * pair of buttons at the row's end. The order is the caller's: `items` in, the new order out as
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
 * contract's words. Pointer dragging is not part of this version.
 *
 * A carry belongs to the carried item's id, not to the array: a parent may re-render, hand over a
 * new array or change its own and render again, and the carry goes on over the items as they are
 * now. It ends, announced as removed, only when that id leaves `items`, and a focus that went
 * with it goes to the row that took its place, else the one above. A held Space or Enter acts
 * once. The dropped line is said on the drop, before the caller applies the order.
 */
export function SortableList<T extends SortableItem>({
    items,
    label,
    surface = 'card',
    moveButtons = false,
    onReorder,
    renderItem,
    className,
    ref,
    ...rest
}: SortableListProps<T>) {
    const labels = useUiLabels();
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const [carryState, setCarry] = useState<Carry | null>(null);
    const carriedItem =
        carryState === null ? undefined : items.find((item) => item.id === carryState.id);
    // The rows are worked out from the items as they are now; a carry whose item has gone is over.
    const carry = carriedItem === undefined ? null : carryState;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    const shown: readonly T[] =
        carry === null || carriedItem === undefined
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

    /** Writes a line to the live region; the same line twice is still a change, so it is read again. */
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));

    // The carried item leaving the caller's items ends the carry, and says so.
    if (carryState !== null && carriedItem === undefined) {
        setCarry(null);
        say(formatLabel(labels.sortableListRemoved, { label: carryState.label }));
        setRemovedAt(carryState.place);
    }

    const rowOf = (id: string) =>
        [
            ...(root.current?.querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]') ??
                []),
        ].find((row) => row.dataset.item === id);
    const handleOf = (id: string) =>
        rowOf(id)?.querySelector<HTMLElement>('[data-slot="sortable-list-handle"]') ?? null;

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
            near ?? root.current?.querySelector<HTMLElement>('[data-slot="sortable-list-handle"]')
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
                '[data-slot="sortable-list-move"] button',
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
    const carrying = carry !== null;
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

    const lift = (item: T, index: number) => {
        setCarry({
            id: item.id,
            label: item.label,
            from: index,
            place: carryPlaceOf(items, index, idOf),
        });
        say(
            formatLabel(labels.sortableListPickedUp, {
                label: item.label,
                position: index + 1,
                count: items.length,
            }),
        );
    };

    const drop = (current: Carry, focus: boolean) => {
        setCarry(null);
        // The order as the rows show it now, from the caller's current items.
        const order = shown.slice();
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
        setCarry(null);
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
            <ul aria-label={label} className={SORTABLE_LIST}>
                {shown.map((item, index) => {
                    const lifted = carry?.id === item.id;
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
                                    aria-describedby={`${uid}-instructions`}
                                    aria-pressed={lifted ? 'true' : 'false'}
                                    className={SORTABLE_HANDLE}
                                    onKeyDown={(event) => onHandleKeyDown(event, item, index)}
                                    onKeyUp={(event) => {
                                        // Space already acted on keydown; the click a button makes
                                        // on its keyup is not another press.
                                        if (event.key === ' ') event.preventDefault();
                                    }}
                                    onClick={(event) =>
                                        onHandleClick(event.currentTarget, item, index)
                                    }
                                    onBlur={() => onHandleBlur(item)}
                                >
                                    <GripVerticalIcon />
                                </button>
                            )}
                            <div className={SORTABLE_CONTENT}>
                                {renderItem ? renderItem(item, { index, lifted }) : item.label}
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
                                        onClick={() => moveBy(item, 'up')}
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
                                        onClick={() => moveBy(item, 'down')}
                                    >
                                        <ChevronDownIcon />
                                    </Button>
                                </span>
                            ) : null}
                        </li>
                    );
                })}
            </ul>
            <span id={`${uid}-instructions`} className="sr-only">
                {labels.sortableListInstructions}
            </span>
            {carry !== null ? (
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
        </div>
    );
}
