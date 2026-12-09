import { boardTarget, formatLabel, type BoardKey } from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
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

export type BoardProps<C extends BoardCard> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onChange'
> & {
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
const ARROWS = new Set<string>(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
const NO_IDS: string[] = [];

type Position = { column: number; index: number };
type Carry<C> = { id: string; card: C; from: Position; layout: C[][]; base: readonly C[] };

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
 * Columns of cards a person moves, by keyboard in this version. The data is the caller's:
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
 * (`onCardOpen`, also on a press). Pointer dragging is not part of this version.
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
    const labels = useUiLabels();
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const [collapsed, setCollapsed] = useControllableState({
        value: collapsedProp,
        defaultValue: defaultCollapsed,
        onChange: onCollapsedChange,
    });
    const folded = columns.map((column) => collapsed.includes(column.id));

    const [carryState, setCarry] = useState<Carry<C> | null>(null);
    // A new set of cards from the caller ends a carry: the caller's data is what the board shows.
    const carry = carryState !== null && carryState.base === cards ? carryState : null;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    const [pending, setPending] = useState<C[][] | null>(null);
    const layout: C[][] =
        carry?.layout ??
        pending ??
        columns.map((column) => cards.filter((card) => card.columnId === column.id));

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

    // Puts the focus back on a card after the columns have moved around it.
    const pendingFocus = useRef<string | null>(null);
    useLayoutEffect(() => {
        const id = pendingFocus.current;
        if (id === null) return;
        pendingFocus.current = null;
        const element = cardOf(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });
    const [, rerender] = useState(0);
    const refocus = (id: string) => {
        pendingFocus.current = id;
        rerender((tick) => tick + 1);
    };

    // While a card is carried, an Escape aimed inside the board is cancelled before any listener
    // of the page sees it: a dialog's or a panel's layer dismisses only an Escape nobody cancelled.
    const carrying = carry !== null;
    useEffect(() => {
        if (!carrying) return undefined;
        function guardEscape(event: globalThis.KeyboardEvent): void {
            if (
                event.key === 'Escape' &&
                event.target instanceof Node &&
                root.current?.contains(event.target) === true
            ) {
                event.preventDefault();
            }
        }
        window.addEventListener('keydown', guardEscape, true);
        return () => window.removeEventListener('keydown', guardEscape, true);
    }, [carrying]);

    const countName = (count: number, limit: number | undefined) => {
        if (countLabel) return countLabel(count, limit);
        return limit === undefined
            ? formatLabel(labels.boardCount, { count })
            : formatLabel(labels.boardCountLimit, { count, limit });
    };
    const overBy = (columnIndex: number) => {
        const limit = columns[columnIndex]!.limit;
        const count = layout[columnIndex]!.length;
        return limit !== undefined && count > limit ? count - limit : 0;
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

    function lift(card: C): void {
        clearRefusal();
        const from = positionOf(layout, card.id);
        setCarry({
            id: card.id,
            card,
            from,
            layout: layout.map((list) => list.slice()),
            base: cards,
        });
        say(
            formatLabel(labels.boardPickedUp, {
                card: card.label,
                column: columns[from.column]!.title,
                position: from.index + 1,
                count: layout[from.column]!.length,
            }),
        );
    }

    function carryBy(current: Carry<C>, key: BoardKey): void {
        clearRefusal();
        const at = positionOf(current.layout, current.id);
        const counts = current.layout.map((list) => list.length);
        const target = boardTarget(at, key, counts, folded, true);
        let next = current.layout;
        if (target.column !== at.column || target.index !== at.index) {
            next = moveTo(current.layout, current.id, target);
            setCarry({ ...current, layout: next });
            refocus(current.id);
        }
        const column = columns[target.column]!;
        const count = next[target.column]!.length;
        const line = formatLabel(labels.boardMovedTo, {
            column: column.title,
            position: target.index + 1,
            count,
        });
        say(
            column.limit !== undefined && count > column.limit
                ? `${line} ${formatLabel(labels.boardOverLimitMove, { column: column.title, limit: column.limit })}`
                : line,
        );
    }

    async function drop(current: Carry<C>, focus: boolean): Promise<void> {
        setCarry(null);
        const at = positionOf(current.layout, current.id);
        const column = columns[at.column]!;
        const dropped = formatLabel(labels.boardDropped, {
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
            from: columns[current.from.column]!.id,
            to: column.id,
            toIndex: at.index,
        };
        setPending(current.layout);
        let answer: string | void;
        try {
            answer = await onMove?.(move);
        } finally {
            if (focus) pendingFocus.current = current.id;
            setPending(null);
        }
        if (typeof answer === 'string') {
            setRefusal({
                column: column.id,
                text: formatLabel(labels.boardRefusedLine, {
                    card: current.card.label,
                    reason: answer,
                }),
            });
            clearTimeout(refusalTimer.current);
            refusalTimer.current = setTimeout(() => setRefusal(null), 6000);
            sayAlert(
                formatLabel(labels.boardRefused, { card: current.card.label, reason: answer }),
            );
        } else {
            say(dropped);
        }
    }

    function cancel(current: Carry<C>, focus: boolean): void {
        setCarry(null);
        say(
            formatLabel(labels.boardCancelled, {
                card: current.card.label,
                column: columns[current.from.column]!.title,
            }),
        );
        if (focus) refocus(current.id);
    }

    function onCardKeyDown(event: KeyboardEvent<HTMLLIElement>, card: C): void {
        if (pending !== null) return;
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        if (carry?.id === card.id) {
            if (event.key === 'Escape') {
                // Consumed: a dialog or a popover panel around the board stays open.
                event.preventDefault();
                event.stopPropagation();
                cancel(carry, true);
            } else if (event.key === 'Tab') {
                // Dropped where it is; the browser's own Tab then moves on.
                void drop(carry, false);
            } else if (modified) {
                return;
            } else if (event.key === ' ' || event.key === 'Enter') {
                event.preventDefault();
                void drop(carry, true);
            } else if (ARROWS.has(event.key)) {
                event.preventDefault();
                carryBy(carry, event.key as BoardKey);
            }
            return;
        }
        if (modified) return;
        if (event.key === ' ') {
            event.preventDefault();
            if (carry !== null) cancel(carry, false);
            lift(card);
        } else if (event.key === 'Enter') {
            event.preventDefault();
            onCardOpen?.(card);
        } else if (ARROWS.has(event.key)) {
            event.preventDefault();
            const at = positionOf(layout, card.id);
            const counts = layout.map((list) => list.length);
            const target = boardTarget(at, event.key as BoardKey, counts, folded, false);
            const next = layout[target.column]?.[target.index];
            if (next !== undefined && next.id !== card.id) cardOf(next.id)?.focus();
        }
    }

    function onCardClick(card: C): void {
        if (pending !== null) return;
        if (carry?.id === card.id) void drop(carry, true);
        else onCardOpen?.(card);
    }

    /** The focus leaving a carried card by anything but Tab (a press elsewhere) puts it back. */
    function onCardBlur(card: C): void {
        const current = carryRef.current;
        if (current?.id !== card.id) return;
        // Later than the refocus after a move, which happens as the move renders.
        setTimeout(() => {
            if (carryRef.current === current && document.activeElement !== cardOf(current.id)) {
                cancel(current, false);
            }
        }, 0);
    }

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="board"
            className={cn(BOARD, className)}
        >
            {columns.map((column, columnIndex) => {
                const count = layout[columnIndex]!.length;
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
                                count: countName(count, column.limit),
                            })}
                            className={BOARD_COLLAPSED}
                            onClick={() => setCollapsed(collapsed.filter((id) => id !== column.id))}
                        >
                            <span
                                data-slot="board-count"
                                className={cn(BOARD_COUNT, stateToneClasses.neutral)}
                            >
                                {countText(count, column.limit)}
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
                                <span aria-hidden="true">{countText(count, column.limit)}</span>
                                <span className="sr-only">{countName(count, column.limit)}</span>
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
                                        <li
                                            key={card.id}
                                            data-slot="board-card"
                                            data-card={card.id}
                                            tabIndex={isStop(columnIndex, card, index) ? 0 : -1}
                                            aria-describedby={`${uid}-instructions`}
                                            className={cn(
                                                BOARD_CARD,
                                                lifted ? BOARD_CARD_LIFTED : undefined,
                                            )}
                                            onKeyDown={(event) => onCardKeyDown(event, card)}
                                            onClick={() => onCardClick(card)}
                                            onFocus={() =>
                                                setActive((was) =>
                                                    was[column.id] === card.id
                                                        ? was
                                                        : { ...was, [column.id]: card.id },
                                                )
                                            }
                                            onBlur={() => onCardBlur(card)}
                                        >
                                            {renderCard
                                                ? renderCard(card, { column, index, lifted })
                                                : card.label}
                                        </li>
                                    );
                                })}
                            </ul>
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
                                    variant="ghost"
                                    size="icon-xs"
                                    aria-label={formatLabel(labels.boardCollapse, {
                                        column: column.title,
                                    })}
                                    onClick={() => setCollapsed([...collapsed, column.id])}
                                >
                                    <CaretGlyph direction="down" className={BOARD_COLLAPSE_ICON} />
                                </Button>
                            </span>
                        ) : null}
                    </section>
                );
            })}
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
