<script lang="ts">
import type { SelectionKey } from '@noix-dev/brix-core';

interface Geometry {
    /** The scroll position, down to a whole line. */
    top: number;
    viewport: number;
    columns: number;
    tile: number;
    heading: number;
    offset: number;
}

/** What tells two keys apart as text: `1` and `'1'` are two tiles. */
function textOf(key: SelectionKey): string {
    return `${typeof key === 'number' ? 'n' : 's'}${key}`;
}
</script>

<script setup lang="ts" generic="T">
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
    type TileRange,
    type TileSegment,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    onUpdated,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
    type VNode,
} from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { takeListEscape } from '../../lib/escapeHold';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useAnchorDoor, type DrawnLink } from '../../lib/routerLink';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { EmptyState } from '../empty-state';
import { Spinner } from '../spinner';
import type { TileGridProps } from './props';
import TileGridTile from './TileGridTile.vue';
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

/**
 * A collection drawn as tiles: a picture, a title and a second line each, in as many columns as fit.
 * It takes the data table's prop names with the data table's meaning, so a view that switches
 * between the two hands both the same props.
 *
 * A TILE is as wide as the others and as tall as the others: the picture has one ratio for the whole
 * grid (`previewRatio`, 4:3), the title and the second line are one line each, cut with an ellipsis,
 * and a cut title is whole in a tooltip. The `preview` slot draws what is in the picture's box, an
 * `<img>` with the size the caller gives it, or a glyph; without an `alt` it is decoration. The
 * picture takes no pointer of its own, so a press, a right press and a drag on it are the tile's.
 *
 * A PRESS OPENS (`rowHref`, else the `row-activate` event). A press on a tile that has a destination goes
 * through its title's link, so the link door routes both the same way; Ctrl or Cmd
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
 * `rowMenuOpenChange` says that a menu opened or closed, for every way it does, before the focus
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
 * chosen tile carries the whole selection. `rowDragStart` says which keys a drag
 * carries. A finger drags nothing and no key drags: offer "Move
 * to…" in `rowActions` or in the bar.
 *
 * LONG LISTS (`virtual`). Only the lines in view and two beyond each edge are drawn, in a box that
 * scrolls, at most `virtualHeight` tall; the headings of drawn tiles are drawn with them. Every tile
 * is taken to be as tall as the first, and every heading. `rowCount` says how many there are in
 * all, and `end-reached` asks for more. A server draws the first thirty.
 *
 * STATES. `loading` without items draws shapes of the tiles' size; `loadingMore` one line of them
 * and a line of words; `error` is drawn in the tiles' place without items, and as a line below them
 * with some, with "Try again" where `retry` is listened for; no items is `EmptyState` with `emptyText`.
 *
 * `class` and every other attribute land on the root; `aria-label`, `aria-labelledby` and
 * `aria-describedby` on the grid in it.*
 * @slot preview row - The picture: an image, or a glyph drawn at 44px on the muted ground.
 * @slot title row - The title, one line. Defaults to `rowLabel`.
 * @slot secondary row - The second line. Given, every tile keeps the line's place.
 */
const props = withDefaults(defineProps<TileGridProps<T> & /* @vue-ignore */ ElementPassThrough>(), {
    rowLabel: undefined,
    minTileWidth: TILE_GRID_MIN_WIDTH,
    previewRatio: 4 / 3,
    rowHref: undefined,
    rowActivatable: true,
    rowActions: undefined,
    rowLinkMenu: false,
    selectedKeys: undefined,
    selectable: undefined,
    currentKey: null,
    groupKey: undefined,
    groupLabel: undefined,
    rowDraggable: false,
    dragItems: undefined,
    dragId: undefined,
    canDrop: undefined,
    loading: false,
    loadingMore: false,
    emptyText: undefined,
    error: undefined,
    virtual: false,
    virtualHeight: 'min(70vh, 40rem)',
    rowCount: undefined,
    class: undefined,
});

const emit = defineEmits<{
    /** The new keys. A key that is not among `rows` is never dropped but by Escape. */
    (e: 'update:selectedKeys', keys: (string | number)[]): void;
    /** A plain press on a tile without a destination, or Enter on it. */
    (e: 'rowActivate', row: T): void;
    /**
     * A tile's menu opened or closed, however it did: the item and whether its menu is open. Emitted
     * before the menu takes the focus, so the selection may be changed in it.
     */
    (e: 'rowMenuOpenChange', row: T, open: boolean): void;
    /** Something was dropped on an item `canDrop` took it for. */
    (e: 'rowDrop', payload: { key: string | number; event: DragEvent }): void;
    /** A drag of items began, after its payload was written: the keys it carries. */
    (e: 'rowDragStart', payload: { keys: (string | number)[]; event: DragEvent }): void;
    /** With `virtual`, the tiles in view reached near the last one. */
    (e: 'endReached'): void;
    /** The error's "Try again" was pressed; without a listener no button is drawn. */
    (e: 'retry'): void;
}>();

