/**
 * The keyboard arithmetic of a list a person reorders: where an item goes for a key, and what a
 * key means while an item is or is not picked up. Framework-free and pure, so both component
 * packages draw the same moves; there is no pointer code here (the pointer drag is
 * `createPointerDrag`'s, and `carryPlaceOfTarget` reads its target as a carry's place).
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

/**
 * Where a carried item is, told by its neighbours rather than by an index: straight after the item
 * whose id is `after` (first when null), else straight before `before`, else at `slot`.
 */
export interface CarryPlace {
    after: string | null;
    before: string | null;
    slot: number;
}

/** The place of the item at `index` of `shown`, as `placeCarried` reads it. */
export function carryPlaceOf<T>(
    shown: readonly T[],
    index: number,
    idOf: (item: T) => string,
): CarryPlace {
    const after = index > 0 ? shown[index - 1] : undefined;
    const before = shown[index + 1];
    return {
        after: after === undefined ? null : idOf(after),
        before: before === undefined ? null : idOf(before),
        slot: index,
    };
}

/**
 * The place of a pointer drag's target, as `placeCarried` reads it, so that a pointer drag and the
 * keyboard carry move one place. `target` is the engine's (`DragTarget` of `createPointerDrag`):
 * `index` is the insertion index among `others`, the container's items with the carried one left
 * out, and `before` the id of the item it lands before (`null` at the end); `placeCarried(others,
 * carried, place)` then puts the item exactly where the drop line or the slot showed it. A
 * fractional index is truncated, one outside `others` is clamped to it, and one that is not a
 * number reads as the end.
 */
export function carryPlaceOfTarget<T>(
    others: readonly T[],
    target: { index: number; before: string | null },
    idOf: (item: T) => string,
): CarryPlace {
    const index = Number.isFinite(target.index)
        ? Math.max(0, Math.min(Math.trunc(target.index), others.length))
        : others.length;
    const after = index > 0 ? others[index - 1] : undefined;
    return {
        after: after === undefined ? null : idOf(after),
        before: target.before,
        slot: index,
    };
}

/**
 * The order shown while an item is carried, worked out from the list as it is now rather than from
 * a copy taken when the carry began: `others` (the current items without the carried one) with
 * `carried` placed by `place`. When the item before it has left the list, the one after it holds
 * the place, and when both have, its last index does, clamped. So an item the caller removes
 * during a carry is gone from the drop, and one it adds is in it.
 */
export function placeCarried<T>(
    others: readonly T[],
    carried: T,
    place: CarryPlace,
    idOf: (item: T) => string,
): T[] {
    const next = others.slice();
    const indexOf = (id: string | null) =>
        id === null ? -1 : next.findIndex((item) => idOf(item) === id);
    let at = 0;
    if (place.after !== null) {
        const after = indexOf(place.after);
        const before = indexOf(place.before);
        if (after >= 0) at = after + 1;
        else if (before >= 0) at = before;
        else at = Math.max(0, Math.min(place.slot, next.length));
    }
    next.splice(at, 0, carried);
    return next;
}

/** The window listener a carry holds, from `carryEscapeGuard`. */
export interface CarryEscapeGuard {
    /** From now until `disarm`, an Escape aimed inside the root ends the carry and is hidden. */
    arm(): void;
    /** Ends what `arm` began; the repeats of an Escape still held stay cancelled. */
    disarm(): void;
    /** The Escape that ended a carry is held down: its repeats stay cancelled while it is. */
    holdEscape(): void;
    /** Removes the listeners, whatever state the guard is in. */
    dispose(): void;
}

