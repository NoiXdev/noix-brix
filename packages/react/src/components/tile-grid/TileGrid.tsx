import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    type ComponentProps,
    type DragEvent as ReactDragEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
} from 'react';
import {
    TILE_GRID_ESTIMATED_HEADING,
    TILE_GRID_ESTIMATED_HEIGHT,
    TILE_GRID_GAP,
    TILE_GRID_INITIAL_TILES,
    TILE_GRID_LABELS,
    TILE_GRID_MIN_WIDTH,
    TILE_GRID_SKELETONS,
    claimDrop,
    claimedDrop,
    defaultDragItems,
    dragKeys,
    extendTiles,
    formatLabel,
    holdKeyContextmenu,
    isRowActivatable,
    isRowActivationTarget,
    isRowDraggable,
    opensRowMenu,
    createRowMenuReport,
    type MenuTargetOptions,
    reachesEnd,
    refocusKeyAfterLeave,
    registerMenuTarget,
    rowMenuPoint,
    rowStopKey,
    setFocusSuccessor,
    tileColumns,
    tileKeyAction,
    tileLines,
    tilePageLines,
    tileScrollTop,
    tileSections,
    tileWindow,
    toggleTile,
    trackDragPresence,
    withPageSelected,
    writeDragItems,
    type DataTableCurrentKey,
    type DraggedItem,
    type DragPresence,
    type RowActivatable,
    type RowDraggable,
    type SelectionKey,
    type TileRange,
    type TileSegment,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { Button } from '../button';
import { EmptyState } from '../empty-state';
import type { RowMenuAction } from '../row-actions/rowAction';
import type { RowMenuPoint } from '../row-actions/RowActionsMenu';
import { Spinner } from '../spinner';
import { TileGridTile } from './TileGridTile';
import {
    TILE_DRAG_PREVIEW,
    TILE_DRAG_PREVIEW_COUNT,
    TILE_FOOT,
    TILE_GRID,
    TILE_GRID_BAND,
    TILE_GRID_BAND_COUNT,
    TILE_GRID_BAND_NAME,
    TILE_GRID_BOX,
    TILE_GRID_ERROR,
    TILE_GRID_MORE,
    TILE_GRID_SECTION,
    TILE_GRID_SECTIONS,
    TILE_GRID_SPACER,
    TILE_GRID_STATUS,
    TILE_PREVIEW,
    TILE_SECONDARY,
    TILE_SHAPE,
    TILE_SHAPE_LINE,
    TILE_SHAPES_LINE,
    TILE_TEXT,
    TILE_TITLE,
} from './tileGridClasses';

export type TileGridProps<T> = Omit<ComponentProps<'div'>, 'children' | 'onDrop'> & {
    /** The items, in the order they are drawn: one tile each. */
    rows: T[];
    /** An item's key, unique in the list. */
    rowKey: (row: T) => string | number;
    /** An item's name, for its box and its menu button, and its title without `tileTitle`. */
    rowLabel?: (row: T) => string;
    /** The picture: an image, or a glyph drawn at 44px on the muted ground. */
    renderPreview?: (row: T) => ReactNode;
    /** The title, one line. Defaults to `rowLabel`. */
    tileTitle?: (row: T) => ReactNode;
    /** The second line. Given, every tile keeps the line's place, so all are equally tall. */
    tileSecondary?: (row: T) => ReactNode;
    /** The least width of a tile in px; the columns share what is left. */
    minTileWidth?: number;
    /** The picture's width by its height, for the whole grid. */
    previewRatio?: number;
    /** The destination of an item, which makes its title a link and its press follow it. */
    rowHref?: (row: T) => string | undefined;
    /** Whether an item without a destination opens: all of them unless said otherwise. */
    rowActivatable?: RowActivatable<T>;
    /** A plain press on a tile without a destination, or Enter on it. */
    onRowActivate?: (row: T) => void;
    /** Called for a plain press on an in-app link of a tile or its menu; cancel it and route. */
    onNavigate?: LinkNavigate;
    /** A tile's menu: a button in its foot, a right press on it, and the menu key. */
    rowActions?: (row: T) => RowMenuAction[];
    /**
     * Gives a tile's own link to the tile's menu: a right-click on it, or on a picture in it, opens
     * that menu, and with Shift held the browser's. Every other link in the tile stays the
     * browser's.
     */
    rowLinkMenu?: boolean;
    /**
     * Called when a tile's menu opens or closes, however it does: the item and whether its menu is
     * open. It is called before the menu takes the focus, so the selection may be changed in it.
     */
    onRowMenuOpenChange?: (row: T, open: boolean) => void;
    /** The chosen keys, owned by the caller. Passing them at all is what draws the boxes. */
    selectedKeys?: (string | number)[];
    /** Asked for with the new keys. A key that is not among `rows` is never dropped but by Escape. */
    onSelectedKeysChange?: (keys: (string | number)[]) => void;
    /** Whether an item may be chosen. Unset, every one may; a refused one draws a disabled box. */
    selectable?: (row: T) => boolean;
    /** The key of the item that is open beside the grid, compared strictly, or `null` for none. */
    currentKey?: DataTableCurrentKey;
    /** Heads each run of items with the same key; a group begins a new line. */
    groupKey?: (row: T) => string | number;
    /** A group's heading, given its key and its items. Defaults to the key. */
    groupLabel?: (groupKey: string | number, rows: T[]) => string;
    /** Items as drag sources: all of them, or a function of the item. */
    rowDraggable?: RowDraggable<T>;
    /** What the dragged keys are in the payload; core's `defaultDragItems` when left out. */
    dragItems?: (keys: (string | number)[]) => DraggedItem[];
    /** The payload's source; an id of the grid's own when left out. */
    dragId?: string;
    /** Whether an item takes what is dragged over it, asked with the native event. */
    canDrop?: (row: T, event: DragEvent) => boolean;
    /** Something was dropped on an item `canDrop` took it for. */
    onRowDrop?: (payload: { key: string | number; event: DragEvent }) => void;
    /** Called when a drag of items began, after its payload was written: the keys it carries. */
    onRowDragStart?: (payload: { keys: (string | number)[]; event: DragEvent }) => void;
    /** The first page is on its way: without items, shapes of the tiles' size hold the place. */
    loading?: boolean;
    /** The next page is on its way: one line of shapes stands after the last tile. */
    loadingMore?: boolean;
    /** What the empty state says under its title. */
    emptyText?: string;
    /** What could not be loaded: in the tiles' place without items, else a line below them. */
    error?: string;
    /** The error's "Try again"; without it no button is drawn. */
    onRetry?: () => void;
    /** Draws only the tiles in view, group headings included, in a box that scrolls. */
    virtual?: boolean;
    /** The most the windowed box is tall, a CSS length. */
    virtualHeight?: string;
    /** How many items the whole list holds, where that is more than `rows`. */
    rowCount?: number;
    /** With `virtual`, the tiles in view reached near the last one. */
    onEndReached?: () => void;
};

interface Geometry {
    /** The scroll position, down to a whole line. */
    top: number;
    viewport: number;
    columns: number;
    tile: number;
    heading: number;
    offset: number;
}

const NO_KEYS: ReadonlySet<string> = new Set();

/** What tells two keys apart as text: `1` and `'1'` are two tiles. */
function textOf(key: SelectionKey): string {
    return `${typeof key === 'number' ? 'n' : 's'}${key}`;
}

/** The tiles a grid has drawn, in their order. */
function drawnTiles(grid: HTMLElement | null): HTMLElement[] {
    return [...(grid?.querySelectorAll<HTMLElement>('[data-slot="tile-grid-tile"]') ?? [])];
}

/** Whether an open tooltip is the topmost layer: its Escape comes before the grid's. */
function tooltipOpen(): boolean {
    return document.querySelector('[data-slot="tooltip"]') !== null;
}

/**
 * A collection drawn as tiles: a picture, a title and a second line each, in as many columns as fit.
 * It takes the data table's prop names with the data table's meaning, so a view that switches
 * between the two hands both the same props.
 *
 * A TILE is as wide as the others and as tall as the others: the picture has one ratio for the whole
 * grid (`previewRatio`, 4:3), the title and the second line are one line each, cut with an ellipsis,
 * and a cut title is whole in a tooltip. `renderPreview` draws what is in the picture's box, an
 * `<img>` with the size the caller gives it, or a glyph; without an `alt` it is decoration. The
 * picture takes no pointer of its own, so a press, a right press and a drag on it are the tile's.
 *
 * A PRESS OPENS (`rowHref`, else `onRowActivate`). A press on a tile that has a destination goes
 * through its title's link, so the link door and `onNavigate` route both the same way; Ctrl or Cmd
 * on the link itself stays the browser's new tab.
 *
 * CHOOSING (`selectedKeys`). The box on the picture is always drawn, on a plate of its own, because
 * nothing is read on a picture. It toggles its tile, and so do Ctrl or Cmd with a press anywhere
 * else on the tile, and Space; Shift with a press or with a move chooses the range from the tile it
 * began at, and Ctrl or Cmd+A every item in `rows`. Keys of items that are not in `rows` stay
 * chosen, but for Escape, which lets the whole selection go. The grid draws no count and no
 * actions: put a `SelectionBar` beside it.
 *
 * THE CURRENT TILE (`currentKey`) is the table's current row: a muted ground and a bar at the
 * start. It is brought into view on mount and when the key changes, without moving the focus. It
 * can be chosen as well.
 *
 * THE KEYS. The grid is one tab stop: the tile focused last, else the current one, else the first.
 * The arrows follow the drawn columns and stop at the edges: ArrowLeft and ArrowRight within the
 * line, in the reading direction, ArrowUp and ArrowDown in the column, across groups, onto the last
 * tile of a shorter line. Home and End go to the ends of the line, with Ctrl or Cmd to the ends of
 * the list, PageUp and PageDown by the lines that fit. Enter opens; the menu key and Shift+F10 open
 * the menu; Escape clears a selection and is left alone without one. The box, the link and the menu
 * button are not tab stops. When the focused tile leaves `rows`, the tile in its place takes the
 * focus.
 *
 * THE MENU (`rowActions`) is the table's row menu. A right press on a tile's link is the browser's
 * unless `rowLinkMenu` gives it to the tile's menu; with Shift held it is the browser's again.
 * `onRowMenuOpenChange` says that a menu opened or closed, for every way it does, before the focus
 * moves.
 *
 * WHAT IS SAID. A `grid` in which each tile is one row with one cell, so a screen reader hears "row
 * 8 of 214" however many columns there are. The tile's name is its title and its second line. A
 * group is a `rowgroup` named by its heading, which is not counted. Give the grid an `aria-label`.
 *
 * GROUPS (`groupKey`): each run of items with the same key under a heading with the count, as the
 * table groups its rows; order the items so that a group is one run. A group is not folded.
 *
 * DRAGGING (`rowDraggable`, `canDrop`) is the table's (`DataTable`, DRAGGING ROWS) with the same
 * payload, so a tile can be dropped on a table row, a crumb or a tree row and the other way round. A
 * chosen tile carries the whole selection. `onRowDragStart` says which keys a drag
 * carries. A finger drags nothing and no key drags: offer "Move
 * to…" in `rowActions` or in the bar.
 *
 * LONG LISTS (`virtual`). Only the lines in view and two beyond each edge are drawn, in a box that
 * scrolls, at most `virtualHeight` tall; the headings of drawn tiles are drawn with them. Every tile
 * is taken to be as tall as the first, and every heading. `rowCount` says how many there are in
 * all, and `onEndReached` asks for more. A server draws the first thirty.
 *
 * STATES. `loading` without items draws shapes of the tiles' size; `loadingMore` one line of them
 * and a line of words; `error` is drawn in the tiles' place without items, and as a line below them
 * with some, with "Try again" where `onRetry` is given; no items is `EmptyState` with `emptyText`.
 *
 * `className`, the ref and every other prop land on the root; `aria-label`, `aria-labelledby` and
 * `aria-describedby` on the grid in it.
 */
export function TileGrid<T>({
    rows,
    rowKey,
    rowLabel,
    renderPreview,
    tileTitle,
    tileSecondary,
    minTileWidth = TILE_GRID_MIN_WIDTH,
    previewRatio = 4 / 3,
    rowHref,
    rowActivatable = true,
    onRowActivate,
    onNavigate,
    rowActions,
    rowLinkMenu = false,
    onRowMenuOpenChange,
    selectedKeys,
    onSelectedKeysChange,
    selectable,
    currentKey = null,
    groupKey,
    groupLabel,
    rowDraggable = false,
    dragItems,
    dragId,
    canDrop,
    onRowDrop,
    onRowDragStart,
    loading = false,
    loadingMore = false,
    emptyText,
    error,
    onRetry,
    virtual = false,
    virtualHeight = 'min(70vh, 40rem)',
    rowCount,
    onEndReached,
    className,
    ref,
    onClick,
    onClickCapture,
    onPointerDownCapture,
    onContextMenu,
    onKeyDown,
    onFocus,
    onBlur,
    onDragStart,
    onDragEnd,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledby,
    'aria-describedby': ariaDescribedby,
    ...rest
}: TileGridProps<T> & Pick<ComponentProps<'div'>, 'onDrop'>) {
    const labels = useFamilyLabels(TILE_GRID_LABELS);
    const linkDoor = useLinkDoor();
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const box = useRef<HTMLDivElement | null>(null);
    const grid = useRef<HTMLDivElement | null>(null);
    const setRoot = useCallback(
        (element: HTMLDivElement | null) => {
            root.current = element;
            if (typeof ref === 'function') return ref(element);
            if (ref) ref.current = element;
        },
        [ref],
    );

    const keys = useMemo(() => rows.map(rowKey), [rows, rowKey]);
    const places = useMemo(() => new Map(keys.map((key, index) => [textOf(key), index])), [keys]);
    const sections = useMemo(() => tileSections(rows, groupKey), [rows, groupKey]);
    const selected = selectedKeys;
    const chosen = useMemo(() => new Set(selected), [selected]);
    const mayChoose = (index: number): boolean => selectable?.(rows[index]!) ?? true;

    // ---- The tab stop --------------------------------------------------------------------------

    const [lastFocused, setLastFocused] = useState<SelectionKey | null>(null);
    const stopKey = rowStopKey(keys, lastFocused, currentKey);
    const stop = useRef(stopKey);
    const elementOf = useCallback((key: SelectionKey | null): HTMLElement | null => {
        const text = key === null ? null : textOf(key);
        return drawnTiles(grid.current).find((el) => el.dataset.tileKey === text) ?? null;
    }, []);

    // ---- The window ----------------------------------------------------------------------------

    const [geometry, setGeometry] = useState<Geometry | null>(null);
    const [menu, setMenu] = useState<{
        key: SelectionKey;
        point: RowMenuPoint | null;
        open: boolean;
    } | null>(null);
    /** The tile a key is on its way to, drawn before it is focused. */
    const [reveal, setReveal] = useState<{ key: SelectionKey } | null>(null);
    const sizes = {
        columns: geometry?.columns ?? 1,
        tileHeight: geometry?.tile || TILE_GRID_ESTIMATED_HEIGHT,
        headingHeight: geometry?.heading || TILE_GRID_ESTIMATED_HEADING,
    };

    let segments: TileSegment[];
    let viewEnd = 0;
    if (!virtual) {
        segments = sections.map(({ start, end }, section) => ({
            type: 'section',
            section,
            parts: [{ type: 'rows', start, end }],
        }));
    } else if (geometry === null || geometry.viewport === 0) {
        // Nothing is measured: the first tiles, on a server as on the first render.
        segments = [];
        sections.forEach(({ start, end }, section) => {
            const last = Math.min(end, TILE_GRID_INITIAL_TILES);
            if (last > start) {
                segments.push({
                    type: 'section',
                    section,
                    parts: [{ type: 'rows', start, end: last }],
                });
            }
        });
    } else {
        const keep = [stopKey, menu?.key, reveal?.key].flatMap((key) => {
            const at = key === undefined || key === null ? undefined : places.get(textOf(key));
            return at === undefined ? [] : [at];
        });
        const input = {
            ...sizes,
            sections,
            scrollTop: geometry.top,
            viewportHeight: geometry.viewport,
            offset: geometry.offset,
        };
        segments = tileWindow({ ...input, keep });
        for (const segment of tileWindow({ ...input, overscan: 1 })) {
            if (segment.type === 'gap') continue;
            for (const part of segment.parts) if (part.type === 'rows') viewEnd = part.end;
        }
    }

    const measure = useCallback(() => {
        const scroller = box.current;
        const inner = grid.current;
        if (!virtual || scroller === null || inner === null) return;
        const tile =
            inner.querySelector('[data-slot="tile-grid-tile"]')?.getBoundingClientRect().height ??
            0;
        const heading =
            inner.querySelector('[data-slot="tile-grid-heading"]')?.getBoundingClientRect()
                .height ?? 0;
        const line = (tile || TILE_GRID_ESTIMATED_HEIGHT) + TILE_GRID_GAP;
        const next: Geometry = {
            // A whole line at a time: the two beyond the edge cover the rest, and a scroll within
            // a line renders nothing.
            top: Math.floor(scroller.scrollTop / line) * line,
            viewport: scroller.clientHeight,
            columns: tileColumns(inner.clientWidth, minTileWidth),
            tile,
            heading,
            offset: Math.round(
                inner.getBoundingClientRect().top -
                    scroller.getBoundingClientRect().top +
                    scroller.scrollTop,
            ),
        };
        setGeometry((now) =>
            now !== null &&
            (Object.keys(next) as (keyof Geometry)[]).every((key) => now[key] === next[key])
                ? now
                : next,
        );
    }, [virtual, minTileWidth]);
    useLayoutEffect(measure);
    const hasTiles = rows.length > 0;
    useEffect(() => {
        const scroller = box.current;
        if (!virtual || scroller === null) return;
        scroller.addEventListener('scroll', measure, { passive: true });
        const observer =
            typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure());
        observer?.observe(scroller);
        if (grid.current !== null) observer?.observe(grid.current);
        return () => {
            scroller.removeEventListener('scroll', measure);
            observer?.disconnect();
        };
    }, [virtual, hasTiles, measure]);

    /** Scrolls a windowed grid until the tile at `index` is in view, drawn or not. */
    const bring = useCallback(
        (index: number): void => {
            const scroller = box.current;
            if (scroller === null || geometry === null) return;
            scroller.scrollTop = tileScrollTop(index, {
                ...sizes,
                sections,
                scrollTop: scroller.scrollTop,
                viewportHeight: scroller.clientHeight,
                offset: geometry.offset,
            });
            measure();
        },
        // `sizes` is read from `geometry`.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [geometry, sections, measure],
    );

    /** Focuses the tile at `index`, which a windowed grid may have to draw first. */
    function goTo(index: number): void {
        const key = keys[index];
        if (key === undefined) return;
        if (virtual) bring(index);
        const element = elementOf(key);
        if (element !== null) element.focus({ preventScroll: virtual });
        else setReveal({ key });
    }
    useLayoutEffect(() => {
        if (reveal === null) return;
        // Its focus lets the reveal go.
        elementOf(reveal.key)?.focus({ preventScroll: true });
    }, [reveal, elementOf]);

    // The current tile into view: on mount and when the key changes, and never the focus.
    const shownCurrent = useRef<DataTableCurrentKey>(null);
    useLayoutEffect(() => {
        if (virtual && geometry === null) return;
        if (shownCurrent.current === currentKey) return;
        shownCurrent.current = currentKey;
        const at = currentKey === null ? undefined : places.get(textOf(currentKey));
        if (at === undefined) return;
        if (virtual) bring(at);
        else elementOf(currentKey)?.scrollIntoView?.({ block: 'nearest' });
    }, [currentKey, virtual, geometry, places, bring, elementOf]);

    // While there is an error nothing is asked for: its "Try again" is the reader's.
    const failed = error !== undefined && error !== '';
    // More is asked for once per length of the list, and again after the view has left its end.
    const asked = useRef<number | null>(null);
    useEffect(() => {
        if (!virtual || geometry === null || geometry.viewport === 0) return;
        const near =
            sizes.columns * tilePageLines(geometry.viewport, sizes.tileHeight, TILE_GRID_GAP);
        if (!reachesEnd(viewEnd, rows.length, near)) asked.current = null;
        else if (
            rows.length > 0 &&
            !loading &&
            !loadingMore &&
            !failed &&
            asked.current !== rows.length
        ) {
            asked.current = rows.length;
            onEndReached?.();
        }
    });

    // ---- The focused tile leaves ---------------------------------------------------------------

    const held = useRef<SelectionKey | null>(null);
    const releasing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const before = useRef(keys);
    const openMenu = menu?.open === true ? menu.key : null;
    const openMenuBefore = useRef(openMenu);
    useLayoutEffect(() => {
        stop.current = stopKey;
        const was = before.current;
        const leaving = held.current ?? openMenuBefore.current;
        before.current = keys;
        openMenuBefore.current = openMenu;
        if (was === keys || leaving === null || places.has(textOf(leaving))) return;
        held.current = null;
        const next = refocusKeyAfterLeave(was, was, leaving, keys);
        const at = next === undefined ? undefined : places.get(textOf(next));
        if (at !== undefined) goTo(at);
        else {
            root.current?.setAttribute('tabindex', '-1');
            root.current?.focus();
        }
    });
    useEffect(() => () => clearTimeout(releasing.current), []);

    // ---- Choosing ------------------------------------------------------------------------------

    const range = useRef<TileRange | null>(null);
    /** The stop as a press went down, before the press moved the focus: where Shift begins. */
    const pressedFrom = useRef<SelectionKey | null>(null);
    /** A press that chooses, between its two phases. */
    const choosing = useRef<{ index: number; from: SelectionKey | null } | null>(null);

    function toggle(index: number): void {
        if (selected === undefined || !mayChoose(index)) return;
        const next = toggleTile(selected, keys[index]!);
        range.current = next.range;
        onSelectedKeysChange?.(next.selected);
    }
    function extend(from: SelectionKey, to: SelectionKey): void {
        if (selected === undefined) return;
        const next = extendTiles(selected, keys, range.current, from, to, (key) =>
            mayChoose(places.get(textOf(key))!),
        );
        range.current = next.range;
        onSelectedKeysChange?.(next.selected);
    }
    const holdsSelection = selected !== undefined && selected.length > 0;
    useEscapeGuard(
        grid,
        holdsSelection && openMenu === null,
        () => {
            range.current = null;
            onSelectedKeysChange?.([]);
        },
        tooltipOpen,
    );

    // ---- Opening -------------------------------------------------------------------------------

    function linkOf(row: T): DrawnLink | null {
        const href = rowHref?.(row);
        if (href === undefined || href === '') return null;
        return linkDoor(href, { onNavigate, pathOnly: true, addressOnly: true });
    }
    const linked = (row: T): boolean => Boolean(rowHref?.(row));
    const opensRow = (row: T): boolean =>
        linked(row) || (onRowActivate !== undefined && isRowActivatable(rowActivatable, row));
    function open(index: number, element: HTMLElement): void {
        const row = rows[index]!;
        if (linked(row)) {
            element.querySelector<HTMLElement>('a[data-slot="tile-grid-title"]')?.click();
        } else if (opensRow(row)) onRowActivate?.(row);
    }

    // ---- The tile an event is on ---------------------------------------------------------------

    /** This grid's tile an event came from, never a grid's inside a preview or a portalled node. */
    function tileAt(target: EventTarget | null): { element: HTMLElement; index: number } | null {
        const element =
            target instanceof Element ? target.closest<HTMLElement>('[data-tile-key]') : null;
        if (element === null || element.closest('[role="grid"]') !== grid.current) return null;
        const index = places.get(element.dataset.tileKey!);
        return index === undefined ? null : { element, index };
    }

    // Before the link and the box hear the press: a press that chooses is neither's.
    function pressCapture(event: ReactMouseEvent<HTMLDivElement>): void {
        const found = tileAt(event.target);
        if (found === null || selected === undefined || event.button !== 0) return;
        const target = event.target as Element;
        const onBox = target.closest('[data-selection-cell]') !== null;
        const onLink = target.closest('a[data-slot="tile-grid-title"]') !== null;
        const command = event.ctrlKey || event.metaKey;
        if (!onBox) {
            if (!event.shiftKey && (!command || onLink)) return;
            // A control the caller drew in the tile keeps its own press.
            if (!onLink && !isRowActivationTarget(withoutSelection(event), found.element)) return;
        }
        event.preventDefault();
        choosing.current = { index: found.index, from: pressedFrom.current ?? stopKey };
    }
    function press(event: ReactMouseEvent<HTMLDivElement>): void {
        const found = tileAt(event.target);
        const choice = choosing.current;
        choosing.current = null;
        if (found !== null && choice?.index === found.index) {
            const key = keys[found.index]!;
            if (event.shiftKey) {
                // The browser selected the text between the two presses.
                window.getSelection()?.removeAllRanges();
                extend(choice.from ?? key, key);
            } else toggle(found.index);
            found.element.focus({ preventScroll: true });
            return;
        }
        if (found === null || event.defaultPrevented) return;
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (!isRowActivationTarget(event.nativeEvent, found.element)) return;
        open(found.index, found.element);
    }

    function keydown(event: ReactKeyboardEvent<HTMLDivElement>): void {
        const found = tileAt(event.target);
        // A key inside a control in the tile is that control's.
        if (found === null || event.target !== found.element || event.defaultPrevented) return;
        const { element, index } = found;
        const command = event.ctrlKey || event.metaKey;
        const row = rows[index]!;
        if (
            event.key === 'ContextMenu' ||
            (event.key === 'F10' && event.shiftKey && !command && !event.altKey)
        ) {
            if ((rowActions?.(row) ?? []).length === 0) return;
            event.preventDefault();
            holdKeyContextmenu(element.ownerDocument);
            // The row may have been scrolled out of sight since it took the focus.
            element.scrollIntoView?.({ block: 'nearest' });
            showMenu(index, null);
            return;
        }
        if (event.key === 'Enter') {
            if (command || event.altKey || event.shiftKey || !opensRow(row)) return;
            event.preventDefault();
            if (!event.repeat) open(index, element);
            return;
        }
        if (selected !== undefined) {
            if (event.key === ' ' && !command && !event.altKey) {
                event.preventDefault();
                if (!event.repeat) toggle(index);
                return;
            }
            if (
                command &&
                !event.shiftKey &&
                !event.altKey &&
                (event.key === 'a' || event.key === 'A')
            ) {
                event.preventDefault();
                range.current = null;
                onSelectedKeysChange?.(
                    withPageSelected(
                        selected,
                        keys.filter((_, at) => mayChoose(at)),
                        true,
                    ),
                );
                return;
            }
        } else if (event.shiftKey) return;
        const line = element.offsetHeight || TILE_GRID_ESTIMATED_HEIGHT;
        const to = tileKeyAction(
            event,
            index,
            tileLines(sections, tileColumns(grid.current!.clientWidth, minTileWidth)),
            {
                page: tilePageLines(
                    virtual ? box.current!.clientHeight : window.innerHeight,
                    line,
                    TILE_GRID_GAP,
                ),
                rtl: getComputedStyle(element).direction === 'rtl',
            },
        );
        if (to === null) return;
        event.preventDefault();
        if (event.shiftKey) extend(keys[index]!, keys[to]!);
        else range.current = null;
        if (to !== index) goTo(to);
    }

    // ---- The menus -----------------------------------------------------------------------------

    // Said from the handlers, before the state that draws the menu and moves the focus into it.
    const [menuReport] = useState(() => createRowMenuReport<T>());
    const rowLink = rowLinkMenu ? 'a[data-slot="tile-grid-title"]' : undefined;
    function sayMenu(row: T, open: boolean): void {
        onRowMenuOpenChange?.(row, open);
    }
    function showMenu(index: number, point: RowMenuPoint | null): void {
        menuReport.opened(keys[index]!, rows[index]!, sayMenu);
        setMenu({ key: keys[index]!, point, open: true });
    }

    function rightPress(event: ReactMouseEvent<HTMLDivElement>): void {
        const found = tileAt(event.target);
        if (found === null || event.defaultPrevented) return;
        if ((rowActions?.(rows[found.index]!) ?? []).length === 0) return;
        if (!opensRowMenu(event.nativeEvent, found.element, { rowLink })) return;
        event.preventDefault();
        showMenu(found.index, rowMenuPoint(event.nativeEvent, found.element));
    }

    // A menu whose tile is no longer drawn with one has gone with it: it is closed here, or it
    // would open again by itself when the item comes back.
    useLayoutEffect(() => {
        if (menu?.open !== true) return;
        const at = places.get(textOf(menu.key));
        const drawn = grid.current?.querySelector('[data-menu-open]') != null;
        if (at !== undefined && drawn && (rowActions?.(rows[at]!) ?? []).length > 0) return;
        menuReport.closed(menu.key, sayMenu);
        // eslint-disable-next-line react-hooks/set-state-in-effect -- only the commit shows that the tile is not drawn
        setMenu(null);
    });

    // Every drawn tile is a target of the second right press, and hands a dialog that outlives it to
    // the stop.
    const latest = useRef({ rows, places, rowActions, showMenu });
    /** One object for every tile, read at the press, so a changed option reaches them all. */
    const menuOptions = useRef<MenuTargetOptions>({});
    const targets = useRef(new Map<HTMLElement, () => void>());
    useLayoutEffect(() => {
        latest.current = { rows, places, rowActions, showMenu };
        menuOptions.current.rowLink = rowLink;
        const seated = targets.current;
        const drawn = new Set(drawnTiles(grid.current));
        for (const [element, release] of seated) {
            if (drawn.has(element)) continue;
            release();
            seated.delete(element);
        }
        for (const element of drawn) {
            if (seated.has(element)) continue;
            setFocusSuccessor(element, () => elementOf(stop.current) ?? root.current);
            seated.set(
                element,
                registerMenuTarget(
                    element,
                    (point) => {
                        const now = latest.current;
                        const at = now.places.get(element.dataset.tileKey!);
                        if (
                            at === undefined ||
                            (now.rowActions?.(now.rows[at]!) ?? []).length === 0
                        ) {
                            return false;
                        }
                        now.showMenu(at, point);
                    },
                    menuOptions.current,
                ),
            );
        }
    });
    useEffect(() => {
        const seated = targets.current;
        return () => {
            for (const release of seated.values()) release();
            seated.clear();
        };
    }, []);

    // ---- A title that is cut -------------------------------------------------------------------

    const [cut, setCut] = useState<{ key: string; words: string } | null>(null);
    function readCut(target: EventTarget): void {
        const found = tileAt(target);
        const title = found?.element.querySelector<HTMLElement>('[data-slot="tile-grid-title"]');
        if (!found || !title) return;
        const key = found.element.dataset.tileKey!;
        const words = title.scrollWidth > title.clientWidth ? title.textContent!.trim() : '';
        setCut((now) => {
            if (words === '') return now?.key === key ? null : now;
            return now?.key === key && now.words === words ? now : { key, words };
        });
    }

    // ---- Dragging: the table's (`DataTable`, DRAGGING ROWS) ------------------------------------

    const chip = useRef<HTMLDivElement | null>(null);
    const [draggedKeys, setDraggedKeys] = useState<ReadonlySet<string>>(NO_KEYS);
    const [marked, setMarked] = useState<string | null>(null);
    const drag = useRef<{
        pointer: string;
        presence: DragPresence | null;
        marked: string | null;
        ended: () => void;
        unmarked: () => void;
    }>({
        pointer: '',
        presence: null,
        marked: null,
        ended: () => undefined,
        unmarked: () => undefined,
    });
    const itemsOf = (some: SelectionKey[]): DraggedItem[] => (dragItems ?? defaultDragItems)(some);
    const clearDragged = useCallback(() => {
        setDraggedKeys(NO_KEYS);
        document.removeEventListener('dragend', drag.current.ended, true);
        document.removeEventListener('drop', drag.current.ended, true);
    }, []);
    const clearMark = useCallback(() => {
        drag.current.marked = null;
        setMarked(null);
        document.removeEventListener('dragend', drag.current.unmarked, true);
    }, []);
    const endMark = useCallback(() => {
        drag.current.presence?.reset();
        clearMark();
    }, [clearMark]);
    useEffect(() => {
        drag.current.ended = clearDragged;
        drag.current.unmarked = endMark;
        return () => {
            clearDragged();
            endMark();
        };
    }, [clearDragged, endMark]);

    function dragStart(event: ReactDragEvent<HTMLDivElement>): void {
        const found = tileAt(event.target);
        if (rowDraggable === false || found === null) return;
        if (drag.current.pointer === 'touch' || !isRowDraggable(rowDraggable, rows[found.index]!)) {
            event.preventDefault();
            return;
        }
        const carried = dragKeys(keys[found.index]!, selected);
        const items = itemsOf(carried);
        // Filled before the write: the engine pictures the chip as it stands now.
        const [count, words] = chip.current!.children as unknown as [HTMLElement, HTMLElement];
        count.hidden = carried.length < 2;
        count.textContent = carried.length < 2 ? '' : String(carried.length);
        words.textContent =
            carried.length < 2
                ? (items[0]?.label ?? '')
                : formatLabel(labels.dataTableDragCount, { count: carried.length });
        writeDragItems(
            event.nativeEvent,
            { source: dragId ?? `tile-grid-${uid}`, items },
            { preview: chip.current! },
        );
        setDraggedKeys(new Set(carried.map(textOf)));
        document.addEventListener('dragend', drag.current.ended, true);
        document.addEventListener('drop', drag.current.ended, true);
        onRowDragStart?.({ keys: carried, event: event.nativeEvent });
    }
    function dragHover(event: ReactDragEvent<HTMLDivElement>, entering: boolean): void {
        if (canDrop === undefined) return;
        const presence = (drag.current.presence ??= trackDragPresence(clearMark));
        if (entering) presence.enter();
        else presence.over();
        const unmark = (): void => {
            drag.current.marked = null;
            setMarked(null);
        };
        // A target inside a tile, or the caller's own handler, has taken it: the innermost wins.
        if (claimedDrop(event.nativeEvent) !== null || event.defaultPrevented) {
            unmark();
            return;
        }
        const found = tileAt(event.target);
        if (found !== null && canDrop(rows[found.index]!, event.nativeEvent)) {
            event.preventDefault();
            if (drag.current.marked === null) {
                document.addEventListener('dragend', drag.current.unmarked, true);
            }
            drag.current.marked = found.element.dataset.tileKey!;
            setMarked(drag.current.marked);
            claimDrop(event.nativeEvent, itemsOf([keys[found.index]!])[0]?.label ?? '');
            return;
        }
        unmark();
        if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    }
    function dropped(event: ReactDragEvent<HTMLDivElement>): void {
        if (canDrop === undefined) return;
        const taken = claimedDrop(event.nativeEvent) !== null || event.defaultPrevented;
        const found = taken ? null : tileAt(event.target);
        const here = found !== null && found.element.dataset.tileKey === drag.current.marked;
        if (here) {
            event.preventDefault();
            claimDrop(event.nativeEvent, itemsOf([keys[found.index]!])[0]?.label ?? '');
        }
        endMark();
        if (here) onRowDrop?.({ key: keys[found.index]!, event: event.nativeEvent });
    }

    // ---- Drawing -------------------------------------------------------------------------------

    const columns = {
        gridTemplateColumns: `repeat(auto-fill, minmax(min(${minTileWidth}px, 100%), 1fr))`,
    };
    const previewStyle = { aspectRatio: String(previewRatio) };

    function drawTile(index: number): ReactNode {
        const row = rows[index]!;
        const key = keys[index]!;
        const text = textOf(key);
        const given = tileTitle?.(row);
        const name = rowLabel?.(row) || (typeof given === 'string' ? given : '');
        const own = menu?.key === key ? menu : null;
        return (
            <TileGridTile
                key={text}
                tileKey={text}
                id={`${uid}-${text}`}
                place={index + 1}
                stop={key === stopKey}
                current={key === currentKey}
                chosen={selected === undefined ? null : chosen.has(key)}
                choosable={mayChoose(index)}
                boxLabel={
                    name === ''
                        ? labels.tableSelectRow
                        : formatLabel(labels.tableSelectRowNamed, { row: name })
                }
                opens={opensRow(row)}
                marked={marked === text}
                dragged={draggedKeys.has(text)}
                draggable={isRowDraggable(rowDraggable, row)}
                preview={renderPreview?.(row)}
                previewStyle={previewStyle}
                title={given ?? (rowLabel?.(row) || String(key))}
                secondary={tileSecondary === undefined ? undefined : (tileSecondary(row) ?? null)}
                link={linkOf(row)}
                actions={rowActions?.(row) ?? []}
                menuLabel={
                    name === ''
                        ? labels.moreActions
                        : formatLabel(labels.tableRowActionsNamed, { row: name })
                }
                menuOpen={own?.open === true}
                menuPoint={own?.point ?? null}
                onMenuOpenChange={(next) => {
                    if (next) {
                        showMenu(index, null);
                        return;
                    }
                    menuReport.closed(key, sayMenu);
                    setMenu((now) => (now?.key === key ? { ...now, open: false } : now));
                }}
                onMenuPointChange={(point) =>
                    setMenu((now) => (now?.key === key ? { ...now, point } : now))
                }
                self={() => elementOf(key)}
                onNavigate={onNavigate}
                cut={cut?.key === text ? cut.words : null}
            />
        );
    }

    function drawSection(segment: TileSegment, at: number): ReactNode {
        if (segment.type === 'gap') {
            return (
                <div
                    key={`gap-${at}`}
                    role="presentation"
                    aria-hidden="true"
                    data-slot="tile-grid-spacer"
                    style={{ height: segment.height }}
                />
            );
        }
        const section = sections[segment.section]!;
        const headed = section.key !== null;
        const headingId = `${uid}-group-${segment.section}`;
        return (
            <div
                key={`section-${segment.section}`}
                role={headed ? 'rowgroup' : 'presentation'}
                aria-labelledby={headed ? headingId : undefined}
                data-slot="tile-grid-section"
                className={TILE_GRID_SECTION}
                style={columns}
            >
                {section.key !== null && (
                    <div id={headingId} data-slot="tile-grid-heading" className={TILE_GRID_BAND}>
                        <span className={TILE_GRID_BAND_NAME}>
                            {groupLabel?.(section.key, rows.slice(section.start, section.end)) ??
                                String(section.key)}
                        </span>{' '}
                        <span className={TILE_GRID_BAND_COUNT}>{section.end - section.start}</span>
                    </div>
                )}
                {segment.parts.map((part, index) =>
                    part.type === 'gap' ? (
                        <div
                            key={`gap-${index}`}
                            role="presentation"
                            aria-hidden="true"
                            data-slot="tile-grid-spacer"
                            className={TILE_GRID_SPACER}
                            style={{ height: part.height }}
                        />
                    ) : (
                        keys
                            .slice(part.start, part.end)
                            .map((_, offset) => drawTile(part.start + offset))
                    ),
                )}
            </div>
        );
    }

    const shape = (key: number): ReactNode => (
        <div key={key} data-slot="tile-grid-shape" className={TILE_SHAPE}>
            <div className={TILE_PREVIEW} style={previewStyle} />
            <div className={TILE_FOOT}>
                <div className={TILE_TEXT}>
                    <span className={TILE_TITLE}>
                        <span className={cn(TILE_SHAPE_LINE, 'my-1 w-[70%]')} />
                    </span>
                    {tileSecondary !== undefined && (
                        <span className={TILE_SECONDARY}>
                            <span className={cn(TILE_SHAPE_LINE, 'my-1 w-[45%]')} />
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
    const shapes = (line: boolean): ReactNode => (
        <div
            aria-hidden="true"
            data-slot="tile-grid-shapes"
            className={cn(TILE_GRID_SECTION, line && TILE_SHAPES_LINE)}
            style={columns}
        >
            {Array.from({ length: TILE_GRID_SKELETONS }, (_, index) => shape(index))}
        </div>
    );

    let body: ReactNode;
    if (hasTiles) {
        body = (
            <>
                <div
                    ref={grid}
                    role="grid"
                    data-slot="tile-grid-tiles"
                    aria-label={ariaLabel}
                    aria-labelledby={ariaLabelledby}
                    aria-describedby={ariaDescribedby}
                    aria-multiselectable={selected === undefined ? undefined : true}
                    aria-rowcount={Math.max(rowCount ?? 0, rows.length)}
                    aria-colcount={1}
                    aria-busy={loading || undefined}
                    className={TILE_GRID_SECTIONS}
                >
                    {segments.map(drawSection)}
                </div>
                {loadingMore && !failed && (
                    <>
                        {shapes(true)}
                        <div data-slot="tile-grid-more" className={TILE_GRID_MORE}>
                            <Spinner size="sm" />
                            <span>{labels.tableLoading}</span>
                        </div>
                    </>
                )}
                {failed && (
                    <div role="alert" data-slot="tile-grid-error" className={TILE_GRID_ERROR}>
                        <span>{error}</span>
                        {onRetry !== undefined && (
                            <Button variant="outline" size="sm" onClick={() => onRetry()}>
                                {labels.statTileRetry}
                            </Button>
                        )}
                    </div>
                )}
            </>
        );
    } else if (loading) body = shapes(false);
    else if (failed) {
        body = (
            <EmptyState
                role="alert"
                variant="error"
                description={error}
                onRetry={onRetry === undefined ? undefined : () => onRetry()}
            />
        );
    } else body = <EmptyState description={emptyText} />;

    return (
        <div
            {...rest}
            ref={setRoot}
            data-slot="tile-grid"
            className={cn(TILE_GRID, className)}
            onPointerDownCapture={(event) => {
                onPointerDownCapture?.(event);
                drag.current.pointer = event.pointerType;
                pressedFrom.current = stopKey;
            }}
            onClickCapture={(event) => {
                onClickCapture?.(event);
                choosing.current = null;
                pressCapture(event);
                pressedFrom.current = null;
            }}
            onClick={(event) => {
                onClick?.(event);
                press(event);
            }}
            onContextMenu={(event) => {
                onContextMenu?.(event);
                rightPress(event);
            }}
            onKeyDown={(event) => {
                onKeyDown?.(event);
                keydown(event);
            }}
            onFocus={(event) => {
                onFocus?.(event);
                const found = tileAt(event.target);
                clearTimeout(releasing.current);
                held.current = found === null ? null : keys[found.index]!;
                if (found !== null) setLastFocused(keys[found.index]!);
                setReveal(null);
                readCut(event.target);
            }}
            onBlur={(event) => {
                onBlur?.(event);
                clearTimeout(releasing.current);
                if (event.relatedTarget !== null) held.current = null;
                // To nothing: the window lost the focus, or the tile is on its way out.
                else {
                    releasing.current = setTimeout(() => {
                        if (!root.current?.contains(document.activeElement)) held.current = null;
                    });
                }
            }}
            onPointerOver={(event) => {
                rest.onPointerOver?.(event);
                readCut(event.target);
            }}
            onDragStart={(event) => {
                onDragStart?.(event);
                dragStart(event);
            }}
            onDragEnd={(event) => {
                onDragEnd?.(event);
                clearDragged();
            }}
            onDragEnter={(event) => {
                onDragEnter?.(event);
                dragHover(event, true);
            }}
            onDragOver={(event) => {
                onDragOver?.(event);
                dragHover(event, false);
            }}
            onDragLeave={(event) => {
                onDragLeave?.(event);
                if (canDrop !== undefined) drag.current.presence?.leave();
            }}
            onDrop={(event) => {
                onDrop?.(event);
                dropped(event);
            }}
        >
            <div
                ref={box}
                data-slot="tile-grid-box"
                className={virtual ? TILE_GRID_BOX : 'contents'}
                style={virtual ? { maxHeight: virtualHeight } : undefined}
            >
                {body}
            </div>
            <span role="status" data-slot="tile-grid-status" className={TILE_GRID_STATUS}>
                {loading || loadingMore ? labels.tableLoading : ''}
            </span>
            {rowDraggable !== false && (
                <div
                    ref={chip}
                    aria-hidden="true"
                    data-slot="tile-grid-drag-preview"
                    className={TILE_DRAG_PREVIEW}
                >
                    <span className={TILE_DRAG_PREVIEW_COUNT} />
                    <span />
                </div>
            )}
        </div>
    );
}

/** The press as `isRowActivationTarget` reads it, without the text the browser's Shift selected. */
function withoutSelection(event: ReactMouseEvent): Event {
    window.getSelection()?.removeAllRanges();
    return event.nativeEvent;
}