const slots = defineSlots<{
    /** The picture: an image, or a glyph drawn at 44px on the muted ground. */
    preview?(props: { row: T }): unknown;
    /** The title, one line. Defaults to `rowLabel`. */
    title?(props: { row: T }): unknown;
    /** The second line. Given, every tile keeps the line's place, so all are equally tall. */
    secondary?(props: { row: T }): unknown;
}>();

defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(TILE_GRID_LABELS);
const anchorDoor = useAnchorDoor();
const uid = useId();
const root = ref<HTMLDivElement | null>(null);
const box = ref<HTMLDivElement | null>(null);
const grid = ref<HTMLDivElement | null>(null);

/** What names the grid lands on the grid; everything else on the root. */
const NAMES = ['aria-label', 'aria-labelledby', 'aria-describedby'];
const pick = (named: boolean): Record<string, unknown> =>
    Object.fromEntries(Object.entries(attrs).filter(([name]) => NAMES.includes(name) === named));

const keys = computed(() => props.rows.map(props.rowKey));
const places = computed(() => new Map(keys.value.map((key, index) => [textOf(key), index])));
const sections = computed(() => tileSections(props.rows, props.groupKey));
const chosen = computed(() => new Set(props.selectedKeys));
const mayChoose = (index: number): boolean => props.selectable?.(props.rows[index]!) ?? true;

// ---- The tab stop ------------------------------------------------------------------------------

const lastFocused = ref<SelectionKey | null>(null);
const stopKey = computed(() => rowStopKey(keys.value, lastFocused.value, props.currentKey));
/** The tiles this grid has drawn, in their order. */
function drawnTiles(): HTMLElement[] {
    return [...(grid.value?.querySelectorAll<HTMLElement>('[data-slot="tile-grid-tile"]') ?? [])];
}
function elementOf(key: SelectionKey | null): HTMLElement | null {
    const text = key === null ? null : textOf(key);
    return drawnTiles().find((el) => el.dataset.tileKey === text) ?? null;
}

// ---- The window --------------------------------------------------------------------------------

const geometry = shallowRef<Geometry | null>(null);
const menu = shallowRef<{
    key: SelectionKey;
    point: { x: number; y: number } | null;
    open: boolean;
} | null>(null);
/** The tile a key is on its way to, drawn before it is focused. */
const reveal = ref<SelectionKey | null>(null);
const sizes = computed(() => ({
    columns: geometry.value?.columns ?? 1,
    tileHeight: geometry.value?.tile || TILE_GRID_ESTIMATED_HEIGHT,
    headingHeight: geometry.value?.heading || TILE_GRID_ESTIMATED_HEADING,
}));

const view = computed<{ segments: TileSegment[]; end: number }>(() => {
    const all = sections.value;
    const now = geometry.value;
    if (!props.virtual) {
        return {
            end: 0,
            segments: all.map(({ start, end }, section) => ({
                type: 'section',
                section,
                parts: [{ type: 'rows', start, end }],
            })),
        };
    }
    const segments: TileSegment[] = [];
    if (now === null || now.viewport === 0) {
        // Nothing is measured: the first tiles, on a server as on the first render.
        all.forEach(({ start, end }, section) => {
            const last = Math.min(end, TILE_GRID_INITIAL_TILES);
            if (last > start) {
                segments.push({
                    type: 'section',
                    section,
                    parts: [{ type: 'rows', start, end: last }],
                });
            }
        });
        return { segments, end: 0 };
    }
    const keep = [stopKey.value, menu.value?.key, reveal.value].flatMap((key) => {
        const at = key === undefined || key === null ? undefined : places.value.get(textOf(key));
        return at === undefined ? [] : [at];
    });
    const input = {
        ...sizes.value,
        sections: all,
        scrollTop: now.top,
        viewportHeight: now.viewport,
        offset: now.offset,
    };
    let end = 0;
    for (const segment of tileWindow({ ...input, overscan: 1 })) {
        if (segment.type === 'gap') continue;
        for (const part of segment.parts) if (part.type === 'rows') end = part.end;
    }
    return { segments: tileWindow({ ...input, keep }), end };
});

