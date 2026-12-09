/**
 * The keyboard arithmetic of a list a person reorders: where an item goes for a key, and what a
 * key means while an item is or is not picked up. Framework-free and pure, so both component
 * packages draw the same moves; there is no pointer code here (a drag waits for its own engine).
 */

/** The keys that move a picked-up item within one list. */
export type ReorderKey = 'ArrowUp' | 'ArrowDown' | 'Home' | 'End';

/** What a key on a handle means: pick up, put down, put back, move, or put down and move on. */
export type ReorderKeyAction = 'lift' | 'drop' | 'cancel' | 'move' | 'tab-drop';

/**
 * A copy of `items` with the item at `from` moved to `to`; the input is never changed. A `from`
 * or `to` outside the list gives an unchanged copy.
 */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
    const next = items.slice();
    if (from < 0 || from >= next.length || to < 0 || to >= next.length || from === to) {
        return next;
    }
    const [item] = next.splice(from, 1) as [T];
    next.splice(to, 0, item);
    return next;
}

/**
 * Where the item at `index` goes for `key`, given which places hold a fixed item. ArrowUp and
 * ArrowDown move one place; Home and End go to the first and the last free place. Nothing passes
 * a fixed item: a move that would land on one, or beyond either end, leaves the index as it is,
 * and a fixed item itself never moves.
 */
export function reorderTarget(index: number, key: ReorderKey, fixed: readonly boolean[]): number {
    if (fixed[index] === true) return index;
    const free = (at: number) => at >= 0 && at < fixed.length && fixed[at] !== true;
    switch (key) {
        case 'ArrowUp':
            return free(index - 1) ? index - 1 : index;
        case 'ArrowDown':
            return free(index + 1) ? index + 1 : index;
        case 'Home': {
            let at = index;
            while (free(at - 1)) at -= 1;
            return at;
        }
        case 'End': {
            let at = index;
            while (free(at + 1)) at += 1;
            return at;
        }
    }
}

const MOVE_KEYS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End']);

/**
 * What `key` (a `KeyboardEvent.key`) means on a handle. At rest Space and Enter pick the item up
 * and every other key is not the handle's (`null`). While it is picked up Space and Enter drop it,
 * Escape puts it back, the four move keys move it, and Tab drops it before the focus moves on.
 */
export function reorderKeyAction(key: string, lifted: boolean): ReorderKeyAction | null {
    const pressed = key === ' ' || key === 'Enter';
    if (!lifted) return pressed ? 'lift' : null;
    if (pressed) return 'drop';
    if (key === 'Escape') return 'cancel';
    if (key === 'Tab') return 'tab-drop';
    return MOVE_KEYS.has(key) ? 'move' : null;
}

/** The keys that move between the cards of a board, and carry a picked-up card. */
export type BoardKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

/** A place on a board: a column's index and a card's index within it. */
export interface BoardPosition {
    column: number;
    index: number;
}

/**
 * Where a card goes for `key` on a board, as the second axis of `reorderTarget`. `counts` holds the
 * number of cards in each column as the board shows them (a carried card counts in the column it
 * is shown in), and `collapsed` which columns are folded to a strip.
 *
 * ArrowUp and ArrowDown move within the column and clamp at its ends. ArrowLeft and ArrowRight go
 * to the nearest index of the next column that way, skipping a collapsed column; while not
 * `carrying` they also skip an empty column (there is no card to land on) and land on a card, and
 * while `carrying` they may land one past the last card. With no such column the position stays.
 */
export function boardTarget(
    position: BoardPosition,
    key: BoardKey,
    counts: readonly number[],
    collapsed: readonly boolean[],
    carrying: boolean,
): BoardPosition {
    const { column, index } = position;
    const own = counts[column] ?? 0;
    if (key === 'ArrowUp') return { column, index: Math.max(0, index - 1) };
    if (key === 'ArrowDown') return { column, index: Math.max(0, Math.min(own - 1, index + 1)) };
    const step = key === 'ArrowLeft' ? -1 : 1;
    for (let next = column + step; next >= 0 && next < counts.length; next += step) {
        if (collapsed[next] === true) continue;
        const there = counts[next] ?? 0;
        if (carrying) return { column: next, index: Math.min(index, there) };
        if (there > 0) return { column: next, index: Math.min(index, there - 1) };
    }
    return { column, index };
}
