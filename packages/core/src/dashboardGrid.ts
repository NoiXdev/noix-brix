/**
 * The layout rules of a dashboard grid and the arithmetic of its two handles: widgets placed on
 * columns and rows, clamped to their sizes, pushed down out of each other's way (never up, unless
 * the grid is compact), read in reading order, and moved or resized one cell per key.
 * Framework-free and pure, so both component packages lay a grid out the same way; nothing here
 * reads the page.
 */
import { reorderKeyAction, type ReorderKeyAction } from './reorder';

/** A widget on a dashboard grid: its start cell and its size, in columns and rows. */
export interface DashboardItem {
    /** Names the widget from one layout to the next. Ids are unique within a grid; nothing checks it. */
    id: string;
    /** The start column, from 0. */
    x: number;
    /** The start row, from 0. */
    y: number;
    /** The width, in columns. */
    w: number;
    /** The height, in rows. */
    h: number;
    /** The narrowest the widget may be, in columns: 1 by default. */
    minW?: number;
    /** The lowest the widget may be, in rows: 1 by default. */
    minH?: number;
    /** The widest the widget may be, in columns: the grid's columns by default. */
    maxW?: number;
    /** The tallest the widget may be, in rows: no limit by default. */
    maxH?: number;
    /** The widget's name, read in every handle's name and every announcement. */
    label: string;
}

/** A cell of a dashboard grid: a column and a row, from 0. */
export interface DashboardCell {
    x: number;
    y: number;
}

/** A widget's size on a dashboard grid, in columns and rows. */
export interface DashboardSize {
    w: number;
    h: number;
}

/** Which of a widget's limits an asked size passed. */
export type DashboardSizeLimit = 'atMostWide' | 'atMostTall' | 'atLeastWide' | 'atLeastTall';

/** The keys that move or resize a carried widget. */
export type DashboardGridKey =
    'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/**
 * How a dashboard grid closes its gaps. `'vertical'`: every widget rises until it touches row 0 or
 * a widget above it that shares a column with it. It never passes a widget, and never moves
 * sideways.
 */
export type DashboardCompact = 'vertical';

type Box = { x: number; y: number; w: number; h: number };

/** A number, rounded, or `fallback` when it is not a finite number. */
function whole(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
}

function clamp(value: number, low: number, high: number): number {
    return Math.max(low, Math.min(high, value));
}