function measure(): void {
    const scroller = box.value;
    const inner = grid.value;
    if (!props.virtual || scroller === null || inner === null) return;
    const tile =
        inner.querySelector('[data-slot="tile-grid-tile"]')?.getBoundingClientRect().height ?? 0;
    const heading =
        inner.querySelector('[data-slot="tile-grid-heading"]')?.getBoundingClientRect().height ?? 0;
    const line = (tile || TILE_GRID_ESTIMATED_HEIGHT) + TILE_GRID_GAP;
    const next: Geometry = {
        // A whole line at a time: the two beyond the edge cover the rest, and a scroll within a
        // line renders nothing.
        top: Math.floor(scroller.scrollTop / line) * line,
        viewport: scroller.clientHeight,
        columns: tileColumns(inner.clientWidth, props.minTileWidth),
        tile,
        heading,
        offset: Math.round(
            inner.getBoundingClientRect().top -
                scroller.getBoundingClientRect().top +
                scroller.scrollTop,
        ),
    };
    const now = geometry.value;
    if (
        now === null ||
        (Object.keys(next) as (keyof Geometry)[]).some((key) => now[key] !== next[key])
    ) {
        geometry.value = next;
    }
}
const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => measure());
watch(
    [box, grid],
    (_, [oldBox]) => {
        observer?.disconnect();
        oldBox?.removeEventListener('scroll', measure);
        if (box.value === null) return;
        box.value.addEventListener('scroll', measure, { passive: true });
        observer?.observe(box.value);
        if (grid.value !== null) observer?.observe(grid.value);
    },
    { flush: 'post' },
);

/** Scrolls a windowed grid until the tile at `index` is in view, drawn or not. */
function bring(index: number): void {
    const scroller = box.value;
    if (scroller === null || geometry.value === null) return;
    scroller.scrollTop = tileScrollTop(index, {
        ...sizes.value,
        sections: sections.value,
        scrollTop: scroller.scrollTop,
        viewportHeight: scroller.clientHeight,
        offset: geometry.value.offset,
    });
    measure();
}

/** Focuses the tile at `index`, which a windowed grid may have to draw first. */
function goTo(index: number): void {
    const key = keys.value[index];
    if (key === undefined) return;
    if (props.virtual) bring(index);
    const element = elementOf(key);
    if (element !== null) {
        element.focus({ preventScroll: props.virtual });
        return;
    }
    reveal.value = key;
    void nextTick(() => {
        elementOf(key)?.focus({ preventScroll: true });
        reveal.value = null;
    });
}

// The current tile into view: on mount and when the key changes, and never the focus.
let shownCurrent: DataTableCurrentKey = null;
function showCurrent(): void {
    if (props.virtual && geometry.value === null) return;
    if (shownCurrent === props.currentKey) return;
    shownCurrent = props.currentKey;
    const at = shownCurrent === null ? undefined : places.value.get(textOf(shownCurrent));
    if (at === undefined) return;
    if (props.virtual) bring(at);
    else elementOf(shownCurrent)?.scrollIntoView?.({ block: 'nearest' });
}

// While there is an error nothing is asked for: its "Try again" is the reader's.
const failed = computed(() => props.error !== undefined && props.error !== '');
// More is asked for once per length of the list, and again after the view has left its end.
let asked: number | null = null;
function askForMore(): void {
    const now = geometry.value;
    if (!props.virtual || now === null || now.viewport === 0) return;
    const near =
        sizes.value.columns * tilePageLines(now.viewport, sizes.value.tileHeight, TILE_GRID_GAP);
    const count = props.rows.length;
    if (!reachesEnd(view.value.end, count, near)) asked = null;
    else if (
        count > 0 &&
        !props.loading &&
        !props.loadingMore &&
        !failed.value &&
        asked !== count
    ) {
        asked = count;
        emit('endReached');
    }
}
watch(geometry, askForMore, { flush: 'post' });
function settle(): void {
    measure();
    showCurrent();
    askForMore();
    seatTargets();
}
onMounted(settle);
onUpdated(settle);

// ---- The focused tile leaves -------------------------------------------------------------------

