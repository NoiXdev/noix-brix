import {
    DATA_TABLE_LABELS,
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
    type DataTableColumn,
    type DragState,
    type DragTarget,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { GripVerticalIcon, LockIcon } from '../icon';
import { Keycap } from '../keycap';
import {
    COLUMN_MENU_BLANK,
    COLUMN_MENU_CONTENT,
    COLUMN_MENU_COPY,
    COLUMN_MENU_DROP,
    COLUMN_MENU_DROP_EDGE,
    COLUMN_MENU_FIXED,
    COLUMN_MENU_FIXED_ICON,
    COLUMN_MENU_HANDLE,
    COLUMN_MENU_HINT,
    COLUMN_MENU_HINT_GROUP,
    COLUMN_MENU_LIST,
    COLUMN_MENU_LIST_DRAGGING,
    COLUMN_MENU_ROW,
    COLUMN_MENU_ROW_GHOST,
    COLUMN_MENU_ROW_LIFTED,
    COLUMN_MENU_SCROLLER,
} from './columnMenuClasses';

export type ColumnMenuOrderProps = {
    /** The visible columns, the always-visible ones first. */
    rows: DataTableColumn[];
    /** The hidden columns, in definition order. */
    hidden: DataTableColumn[];
    /** The columns matching the search text, or `null` while there is none. */
    matches: DataTableColumn[] | null;
    /** The id of the menu's instructions, which every handle is described by. */
    instructionsId: string;
    /** The keys of `rows` in their new order, once per drop that changed it. */
    onReorder: (keys: string[]) => void;
    /** Every line for the live region, which is the menu's. */
    onAnnounce: (text: string) => void;
    /** A row's checkbox and label. */
    renderRow: (column: DataTableColumn) => ReactNode;
};

type Carry = {
    key: string;
    label: string;
    from: number;
    place: CarryPlace;
    home: CarryPlace;
    by: 'key' | 'pointer';
};

const POINTER_REST_MS = 300;
const keyOf = (column: DataTableColumn) => column.key;
const fixedOf = (columns: readonly DataTableColumn[]) =>
    columns.map((column) => column.alwaysVisible === true);
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;

/**
 * The lists of `ColumnMenu` with `reorder`: private, drawn only while its panel is open, so the
 * pointer drag engine and the Escape guard live exactly as long as the rows they serve.
 *
 * `rows` are the visible columns, the always-visible ones first (each a lock in the handle's place,
 * and nothing passes it), and `hidden` the rest. The carry is the sortable list's, restated over
 * columns and keyed by the column key (core's `placeCarried`): Space or Enter on a handle picks the
 * column up, ArrowUp, ArrowDown, Home and End move it and clamp, Space or Enter drops it, Tab drops
 * it before the browser moves on, and Escape from anywhere in the lists puts it back and is hidden
 * from the panel (core's `carryEscapeGuard`), which stays open. The focus leaving the handle any
 * other way puts it back. A pointer drags by the handle (core's engine): the row stays as a ghost
 * at 40%, a copy follows the pointer and a 2px line marks where it lands. `matches` (the search
 * text) draws the matching rows with no handle at all, and puts a carry back.
 */
export function ColumnMenuOrder({
    rows,
    hidden,
    matches,
    instructionsId,
    onReorder,
    onAnnounce,
    renderRow,
}: ColumnMenuOrderProps) {
    const labels = useFamilyLabels(DATA_TABLE_LABELS);
    const root = useRef<HTMLDivElement | null>(null);
    const list = useRef<HTMLUListElement | null>(null);
    const copy = useRef<HTMLLIElement | null>(null);
    const copyHost = useRef<HTMLDivElement | null>(null);
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    const [carryState, setCarryState] = useState<Carry | null>(null);
    const carriedColumn =
        carryState === null ? undefined : rows.find((row) => row.key === carryState.key);
    // The rows are worked out from the columns as they are now; a carry whose column has gone is over.
    const carry = carriedColumn === undefined ? null : carryState;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const shown: readonly DataTableColumn[] =
        carry === null || carriedColumn === undefined || carry.by === 'pointer'
            ? rows
            : placeCarried(
                  rows.filter((row) => row.key !== carry.key),
                  carriedColumn,
                  carry.place,
                  keyOf,
              );
    const count = shown.length;
    const fixed = fixedOf(shown);
    const pendingFocus = useRef<string | null>(null);

    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stopRest = () => {
        clearTimeout(restTimer.current);
        restTimer.current = undefined;
    };
    const announce = useRef(onAnnounce);
    useLayoutEffect(() => {
        announce.current = onAnnounce;
    });
    const say = (text: string) => announce.current(text);
    const sayAtRest = (text: string) => {
        stopRest();
        restTimer.current = setTimeout(() => {
            if (carryRef.current?.by === 'pointer') say(text);
        }, POINTER_REST_MS);
    };
    useEffect(() => stopRest, []);

    // The carried column leaving the visible ones (the caller hid it) ends the carry, and says so.
    const [removed, setRemoved] = useState<{ label: string } | null>(null);
    if (carryState !== null && carriedColumn === undefined) {
        setCarryState(null);
        setRemoved({ label: carryState.label });
    }
    useEffect(() => {
        if (removed === null) return;
        dragRef.current?.cancel();
        announce.current(formatLabel(labels.sortableListRemoved, { label: removed.label }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per removal, in its words then
    }, [removed]);

    const rowOf = (key: string) =>
        [
            ...(list.current?.querySelectorAll<HTMLElement>('[data-slot="column-menu-row"]') ?? []),
        ].find((row) => row.dataset.item === key);
    const handleOf = (key: string) =>
        rowOf(key)?.querySelector<HTMLElement>('[data-slot="column-menu-handle"]') ?? null;

    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (pending === null) return;
        pendingFocus.current = null;
        const handle = handleOf(pending);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });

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

    const handleName = (column: DataTableColumn, index: number) =>
        formatLabel(labels.sortableListHandle, { label: column.label, position: index + 1, count });

    const lift = (column: DataTableColumn, index: number, by: Carry['by'] = 'key') => {
        stopRest();
        const home = carryPlaceOf(rows, index, keyOf);
        setCarry({ key: column.key, label: column.label, from: index, place: home, home, by });
        say(
            formatLabel(labels.sortableListPickedUp, {
                label: column.label,
                position: index + 1,
                count: rows.length,
            }),
        );
    };

    const drop = (current: Carry, focus: boolean) => {
        stopRest();
        setCarry(null);
        const column = rows.find((row) => row.key === current.key);
        if (column === undefined) return;
        const order = placeCarried(
            rows.filter((row) => row.key !== current.key),
            column,
            current.place,
            keyOf,
        );
        const at = order.findIndex((row) => row.key === current.key);
        if (at < 0) return;
        if (order.some((row, index) => row.key !== rows[index]?.key)) {
            onReorder(order.map(keyOf));
        }
        say(
            formatLabel(labels.sortableListDropped, {
                label: current.label,
                position: at + 1,
                count: order.length,
            }),
        );
        if (focus) pendingFocus.current = current.key;
    };

    function cancel(current: Carry, focus: boolean): void {
        stopRest();
        setCarry(null);
        if (current.by === 'pointer') dragRef.current?.cancel();
        const at = rows.findIndex((row) => row.key === current.key);
        say(
            formatLabel(labels.sortableListCancelled, {
                label: current.label,
                position: (at >= 0 ? at : current.from) + 1,
                count: rows.length,
            }),
        );
        if (focus) pendingFocus.current = current.key;
    }
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(current, event.target === handleOf(current.key));
        };
    });

    // Search text puts a carry back: a filtered list has no unambiguous places.
    const filtering = matches !== null;
    const cancelRef = useRef(cancel);
    useLayoutEffect(() => {
        cancelRef.current = cancel;
    });
    useLayoutEffect(() => {
        const current = carryRef.current;
        if (filtering && current !== null) cancelRef.current(current, false);
    }, [filtering]);
    // The panel closing puts a carry back, and says so.
    useEffect(
        () => () => {
            const current = carryRef.current;
            if (current !== null) cancelRef.current(current, false);
        },
        [],
    );

    const onHandleKeyDown = (
        event: KeyboardEvent<HTMLButtonElement>,
        column: DataTableColumn,
        index: number,
    ) => {
        // While a pointer drags, the keys move nothing; Space and Enter would press the handle.
        if (carry?.by === 'pointer') {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        // A held Space or Enter acted on its first keydown; its repeats would toggle the carry.
        if (isHeldCarryKey(event)) {
            event.preventDefault();
            return;
        }
        const action = reorderKeyAction(event.key, carry?.key === column.key);
        // Escape while carrying never reaches the handle: the guard takes it in the window's
        // capture phase. Every key the handle does not take goes on to the panel, whose arrows
        // move the focus.
        if (action === null || action === 'cancel') return;
        if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) return;
        switch (action) {
            case 'lift':
                event.preventDefault();
                if (carry !== null) cancel(carry, false);
                lift(column, index);
                return;
            case 'move': {
                // Cancelled, which is how the panel knows the arrow moved the row and not the focus.
                event.preventDefault();
                const target = reorderTarget(index, event.key as ReorderKey, fixed);
                if (target !== index && carry !== null) {
                    const next = moveItem(shown, index, target);
                    setCarry({ ...carry, place: carryPlaceOf(next, target, keyOf) });
                    pendingFocus.current = column.key;
                }
                say(formatLabel(labels.sortableListMoved, { position: target + 1, count }));
                return;
            }
            case 'drop':
                event.preventDefault();
                if (carry !== null) drop(carry, true);
                return;
            case 'tab-drop':
                // Dropped where it is; the panel's own Tab then closes it, as Tab always does.
                if (carry !== null) drop(carry, false);
                return;
        }
    };

    /** A press that is not a key toggles too, and puts the focus on the handle. */
    const onHandleClick = (handle: HTMLElement, column: DataTableColumn, index: number) => {
        if (carry?.by === 'pointer') return;
        if (carry?.key === column.key) {
            drop(carry, true);
            return;
        }
        if (carry !== null) cancel(carry, false);
        lift(column, index);
        if (document.activeElement !== handle) handle.focus();
    };

    /** The focus leaving a carried handle by anything but Tab puts the column back. */
    const onHandleBlur = (column: DataTableColumn) => {
        const current = carryRef.current;
        if (current?.key !== column.key) return;
        setTimeout(() => {
            if (carryRef.current === current && document.activeElement !== handleOf(current.key)) {
                cancel(current, false);
            }
        }, 0);
    };

    const placeOf = (key: string, target: DragTarget) =>
        carryPlaceOfTarget(
            rows.filter((row) => row.key !== key),
            target,
            keyOf,
        );

    const followPointer = (current: Carry, target: DragTarget) => {
        setCarry({ ...current, place: placeOf(current.key, target) });
        sayAtRest(
            formatLabel(labels.sortableListMoved, {
                position: target.index + 1,
                count: rows.length,
            }),
        );
    };

    const pickUpByPointer = (state: DragState) => {
        const index = rows.findIndex((row) => row.key === state.id);
        const column = rows[index];
        if (column === undefined) return;
        if (carryRef.current !== null) cancel(carryRef.current, false);
        lift(column, index, 'pointer');
        const current = carryRef.current as Carry | null;
        if (current !== null && state.target !== null && state.target.index !== index) {
            followPointer(current, state.target);
        }
        const handle = handleOf(column.key);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    };

    const drag = usePointerDrag(root, {
        containers: () => {
            const element = list.current;
            if (element === null) return [];
            const items = shown.flatMap((column) => {
                const row = rowOf(column.key);
                return row === undefined ? [] : [{ id: column.key, element: row }];
            });
            return [{ id: 'columns', element, items }];
        },
        // Nothing passes an always-visible column: the line stays below them.
        constrain: (target, key) => {
            const fixedNow = fixedOf(rows);
            const from = rows.findIndex((row) => row.key === key);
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
            if (current?.by !== 'pointer' || current.key !== state.id) return;
            if (state.target !== null && !sameTarget(state.target, previous.target)) {
                followPointer(current, state.target);
            }
        },
        onDrop: ({ id, to }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            drop({ ...current, place: placeOf(id, to) }, true);
        },
        onCancel: ({ id, reason }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.key !== id) return;
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(current, true);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });
    useLayoutEffect(() => {
        if (dragRef.current?.state.phase === 'dragging') dragRef.current.remeasure();
    }, [rows]);

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';
    const target = drag.state.target;
    let dropLine: { key: string; edge: 'before' | 'after' } | null = null;
    if (pointerDragging && target !== null && carry !== null) {
        const place = placeOf(carry.key, target);
        if (place.after !== null) dropLine = { key: place.after, edge: 'after' };
        else if (place.before !== null) dropLine = { key: place.before, edge: 'before' };
    }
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
        element.style.height = `${origin.height}px`;
    }, [dragState, pointerDragging]);
    // The copy's content: a picture of the dragged row's label (core's `dragCopyOf`), built once.
    const copiedKey = pointerDragging ? (carry?.key ?? null) : null;
    useLayoutEffect(() => {
        const host = copyHost.current;
        const source = copiedKey === null ? null : rowOf(copiedKey)?.querySelector(':scope > div');
        if (host !== null && source != null) host.replaceChildren(...dragCopyOf(source).childNodes);
    }, [copiedKey]);

    return (
        <div ref={root} data-slot="column-menu-order">
            {matches !== null ? (
                <ul className={COLUMN_MENU_SCROLLER}>
                    {matches.map((column) => (
                        <li key={column.key}>{renderRow(column)}</li>
                    ))}
                    {matches.length === 0 ? (
                        <li
                            data-testid="column-menu-empty"
                            className="text-muted-foreground px-2 py-1.5 text-xs"
                        >
                            {labels.noMatches}
                        </li>
                    ) : null}
                </ul>
            ) : (
                <div className={COLUMN_MENU_SCROLLER}>
                    <ul
                        ref={list}
                        data-slot="column-menu-list"
                        className={cn(
                            COLUMN_MENU_LIST,
                            pointerDragging ? COLUMN_MENU_LIST_DRAGGING : undefined,
                        )}
                    >
                        {shown.map((column, index) => {
                            const isCarried = carry?.key === column.key;
                            const lifted = isCarried && carry?.by === 'key';
                            return (
                                <li
                                    key={column.key}
                                    data-slot="column-menu-row"
                                    data-item={column.key}
                                    className={cn(
                                        COLUMN_MENU_ROW,
                                        lifted ? COLUMN_MENU_ROW_LIFTED : undefined,
                                        isCarried && !lifted ? COLUMN_MENU_ROW_GHOST : undefined,
                                    )}
                                >
                                    {column.alwaysVisible ? (
                                        <span
                                            data-slot="column-menu-fixed"
                                            aria-hidden="true"
                                            className={COLUMN_MENU_FIXED}
                                        >
                                            <LockIcon className={COLUMN_MENU_FIXED_ICON} />
                                        </span>
                                    ) : (
                                        <button
                                            type="button"
                                            data-slot="column-menu-handle"
                                            aria-label={handleName(column, index)}
                                            aria-describedby={instructionsId}
                                            aria-pressed={isCarried ? 'true' : 'false'}
                                            className={COLUMN_MENU_HANDLE}
                                            onKeyDown={(event) =>
                                                onHandleKeyDown(event, column, index)
                                            }
                                            onKeyUp={(event) => {
                                                // Space already acted on keydown; the click a
                                                // button makes on its keyup is not another press.
                                                if (event.key === ' ') event.preventDefault();
                                            }}
                                            onClick={(event) =>
                                                onHandleClick(event.currentTarget, column, index)
                                            }
                                            onBlur={() => onHandleBlur(column)}
                                            onPointerDown={(event) => drag.press(event, column.key)}
                                        >
                                            <GripVerticalIcon />
                                        </button>
                                    )}
                                    <div className={COLUMN_MENU_CONTENT}>{renderRow(column)}</div>
                                    {dropLine !== null && dropLine.key === column.key ? (
                                        <span
                                            data-slot="column-menu-drop"
                                            aria-hidden="true"
                                            className={cn(
                                                COLUMN_MENU_DROP,
                                                COLUMN_MENU_DROP_EDGE[dropLine.edge],
                                            )}
                                        />
                                    ) : null}
                                </li>
                            );
                        })}
                        {pointerDragging && carriedColumn !== undefined ? (
                            <li
                                ref={copy}
                                data-slot="column-menu-copy"
                                aria-hidden="true"
                                inert
                                className={cn(
                                    COLUMN_MENU_ROW,
                                    COLUMN_MENU_ROW_LIFTED,
                                    COLUMN_MENU_COPY,
                                )}
                            >
                                <span className={COLUMN_MENU_FIXED}>
                                    <GripVerticalIcon />
                                </span>
                                <div ref={copyHost} className={COLUMN_MENU_CONTENT} />
                            </li>
                        ) : null}
                    </ul>
                    {hidden.length > 0 ? (
                        <ul data-slot="column-menu-hidden">
                            {hidden.map((column) => (
                                <li key={column.key} className={COLUMN_MENU_ROW}>
                                    <span aria-hidden="true" className={COLUMN_MENU_BLANK} />
                                    <div className={COLUMN_MENU_CONTENT}>{renderRow(column)}</div>
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </div>
            )}
            {carry?.by === 'key' ? (
                <div data-slot="column-menu-hint" className={COLUMN_MENU_HINT}>
                    <span className={COLUMN_MENU_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.sortableListHintMove}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={COLUMN_MENU_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={COLUMN_MENU_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.sortableListHintCancel}
                    </span>
                </div>
            ) : null}
        </div>
    );
}