/**
 * The Escape guard of a carried item, which never cancels an Escape that ends nothing. While armed,
 * an Escape aimed anywhere inside `root()`, a control the caller put in an item included, is
 * cancelled in the window's capture phase, before any listener of the page sees it: a dialog's or
 * a panel's layer dismisses only an Escape nobody cancelled, and a capture listener on `window`
 * runs before every one on the document. `onEscape` is then called with it, which is where the
 * family ends the carry, and its propagation is stopped, so no other listener hears it. Without
 * `onEscape` the Escape goes on to the family's own key handler, which has to end the carry.
 *
 * The guard then holds that Escape and cancels only its repeats, so holding the key that put an
 * item back does not close the dialog around the list. A hold ends on the key's keyup, on the
 * keydown of any other key or of a fresh Escape, and when the window loses the focus, so a lost
 * keyup never swallows the next Escape. The listeners are on `window` only while the guard is
 * armed or holding.
 */
export function carryEscapeGuard(
    root: () => Element | null,
    onEscape?: (event: KeyboardEvent) => void,
): CarryEscapeGuard {
    let armed = false;
    let held = false;
    let listening = false;
    const inside = (event: Event) =>
        event.target instanceof Node && root()?.contains(event.target) === true;
    const onKeydown = (event: KeyboardEvent) => {
        if (event.key !== 'Escape') {
            if (held) release();
            return;
        }
        if (held && event.repeat && inside(event)) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }
        if (held) release();
        if (!armed || !inside(event)) return;
        event.preventDefault();
        held = true;
        sync();
        if (onEscape === undefined) return;
        event.stopPropagation();
        onEscape(event);
    };
    const onKeyup = (event: KeyboardEvent) => {
        if (event.key === 'Escape') release();
    };
    function release(): void {
        held = false;
        sync();
    }
    function sync(): void {
        const wanted = armed || held;
        if (wanted === listening) return;
        listening = wanted;
        if (wanted) {
            window.addEventListener('keydown', onKeydown, true);
            window.addEventListener('keyup', onKeyup, true);
            window.addEventListener('blur', release);
        } else {
            window.removeEventListener('keydown', onKeydown, true);
            window.removeEventListener('keyup', onKeyup, true);
            window.removeEventListener('blur', release);
        }
    }
    return {
        arm() {
            armed = true;
            sync();
        },
        disarm() {
            armed = false;
            sync();
        },
        holdEscape() {
            held = true;
            sync();
        },
        dispose() {
            armed = false;
            held = false;
            sync();
        },
    };
}

/**
 * Whether a key is a repeat the families ignore: a held Space or Enter picks up or drops once, on
 * its first keydown; the arrows may repeat. A held Escape is `carryEscapeGuard`'s, which cancels
 * the repeats of the one that ended a carry and no other.
 */
export function isHeldCarryKey(event: Pick<KeyboardEvent, 'key' | 'repeat'>): boolean {
    return event.repeat && (event.key === ' ' || event.key === 'Enter');
}

/** One list of a sortable group, as the carry reads it, in the group's order. */
export interface SortableGroupList {
    id: string;
    /** Whether each of its items is fixed, in order, with the carried item left out. */
    fixed: readonly boolean[];
    /** Whether the carried item may land in it; the list it came from always may. */
    accepts: boolean;
}

/** A place in a group: a list's id and the insertion index among its items without the carried one. */
export interface SortableGroupPlace {
    list: string;
    index: number;
}

/** The keys that move a carried item within and between the lists of a group. */
export type SortableGroupKey =
    'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/**
 * The places a carried item may land in one list of a group, as insertion indexes among the
 * list's items without it, in order. In the list it came from (`home`) they are its free run, so
 * nothing passes a fixed item. In another list a gap is open unless it is before a fixed first
 * item, after a fixed last one or between two fixed items; an empty list has one place, and a
 * list that does not accept the item has none.
 */