let held: SelectionKey | null = null;
let releasing: ReturnType<typeof setTimeout> | undefined;
const openMenu = computed(() => (menu.value?.open === true ? menu.value.key : null));
watch(
    keys,
    (now, was) => {
        const leaving = held ?? openMenu.value;
        if (leaving === null || places.value.has(textOf(leaving))) return;
        held = null;
        const next = refocusKeyAfterLeave(was, was, leaving, now);
        const at = next === undefined ? undefined : places.value.get(textOf(next));
        if (at !== undefined) goTo(at);
        else {
            root.value?.setAttribute('tabindex', '-1');
            root.value?.focus();
        }
    },
    { flush: 'post' },
);

function focusin(event: Event): void {
    const found = tileAt(event.target);
    clearTimeout(releasing);
    held = found === null ? null : keys.value[found.index]!;
    if (held !== null) lastFocused.value = held;
    readCut(event.target);
}
function focusout(event: Event): void {
    clearTimeout(releasing);
    if ((event as FocusEvent).relatedTarget !== null) held = null;
    // To nothing: the window lost the focus, or the tile is on its way out.
    else {
        releasing = setTimeout(() => {
            if (!root.value?.contains(document.activeElement)) held = null;
        });
    }
}

// ---- Choosing ----------------------------------------------------------------------------------

let range: TileRange | null = null;
/** The stop as a press went down, before the press moved the focus: where Shift begins. */
let pressedFrom: SelectionKey | null = null;
/** A press that chooses, between its two phases. */
let choosing: { index: number; from: SelectionKey | null } | null = null;

function toggle(index: number): void {
    if (props.selectedKeys === undefined || !mayChoose(index)) return;
    const next = toggleTile(props.selectedKeys, keys.value[index]!);
    range = next.range;
    emit('update:selectedKeys', next.selected);
}
function extend(from: SelectionKey, to: SelectionKey): void {
    if (props.selectedKeys === undefined) return;
    const next = extendTiles(props.selectedKeys, keys.value, range, from, to, (key) =>
        mayChoose(places.value.get(textOf(key))!),
    );
    range = next.range;
    emit('update:selectedKeys', next.selected);
}

// ---- Opening -----------------------------------------------------------------------------------

function linkOf(row: T): DrawnLink | null {
    const href = props.rowHref?.(row);
    return href === undefined || href === '' ? null : anchorDoor(href);
}
const linked = (row: T): boolean => Boolean(props.rowHref?.(row));
const opensRow = (row: T): boolean =>
    linked(row) || (listened('onRowActivate') && isRowActivatable(props.rowActivatable, row));
function open(index: number, element: HTMLElement): void {
    const row = props.rows[index]!;
    if (linked(row)) {
        element.querySelector<HTMLElement>('a[data-slot="tile-grid-title"]')?.click();
    } else if (opensRow(row)) emit('rowActivate', row);
}

// ---- The tile an event is on -------------------------------------------------------------------

/** This grid's tile an event came from, never a grid's inside a preview or a portalled node. */
function tileAt(target: EventTarget | null): { element: HTMLElement; index: number } | null {
    const element =
        target instanceof Element ? target.closest<HTMLElement>('[data-tile-key]') : null;
    if (element === null || element.closest('[role="grid"]') !== grid.value) return null;
    const index = places.value.get(element.dataset.tileKey!);
    return index === undefined ? null : { element, index };
}

function pointerdownCapture(event: Event): void {
    pointer = (event as PointerEvent).pointerType;
    pressedFrom = stopKey.value;
}
// Before the link and the box hear the press: a press that chooses is neither's. It only holds them
// off; the choice is made in the bubble phase, after the consumer's own listener.
function clickCapture(given: Event): void {
    const event = given as MouseEvent;
    const from = pressedFrom ?? stopKey.value;
    pressedFrom = null;
    choosing = null;
    const found = tileAt(event.target);
    if (found === null || props.selectedKeys === undefined || event.button !== 0) return;
    const target = event.target as Element;
    const onBox = target.closest('[data-selection-cell]') !== null;
    const onLink = target.closest('a[data-slot="tile-grid-title"]') !== null;
    const command = event.ctrlKey || event.metaKey;
    if (!onBox) {
        if (!event.shiftKey && (!command || onLink)) return;
        // The browser selected the text between the two presses.
        window.getSelection()?.removeAllRanges();
        // A control the caller drew in the tile keeps its own press.
        if (!onLink && !isRowActivationTarget(event, found.element)) return;
    }
    event.preventDefault();
    choosing = { index: found.index, from };
}
function click(given: Event): void {
    const event = given as MouseEvent;
    const found = tileAt(event.target);
    const choice = choosing;
    choosing = null;
    if (found !== null && choice?.index === found.index) {
        const key = keys.value[found.index]!;
        if (event.shiftKey) extend(choice.from ?? key, key);
        else toggle(found.index);
        found.element.focus({ preventScroll: true });
        return;
    }
    if (found === null || event.defaultPrevented) return;
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (!isRowActivationTarget(event, found.element)) return;
    open(found.index, found.element);
}

