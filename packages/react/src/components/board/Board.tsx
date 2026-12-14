import {
    BOARD_LABELS,
    boardTarget,
    carryEscapeGuard,
    carryPlaceOf,
    carryPlaceOfTarget,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    placeCarried,
    type BoardKey,
    type CarryEscapeGuard,
    type CarryPlace,
    type DragState,
    type DragTarget,
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type {
    ComponentPropsWithRef,
    KeyboardEvent,
    MouseEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { stateToneClasses } from '../badge';
import { Button } from '../button';
import { GripVerticalIcon } from '../icon';
import {
    BOARD,
    BOARD_CARD,
    BOARD_CARD_CONTENT,
    BOARD_CARD_GHOST,
    BOARD_CARD_LIFTED,
    BOARD_COLLAPSE,
    BOARD_COLLAPSE_ICON,
    BOARD_COLLAPSED,
    BOARD_COLLAPSED_TITLE,
    BOARD_COLUMN,
    BOARD_COLUMN_OVER,
    BOARD_COPY,
    BOARD_COUNT,
    BOARD_DRAGGING,
    BOARD_EMPTY,
    BOARD_HANDLE,
    BOARD_HEADER,
    BOARD_HEADER_ROOM,
    BOARD_LIST,
    BOARD_OVER_LIMIT,
    BOARD_REFUSAL,
    BOARD_SLOT,
    BOARD_TITLE,
} from './boardClasses';
import type { BoardCard, BoardColumn, BoardMove, BoardMoveAnswer } from './types';

export type BoardProps<C extends BoardCard> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onChange'
> & {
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
    /** The ids of the folded columns, controlled. */
    collapsed?: string[];
    /** The ids of the folded columns at first, uncontrolled. */
    defaultCollapsed?: string[];
    /** The ids of the folded columns, after a column is folded or opened. */
    onCollapsedChange?: (collapsed: string[]) => void;
    /** The spoken name of a column's count; the label contract's words when not given. */
    countLabel?: (count: number, limit?: number) => string;
    /** Enter on a card at rest, or a press on it: the card's own action. */
    onCardOpen?: (card: C) => void;
    /** A card's content inside the family's shell; the card's label when not given. */
    renderCard?: (
        card: C,
        state: { column: BoardColumn; index: number; lifted: boolean },
    ) => ReactNode;
};

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long a pointer rests on one target before its place is said. */
const POINTER_REST_MS = 300;
const ARROWS = new Set<string>(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const NO_IDS: string[] = [];

type Position = { column: number; index: number };
/**
 * The card being carried, its label, the column it was lifted from, the element that holds the
 * focus while it is (the card or its handle), and where it is now: a column's id and a place told
 * by its neighbours (core's `CarryPlace`), never the array it was lifted from.
 */
type Carry = {
    id: string;
    label: string;
    via: 'card' | 'handle';
    home: string;
    column: string;
    place: CarryPlace;
    /** By the keys (the columns show the preview) or by a pointer (they stay, a slot shows). */
    by: 'key' | 'pointer';
};

/** Whether two targets name the same place. */
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;
const idOf = (card: BoardCard) => card.id;

/** The widget roles a caller's control may carry without being focusable, all of them its own. */
const WIDGET_ROLES = [
    'button',
    'link',
    'checkbox',
    'radio',
    'switch',
    'tab',
    'menuitem',
    'option',
    'slider',
    'spinbutton',
    'textbox',
    'combobox',
];
/**
 * What a press inside a card counts as: none of a control the caller put in it is the card's.
 * The one list the press that may start a drag, the click that opens a card and the focus that
 * leaves a carried card all read: a native control, a `label`, a media element, a `summary`, an
 * editable region, anything with a `tabindex` and anything with a widget role, focusable or not.
 */
const CONTROLS = [
    'a[href]',
    'button',
    'input',
    'select',
    'textarea',
    'label',
    'audio',
    'video',
    'summary',
    '[contenteditable]',
    '[tabindex]',
    ...WIDGET_ROLES.map((role) => `[role="${role}"]`),
].join(', ');
const HANDLE = 'board-card-handle';
const isHandle = (target: EventTarget | null): target is HTMLElement =>
    target instanceof HTMLElement && target.dataset.slot === HANDLE;

function positionOf<C extends BoardCard>(shown: C[][], id: string): Position {
    for (let column = 0; column < shown.length; column++) {
        const index = shown[column]!.findIndex((card) => card.id === id);
        if (index >= 0) return { column, index };
    }
    return { column: -1, index: -1 };
}

function moveTo<C extends BoardCard>(shown: C[][], id: string, to: Position): C[][] {
    const from = positionOf(shown, id);
    const next = shown.map((cards) => cards.slice());
    const [card] = next[from.column]!.splice(from.index, 1);
    next[to.column]!.splice(to.index, 0, card!);
    return next;
}

const countText = (count: number, limit: number | undefined) =>
    limit === undefined ? String(count) : `${count} / ${limit}`;

/**
 * Columns of cards a person moves, by a pointer or by keyboard. The data is the caller's:
 * `columns` and `cards` in, and every drop that changes a card's place asks `onMove`, which moves
 * the card in the caller's data or answers with a reason that refuses it. A refused card goes
 * back, the focus stays on it, the reason is announced assertively and drawn at the foot of the
 * column that refused it for 6 seconds or until the next move.
 *
 * Each column is a tray named by its heading, with a count and, past its `limit`, the warning
 * tone and a line in words; the board never refuses on its own. A card is the family's shell
 * around `renderCard`. One tab stop per column (its last focused card), then its collapse
 * button. The arrow keys move between cards, sideways to the nearest card of the next column;
 * Space picks a card up, the arrows carry it within and across columns, Space or Enter drops it,
 * Escape puts it back and is consumed, and Enter at rest is the card's own action
 * (`onCardOpen`, also on a press).
 *
 * A pointer drags a card by pressing anywhere on it but a control the caller put in it (core's
 * `createPointerDrag`, ADR 0028), within its column and across the open ones: a mouse or a pen
 * after 4px of travel, a finger after a 250 ms press held still, so a finger swiping over the cards
 * still scrolls. No drag starts while a move waits for `onMove`'s answer. The card stays where it
 * was as a ghost at 40%, a copy of it (a picture: `renderCard` is not called a second time) follows
 * the pointer, and a dashed `--primary` slot opens where it would land, while the counts, the
 * over-limit line and the edge read as they would with the card there; the drop lands there and
 * asks `onMove` as a keyboard drop does, and the board scrolls near its edge. The drag is the same
 * carry as the keyboard's, said in the same words, with the focus on the grip or the card, where
 * the press began; a place is said once the pointer has rested on it for 300 ms. Escape, a release
 * out of reach and the drag being cut off put the card back; Escape is consumed, so the next one is
 * a surrounding dialog's. A press that does not move is a press, as it was (the card opens, the
 * grip picks it up); the click a drop's release fires is swallowed. A control here is a
 * native control, a `label`, an `audio` or a `video`, a `summary`, an editable region, anything
 * with a `tabindex` and anything with a widget role (`button`, `link`, `checkbox`, `radio`,
 * `switch`, `tab`, `menuitem`, `option`, `slider`, `spinbutton`, `textbox`, `combobox`), focusable
 * or not. Because the card is the handle, text in a card cannot be selected by a mouse. While a
 * card is dragged, its own column counts one less than the page draws (an owner item).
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
export function Board<C extends BoardCard>({
    columns,
    cards,
    onMove,
    columnWidth = 272,
    titleAs: Title = 'h3',
    collapsible = false,
    collapsed: collapsedProp,
    defaultCollapsed = NO_IDS,
    onCollapsedChange,
    countLabel,
    onCardOpen,
    renderCard,
    className,
    ref,
    ...rest
}: BoardProps<C>) {
    const labels = useFamilyLabels(BOARD_LABELS);
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    /** The pointer drag, for the calls made before it is declared below. */
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    const [collapsed, setCollapsed] = useControllableState({
        value: collapsedProp,
        defaultValue: defaultCollapsed,
        onChange: onCollapsedChange,
    });
    const folded = columns.map((column) => collapsed.includes(column.id));

    const [carryState, setCarryState] = useState<Carry | null>(null);
    const base = columns.map((column) => cards.filter((card) => card.columnId === column.id));
    const carriedCard =
        carryState === null ? undefined : cards.find((card) => card.id === carryState.id);
    const carriedAt =
        carryState === null ? -1 : columns.findIndex((column) => column.id === carryState.column);
    // The card, or the open column it is carried in, has gone: the carry is over.
    const carry =
        carriedCard !== undefined && carriedAt >= 0 && folded[carriedAt] !== true
            ? carryState
            : null;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    /** Sets the carry, and at once the ref the pointer's callbacks read between two renders. */
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    const [pending, setPending] = useState<C[][] | null>(null);
    /** The columns a carry would drop, worked out from the cards as they are now. */
    const placedFor = (current: Carry): C[][] => {
        const card = cards.find((entry) => entry.id === current.id);
        const at = columns.findIndex((column) => column.id === current.column);
        if (card === undefined || at < 0) return base;
        return base.map((list, index) => {
            const others = list.filter((entry) => entry.id !== current.id);
            return index === at ? placeCarried(others, card, current.place, idOf) : others;
        });
    };
    // The columns: the keyboard's preview, or, while a pointer drags, the cards where they are.
    const layout: C[][] =
        carry !== null && carriedCard !== undefined
            ? carry.by === 'pointer'
                ? base
                : placedFor(carry)
            : (pending ?? base);

    const [announcement, setAnnouncement] = useState('');
    const [alertText, setAlertText] = useState('');
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    const sayAlert = (text: string) =>
        setAlertText((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));

    const [refusal, setRefusal] = useState<{ column: string; text: string } | null>(null);
    const refusalTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const clearRefusal = () => {
        clearTimeout(refusalTimer.current);
        setRefusal(null);
    };
    useEffect(() => () => clearTimeout(refusalTimer.current), []);

    /** The last focused card of each column, its tab stop. */
    const [active, setActive] = useState<Record<string, string>>({});

    const cardOf = (id: string) =>
        [...(root.current?.querySelectorAll<HTMLElement>('[data-slot="board-card"]') ?? [])].find(
            (element) => element.dataset.card === id,
        ) ?? null;
    const handleOf = (id: string) =>
        cardOf(id)?.querySelector<HTMLElement>(`[data-slot="${HANDLE}"]`) ?? null;
    const columnElement = (slot: 'board-column' | 'board-collapsed', id: string) =>
        [...(root.current?.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`) ?? [])].find(
            (element) => element.dataset.column === id,
        ) ?? null;

    // Puts the focus where a move, a drop or a fold left it, once the board has rendered.
    const pendingFocus = useRef<(() => void) | null>(null);
    useLayoutEffect(() => {
        const focus = pendingFocus.current;
        pendingFocus.current = null;
        focus?.();
    });
    const [, rerender] = useState(0);
    const later = (focus: () => void) => {
        pendingFocus.current = focus;
        rerender((tick) => tick + 1);
    };
    /**
     * Puts the focus back on a card or its handle after the columns have moved around it, and with
     * `scroll` brings the card into view in both scrollers (its column's and the board's): the
     * focus alone does not, because a card that kept the focus through a move is not focused again.
     */
    const refocus = (id: string, via: 'card' | 'handle', scroll = false) =>
        later(() => {
            const element = via === 'handle' ? handleOf(id) : cardOf(id);
            if (element !== null && document.activeElement !== element) element.focus();
            if (scroll) cardOf(id)?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
        });

    // While a card is carried, an Escape from anywhere inside the board, a control in a card
    // included, ends the carry and is hidden from a dialog or a panel around it (core's
    // `carryEscapeGuard`); the next Escape is theirs.
    const guard = useRef<CarryEscapeGuard | null>(null);
    const onGuardEscape = useRef<(event: globalThis.KeyboardEvent) => void>(() => {});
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

    const countName = (count: number, limit: number | undefined) => {
        if (countLabel) return countLabel(count, limit);
        return limit === undefined
            ? formatLabel(labels.boardCount, { count })
            : formatLabel(labels.boardCountLimit, { count, limit });
    };

    const isStop = (columnIndex: number, card: C, index: number) => {
        const inColumn = layout[columnIndex]!;
        if (carry !== null && inColumn.some((entry) => entry.id === carry.id)) {
            return card.id === carry.id;
        }
        const remembered = active[columns[columnIndex]!.id];
        const stop = inColumn.some((entry) => entry.id === remembered)
            ? remembered
            : inColumn[0]?.id;
        return card.id === stop || (stop === undefined && index === 0);
    };

    function lift(card: C, via: 'card' | 'handle', by: Carry['by'] = 'key'): void {
        clearRefusal();
        const from = positionOf(layout, card.id);
        const column = columns[from.column]!;
        setCarry({
            id: card.id,
            label: card.label,
            via,
            home: column.title,
            column: column.id,
            place: carryPlaceOf(layout[from.column]!, from.index, idOf),
            by,
        });
        say(
            formatLabel(labels.boardPickedUp, {
                card: card.label,
                column: column.title,
                position: from.index + 1,
                count: layout[from.column]!.length,
            }),
        );
    }

    function carryBy(current: Carry, key: BoardKey): void {
        clearRefusal();
        const at = positionOf(layout, current.id);
        const counts = layout.map((list) => list.length);
        const target = boardTarget(at, key, counts, folded, true);
        let next = layout;
        if (target.column !== at.column || target.index !== at.index) {
            next = moveTo(layout, current.id, target);
            setCarry({
                ...current,
                column: columns[target.column]!.id,
                place: carryPlaceOf(next[target.column]!, target.index, idOf),
            });
        }
        refocus(current.id, current.via, true);
        sayMove(target.column, target.index, next[target.column]!.length);
    }

    /** Where a carried card is now, and that its column is past its limit if it is. */
    function moveLine(columnIndex: number, index: number, count: number): string {
        const column = columns[columnIndex]!;
        const line = formatLabel(labels.boardMovedTo, {
            column: column.title,
            position: index + 1,
            count,
        });
        return column.limit !== undefined && count > column.limit
            ? `${line} ${formatLabel(labels.boardOverLimitMove, { column: column.title, limit: column.limit })}`
            : line;
    }
    function sayMove(columnIndex: number, index: number, count: number): void {
        say(moveLine(columnIndex, index, count));
    }

    /** A pointer's place, said once it has rested on it; a new place, a drop or a cancel drops it. */
    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const sayAtRest = (text: string) => {
        clearTimeout(restTimer.current);
        restTimer.current = setTimeout(() => say(text), POINTER_REST_MS);
    };
    useEffect(() => () => clearTimeout(restTimer.current), []);

    /** The cancelled line, naming the card's column in the caller's data, or the one it left. */
    const cancelledLine = (current: Carry) => {
        const card = cards.find((entry) => entry.id === current.id);
        const column = columns.find((entry) => entry.id === card?.columnId);
        return formatLabel(labels.boardCancelled, {
            card: current.label,
            column: column?.title ?? current.home,
        });
    };

    async function drop(current: Carry, focus: boolean): Promise<void> {
        if (carriedCard === undefined) return;
        clearTimeout(restTimer.current);
        setCarry(null);
        // The columns the carry drops, from the caller's current cards.
        const shown = placedFor(current);
        const at = positionOf(shown, current.id);
        const home = positionOf(base, current.id);
        const column = columns[at.column]!;
        const dropped = formatLabel(labels.boardDropped, {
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
            card: carriedCard,
            from: carriedCard.columnId,
            to: column.id,
            toIndex: at.index,
        };
        setPending(shown);
        let answer: string | void;
        try {
            answer = await onMove?.(move);
        } catch {
            // A rejection is not a refusal with a reason: the card goes back, as on Escape.
            if (focus) refocus(current.id, current.via);
            setPending(null);
            say(cancelledLine(current));
            return;
        }
        if (focus) refocus(current.id, current.via);
        setPending(null);
        if (typeof answer === 'string') {
            setRefusal({
                column: column.id,
                text: formatLabel(labels.boardRefusedLine, { card: current.label, reason: answer }),
            });
            clearTimeout(refusalTimer.current);
            refusalTimer.current = setTimeout(() => setRefusal(null), 6000);
            sayAlert(formatLabel(labels.boardRefused, { card: current.label, reason: answer }));
        } else {
            say(dropped);
        }
    }

    function cancel(current: Carry, focus: boolean): void {
        clearTimeout(restTimer.current);
        setCarry(null);
        // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
        if (current.by === 'pointer') dragRef.current?.cancel();
        say(cancelledLine(current));
        if (focus) refocus(current.id, current.via);
    }
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current === null) return;
            const own =
                event.target === cardOf(current.id) || event.target === handleOf(current.id);
            cancel(current, own);
        };
    });

    /** ArrowLeft and ArrowRight in the reading direction: in a right-to-left board, left is next. */
    function readingKey(key: BoardKey): BoardKey {
        const element = root.current;
        if (element === null || (key !== 'ArrowLeft' && key !== 'ArrowRight')) return key;
        const direction =
            getComputedStyle(element).direction ||
            element.closest('[dir]')?.getAttribute('dir') ||
            'ltr';
        if (direction !== 'rtl') return key;
        return key === 'ArrowLeft' ? 'ArrowRight' : 'ArrowLeft';
    }

    function onCardKeyDown(event: KeyboardEvent<HTMLLIElement>, card: C): void {
        // Only the card itself and its handle: a control inside the card keeps its own keys.
        if (event.target !== event.currentTarget && !isHandle(event.target)) return;
        if (pending !== null) return;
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
        const via: Carry['via'] = isHandle(event.target) ? 'handle' : 'card';
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        if (carry?.id === card.id) {
            const current = carry.via === via ? carry : { ...carry, via };
            if (current !== carry) setCarry(current);
            if (event.key === 'Escape') {
                // Consumed: a dialog or a popover panel around the board stays open, also while
                // the key is held down.
                event.preventDefault();
                event.stopPropagation();
                guard.current?.holdEscape();
                cancel(current, true);
            } else if (event.key === 'Tab') {
                // Dropped where it is; the browser's own Tab then moves on.
                void drop(current, false);
            } else if (modified) {
                return;
            } else if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                void drop(current, true);
            } else if (ARROWS.has(event.key)) {
                event.preventDefault();
                carryBy(current, readingKey(event.key as BoardKey));
            }
            return;
        }
        if (modified) return;
        if (event.key === ' ' || (event.key === 'Enter' && via === 'handle')) {
            event.preventDefault();
            if (carry !== null) cancel(carry, false);
            lift(card, via);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            onCardOpen?.(card);
        } else if (ARROWS.has(event.key)) {
            event.preventDefault();
            const at = positionOf(layout, card.id);
            const counts = layout.map((list) => list.length);
            const key = readingKey(event.key as BoardKey);
            const target = boardTarget(at, key, counts, folded, false);
            const next = layout[target.column]?.[target.index];
            if (next !== undefined && next.id !== card.id) cardOf(next.id)?.focus();
        }
    }

    /**
     * A press on the handle picks the card up or drops it, and puts the focus on the handle, which
     * a click does not do in every browser; a press on the card itself drops a carried card or
     * opens it; a press on a control the caller put in the card is that control's.
     */
    function onCardClick(event: MouseEvent<HTMLLIElement>, card: C): void {
        if (pending !== null || carry?.by === 'pointer') return;
        const target = event.target instanceof Element ? event.target : null;
        const control = target?.closest(CONTROLS) ?? null;
        if (control !== null && control !== event.currentTarget) {
            if (!isHandle(control)) return;
            if (carry?.id === card.id) {
                void drop(carry, true);
                return;
            }
            if (carry !== null) cancel(carry, false);
            lift(card, 'handle');
            if (document.activeElement !== control) control.focus();
            return;
        }
        if (carry?.id === card.id) void drop(carry, true);
        else onCardOpen?.(card);
    }

    /**
     * The focus leaving a carried card and its handle by anything but Tab puts it back, and that
     * includes the focus moving into a control the caller put in the card: the carry is cancelled
     * and said so, and the focus stays in the control, whose keys are its own.
     */
    function onCardBlur(card: C): void {
        const current = carryRef.current;
        if (current?.id !== card.id) return;
        // Later than the refocus after a move, which happens as the move renders.
        setTimeout(() => {
            const focused = document.activeElement;
            const element = cardOf(current.id);
            if (
                carryRef.current !== current ||
                focused === element ||
                focused === handleOf(current.id)
            ) {
                return;
            }
            // A control in the card: the card going back to its place draws it anew, and the
            // focus follows it to the same control there.
            const controls = [...(element?.querySelectorAll<HTMLElement>(CONTROLS) ?? [])];
            const at = focused instanceof HTMLElement ? controls.indexOf(focused) : -1;
            cancel(current, false);
            if (at < 0) return;
            later(() => {
                if (document.activeElement !== document.body) return;
                cardOf(current.id)?.querySelectorAll<HTMLElement>(CONTROLS)[at]?.focus();
            });
        }, 0);
    }

    /** Folds a column; the focus goes to the strip that takes the pressed button's place. */
    function fold(column: BoardColumn): void {
        setCollapsed([...collapsed, column.id]);
        later(() => columnElement('board-collapsed', column.id)?.focus());
    }
    /** Opens a column; the focus goes to its collapse button, else to the column's tab stop. */
    function unfold(column: BoardColumn): void {
        setCollapsed(collapsed.filter((id) => id !== column.id));
        later(() => {
            const section = columnElement('board-column', column.id);
            (
                section?.querySelector<HTMLElement>('[data-slot="board-collapse"] button') ??
                section?.querySelector<HTMLElement>('[data-slot="board-card"][tabindex="0"]')
            )?.focus();
        });
    }

    // The carried card leaving the caller's cards, or its column going or folding, ends the
    // carry, and says so. The focus, if it was on the card and so went with it, goes to the
    // nearest stop of the column it was carried in.
    const [lostIn, setLostIn] = useState<{ column: string } | null>(null);
    if (carryState !== null && carry === null) {
        setCarryState(null);
        setLostIn({ column: carryState.column });
        say(
            carriedCard === undefined
                ? formatLabel(labels.boardRemoved, { card: carryState.label })
                : cancelledLine(carryState),
        );
    }
    useLayoutEffect(() => {
        if (lostIn === null) return;
        // A pointer drag ends with it, and a place it was about to say is not said.
        clearTimeout(restTimer.current);
        dragRef.current?.cancel();
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const section = columnElement('board-column', lostIn.column);
        (
            columnElement('board-collapsed', lostIn.column) ??
            section?.querySelector<HTMLElement>('[data-slot="board-card"][tabindex="0"]') ??
            section?.querySelector<HTMLElement>('[data-slot="board-collapse"] button') ??
            root.current?.querySelector<HTMLElement>('[data-slot="board-card"][tabindex="0"]')
        )?.focus();
    }, [lostIn]);

    /** The cards of a column as they are, without the dragged one. */
    const othersIn = (columnId: string, id: string) =>
        cards.filter((card) => card.columnId === columnId && card.id !== id);

    /** The carried card's place follows the slot, said as the keys say a move. */
    const followPointer = (current: Carry, target: DragTarget) => {
        const others = othersIn(target.container, current.id);
        setCarry({
            ...current,
            column: target.container,
            place: carryPlaceOfTarget(others, target, idOf),
        });
        const columnIndex = columns.findIndex((column) => column.id === target.container);
        if (columnIndex >= 0) sayAtRest(moveLine(columnIndex, target.index, others.length + 1));
    };

    /** Where the press that may become a drag began: on the grip, or anywhere else on the card. */
    const pressedVia = useRef<'card' | 'handle'>('card');

    /**
     * A press anywhere on a card may become a drag (the card is its own handle, as the approved
     * page draws it), unless a move is waiting for its answer or the press is on a control the
     * caller put in the card; the grip is the family's own and starts one.
     */
    function onCardPointerDown(event: ReactPointerEvent<HTMLLIElement>, card: C): void {
        if (pending !== null) return;
        const target = event.target instanceof Element ? event.target : null;
        const control = target?.closest(CONTROLS) ?? null;
        const own = control === null || control === event.currentTarget;
        if (!own && !isHandle(control)) return;
        pressedVia.current = own ? 'card' : 'handle';
        drag.press(event, card.id);
    }

    /**
     * A pointer drag has begun: it picks the card up, as Space does, and the focus goes where the
     * press began: the grip, or the card.
     */
    const pickUpByPointer = (state: DragState) => {
        const card = cards.find((entry) => entry.id === state.id);
        if (card === undefined) return;
        if (carryRef.current !== null) cancel(carryRef.current, false);
        const via = pressedVia.current;
        lift(card, via, 'pointer');
        const current = carryRef.current as Carry | null;
        const target = state.target;
        // The first move may already be past a neighbour, or in another column.
        if (
            current !== null &&
            target !== null &&
            (target.container !== card.columnId || target.before !== current.place.before)
        ) {
            followPointer(current, target);
        }
        const element = via === 'handle' ? handleOf(card.id) : cardOf(card.id);
        if (element !== null && document.activeElement !== element) element.focus();
    };

    /** Set when the slot has moved: the engine measures the cards again once it is drawn. */
    const remeasureNext = useRef(false);
    const drag = usePointerDrag(root, {
        axis: 'both',
        containers: () =>
            columns.flatMap((column, index) => {
                const element = folded[index] ? null : columnElement('board-column', column.id);
                if (element === null) return [];
                const items = layout[index]!.flatMap((card) => {
                    const found = cardOf(card.id);
                    return found === null ? [] : [{ id: card.id, element: found }];
                });
                return [{ id: column.id, element, items }];
            }),
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') pickUpByPointer(state);
            else {
                const current = carryRef.current;
                if (current?.by !== 'pointer' || current.id !== state.id) return;
                if (state.target === null || sameTarget(state.target, previous.target)) return;
                followPointer(current, state.target);
            }
            remeasureNext.current = true;
        },
        onDrop: ({ id, to }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || current.id !== id) return;
            void drop(
                {
                    ...current,
                    column: to.container,
                    place: carryPlaceOfTarget(othersIn(to.container, id), to, idOf),
                },
                true,
            );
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
        if (remeasureNext.current) {
            remeasureNext.current = false;
            drag.remeasure();
        }
    });
    // A parent that changes the cards under a drag moves them: the engine measures them again.
    useLayoutEffect(() => {
        if (dragRef.current?.state.phase === 'dragging') dragRef.current.remeasure();
    }, [cards]);

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';
    /**
     * The columns the counts read: as the cards are, but while a pointer drags over a column, as
     * the keyboard's preview reads them (the card counted where it would land), so the count, the
     * over-limit line and the edge warn before the drop, as they do for a carry.
     */
    const counted: C[][] =
        carry?.by === 'pointer' && carriedCard !== undefined && drag.state.target !== null
            ? placedFor(carry)
            : layout;
    const overBy = (columnIndex: number) => {
        const limit = columns[columnIndex]!.limit;
        const count = counted[columnIndex]!.length;
        return limit !== undefined && count > limit ? count - limit : 0;
    };
    const draggedCard = pointerDragging ? carriedCard : undefined;
    const target = drag.state.target;
    /** Where the slot opens: a column, and the card it lands before (`null`: the column's end). */
    const slot = pointerDragging && target !== null ? target : null;
    const slotStyle =
        drag.state.origin === null ? undefined : { height: `${drag.state.origin.height}px` };
    const slotIn = (columnId: string, before: string | null) =>
        slot !== null && slot.container === columnId && slot.before === before;
    // The copy under the pointer: the card's rect at the press, moved by the pointer's travel.
    // A scroll re-measures and publishes a new state with the same origin and travel, so the
    // copy is placed again on every state, and follows the scroll as the cards under it move.
    const copy = useRef<HTMLDivElement | null>(null);
    const dragState = drag.state;
    useLayoutEffect(() => {
        const element = copy.current;
        const anchor = root.current;
        const { origin, translate } = dragState;
        if (element === null || anchor === null || origin === null) return;
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left + anchor.scrollLeft + translate.x}px`;
        element.style.top = `${origin.top - box.top + anchor.scrollTop + translate.y}px`;
        element.style.width = `${origin.width}px`;
        element.style.height = `${origin.height}px`;
    }, [dragState, pointerDragging]);
    // The copy's content: a picture of the dragged card's own, built once when the drag begins.
    const copyBody = useRef<HTMLDivElement | null>(null);
    const draggedId = pointerDragging ? (carry?.id ?? null) : null;
    useLayoutEffect(() => {
        const source = draggedId === null ? null : cardOf(draggedId)?.lastElementChild;
        if (source && copyBody.current !== null) {
            copyBody.current.replaceChildren(...dragCopyOf(source).childNodes);
        }
        // `cardOf` reads the rendered board; only a new drag builds it again.
    }, [draggedId]);

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="board"
            className={cn(BOARD, pointerDragging ? BOARD_DRAGGING : undefined, className)}
        >
            {columns.map((column, columnIndex) => {
                const count = layout[columnIndex]!.length;
                const shownCount = counted[columnIndex]!.length;
                if (folded[columnIndex]) {
                    return (
                        <button
                            key={column.id}
                            type="button"
                            data-slot="board-collapsed"
                            data-column={column.id}
                            aria-expanded="false"
                            aria-label={formatLabel(labels.boardCollapsed, {
                                column: column.title,
                                count: countName(shownCount, column.limit),
                            })}
                            className={BOARD_COLLAPSED}
                            onClick={() => unfold(column)}
                        >
                            <span
                                data-slot="board-count"
                                className={cn(BOARD_COUNT, stateToneClasses.neutral)}
                            >
                                {countText(shownCount, column.limit)}
                            </span>
                            <span className={BOARD_COLLAPSED_TITLE}>{column.title}</span>
                        </button>
                    );
                }
                const over = overBy(columnIndex);
                const titleId = `${uid}-title-${columnIndex}`;
                return (
                    <section
                        key={column.id}
                        data-slot="board-column"
                        data-column={column.id}
                        aria-labelledby={titleId}
                        className={cn(BOARD_COLUMN, over > 0 ? BOARD_COLUMN_OVER : undefined)}
                        style={{ width: `${columnWidth}px` }}
                    >
                        <header
                            data-slot="board-column-header"
                            className={cn(
                                BOARD_HEADER,
                                collapsible ? BOARD_HEADER_ROOM : undefined,
                            )}
                        >
                            <Title id={titleId} className={BOARD_TITLE}>
                                {column.title}
                            </Title>
                            <span
                                data-slot="board-count"
                                className={cn(
                                    BOARD_COUNT,
                                    over > 0 ? stateToneClasses.warning : stateToneClasses.neutral,
                                )}
                            >
                                <span aria-hidden="true">
                                    {countText(shownCount, column.limit)}
                                </span>
                                <span className="sr-only">
                                    {countName(shownCount, column.limit)}
                                </span>
                            </span>
                        </header>
                        {over > 0 ? (
                            <p data-slot="board-over-limit" className={BOARD_OVER_LIMIT}>
                                {formatLabel(labels.boardOverLimit, { over, limit: column.limit! })}
                            </p>
                        ) : null}
                        {count > 0 ? (
                            <ul className={BOARD_LIST}>
                                {layout[columnIndex]!.map((card, index) => {
                                    const lifted = carry?.id === card.id;
                                    return (
                                        <Fragment key={card.id}>
                                            {slotIn(column.id, card.id) ? (
                                                <li
                                                    data-slot="board-slot"
                                                    aria-hidden="true"
                                                    className={BOARD_SLOT}
                                                    style={slotStyle}
                                                />
                                            ) : null}
                                            <li
                                                data-slot="board-card"
                                                data-card={card.id}
                                                tabIndex={isStop(columnIndex, card, index) ? 0 : -1}
                                                aria-describedby={`${uid}-instructions`}
                                                className={cn(
                                                    BOARD_CARD,
                                                    lifted && carry?.by === 'pointer'
                                                        ? BOARD_CARD_GHOST
                                                        : lifted
                                                          ? BOARD_CARD_LIFTED
                                                          : undefined,
                                                )}
                                                onKeyDown={(event) => onCardKeyDown(event, card)}
                                                onKeyUp={(event) => {
                                                    // Space already acted on keydown; the click the
                                                    // handle makes on its keyup is not another press.
                                                    if (
                                                        event.key === ' ' &&
                                                        isHandle(event.target)
                                                    ) {
                                                        event.preventDefault();
                                                    }
                                                }}
                                                onClick={(event) => onCardClick(event, card)}
                                                onFocus={() =>
                                                    setActive((was) =>
                                                        was[column.id] === card.id
                                                            ? was
                                                            : { ...was, [column.id]: card.id },
                                                    )
                                                }
                                                onBlur={() => onCardBlur(card)}
                                                onPointerDown={(event) =>
                                                    onCardPointerDown(event, card)
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    tabIndex={-1}
                                                    data-slot="board-card-handle"
                                                    aria-label={formatLabel(labels.boardHandle, {
                                                        card: card.label,
                                                    })}
                                                    aria-describedby={`${uid}-instructions`}
                                                    aria-pressed={lifted ? 'true' : 'false'}
                                                    className={BOARD_HANDLE}
                                                >
                                                    <GripVerticalIcon />
                                                </button>
                                                <div className={BOARD_CARD_CONTENT}>
                                                    {renderCard
                                                        ? renderCard(card, {
                                                              column,
                                                              index,
                                                              lifted,
                                                          })
                                                        : card.label}
                                                </div>
                                            </li>
                                        </Fragment>
                                    );
                                })}
                                {slotIn(column.id, null) ? (
                                    <li
                                        data-slot="board-slot"
                                        aria-hidden="true"
                                        className={BOARD_SLOT}
                                        style={slotStyle}
                                    />
                                ) : null}
                            </ul>
                        ) : slot !== null && slot.container === column.id ? (
                            <div
                                data-slot="board-slot"
                                aria-hidden="true"
                                className={BOARD_SLOT}
                                style={slotStyle}
                            />
                        ) : (
                            <div data-slot="board-empty" className={BOARD_EMPTY}>
                                {column.emptyText ?? labels.boardEmpty}
                            </div>
                        )}
                        {refusal !== null && refusal.column === column.id ? (
                            <p data-slot="board-refusal" className={BOARD_REFUSAL}>
                                {refusal.text}
                            </p>
                        ) : null}
                        {collapsible ? (
                            <span data-slot="board-collapse" className={BOARD_COLLAPSE}>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label={formatLabel(labels.boardCollapse, {
                                        column: column.title,
                                    })}
                                    onClick={() => fold(column)}
                                >
                                    <CaretGlyph direction="down" className={BOARD_COLLAPSE_ICON} />
                                </Button>
                            </span>
                        ) : null}
                    </section>
                );
            })}
            {draggedCard !== undefined ? (
                <div
                    ref={copy}
                    data-slot="board-copy"
                    aria-hidden="true"
                    inert
                    className={cn(BOARD_CARD, BOARD_CARD_LIFTED, BOARD_COPY)}
                >
                    <span className={BOARD_HANDLE}>
                        <GripVerticalIcon />
                    </span>
                    <div ref={copyBody} className={BOARD_CARD_CONTENT} />
                </div>
            ) : null}
            <span id={`${uid}-instructions`} className="sr-only">
                {labels.boardInstructions}
            </span>
            <span
                data-slot="board-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {announcement}
            </span>
            <span data-slot="board-alert" role="alert" aria-atomic="true" className="sr-only">
                {alertText}
            </span>
        </div>
    );
}