export function groupPlaces(list: SortableGroupList, home: SortableGroupPlace): number[] {
    const { fixed } = list;
    if (list.id === home.list) {
        // The free run of the item at its home index, read with the item back in its place.
        const full = [...fixed.slice(0, home.index), false, ...fixed.slice(home.index)];
        const first = reorderTarget(home.index, 'Home', full);
        const last = reorderTarget(home.index, 'End', full);
        const run: number[] = [];
        for (let at = first; at <= last; at += 1) run.push(at);
        return run;
    }
    if (!list.accepts) return [];
    const n = fixed.length;
    const places: number[] = [];
    for (let gap = 0; gap <= n; gap += 1) {
        const before = gap > 0 && fixed[gap - 1] === true;
        const after = gap < n && fixed[gap] === true;
        const closed = (gap === 0 && after) || (gap === n && before) || (before && after);
        if (!closed) places.push(gap);
    }
    return places;
}

/**
 * The open place of `list` nearest `index`, the lower one on a tie; in the home list that is the
 * index clamped into the item's free run. `null` where the list offers no place.
 */
export function nearestGroupPlace(
    list: SortableGroupList,
    index: number,
    home: SortableGroupPlace,
): number | null {
    let best: number | null = null;
    for (const place of groupPlaces(list, home)) {
        if (best === null || Math.abs(place - index) < Math.abs(best - index)) best = place;
    }
    return best;
}

/**
 * Where a carried item goes for `key` in a group of lists, as the second axis of `reorderTarget`.
 * ArrowUp and ArrowDown move one gap within the list and stop at a fixed neighbour; only from the
 * list's first gap (ArrowUp) or its last (ArrowDown) do they cross, to the nearest earlier or later
 * list that has a place, at its entry end (its last gap going up, its first going down). When that
 * entry gap is closed, or no list is left that way, the place stays. Home and End walk the current
 * list's free run. ArrowLeft and ArrowRight follow the reading direction `dir` and go to the
 * previous or next list that has a place, at its open place nearest the current index (core's
 * `nearestGroupPlace`), skipping a list with none.
 */
export function groupTarget(
    lists: readonly SortableGroupList[],
    at: SortableGroupPlace,
    key: SortableGroupKey,
    home: SortableGroupPlace,
    dir: 'ltr' | 'rtl' = 'ltr',
): SortableGroupPlace {
    const current = lists.findIndex((list) => list.id === at.list);
    const list = lists[current];
    if (list === undefined) return at;
    const { fixed } = list;
    const n = fixed.length;
    const free = (item: number) => item >= 0 && item < n && fixed[item] !== true;
    const placesOf = (other: SortableGroupList) => groupPlaces(other, home);
    /** The nearest list with a place from `current` towards `step`, or none. */
    const nextWithPlace = (step: number) => {
        for (let next = current + step; next >= 0 && next < lists.length; next += step) {
            const other = lists[next]!;
            const places = placesOf(other);
            if (places.length > 0) return { list: other, places };
        }
        return null;
    };
    switch (key) {
        case 'ArrowUp': {
            if (at.index > 0) return free(at.index - 1) ? { ...at, index: at.index - 1 } : at;
            const found = nextWithPlace(-1);
            if (found === null) return at;
            const entry = found.list.fixed.length;
            return found.places.includes(entry) ? { list: found.list.id, index: entry } : at;
        }
        case 'ArrowDown': {
            if (at.index < n) return free(at.index) ? { ...at, index: at.index + 1 } : at;
            const found = nextWithPlace(1);
            if (found === null) return at;
            return found.places.includes(0) ? { list: found.list.id, index: 0 } : at;
        }
        case 'Home': {
            let index = at.index;
            while (index > 0 && free(index - 1)) index -= 1;
            return { ...at, index };
        }
        case 'End': {
            let index = at.index;
            while (index < n && free(index)) index += 1;
            return { ...at, index };
        }
        case 'ArrowLeft':
        case 'ArrowRight': {
            const forward = (key === 'ArrowRight') === (dir === 'ltr');
            const found = nextWithPlace(forward ? 1 : -1);
            if (found === null) return at;
            const target = Math.min(at.index, found.list.fixed.length);
            const index = nearestGroupPlace(found.list, target, home);
            return index === null ? at : { list: found.list.id, index };
        }
    }
}