function keydown(given: Event): void {
    const event = given as KeyboardEvent;
    const found = tileAt(event.target);
    if (found === null) return;
    const selected = props.selectedKeys;
    if (event.key === 'Escape') {
        if (selected === undefined || selected.length === 0 || openMenu.value !== null) return;
        // An open tooltip is the topmost layer: its Escape comes first.
        if (document.querySelector('[data-slot="tooltip"]') !== null) return;
        if (!takeListEscape(event)) return;
        range = null;
        emit('update:selectedKeys', []);
        return;
    }
    // A key inside a control in the tile is that control's.
    if (event.target !== found.element || event.defaultPrevented) return;
    const { element, index } = found;
    const command = event.ctrlKey || event.metaKey;
    const row = props.rows[index]!;
    if (
        event.key === 'ContextMenu' ||
        (event.key === 'F10' && event.shiftKey && !command && !event.altKey)
    ) {
        if ((props.rowActions?.(row) ?? []).length === 0) return;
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
            range = null;
            emit(
                'update:selectedKeys',
                withPageSelected(
                    selected,
                    keys.value.filter((_, at) => mayChoose(at)),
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
        tileLines(sections.value, tileColumns(grid.value!.clientWidth, props.minTileWidth)),
        {
            page: tilePageLines(
                props.virtual ? box.value!.clientHeight : window.innerHeight,
                line,
                TILE_GRID_GAP,
            ),
            rtl: getComputedStyle(element).direction === 'rtl',
        },
    );
    if (to === null) return;
    event.preventDefault();
    if (event.shiftKey) extend(keys.value[index]!, keys.value[to]!);
    else range = null;
    if (to !== index) goTo(to);
}

// ---- The menus ---------------------------------------------------------------------------------

// Said from the handlers, before the state that draws the menu and moves the focus into it.
const menuReport = createRowMenuReport<T>();
function sayMenu(row: T, open: boolean): void {
    emit('rowMenuOpenChange', row, open);
}
function showMenu(index: number, point: { x: number; y: number } | null): void {
    menuReport.opened(keys.value[index]!, props.rows[index]!, sayMenu);
    menu.value = { key: keys.value[index]!, point, open: true };
}
/** One object for every tile, read at the press, so a changed option reaches them all. */
const menuOptions: MenuTargetOptions = {
    get rowLink() {
        return props.rowLinkMenu ? 'a[data-slot="tile-grid-title"]' : undefined;
    },
};

function contextmenu(given: Event): void {
    const event = given as MouseEvent;
    const found = tileAt(event.target);
    if (found === null || event.defaultPrevented) return;
    if ((props.rowActions?.(props.rows[found.index]!) ?? []).length === 0) return;
    if (!opensRowMenu(event, found.element, menuOptions)) return;
    event.preventDefault();
    showMenu(found.index, rowMenuPoint(event, found.element));
}
// A menu whose tile is no longer drawn with one has gone with it: it is closed here, or it would
// open again by itself when the item comes back.
onUpdated(() => {
    const open = menu.value;
    if (open?.open !== true) return;
    const at = places.value.get(textOf(open.key));
    const drawn = grid.value?.querySelector('[data-menu-open]') != null;
    if (at !== undefined && drawn && (props.rowActions?.(props.rows[at]!) ?? []).length > 0) return;
    menuReport.closed(open.key, sayMenu);
    menu.value = null;
});
function menuOpened(key: SelectionKey, next: boolean): void {
    if (next) {
        showMenu(places.value.get(textOf(key))!, null);
        return;
    }
    menuReport.closed(key, sayMenu);
    if (menu.value?.key === key) menu.value = { ...menu.value, open: false };
}
function menuMoved(key: SelectionKey, point: { x: number; y: number } | null): void {
    if (menu.value?.key === key) menu.value = { ...menu.value, point };
}

// Every drawn tile is a target of the second right press, and hands a dialog that outlives it to
// the stop.
const targets = new Map<HTMLElement, () => void>();
function seatTargets(): void {
    const drawn = new Set(drawnTiles());
    for (const [element, release] of targets) {
        if (drawn.has(element)) continue;
        release();
        targets.delete(element);
    }
    for (const element of drawn) {
        if (targets.has(element)) continue;
        setFocusSuccessor(element, () => elementOf(stopKey.value) ?? root.value);
        targets.set(
            element,
            registerMenuTarget(
                element,
                (point) => {
                    const at = places.value.get(element.dataset.tileKey!);
                    if (
                        at === undefined ||
                        (props.rowActions?.(props.rows[at]!) ?? []).length === 0
                    ) {
                        return false;
                    }
                    showMenu(at, point);
                },
                menuOptions,
            ),
        );
    }
}

// ---- A title that is cut -----------------------------------------------------------------------

const cut = shallowRef<{ key: string; words: string } | null>(null);
function readCut(target: EventTarget | null): void {
    const found = tileAt(target);
    const title = found?.element.querySelector<HTMLElement>('[data-slot="tile-grid-title"]');
    if (!found || !title) return;
    const key = found.element.dataset.tileKey!;
    const words = title.scrollWidth > title.clientWidth ? title.textContent!.trim() : '';
    if (words === '') {
        if (cut.value?.key === key) cut.value = null;
    } else if (cut.value?.key !== key || cut.value.words !== words) cut.value = { key, words };
}

// ---- Dragging: the table's (`DataTable`, DRAGGING ROWS) ----------------------------------------

const chip = ref<HTMLDivElement | null>(null);
const draggedKeys = shallowRef<ReadonlySet<string>>(new Set());
const marked = ref<string | null>(null);
let pointer = '';
let presence: DragPresence | null = null;
const itemsOf = (some: SelectionKey[]): DraggedItem[] =>
    (props.dragItems ?? defaultDragItems)(some);

function clearDragged(): void {
    if (draggedKeys.value.size > 0) draggedKeys.value = new Set();
    document.removeEventListener('dragend', clearDragged, true);
    document.removeEventListener('drop', clearDragged, true);
}
function clearMark(): void {
    marked.value = null;
    document.removeEventListener('dragend', endMark, true);
}
function endMark(): void {
    presence?.reset();
    clearMark();
}
function dragstart(given: Event): void {
    const event = given as DragEvent;
    const found = tileAt(event.target);
    if (props.rowDraggable === false || found === null) return;
    if (pointer === 'touch' || !isRowDraggable(props.rowDraggable, props.rows[found.index]!)) {
        event.preventDefault();
        return;
    }
    const carried = dragKeys(keys.value[found.index]!, props.selectedKeys);
    const items = itemsOf(carried);
    // Filled before the write: the engine pictures the chip as it stands now.
    const [count, words] = chip.value!.children as unknown as [HTMLElement, HTMLElement];
    count.hidden = carried.length < 2;
    count.textContent = carried.length < 2 ? '' : String(carried.length);
    words.textContent =
        carried.length < 2
            ? (items[0]?.label ?? '')
            : formatLabel(labels.value.dataTableDragCount, { count: carried.length });
    writeDragItems(
        event,
        { source: props.dragId ?? `tile-grid-${uid}`, items },
        { preview: chip.value! },
    );
    draggedKeys.value = new Set(carried.map(textOf));
    document.addEventListener('dragend', clearDragged, true);
    document.addEventListener('drop', clearDragged, true);
    emit('rowDragStart', { keys: carried, event });
}
function dragHover(event: DragEvent, entering: boolean): void {
    if (props.canDrop === undefined) return;
    presence ??= trackDragPresence(clearMark);
    if (entering) presence.enter();
    else presence.over();
    // A target inside a tile, or the caller's own handler, has taken it: the innermost wins.
    if (claimedDrop(event) !== null || event.defaultPrevented) {
        marked.value = null;
        return;
    }
    const found = tileAt(event.target);
    if (found !== null && props.canDrop(props.rows[found.index]!, event)) {
        event.preventDefault();
        if (marked.value === null) document.addEventListener('dragend', endMark, true);
        marked.value = found.element.dataset.tileKey!;
        claimDrop(event, itemsOf([keys.value[found.index]!])[0]?.label ?? '');
        return;
    }
    marked.value = null;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'none';
}
function drop(given: Event): void {
    const event = given as DragEvent;
    if (props.canDrop === undefined) return;
    const taken = claimedDrop(event) !== null || event.defaultPrevented;
    const found = taken ? null : tileAt(event.target);
    const here = found !== null && found.element.dataset.tileKey === marked.value;
    if (here) {
        event.preventDefault();
        claimDrop(event, itemsOf([keys.value[found.index]!])[0]?.label ?? '');
    }
    endMark();
    if (here) emit('rowDrop', { key: keys.value[found.index]!, event });
}

onBeforeUnmount(() => {
    observer?.disconnect();
    box.value?.removeEventListener('scroll', measure);
    clearTimeout(releasing);
    for (const release of targets.values()) release();
    targets.clear();
    clearDragged();
    endMark();
});

// ---- Drawing -----------------------------------------------------------------------------------

const columns = computed(() => ({
    gridTemplateColumns: `repeat(auto-fill, minmax(min(${props.minTileWidth}px, 100%), 1fr))`,
}));
const previewStyle = computed(() => ({ aspectRatio: String(props.previewRatio) }));

function tile(index: number) {
    const row = props.rows[index]!;
    const key = keys.value[index]!;
    const text = textOf(key);
    const name = props.rowLabel?.(row) ?? '';
    const own = menu.value?.key === key ? menu.value : null;
    return {
        tileKey: text,
        id: `${uid}-${text}`,
        place: index + 1,
        stop: key === stopKey.value,
        current: key === props.currentKey,
        chosen: props.selectedKeys === undefined ? null : chosen.value.has(key),
        choosable: mayChoose(index),
        boxLabel:
            name === ''
                ? labels.value.tableSelectRow
                : formatLabel(labels.value.tableSelectRowNamed, { row: name }),
        opens: opensRow(row),
        marked: marked.value === text,
        dragged: draggedKeys.value.has(text),
        draggable: isRowDraggable(props.rowDraggable, row),
        previewStyle: previewStyle.value,
        second: slots.secondary !== undefined,
        secondShown: hasContent(slots.secondary && (() => slots.secondary!({ row }) as VNode[])),
        link: linkOf(row),
        actions: props.rowActions?.(row) ?? [],
        menuLabel:
            name === ''
                ? labels.value.moreActions
                : formatLabel(labels.value.tableRowActionsNamed, { row: name }),
        menuOpen: own?.open === true,
        menuPoint: own?.point ?? null,
        self: () => elementOf(key),
        cut: cut.value?.key === text ? cut.value.words : null,
    };
}
function headingOf(at: number): string {
    const { key, start, end } = sections.value[at]!;
    return props.groupLabel?.(key!, props.rows.slice(start, end)) ?? String(key);
}
const span = (start: number, end: number): number[] =>
    Array.from({ length: end - start }, (_, index) => start + index);

function rootBind(): Record<string, unknown> {
    return consumerFirst(pick(false), {
        onPointerdownCapture: pointerdownCapture,
        onClickCapture: clickCapture,
        onClick: click,
        onContextmenu: contextmenu,
        onKeydown: keydown,
        onFocusin: focusin,
        onFocusout: focusout,
        onPointerover: (event) => readCut(event.target),
        onDragstart: dragstart,
        onDragend: clearDragged,
        onDragenter: (event) => dragHover(event as DragEvent, true),
        onDragover: (event) => dragHover(event as DragEvent, false),
        onDragleave: () => {
            if (props.canDrop !== undefined) presence?.leave();
        },
        onDrop: drop,
    });
}
</script>

<template>
    <div v-bind="rootBind()" ref="root" data-slot="tile-grid" :class="cn(TILE_GRID, props.class)">
        <div
            ref="box"
            data-slot="tile-grid-box"
            :class="virtual ? TILE_GRID_BOX : 'contents'"
            :style="virtual ? { maxHeight: virtualHeight } : undefined"
        >
            <div
                v-if="rows.length > 0"
                ref="grid"
                v-bind="pick(true)"
                role="grid"
                data-slot="tile-grid-tiles"
                :aria-multiselectable="selectedKeys === undefined ? undefined : true"
                :aria-rowcount="Math.max(rowCount ?? 0, rows.length)"
                aria-colcount="1"
                :aria-busy="loading || undefined"
                :class="TILE_GRID_SECTIONS"
            >
                <template v-for="(segment, at) in view.segments">
                    <div
                        v-if="segment.type === 'gap'"
                        :key="`gap-${at}`"
                        role="presentation"
                        aria-hidden="true"
                        data-slot="tile-grid-spacer"
                        :style="{ height: `${segment.height}px` }"
                    />
                    <div
                        v-else
                        :key="`section-${segment.section}`"
                        :role="
                            sections[segment.section]!.key === null ? 'presentation' : 'rowgroup'
                        "
                        :aria-labelledby="
                            sections[segment.section]!.key === null
                                ? undefined
                                : `${uid}-group-${segment.section}`
                        "
                        data-slot="tile-grid-section"
                        :class="TILE_GRID_SECTION"
                        :style="columns"
                    >
                        <div
                            v-if="sections[segment.section]!.key !== null"
                            :id="`${uid}-group-${segment.section}`"
                            data-slot="tile-grid-heading"
                            :class="TILE_GRID_BAND"
                        >
                            <span :class="TILE_GRID_BAND_NAME">{{
                                headingOf(segment.section)
                            }}</span>{{ ' '
                            }}<span :class="TILE_GRID_BAND_COUNT">{{
                                sections[segment.section]!.end - sections[segment.section]!.start
                            }}</span>
                        </div>
                        <template v-for="(part, index) in segment.parts">
                            <div
                                v-if="part.type === 'gap'"
                                :key="`gap-${index}`"
                                role="presentation"
                                aria-hidden="true"
                                data-slot="tile-grid-spacer"
                                :class="TILE_GRID_SPACER"
                                :style="{ height: `${part.height}px` }"
                            />
                            <template v-else>
                                <TileGridTile
                                    v-for="place in span(part.start, part.end)"
                                    :key="textOf(keys[place]!)"
                                    v-bind="tile(place)"
                                    @menu-open="menuOpened(keys[place]!, $event)"
                                    @menu-point="menuMoved(keys[place]!, $event)"
                                >
                                    <template #preview
                                        ><slot name="preview" :row="rows[place]!"
                                    /></template>
                                    <template #title
                                        ><slot name="title" :row="rows[place]!">{{
                                            rowLabel?.(rows[place]!) || String(keys[place])
                                        }}</slot></template
                                    >
                                    <template #secondary
                                        ><slot name="secondary" :row="rows[place]!"
                                    /></template>
                                </TileGridTile>
                            </template>
                        </template>
                    </div>
                </template>
            </div>
            <div
                v-if="(rows.length === 0 && loading) || (rows.length > 0 && loadingMore && !failed)"
                aria-hidden="true"
                data-slot="tile-grid-shapes"
                :class="cn(TILE_GRID_SECTION, rows.length > 0 && TILE_SHAPES_LINE)"
                :style="columns"
            >
                <div
                    v-for="index in TILE_GRID_SKELETONS"
                    :key="index"
                    data-slot="tile-grid-shape"
                    :class="TILE_SHAPE"
                >
                    <div :class="TILE_PREVIEW" :style="previewStyle" />
                    <div :class="TILE_FOOT">
                        <div :class="TILE_TEXT">
                            <span :class="TILE_TITLE"
                                ><span :class="cn(TILE_SHAPE_LINE, 'my-1 w-[70%]')"
                            /></span>
                            <span v-if="$slots.secondary" :class="TILE_SECONDARY"
                                ><span :class="cn(TILE_SHAPE_LINE, 'my-1 w-[45%]')"
                            /></span>
                        </div>
                    </div>
                </div>
            </div>
            <template v-if="rows.length > 0">
                <div
                    v-if="loadingMore && !failed"
                    data-slot="tile-grid-more"
                    :class="TILE_GRID_MORE"
                >
                    <Spinner size="sm" />
                    <span>{{ labels.tableLoading }}</span>
                </div>
                <div
                    v-if="failed"
                    role="alert"
                    data-slot="tile-grid-error"
                    :class="TILE_GRID_ERROR"
                >
                    <span>{{ error }}</span>
                    <Button
                        v-if="listened('onRetry')"
                        variant="outline"
                        size="sm"
                        @click="emit('retry')"
                        >{{ labels.statTileRetry }}</Button
                    >
                </div>
            </template>
            <template v-else-if="!loading">
                <EmptyState
                    v-if="failed"
                    role="alert"
                    variant="error"
                    :description="error"
                    v-bind="listened('onRetry') ? { onRetry: () => emit('retry') } : {}"
                />
                <EmptyState v-else :description="emptyText" />
            </template>
        </div>
        <span role="status" data-slot="tile-grid-status" :class="TILE_GRID_STATUS">{{
            loading || loadingMore ? labels.tableLoading : ''
        }}</span>
        <div
            v-if="rowDraggable !== false"
            ref="chip"
            aria-hidden="true"
            data-slot="tile-grid-drag-preview"
            :class="TILE_DRAG_PREVIEW"
        >
            <span :class="TILE_DRAG_PREVIEW_COUNT" />
            <span />
        </div>
    </div>
</template>
