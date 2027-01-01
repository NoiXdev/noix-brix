import {
    BREAKPOINTS,
    DASHBOARD_GRID_LABELS,
    carryEscapeGuard,
    cellAt,
    clampSize,
    dashboardKeyAction,
    dashboardMoveTarget,
    dashboardResizeTarget,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    moveTo,
    normaliseLayout,
    pushedCount,
    readingOrder,
    resizeTo,
    sizeLimits,
    type CarryEscapeGuard,
    type DashboardCell,
    type DashboardCompact,
    type DashboardGridKey,
    type DashboardGridLabels,
    type DashboardItem,
    type DashboardSize,
    type DashboardSizeLimit,
    type DragState,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type {
    ComponentPropsWithRef,
    CSSProperties,
    KeyboardEvent,
    MouseEvent,
    ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { GripVerticalIcon } from '../icon';
import { Keycap } from '../keycap';
import {
    DASHBOARD_GRID,
    DASHBOARD_GRID_CHROME,
    DASHBOARD_GRID_CONTENT,
    DASHBOARD_GRID_COPY,
    DASHBOARD_GRID_EDITING,
    DASHBOARD_GRID_EMPTY,
    DASHBOARD_GRID_EMPTY_EDITING,
    DASHBOARD_GRID_GHOST,
    DASHBOARD_GRID_GUIDE,
    DASHBOARD_GRID_HINT,
    DASHBOARD_GRID_HINT_GROUP,
    DASHBOARD_GRID_ITEM,
    DASHBOARD_GRID_ITEM_EDITING,
    DASHBOARD_GRID_ITEM_OVER,
    DASHBOARD_GRID_LIFTED,
    DASHBOARD_GRID_MOVE,
    DASHBOARD_GRID_NAME,
    DASHBOARD_GRID_NOTE,
    DASHBOARD_GRID_READOUT,
    DASHBOARD_GRID_RESIZE,
    DASHBOARD_GRID_RESIZE_GLYPH,
    DASHBOARD_GRID_ROOT,
    DASHBOARD_GRID_SLOT,
    DASHBOARD_GRID_STRIP,
    DASHBOARD_GRID_STRIP_OVER,
    dashboardGridCollapse,
} from './dashboardGridClasses';

export type DashboardGridProps<T extends DashboardItem> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'defaultValue' | 'onChange' | 'onResize'
> & {
    /**
     * The widgets and their places, when the caller owns the layout. Ids are unique within a
     * grid; nothing checks it.
     */
    value?: T[];
    /** The first layout, when the grid owns it. */
    defaultValue?: T[];
    /** The whole layout, in the model's order, after a drop or a resize that changed it. */
    onValueChange?: (value: T[]) => void;
    /** A widget moved: its id, the cell it left and the cell it was put down on. */
    onMove?: (move: { id: string; from: DashboardCell; to: DashboardCell }) => void;
    /** A widget resized: its id, its size before and after. */
    onResize?: (resize: { id: string; from: DashboardSize; to: DashboardSize }) => void;
    /** The number of columns. */
    columns?: number;
    /** A row's height, in px. */
    rowHeight?: number;
    /** Edit mode: the guides, the strips and the handles. */
    editing?: boolean;
    /**
     * Where a widget's edit strip sits: `'above'` takes 36px of the widget's height (52px at the
     * touch size), `'over'` lies over its first 32px and prints the widget's `label`, so a
     * widget one row high keeps its content.
     */
    strip?: 'above' | 'over';
    /** Names the grid for a screen reader in edit mode. */
    label: string;
    /** The width of the grid below which it is drawn in one column; `false` never. */
    collapseBelow?: 'sm' | 'md' | 'lg' | false;
    /**
     * `'vertical'` closes the gaps between the widgets: each one rises until it touches the top or
     * a widget above it, at rest, while one is carried and after a drop. Off when not given:
     * nothing moves up, and a gap stays until a widget is put in it.
     */
    compact?: DashboardCompact;
    /** Wording laid over the family's labels key by key. */
    labels?: Partial<DashboardGridLabels>;
    /** A widget's content; the widget's label when not given. */
    item?: (item: T, state: { editing: boolean; narrow: boolean }) => ReactNode;
    /** The caller's controls at the end of a widget's edit strip. */
    chrome?: (item: T) => ReactNode;
    /** What an empty grid says, inside its box. */
    empty?: (state: { editing: boolean }) => ReactNode;
};

type Mode = 'move' | 'resize';

/**
 * The widget being carried, by its id: how (moved or resized, by the keys or a pointer), where it
 * is now and what size, the limit the last step reached, the widgets' order in the document at the
 * pick-up, and its place then.
 */
type Carry = {
    id: string;
    label: string;
    mode: Mode;
    by: 'key' | 'pointer';
    at: DashboardCell;
    size: DashboardSize;
    limit: DashboardSizeLimit | null;
    order: string[];
    home: DashboardItem;
};

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

/** How long the pointer rests on one place before a pointer drag says it. */
const POINTER_REST_MS = 300;

/** The grid's gap in px, `gap-3`: core's `cellAt` steps by a cell and a gap. */
const GAP = 12;

function itemStyle(item: DashboardItem): CSSProperties {
    return {
        '--dashboard-grid-column': `${item.x + 1} / span ${item.w}`,
        '--dashboard-grid-row': `${item.y + 1} / span ${item.h}`,
        '--dashboard-grid-span': `span ${item.h}`,
    } as CSSProperties;
}

/**
 * A grid of widgets a person arranges: each widget placed on columns and rows with a fixed row
 * height (`{ id, x, y, w, h }` in cells, core's `DashboardItem`), the layout the caller's or the
 * grid's own (`value`, `defaultValue`, `onValueChange`).
 *
 * In the plain view the grid draws nothing of its own: the widgets are `item`'s, each in its
 * cells, and the layout is pure CSS. In edit mode (`editing`) the grid is a named group with a
 * guide down every column; each widget carries a 32px strip above its content with a move handle
 * at its start and `chrome` at its end, and a resize handle in its content's bottom-end corner,
 * unless its size is fixed. The content is inert while editing, and clipped to its cells. With
 * `strip="over"` the strip lies over the top of the content instead and prints the widget's label,
 * for widgets one row high.
 *
 * Below a width of the grid itself (`collapseBelow`, `md` by default) the widgets are drawn in one
 * column in reading order, each its own height, and the handles and guides are not drawn: a note
 * says moving and resizing needs a wider screen. `narrow` in `item`'s state says so after mount.
 *
 * On a move handle, Space or Enter picks the widget up, the arrow keys move it a cell (ArrowLeft
 * and ArrowRight in the reading direction), Home and End go to the first and the last column it
 * fits, Space or Enter drops it, Escape puts everything back and is consumed (a surrounding dialog
 * or popover panel stays open), and Tab drops it before the focus moves on. A resize handle is the
 * same with the size: the arrows add or take a column or a row within the widget's limits, and a
 * readout over the corner shows the size. What the widget would overlap is pushed down while it
 * is carried, and every step is said in a polite live region in the label contract's words. A
 * pointer's click on a handle does nothing; a screen reader's own activation picks up and drops.
 *
 * A pointer drags a widget by its move handle and resizes it by its resize handle (core's
 * `createPointerDrag`, ADR 0028): a mouse or a pen after 4px of travel, a finger after a 250 ms
 * press held still. While a widget is moved, it stays at its place as a ghost at 40%, a copy
 * follows the pointer, a dashed slot marks the cell it would land on, and what is in the way is
 * pushed down live; while it is resized, it is drawn at the new size with the readout over its
 * corner. A place or a size is said once the pointer has rested on it for 300 ms, the pick-up, the
 * drop and a cancel at once, in the keyboard's words. Escape, a release more than 48px outside the
 * grid and the drag being cut off put everything back; Escape is consumed. The copy is a picture
 * of the widget built once (core's `dragCopyOf`), never `item` called a second time.
 *
 * The carry belongs to the widget's id, not to the array: a parent may hand over a new array and
 * the carry goes on. The widgets keep their order in the document while one is carried, so the
 * focused handle never moves under the keyboard; the drop re-sorts them. A widget that leaves the
 * layout ends the carry, said as removed, and a focus it took goes to the next move handle. Edit
 * mode ending, or the grid turning narrow, cancels a carry and says so.
 *
 * A layout that overlaps or leaves the columns is drawn normalised (core's `normaliseLayout`), and
 * written back only once a person moves or resizes something: `onValueChange` takes the whole
 * layout in the model's order, then `onMove` or `onResize` says what changed. A cancel calls
 * neither.
 *
 * With `compact="vertical"` every widget rises until it touches the top or a widget above it, and
 * nothing passes another widget by itself. A layout with gaps is drawn without them, on a server
 * too, and nothing is written back for that: the next drop or resize that changes something hands
 * the whole layout on as it is drawn, and a widget put down where it was hands on nothing. While
 * one is carried, the preview, the slot, the words and the drop all name the row it **ends** in. A
 * carry goes from place to place: ArrowDown passes the rows the widget would rise from again and goes to
 * the next row it can stay in, and at the last one it stays and says so again; ArrowLeft and
 * ArrowRight may end higher up. "Pushed down" counts the widgets that went down; those that rose are
 * not said. A widget made narrower than what held it rises, and the words then name its new place;
 * its size is still measured from the row it began in, so its corner can leave the pointer. The
 * order in the document and the single narrow column follow the layout as it is drawn. No widget can
 * be locked to a row: equal limits fix a size, never a place.
 */
export function DashboardGrid<T extends DashboardItem>({
    value,
    defaultValue,
    onValueChange,
    onMove,
    onResize,
    columns = 12,
    rowHeight = 56,
    editing = false,
    strip = 'above',
    label,
    collapseBelow = 'md',
    compact,
    labels: given,
    item: renderItem,
    chrome,
    empty,
    className,
    ref,
    ...rest
}: DashboardGridProps<T>) {
    /** Whether the edit strip lies over the content rather than above it. */
    const over = strip === 'over';
    const contract = useFamilyLabels(DASHBOARD_GRID_LABELS);
    const labels: DashboardGridLabels = {
        ...contract,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...Object.fromEntries(Object.entries(given ?? {}).filter(([, v]) => v !== undefined)),
    };
    const [model, setModel] = useControllableState<T[]>({
        value,
        defaultValue: defaultValue ?? [],
        onChange: onValueChange,
    });
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const grid = useRef<HTMLDivElement | null>(null);
    /** The two engines, for the handlers that stop a drag. */
    const dragsRef = useRef<Record<Mode, FamilyPointerDrag> | null>(null);
    const copy = useRef<HTMLDivElement | null>(null);

    const [carryState, setCarryState] = useState<Carry | null>(null);
    const modelOf = (id: string) => model.find((entry) => entry.id === id);
    const carriedItem = carryState === null ? undefined : modelOf(carryState.id);
    const [announcement, setAnnouncement] = useState('');
    /** Writes a line to the live region; the same line twice is still a change, so it is read again. */
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));

    /** Whether the grid is drawn in one column, measured after mount; never on a server. */
    const [measured, setMeasured] = useState<number | null>(null);
    const narrow =
        collapseBelow !== false && measured !== null && measured < BREAKPOINTS[collapseBelow];
    useEffect(() => {
        const element = root.current;
        if (element === null || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver((entries) => {
            setMeasured(entries[entries.length - 1]?.contentRect.width ?? null);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    /** The caller's layout, made valid: what is drawn at rest. */
    const settled = normaliseLayout(model, columns, compact);
    const place = (entry: DashboardItem) => ({
        label: entry.label,
        column: entry.x + 1,
        columns,
        row: entry.y + 1,
    });
    const size = (entry: DashboardItem) => ({
        label: entry.label,
        width: entry.w,
        height: entry.h,
    });

    /** Where the focus that went with a removed carried widget goes from. */
    const [removed, setRemoved] = useState<{ id: string; order: string[] } | null>(null);
    // The carried widget leaving the caller's layout ends the carry, and says so.
    /** Bumped when a render ends a pointer's carry: its drag is then stopped after the render. */
    const [stopDrags, setStopDrags] = useState(0);
    if (carryState !== null && carriedItem === undefined) {
        setCarryState(null);
        if (carryState.by === 'pointer') setStopDrags((was) => was + 1);
        say(formatLabel(labels.dashboardGridRemoved, { label: carryState.label }));
        setRemoved({ id: carryState.id, order: carryState.order });
    } else if (carryState !== null && (!editing || narrow)) {
        // Edit mode ending or the grid turning narrow puts the widget back, said as a cancel.
        setCarryState(null);
        if (carryState.by === 'pointer') setStopDrags((was) => was + 1);
        const back = settled.find((entry) => entry.id === carryState.id) ?? carryState.home;
        say(
            carryState.mode === 'move'
                ? formatLabel(labels.dashboardGridCancelled, place(back))
                : formatLabel(labels.dashboardGridResizeCancelled, size(back)),
        );
    }
    // Edit mode ending takes the last line away, and the live region with it, whatever `narrow`
    // is. A carried widget is put back and said as a cancel; one removed in the same update has
    // ended its carry above, and its line goes too.
    const [wasEditing, setWasEditing] = useState(editing);
    if (wasEditing !== editing) {
        setWasEditing(editing);
        if (!editing && (carryState === null || carriedItem === undefined)) setAnnouncement('');
    }
    const carry = carriedItem === undefined || !editing || narrow ? null : carryState;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    /** Sets the carry, and at once the ref the window's callbacks read between two renders. */
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };

    /** The layout a carry would drop, from the caller's current layout. */
    const previewOf = (current: Carry) =>
        current.mode === 'move'
            ? moveTo(model, current.id, current.at, columns, compact)
            : resizeTo(model, current.id, current.size, columns, compact);
    /** The cell a moved widget would end in. */
    const endOf = (current: Carry): DashboardCell => {
        const end = previewOf(current).find((entry) => entry.id === current.id);
        return end === undefined ? current.at : { x: end.x, y: end.y };
    };
    /** The layout a carry would drop, or the caller's at rest. */
    const preview = carry === null ? settled : previewOf(carry);
    /** Whether a pointer is moving a widget: it then stays at its place, and a slot shows the cell. */
    const pointerMoving = carry?.by === 'pointer' && carry.mode === 'move';
    /**
     * The layout as it is drawn: the preview, but while a pointer moves a widget, that widget at its
     * place as a ghost and the others where the preview pushes them.
     */
    const drawn = (() => {
        if (!pointerMoving || carry === null) return preview;
        const home = settled.find((entry) => entry.id === carry.id);
        return preview.map((entry) => (entry.id === carry.id && home ? home : entry));
    })();
    /** Where a pointer would put the moved widget. */
    const landing =
        pointerMoving && carry !== null
            ? (preview.find((entry) => entry.id === carry.id) ?? null)
            : null;
    /** The widgets in the order they are in the document: reading order, kept while one is carried. */
    const ordered = (() => {
        const sorted = readingOrder(drawn);
        if (carry === null) return sorted;
        const rank = new Map(carry.order.map((id, index) => [id, index]));
        const late = (id: string) => rank.get(id) ?? carry.order.length;
        return sorted
            .map((entry, index) => ({ entry, index }))
            .sort((a, b) => late(a.entry.id) - late(b.entry.id) || a.index - b.index)
            .map(({ entry }) => entry);
    })();
    const collapse = collapseBelow === false ? null : dashboardGridCollapse(collapseBelow);

    const gridStyle = {
        '--dashboard-grid-columns': String(columns),
        '--dashboard-grid-row-height': `${rowHeight}px`,
        ...(editing
            ? {
                  '--dashboard-grid-rows': String(
                      [...drawn, ...preview].reduce(
                          (low, entry) => Math.max(low, entry.y + entry.h),
                          0,
                      ) + 2,
                  ),
              }
            : {}),
    } as CSSProperties;

    const resizable = (entry: DashboardItem) => {
        const { minW, maxW, minH, maxH } = sizeLimits(entry, columns);
        return minW !== maxW || minH !== maxH;
    };

    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const stopRest = () => {
        clearTimeout(restTimer.current);
        restTimer.current = undefined;
    };
    /** Says a pointer drag's place once the pointer has rested on it, not on every cell it crosses. */
    const sayAtRest = (text: string) => {
        stopRest();
        restTimer.current = setTimeout(() => {
            if (carryRef.current?.by === 'pointer') say(text);
        }, POINTER_REST_MS);
    };
    useEffect(() => stopRest, []);

    const ignoringClick = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** The next click on a handle is a modified key's, not a screen reader's activation. */
    const ignoreNextClick = () => {
        clearTimeout(ignoringClick.current);
        // A Space's click comes on its keyup; a second is long enough for either key's.
        ignoringClick.current = setTimeout(() => (ignoringClick.current = undefined), 1000);
    };
    useEffect(() => () => clearTimeout(ignoringClick.current), []);

    /** The pushed-down words for a step, when anything was. */
    const pushed = (after: readonly DashboardItem[], id: string) => {
        const count = pushedCount(settled, after, id);
        return count > 0 ? ` ${formatLabel(labels.dashboardGridPushed, { count })}` : '';
    };

    /**
     * A widget's element: a child of this grid only, never a widget of a grid a widget holds,
     * which draws the same slots inside it.
     */
    const itemOf = (id: string) =>
        [...(grid.current?.children ?? [])].find(
            (element): element is HTMLElement =>
                element instanceof HTMLElement &&
                element.dataset.slot === 'dashboard-grid-item' &&
                element.dataset.item === id,
        );
    /** A widget's own handle: the move handle in its strip, the resize handle beside its content. */
    const handleOf = (id: string, mode: Mode) =>
        itemOf(id)?.querySelector<HTMLElement>(
            mode === 'move'
                ? ':scope > [data-slot="dashboard-grid-strip"] > [data-slot="dashboard-grid-move"]'
                : ':scope > [data-slot="dashboard-grid-resize"]',
        ) ?? null;

    // Puts the focus back where a step or a drop left it, after the widgets have moved around it.
    const pendingFocus = useRef<{ id: string; mode: Mode } | null>(null);
    useLayoutEffect(() => {
        const pending = pendingFocus.current;
        if (pending === null) return;
        pendingFocus.current = null;
        const handle = handleOf(pending.id, pending.mode);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });

    // The focus that went with a removed carried widget goes to the next widget's move handle in
    // the order of the document, else the previous one's; a focus elsewhere stays where it is.
    useLayoutEffect(() => {
        if (removed === null) return;
        const lost = document.activeElement;
        if (lost !== null && lost !== document.body && lost.isConnected) return;
        const at = removed.order.indexOf(removed.id);
        const near = [...removed.order.slice(at + 1), ...removed.order.slice(0, at).reverse()]
            .map((other) => handleOf(other, 'move'))
            .find((found) => found !== null);
        near?.focus();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- handleOf reads the live DOM
    }, [removed]);

    /** The reading direction, read when a key is pressed, never while rendering. */
    const direction = (): 'ltr' | 'rtl' => {
        const element = root.current;
        if (element === null) return 'ltr';
        const found =
            getComputedStyle(element).direction ||
            element.closest('[dir]')?.getAttribute('dir') ||
            'ltr';
        return found === 'rtl' ? 'rtl' : 'ltr';
    };

    const lift = (entry: T, mode: Mode, by: Carry['by'] = 'key') => {
        stopRest();
        const at = settled.find((other) => other.id === entry.id) ?? entry;
        setCarry({
            id: entry.id,
            label: at.label,
            mode,
            by,
            at: { x: at.x, y: at.y },
            size: { w: at.w, h: at.h },
            limit: null,
            order: ordered.map((other) => other.id),
            home: { ...at },
        });
        say(
            mode === 'move'
                ? formatLabel(labels.dashboardGridPickedUp, place(at))
                : formatLabel(labels.dashboardGridResizing, size(at)),
        );
    };

    /** Drops the carry: writes the layout back when it changed, says where the widget ended up. */
    const commit = (current: Carry, focus: boolean) => {
        stopRest();
        setCarry(null);
        if (modelOf(current.id) === undefined) return;
        const next = previewOf(current);
        const end = next.find((entry) => entry.id === current.id);
        if (end === undefined) return;
        // A compact grid is drawn without the model's gaps, so what a drop changed is read against
        // what was drawn: a widget put down where it was writes nothing.
        const before = compact === undefined ? model : settled;
        const changed = next.some((entry) => {
            const was = before.find((other) => other.id === entry.id);
            return (
                was === undefined ||
                was.x !== entry.x ||
                was.y !== entry.y ||
                was.w !== entry.w ||
                was.h !== entry.h
            );
        });
        say(
            current.mode === 'move'
                ? formatLabel(labels.dashboardGridDropped, place(end))
                : `${formatLabel(labels.dashboardGridResizeDone, size(end))}${risen(next, current.id)}`,
        );
        if (changed) {
            setModel(next);
            if (current.mode === 'move') {
                onMove?.({
                    id: current.id,
                    from: { x: current.home.x, y: current.home.y },
                    to: { x: end.x, y: end.y },
                });
            } else {
                onResize?.({
                    id: current.id,
                    from: { w: current.home.w, h: current.home.h },
                    to: { w: end.w, h: end.h },
                });
            }
        }
        if (focus) pendingFocus.current = { id: current.id, mode: current.mode };
    };

    /** Puts everything back and says where the widget is. */
    function cancel(current: Carry, focus: boolean): void {
        stopRest();
        setCarry(null);
        // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
        if (current.by === 'pointer') dragsRef.current?.[current.mode].cancel();
        const back = settled.find((entry) => entry.id === current.id) ?? current.home;
        say(
            current.mode === 'move'
                ? formatLabel(labels.dashboardGridCancelled, place(back))
                : formatLabel(labels.dashboardGridResizeCancelled, size(back)),
        );
        if (focus) pendingFocus.current = { id: current.id, mode: current.mode };
    }

    /** One step of a carry by the keys: a cell for a move, a column or a row for a resize. */
    const step = (current: Carry, key: DashboardGridKey) => {
        const dir = direction();
        if (current.mode === 'move') {
            const at = dashboardMoveTarget(
                settled,
                current.id,
                current.at,
                key,
                columns,
                dir,
                compact,
            );
            const next = { ...current, at };
            setCarry(next);
            say(movedWords(next));
            return;
        }
        const target = dashboardResizeTarget(settled, current.id, current.size, key, columns, dir);
        const next = { ...current, size: { w: target.w, h: target.h }, limit: target.limit };
        setCarry(next);
        say(resizedWords(next));
    };

    /** A move's step in words: the place, and what it pushed down. */
    function movedWords(current: Carry): string {
        const after = previewOf(current);
        const end = after.find((entry) => entry.id === current.id) ?? current.home;
        return `${formatLabel(labels.dashboardGridMoved, place(end))}${pushed(after, current.id)}`;
    }

    /** Where a resized widget is now, when the resize itself raised it (`compact`). */
    function risen(after: readonly DashboardItem[], id: string): string {
        const end = after.find((entry) => entry.id === id);
        const was = settled.find((entry) => entry.id === id);
        if (end === undefined || was === undefined || end.y === was.y) return '';
        return ` ${formatLabel(labels.dashboardGridMoved, place(end))}`;
    }

    /** A resize's step in words: the limit it reached, or the size and what it pushed down. */
    function resizedWords(current: Carry): string {
        const { w: width, h: height } = current.size;
        if (current.limit !== null) {
            const words = {
                atMostWide: labels.dashboardGridAtMostWide,
                atMostTall: labels.dashboardGridAtMostTall,
                atLeastWide: labels.dashboardGridAtLeastWide,
                atLeastTall: labels.dashboardGridAtLeastTall,
            }[current.limit];
            return formatLabel(words, { label: current.label, width, height });
        }
        const after = previewOf(current);
        return `${formatLabel(labels.dashboardGridResized, { width, height })}${risen(after, current.id)}${pushed(after, current.id)}`;
    }

    // While a widget is carried, an Escape from anywhere inside the grid ends the carry and is
    // hidden from a dialog or a panel around it (core's `carryEscapeGuard`); the next is theirs.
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
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) {
                cancel(current, event.target === handleOf(current.id, current.mode));
            }
        };
    });

    const onHandleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, entry: T, mode: Mode) => {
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
        const lifted = carry?.id === entry.id && carry.mode === mode;
        const action = dashboardKeyAction(event.key, lifted);
        // Escape while carrying never reaches the handle: the guard takes it in the window's
        // capture phase and stops it there.
        if (action === null || action === 'cancel') return;
        // A key held with a modifier is the browser's or the system's; Tab is the grid's. A button
        // still turns that Space or Enter into a click with no pointer behind it, which must not
        // act.
        if (action !== 'tab-drop' && (event.altKey || event.ctrlKey || event.metaKey)) {
            if (event.key === ' ' || event.key === 'Enter') ignoreNextClick();
            return;
        }
        switch (action) {
            case 'lift':
                // A button would turn Enter into a click; the key already acted.
                event.preventDefault();
                if (carry !== null) cancel(carry, false);
                lift(entry, mode);
                return;
            case 'move':
                event.preventDefault();
                if (carry !== null) step(carry, event.key as DashboardGridKey);
                pendingFocus.current = { id: entry.id, mode };
                return;
            case 'drop':
                event.preventDefault();
                if (carry !== null) commit(carry, true);
                return;
            case 'tab-drop':
                // Dropped where it is; the browser's own Tab then moves on.
                if (carry !== null) commit(carry, false);
                return;
        }
    };

    const onHandleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
        // Space already acted on keydown; the click a button makes on its keyup is not another press.
        if (event.key === ' ') event.preventDefault();
    };

    /**
     * A pointer's click on a handle does nothing: a pointer drags. A click with no pointer behind
     * it (`detail` 0, a screen reader's own activation, which sends no key) picks up and drops as
     * Space does, so the keyboard way stays reachable from a virtual cursor.
     */
    const onHandleClick = (event: MouseEvent<HTMLButtonElement>, entry: T, mode: Mode) => {
        if (ignoringClick.current !== undefined) {
            clearTimeout(ignoringClick.current);
            ignoringClick.current = undefined;
            return;
        }
        if (event.detail !== 0 || carry?.by === 'pointer') return;
        if (carry?.id === entry.id && carry.mode === mode) {
            commit(carry, true);
            return;
        }
        if (carry !== null) cancel(carry, false);
        lift(entry, mode);
        const handle = event.currentTarget;
        if (document.activeElement !== handle) handle.focus();
    };

    /** The focus leaving a carried handle by anything but Tab (a press elsewhere) puts it back. */
    const onHandleBlur = (entry: T, mode: Mode) => {
        const current = carryRef.current;
        if (current?.id !== entry.id || current.mode !== mode || current.by !== 'key') return;
        // Later than the refocus after a step, which happens as the widgets are committed.
        setTimeout(() => {
            if (
                carryRef.current === current &&
                document.activeElement !== handleOf(current.id, mode)
            ) {
                cancel(current, false);
            }
        }, 0);
    };

    /** A pointer drag has begun: it picks the widget up, as Space does, and its handle takes the focus. */
    const pickUpByPointer = (id: string, mode: Mode) => {
        const entry = modelOf(id);
        if (entry === undefined) return;
        if (carryRef.current !== null) cancel(carryRef.current, false);
        lift(entry, mode, 'pointer');
        const handle = handleOf(id, mode);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    };

    /**
     * The carry follows the pointer: a move's start cell under the dragged widget's top-start
     * corner, a resize's end line under its bottom-end corner, in the grid's own rect and direction.
     */
    const followPointer = (state: DragState, mode: Mode) => {
        const current = carryRef.current;
        const box = grid.current;
        const origin = state.origin;
        if (current?.by !== 'pointer' || current.id !== state.id || current.mode !== mode) return;
        if (box === null || origin === null) return;
        const rect = box.getBoundingClientRect();
        const dir = direction();
        const { x: dx, y: dy } = state.translate;
        const home = current.home;
        if (mode === 'move') {
            const corner = {
                x: (dir === 'rtl' ? origin.right : origin.left) + dx,
                y: origin.top + dy,
            };
            const cell = cellAt(corner, rect, columns, rowHeight, GAP, dir);
            const asked = {
                x: Math.min(Math.max(cell.x, 0), Math.max(0, columns - home.w)),
                y: Math.max(0, cell.y),
            };
            // On a compact grid many cells end in one place, which is then said once.
            const at = compact === undefined ? asked : endOf({ ...current, at: asked });
            if (at.x === current.at.x && at.y === current.at.y) return;
            const next = { ...current, at };
            setCarry(next);
            sayAtRest(movedWords(next));
            return;
        }
        const corner = {
            x: (dir === 'rtl' ? origin.left : origin.right) + dx,
            y: origin.bottom + dy,
        };
        const line = cellAt(corner, rect, columns, rowHeight, GAP, dir);
        const sized = clampSize(home, { w: line.x - home.x, h: line.y - home.y }, columns);
        if (
            sized.w === current.size.w &&
            sized.h === current.size.h &&
            sized.limit === current.limit
        ) {
            return;
        }
        const next = { ...current, size: { w: sized.w, h: sized.h }, limit: sized.limit };
        setCarry(next);
        sayAtRest(resizedWords(next));
    };

    /** The grid and its widgets, read by an engine when a drag starts and on every re-measure. */
    const dragContainers = () => {
        const element = grid.current;
        if (element === null) return [];
        const items = ordered.flatMap((entry) => {
            const found = itemOf(entry.id);
            return found === undefined ? [] : [{ id: entry.id, element: found }];
        });
        return [{ id: 'grid', element, items }];
    };
    const onDragChange = (mode: Mode, state: DragState, previous: DragState) => {
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging') pickUpByPointer(state.id, mode);
        followPointer(state, mode);
    };
    const onDragDrop = (mode: Mode, id: string) => {
        const current = carryRef.current;
        if (current?.by !== 'pointer' || current.id !== id || current.mode !== mode) return;
        commit(current, true);
    };
    const onDragCancel = (mode: Mode, id: string, reason: string) => {
        const current = carryRef.current;
        if (current?.by !== 'pointer' || current.id !== id || current.mode !== mode) return;
        // The Escape is stopped; its repeats are too, as for a carry the keys ended.
        if (reason === 'escape') guard.current?.holdEscape();
        cancel(current, true);
    };
    // One engine per handle kind, because an engine reads its cursor once.
    const moveDrag = usePointerDrag(root, {
        containers: () => dragContainers(),
        axis: 'both',
        reach: 48,
        cursor: 'grabbing',
        onChange: (state, previous) => onDragChange('move', state, previous),
        onDrop: ({ id }) => onDragDrop('move', id),
        onCancel: ({ id, reason }) => onDragCancel('move', id, reason),
    });
    const resizeDrag = usePointerDrag(root, {
        containers: () => dragContainers(),
        axis: 'both',
        reach: 48,
        cursor: 'nwse-resize',
        onChange: (state, previous) => onDragChange('resize', state, previous),
        onDrop: ({ id }) => onDragDrop('resize', id),
        onCancel: ({ id, reason }) => onDragCancel('resize', id, reason),
    });
    useLayoutEffect(() => {
        dragsRef.current = { move: moveDrag, resize: resizeDrag };
    });
    // A render that ended a pointer's carry (the widget removed, edit mode ended) stops its drag.
    useLayoutEffect(() => {
        if (stopDrags === 0) return;
        dragsRef.current?.move.cancel();
        dragsRef.current?.resize.cancel();
    }, [stopDrags]);
    // The widgets moving under a drag (pushed, or the parent's) are measured again.
    const drawnKey = drawn
        .map((entry) => `${entry.id}:${entry.x},${entry.y},${entry.w},${entry.h}`)
        .join('|');
    useLayoutEffect(() => {
        for (const engine of [dragsRef.current?.move, dragsRef.current?.resize]) {
            if (engine?.state.phase === 'dragging') engine.remeasure();
        }
    }, [drawnKey]);

    // The copy under the pointer: the widget's rect at the press, moved by the pointer's travel.
    const moveState = moveDrag.state;
    useLayoutEffect(() => {
        const { origin, translate } = moveState;
        const element = copy.current;
        const anchor = grid.current;
        if (element === null || anchor === null || origin === null) return;
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left + translate.x}px`;
        element.style.top = `${origin.top - box.top + translate.y}px`;
        element.style.width = `${origin.width}px`;
        element.style.height = `${origin.height}px`;
    }, [moveState, pointerMoving]);
    // The copy's content: a picture of the moved widget, built once when the copy appears (core's
    // `dragCopyOf`), never `item` called a second time.
    const copiedId = pointerMoving ? (carry?.id ?? null) : null;
    useLayoutEffect(() => {
        const host = copy.current;
        const source = copiedId === null ? undefined : itemOf(copiedId);
        if (host !== null && source !== undefined) {
            host.replaceChildren(...dragCopyOf(source).childNodes);
        }
    }, [copiedId]);

    /** The readout's words: the size, and the limit the last step reached. */
    const readout = (current: Carry) => {
        const { w: width, h: height } = current.size;
        if (current.limit === null) return formatLabel(labels.dashboardGridSize, { width, height });
        const limit = current.limit.startsWith('atMost')
            ? labels.dashboardGridAtMost
            : labels.dashboardGridAtLeast;
        return formatLabel(labels.dashboardGridSizeLimit, { width, height, limit });
    };

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="dashboard-grid"
            className={cn(DASHBOARD_GRID_ROOT, className)}
        >
            {editing && collapse !== null ? (
                <p
                    data-slot="dashboard-grid-note"
                    className={cn(DASHBOARD_GRID_NOTE, collapse.note)}
                >
                    {labels.dashboardGridNarrow}
                </p>
            ) : null}
            <div
                ref={grid}
                data-slot="dashboard-grid-grid"
                role={editing ? 'group' : undefined}
                aria-label={editing ? label : undefined}
                className={cn(
                    DASHBOARD_GRID,
                    editing ? DASHBOARD_GRID_EDITING : undefined,
                    collapse?.grid,
                )}
                style={gridStyle}
            >
                {editing
                    ? Array.from({ length: columns }, (_, column) => (
                          <div
                              key={`guide-${column + 1}`}
                              data-slot="dashboard-grid-guide"
                              aria-hidden="true"
                              className={cn(DASHBOARD_GRID_GUIDE, collapse?.wide)}
                              style={{ gridColumn: String(column + 1) }}
                          />
                      ))
                    : null}
                {ordered.length === 0 ? (
                    <div
                        data-slot="dashboard-grid-empty"
                        className={cn(
                            DASHBOARD_GRID_EMPTY,
                            editing ? DASHBOARD_GRID_EMPTY_EDITING : undefined,
                        )}
                    >
                        {empty ? empty({ editing }) : labels.dashboardGridEmpty}
                    </div>
                ) : null}
                {ordered.map((entry) => {
                    const own = modelOf(entry.id) ?? entry;
                    return (
                        <div
                            key={entry.id}
                            data-slot="dashboard-grid-item"
                            data-item={entry.id}
                            className={cn(
                                DASHBOARD_GRID_ITEM,
                                editing && !over ? DASHBOARD_GRID_ITEM_EDITING : undefined,
                                editing && over ? DASHBOARD_GRID_ITEM_OVER : undefined,
                                carry?.id === entry.id && pointerMoving
                                    ? DASHBOARD_GRID_GHOST
                                    : undefined,
                                carry?.id === entry.id && !pointerMoving
                                    ? DASHBOARD_GRID_LIFTED
                                    : undefined,
                                collapse?.item,
                            )}
                            style={itemStyle(entry)}
                        >
                            {editing ? (
                                <div
                                    data-slot="dashboard-grid-strip"
                                    data-over={over ? '' : undefined}
                                    className={cn(
                                        DASHBOARD_GRID_STRIP,
                                        over ? DASHBOARD_GRID_STRIP_OVER : undefined,
                                    )}
                                >
                                    <button
                                        type="button"
                                        data-slot="dashboard-grid-move"
                                        aria-label={formatLabel(labels.dashboardGridMoveHandle, {
                                            label: entry.label,
                                            column: entry.x + 1,
                                            columns,
                                            row: entry.y + 1,
                                        })}
                                        aria-describedby={`${uid}-move`}
                                        className={cn(DASHBOARD_GRID_MOVE, collapse?.wide)}
                                        onKeyDown={(event) => onHandleKeyDown(event, entry, 'move')}
                                        onKeyUp={onHandleKeyUp}
                                        onClick={(event) => onHandleClick(event, entry, 'move')}
                                        onBlur={() => onHandleBlur(entry, 'move')}
                                        onPointerDown={(event) => moveDrag.press(event, entry.id)}
                                    >
                                        <GripVerticalIcon />
                                    </button>
                                    {over ? (
                                        <span
                                            data-slot="dashboard-grid-name"
                                            aria-hidden="true"
                                            className={DASHBOARD_GRID_NAME}
                                        >
                                            {entry.label}
                                        </span>
                                    ) : null}
                                    <div
                                        data-slot="dashboard-grid-chrome"
                                        className={DASHBOARD_GRID_CHROME}
                                    >
                                        {chrome ? chrome(own) : null}
                                    </div>
                                </div>
                            ) : null}
                            <div
                                data-slot="dashboard-grid-content"
                                inert={editing || undefined}
                                className={DASHBOARD_GRID_CONTENT}
                            >
                                {renderItem ? renderItem(own, { editing, narrow }) : entry.label}
                            </div>
                            {editing && resizable(entry) ? (
                                <button
                                    type="button"
                                    data-slot="dashboard-grid-resize"
                                    aria-label={formatLabel(labels.dashboardGridResizeHandle, {
                                        label: entry.label,
                                        width: entry.w,
                                        height: entry.h,
                                    })}
                                    aria-describedby={`${uid}-resize`}
                                    className={cn(DASHBOARD_GRID_RESIZE, collapse?.wide)}
                                    onKeyDown={(event) => onHandleKeyDown(event, entry, 'resize')}
                                    onKeyUp={onHandleKeyUp}
                                    onClick={(event) => onHandleClick(event, entry, 'resize')}
                                    onBlur={() => onHandleBlur(entry, 'resize')}
                                    onPointerDown={(event) => resizeDrag.press(event, entry.id)}
                                >
                                    <svg
                                        viewBox="0 0 12 12"
                                        aria-hidden="true"
                                        className={DASHBOARD_GRID_RESIZE_GLYPH}
                                    >
                                        <path d="M11 4L4 11M11 8L8 11" />
                                    </svg>
                                </button>
                            ) : null}
                            {carry !== null && carry.mode === 'resize' && carry.id === entry.id ? (
                                <span
                                    data-slot="dashboard-grid-readout"
                                    aria-hidden="true"
                                    className={DASHBOARD_GRID_READOUT}
                                >
                                    {readout(carry)}
                                </span>
                            ) : null}
                        </div>
                    );
                })}
                {landing !== null ? (
                    <div
                        data-slot="dashboard-grid-slot"
                        aria-hidden="true"
                        className={cn(DASHBOARD_GRID_SLOT, collapse?.wide)}
                        style={itemStyle(landing)}
                    />
                ) : null}
                {pointerMoving ? (
                    <div
                        ref={copy}
                        data-slot="dashboard-grid-copy"
                        aria-hidden="true"
                        inert
                        className={cn(
                            DASHBOARD_GRID_ITEM,
                            over ? DASHBOARD_GRID_ITEM_OVER : DASHBOARD_GRID_ITEM_EDITING,
                            DASHBOARD_GRID_LIFTED,
                            DASHBOARD_GRID_COPY,
                        )}
                    />
                ) : null}
            </div>
            {carry?.by === 'key' ? (
                <div data-slot="dashboard-grid-hint" className={DASHBOARD_GRID_HINT}>
                    <span className={DASHBOARD_GRID_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['↑']} />
                        <Keycap keys={['→']} />
                        <Keycap keys={['↓']} />
                        {carry.mode === 'move'
                            ? labels.sortableListHintMove
                            : labels.dashboardGridHintResize}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={DASHBOARD_GRID_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {carry.mode === 'move'
                            ? labels.sortableListHintDrop
                            : labels.dashboardGridHintDone}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className={DASHBOARD_GRID_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.sortableListHintCancel}
                    </span>
                </div>
            ) : null}
            {editing ? (
                <>
                    <span id={`${uid}-move`} className="sr-only">
                        {labels.dashboardGridMoveInstructions}
                    </span>
                    <span id={`${uid}-resize`} className="sr-only">
                        {labels.dashboardGridResizeInstructions}
                    </span>
                </>
            ) : null}
            {editing || announcement !== '' ? (
                <span
                    data-slot="dashboard-grid-live"
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="sr-only"
                >
                    {announcement}
                </span>
            ) : null}
        </div>
    );
}