function overlaps(a: Box, b: Box): boolean {
    return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/**
 * Pushes `box` down, in place, until it overlaps none of `placed`: each time to the bottom of the
 * lowest placed box it overlaps.
 */
function pushClear(box: Box, placed: readonly Box[]): void {
    for (;;) {
        const hit = placed.filter((other) => overlaps(box, other));
        if (hit.length === 0) return;
        box.y = Math.max(...hit.map((other) => other.y + other.h));
    }
}

/**
 * The items sorted into reading order: by row, then by column; items on one cell keep the order
 * they were given in. Returns a new array, and is the one function here that does not keep the
 * input's order.
 */
export function readingOrder<T extends DashboardItem>(items: readonly T[]): T[] {
    return items
        .map((item, index) => ({ item, index }))
        .sort((a, b) => a.item.y - b.item.y || a.item.x - b.item.x || a.index - b.index)
        .map(({ item }) => item);
}

/**
 * The bounds a widget's size keeps on a grid of `columns`: `minW` from 1 to the columns, `maxW`
 * from `minW` to the columns, `minH` at least 1 and `maxH` at least `minH`, unbounded when not
 * given. Each is rounded, and a limit that is not a finite number reads as its default.
 */
export function sizeLimits(
    item: DashboardItem,
    columns: number,
): { minW: number; maxW: number; minH: number; maxH: number } {
    const minW = clamp(whole(item.minW, 1), 1, columns);
    const maxW = clamp(whole(item.maxW, columns), minW, columns);
    const minH = Math.max(1, whole(item.minH, 1));
    const maxH = Math.max(minH, whole(item.maxH, Number.POSITIVE_INFINITY));
    return { minW, maxW, minH, maxH };
}

/**
 * A size kept within the widget's limits at its place: the width from `minW` to `maxW` and to the
 * columns left from the widget's start column (never under `minW`), the height from `minH` to
 * `maxH`, both rounded. `limit` names the first bound the asked size passed, checked in the order
 * `atMostWide`, `atLeastWide`, `atMostTall`, `atLeastTall`, and is `null` when nothing was clamped.
 */
export function clampSize(
    item: DashboardItem,
    size: DashboardSize,
    columns: number,
): DashboardSize & { limit: DashboardSizeLimit | null } {
    const { minW, maxW, minH, maxH } = sizeLimits(item, columns);
    const widest = Math.max(minW, Math.min(maxW, columns - whole(item.x, 0)));
    const askedW = whole(size.w, minW);
    const askedH = whole(size.h, minH);
    const w = clamp(askedW, minW, widest);
    const h = clamp(askedH, minH, maxH);
    let limit: DashboardSizeLimit | null = null;
    if (askedW > widest) limit = 'atMostWide';
    else if (askedW < minW) limit = 'atLeastWide';
    else if (askedH > maxH) limit = 'atMostTall';
    else if (askedH < minH) limit = 'atLeastTall';
    return { w, h, limit };
}

/** A copy of `item` with its size within its limits and its place on the grid, rounded. */
function settle<T extends DashboardItem>(item: T, columns: number): T {
    const { minW, maxW, minH, maxH } = sizeLimits(item, columns);
    const w = clamp(whole(item.w, minW), minW, maxW);
    const h = clamp(whole(item.h, minH), minH, maxH);
    const x = clamp(whole(item.x, 0), 0, columns - w);
    const y = Math.max(0, whole(item.y, 0));
    return { ...item, x, y, w, h };
}

/**
 * Places `first` (when given) and then every other item of `items` in reading order: an item keeps
 * its place unless it overlaps one already placed, and is then pushed down. Returns the items in
 * the input's order.
 */
function placeAll<T extends DashboardItem>(items: readonly T[], first: T | null): T[] {
    const placed: T[] = first === null ? [] : [first];
    const done = new Map<string, T>();
    if (first !== null) done.set(first.id, first);
    for (const item of readingOrder(items)) {
        if (first !== null && item.id === first.id) continue;
        const box = { ...item };
        pushClear(box, placed);
        placed.push(box);
        done.set(item.id, box);
    }
    return items.map((item) => done.get(item.id) ?? item);
}

/**
 * Closes the vertical gaps of a layout without overlaps: every item, in reading order, rises to
 * row 0 or to the lowest bottom of the items before it that share a column. Returns copies in the
 * input's order.
 */
function rise<T extends DashboardItem>(items: readonly T[]): T[] {
    const done = new Map<T, T>();
    for (const item of readingOrder(items)) {
        let y = 0;
        for (const above of done.values()) {
            if (item.x < above.x + above.w && above.x < item.x + item.w) {
                y = Math.max(y, above.y + above.h);
            }
        }
        done.set(item, { ...item, y });
    }
    return items.map((item) => done.get(item) ?? item);
}

/**
 * `moveTo` on a compact grid. `settled` is the compact layout and `item` the widget in it. The
 * others close the gap the widget leaves, the widget is placed at the asked cell and pushes what it
 * overlaps down, and everything rises. The widget may end above the asked row, never below it; the
 * layout is then the one its end cell gives, so a cell stands for one layout however it was
 * reached. A widget that ends where it was leaves the whole layout as it was.
 */
function moveCompact<T extends DashboardItem>(settled: T[], item: T, cell: DashboardCell): T[] {
    const others = rise(settled.filter((entry) => entry !== item));
    const placedAt = (y: number) => {
        const moved = { ...item, x: cell.x, y };
        let next = 0;
        const all = settled.map((entry) => (entry === item ? moved : others[next++]!));
        const layout = rise(placeAll(all, moved));
        return { layout, y: layout[settled.indexOf(item)]!.y };
    };
    const asked = placedAt(cell.y);
    if (cell.x === item.x && asked.y === item.y) return settled;
    return asked.y === cell.y ? asked.layout : placedAt(asked.y).layout;
}

/**
 * The layout made valid: every widget's size kept within its limits (`sizeLimits`), its start
 * column so that it fits the columns, its row not under 0, all rounded (a place that is not a
 * finite number reads as 0); then every overlap resolved by placing the widgets one by one in
 * reading order, each pushed down below what it overlaps. A valid layout comes back equal, each
 * item a copy; the input's order and every extra field are kept. With `compact` the gaps between
 * the widgets are closed as well (`DashboardCompact`), and a valid layout without gaps comes back
 * equal.
 */
export function normaliseLayout<T extends DashboardItem>(
    items: readonly T[],
    columns: number,
    compact?: DashboardCompact,
): T[] {
    const placed = placeAll(
        items.map((item) => settle(item, columns)),
        null,
    );
    return compact === 'vertical' ? rise(placed) : placed;
}

/**
 * The layout with the widget `id` moved to start at `cell`, clamped to the columns and to row 0.
 * The layout is normalised first; the moved widget is placed first, and every other widget, in
 * reading order of its place, keeps it unless it overlaps something already placed, and is then
 * pushed down. Nothing moves up. An unknown `id` returns the normalised layout.
 *
 * With `compact` the gaps are closed as well, so the widget may end above `cell`, never below it:
 * read its cell from the result. The others first close the gap it leaves, so a cell just below a
 * neighbour's height swaps the two. A widget that ends where it was returns the layout as it was.
 */
export function moveTo<T extends DashboardItem>(
    items: readonly T[],
    id: string,
    cell: DashboardCell,
    columns: number,
    compact?: DashboardCompact,
): T[] {
    const settled = normaliseLayout(items, columns, compact);
    const item = settled.find((entry) => entry.id === id);
    if (item === undefined) return settled;
    const moved = {
        ...item,
        x: clamp(whole(cell.x, 0), 0, columns - item.w),
        y: Math.max(0, whole(cell.y, 0)),
    };
    return compact === 'vertical' ? moveCompact(settled, item, moved) : placeAll(settled, moved);
}

/**
 * The layout with the widget `id` kept at its place and given `size`, within its limits
 * (`clampSize`); what it now overlaps is pushed down as `moveTo` pushes. An unknown `id` returns
 * the normalised layout. With `compact` the gaps are closed as well: the widget keeps its row
 * unless it was made narrower and nothing it still shares a column with holds it there, and then
 * it rises.
 */
export function resizeTo<T extends DashboardItem>(
    items: readonly T[],
    id: string,
    size: DashboardSize,
    columns: number,
    compact?: DashboardCompact,
): T[] {
    const settled = normaliseLayout(items, columns, compact);
    const item = settled.find((entry) => entry.id === id);
    if (item === undefined) return settled;
    const { w, h } = clampSize(item, size, columns);
    const placed = placeAll(settled, { ...item, w, h });
    return compact === 'vertical' ? rise(placed) : placed;
}

/**
 * How many widgets other than `id` are on a lower row in `after` than in `before`, matched by id:
 * the count a step announces as pushed down. A widget that rose is not counted.
 */
export function pushedCount(
    before: readonly DashboardItem[],
    after: readonly DashboardItem[],
    id: string,
): number {
    const rows = new Map(before.map((item) => [item.id, item.y]));
    return after.filter((item) => {
        if (item.id === id) return false;
        const was = rows.get(item.id);
        return was !== undefined && item.y > was;
    }).length;
}

/**
 * The first cell, by row and then by column, where a widget of `size` overlaps nothing; its width
 * is kept from 1 to the columns. `{ x: 0, y: 0 }` on an empty layout. A caller adds a widget there.
 * For a compact grid pass the layout as it is drawn, `normaliseLayout(items, columns, 'vertical')`:
 * a gap in the caller's own layout is not on the screen.
 */
export function firstFreePlace(
    items: readonly DashboardItem[],
    size: DashboardSize,
    columns: number,
): DashboardCell {
    const w = clamp(whole(size.w, 1), 1, columns);
    const h = Math.max(1, whole(size.h, 1));
    const bottom = items.reduce((low, item) => Math.max(low, item.y + item.h), 0);
    for (let y = 0; y <= bottom; y += 1) {
        for (let x = 0; x <= columns - w; x += 1) {
            const box = { x, y, w, h };
            if (!items.some((item) => overlaps(box, item))) return { x, y };
        }
    }
    return { x: 0, y: bottom };
}

/**
 * The grid line nearest a point, on each axis: the column line from the grid's start edge (its
 * right edge in `rtl`) and the row line from its top. One column step is a column's width and a
 * gap; one row step is `rowHeight` and a gap. Not clamped. A family passes a dragged widget's
 * top-start corner for a move (the start cell) and its bottom-end corner for a resize (the end
 * line, so the width is the line's `x` less the start column).
 */
export function cellAt(
    point: { x: number; y: number },
    rect: { left: number; top: number; right: number; width: number },
    columns: number,
    rowHeight: number,
    gap: number,
    dir: 'ltr' | 'rtl' = 'ltr',
): DashboardCell {
    const step = (rect.width - gap * (columns - 1)) / columns + gap;
    const across = dir === 'rtl' ? rect.right - point.x : point.x - rect.left;
    return {
        x: Math.round(across / step),
        y: Math.round((point.y - rect.top) / (rowHeight + gap)),
    };
}

/**
 * What `key` means on a dashboard grid's handle: core's `reorderKeyAction`, with ArrowLeft and
 * ArrowRight a second axis that moves while the widget is carried and is not the handle's at rest.
 */
export function dashboardKeyAction(key: string, lifted: boolean): ReorderKeyAction | null {
    if (key === 'ArrowLeft' || key === 'ArrowRight') return lifted ? 'move' : null;
    return reorderKeyAction(key, lifted);
}

/** ArrowLeft and ArrowRight as steps along the columns, in the reading direction. */
function columnStep(key: 'ArrowLeft' | 'ArrowRight', dir: 'ltr' | 'rtl'): number {
    const forward = dir === 'rtl' ? key === 'ArrowLeft' : key === 'ArrowRight';
    return forward ? 1 : -1;
}

/**
 * The carried widget's next start cell for `key`. `items` is the layout the carry began from (the
 * carried widget's own place in it is ignored) and `at` the cell it is at now. ArrowLeft and
 * ArrowRight go one column in the reading direction (in `rtl` ArrowLeft goes to the next column),
 * kept so that the widget fits; ArrowUp goes one row up, not above row 0; ArrowDown one row down,
 * not past the lowest bottom of the other widgets, and a widget already below it stays; Home and
 * End go to the first and the last column the widget fits, on the same row.
 *
 * With `compact` the answer is always the cell the widget ends in (`moveTo`), so what is said is
 * what a drop there gives. ArrowDown goes to the next row down the widget can end in, passing the
 * rows it would rise from again, and stays put when there is none; ArrowUp goes to the next row up
 * it can end in; a key along the columns starts from the row the widget is in and may end in a row
 * above it.
 */
export function dashboardMoveTarget(
    items: readonly DashboardItem[],
    id: string,
    at: DashboardCell,
    key: DashboardGridKey,
    columns: number,
    dir: 'ltr' | 'rtl' = 'ltr',
    compact?: DashboardCompact,
): DashboardCell {
    if (compact === 'vertical') return compactMoveTarget(items, id, at, key, columns, dir);
    const item = items.find((entry) => entry.id === id);
    const w = item === undefined ? 1 : clamp(whole(item.w, 1), 1, columns);
    const last = columns - w;
    switch (key) {
        case 'ArrowLeft':
        case 'ArrowRight':
            return { x: clamp(at.x + columnStep(key, dir), 0, last), y: at.y };
        case 'ArrowUp':
            return { x: at.x, y: Math.max(0, at.y - 1) };
        case 'ArrowDown': {
            const floor = items
                .filter((entry) => entry.id !== id)
                .reduce((low, entry) => Math.max(low, entry.y + entry.h), 0);
            return { x: at.x, y: at.y >= floor ? at.y : at.y + 1 };
        }
        case 'Home':
            return { x: 0, y: at.y };
        case 'End':
            return { x: last, y: at.y };
    }
}

/** `dashboardMoveTarget` on a compact grid: every cell asked for is read back as the cell it ends in. */
function compactMoveTarget(
    items: readonly DashboardItem[],
    id: string,
    at: DashboardCell,
    key: DashboardGridKey,
    columns: number,
    dir: 'ltr' | 'rtl',
): DashboardCell {
    const settled = normaliseLayout(items, columns, 'vertical');
    const endOf = (cell: DashboardCell): DashboardCell => {
        const end = moveTo(settled, id, cell, columns, 'vertical').find((entry) => entry.id === id);
        return end === undefined ? cell : { x: end.x, y: end.y };
    };
    const here = endOf(at);
    if (key === 'ArrowUp') return here.y === 0 ? here : endOf({ x: here.x, y: here.y - 1 });
    if (key === 'ArrowDown') {
        const floor = settled.reduce((low, entry) => Math.max(low, entry.y + entry.h), 0);
        for (let y = here.y + 1; y <= floor; y += 1) {
            const end = endOf({ x: here.x, y });
            if (end.y > here.y) return end;
        }
        return here;
    }
    // The columns are the plain grid's; only the row the widget ends in differs.
    return endOf(dashboardMoveTarget(settled, id, here, key, columns, dir));
}

/**
 * The carried widget's next size for `key`. The key toward the end edge in the reading direction
 * (ArrowRight, or ArrowLeft in `rtl`) adds a column and the other takes one; ArrowDown adds a row
 * and ArrowUp takes one; Home and End change nothing. The size is kept within the widget's limits
 * at its place in `items` (`clampSize`), so a key past a limit returns the size unchanged and names
 * the limit.
 */
export function dashboardResizeTarget(
    items: readonly DashboardItem[],
    id: string,
    at: DashboardSize,
    key: DashboardGridKey,
    columns: number,
    dir: 'ltr' | 'rtl' = 'ltr',
): DashboardSize & { limit: DashboardSizeLimit | null } {
    const item = items.find((entry) => entry.id === id);
    if (item === undefined) return { w: at.w, h: at.h, limit: null };
    let { w, h } = at;
    if (key === 'ArrowLeft' || key === 'ArrowRight') w += columnStep(key, dir);
    else if (key === 'ArrowDown') h += 1;
    else if (key === 'ArrowUp') h -= 1;
    return clampSize(item, { w, h }, columns);
}
