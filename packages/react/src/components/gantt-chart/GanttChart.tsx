import {
    GANTT_CHART_LABELS,
    TREE_NAV_TYPEAHEAD_MS,
    calendarLocale,
    carryEscapeGuard,
    formatLabel,
    ganttCarryKey,
    ganttClampProgress,
    ganttDate,
    ganttDatesChange,
    ganttDatesStep,
    ganttDayAt,
    ganttDayNumber,
    ganttDays,
    ganttDescendants,
    ganttLinkKind,
    ganttLinkPush,
    ganttLinkTargets,
    ganttLocks,
    ganttLinkWords,
    ganttLinks,
    ganttLoop,
    ganttMoveDates,
    ganttMoveTo,
    ganttOpenDay,
    ganttPhases,
    ganttPlaces,
    ganttProgress,
    ganttProgressAt,
    ganttProgressStep,
    ganttRange,
    ganttRoute,
    ganttRoutePath,
    ganttScaleWidth,
    ganttSchedule,
    ganttToday,
    ganttWeekday,
    ganttWords,
    ganttWorkDayCount,
    ganttZoom,
    holdKeyContextmenu,
    isGanttScale,
    isHeldCarryKey,
    keepsBrowserMenu,
    moveTreeRow,
    rowMenuPoint,
    treeCarryHome,
    treeCarryKey,
    treeCarryResolve,
    treeCarryWords,
    treeNavKey,
    treeNavTypeAhead,
    treeNavVisible,
    type CarryEscapeGuard,
    type DragState,
    type GanttCalendar,
    type GanttCarryKey,
    type GanttLinkKind,
    type GanttLinkPushed,
    type GanttMoved,
    type GanttPlace,
    type GanttResolvedLink,
    type GanttScale,
    type TreeCarryPlace,
    type TreeNavMove,
    type TreeNavNode,
    type TreeRow,
    type WeekStart,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type {
    CSSProperties,
    FocusEvent,
    HTMLAttributes,
    KeyboardEvent,
    MouseEvent,
    PointerEvent as ReactPointerEvent,
    ReactNode,
    Ref,
} from 'react';
import { useUiLanguage } from '../../language';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { ColumnMenu } from '../data-table/ColumnMenu';
import { resolveWeekStart } from '../date-picker/CalendarPanel';
import { GripVerticalIcon, LockIcon } from '../icon';
import { Input } from '../input';
import { Keycap } from '../keycap/Keycap';
import { PopoverPanel } from '../popover-panel';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import type { RowMenuAction } from '../row-actions/rowAction';
import { SegmentedChoice } from '../segmented-choice';
import { blockTone } from '../timeline-rows/timelineRowsClasses';
import {
    GANTT_CHART_ACTIVE,
    GANTT_CHART_ADD,
    GANTT_CHART_AFTER,
    GANTT_CHART_AFTER_PLATE,
    GANTT_CHART_ANCHOR,
    GANTT_CHART_ARROW,
    GANTT_CHART_ARROW_CRITICAL,
    GANTT_CHART_ARROW_SELECTED,
    GANTT_CHART_BACKDROP,
    GANTT_CHART_BAR,
    GANTT_CHART_BAR_BASELINE,
    GANTT_CHART_BAR_MIN,
    GANTT_CHART_BAR_MOVABLE,
    GANTT_CHART_BAR_OPEN,
    GANTT_CHART_BAR_TITLE,
    GANTT_CHART_BASELINE,
    GANTT_CHART_BODY,
    GANTT_CHART_BOX,
    GANTT_CHART_CARET,
    GANTT_CHART_CELL,
    GANTT_CHART_CLOSED,
    GANTT_CHART_COLUMN,
    GANTT_CHART_COLUMN_MIN,
    GANTT_CHART_COLUMN_SIZE,
    GANTT_CHART_COLUMN_STRONG,
    GANTT_CHART_COLUMN_WIDTH,
    GANTT_CHART_CONTENT,
    GANTT_CHART_CRITICAL,
    GANTT_CHART_DEPS,
    GANTT_CHART_DEPS_EMPTY,
    GANTT_CHART_DEPS_LAG,
    GANTT_CHART_SLOT_BOX,
    GANTT_CHART_DEPS_ROW,
    GANTT_CHART_DEPS_TITLE,
    GANTT_CHART_DEPS_WORDS,
    GANTT_CHART_DROP_AFTER,
    GANTT_CHART_DROP_BEFORE,
    GANTT_CHART_EDGE,
    GANTT_CHART_EMPTY,
    GANTT_CHART_FACE,
    GANTT_CHART_FIELD,
    GANTT_CHART_GHOST,
    GANTT_CHART_GRID,
    GANTT_CHART_GRIP,
    GANTT_CHART_GRIP_BAR,
    GANTT_CHART_GRIP_END,
    GANTT_CHART_GRIP_START,
    GANTT_CHART_HANDLE,
    GANTT_CHART_HANDLE_GLYPH,
    GANTT_CHART_HATCH_MIN,
    GANTT_CHART_HEAD,
    GANTT_CHART_HEAD_LOWER,
    GANTT_CHART_HEAD_MARK,
    GANTT_CHART_HEAD_NAME,
    GANTT_CHART_HEAD_RULE,
    GANTT_CHART_HEAD_TITLE,
    GANTT_CHART_HEAD_UPPER,
    GANTT_CHART_HINT,
    GANTT_CHART_HINT_GROUP,
    GANTT_CHART_KNOB,
    GANTT_CHART_KNOB_MIN,
    GANTT_CHART_LABEL,
    GANTT_CHART_LABEL_PHASE,
    GANTT_CHART_LAG,
    GANTT_CHART_LANE,
    GANTT_CHART_LIFTED,
    GANTT_CHART_LINK,
    GANTT_CHART_LINK_CRITICAL,
    GANTT_CHART_LINK_DOT,
    GANTT_CHART_LINK_DOT_END,
    GANTT_CHART_LINK_DOT_START,
    GANTT_CHART_LINK_HIT,
    GANTT_CHART_LINK_SELECTED,
    GANTT_CHART_LINKS,
    GANTT_CHART_LOCK,
    GANTT_CHART_MILESTONE,
    GANTT_CHART_NAME,
    GANTT_CHART_NAME_DISABLED,
    GANTT_CHART_NAME_HOVER,
    GANTT_CHART_NAME_INTO,
    GANTT_CHART_NAME_LIFTED,
    GANTT_CHART_NAME_SELECTED,
    GANTT_CHART_NOW,
    GANTT_CHART_NOW_DOT,
    GANTT_CHART_ON_PAGE,
    GANTT_CHART_PENDING,
    GANTT_CHART_PLATE,
    GANTT_CHART_PLATE_BASELINE,
    GANTT_CHART_PREVIEW,
    GANTT_CHART_PROGRESS,
    GANTT_CHART_REFUSED,
    GANTT_CHART_ROOT,
    GANTT_CHART_ROW,
    GANTT_CHART_SCROLL,
    GANTT_CHART_SEPARATOR,
    GANTT_CHART_SEPARATOR_GRIP,
    GANTT_CHART_SEPARATOR_PLACE,
    GANTT_CHART_SEPARATOR_STEP,
    GANTT_CHART_STATUS,
    GANTT_CHART_SUMMARY,
    GANTT_CHART_SUMMARY_DONE,
    GANTT_CHART_TIME,
    GANTT_CHART_TIP,
    GANTT_CHART_TITLE,
    GANTT_CHART_TOGGLE,
    GANTT_CHART_TOGGLE_GLYPH,
    GANTT_CHART_TOGGLE_OPEN,
    GANTT_CHART_TOGGLE_SHUT,
    GANTT_CHART_TOGGLE_SPACER,
    GANTT_CHART_TOOLBAR,
    GANTT_CHART_WEEKEND,
    GANTT_CHART_GRIP_MIN as GRIP_MIN,
} from './ganttChartClasses';
import type {
    GanttBy,
    GanttChartAdd,
    GanttChartAnswer,
    GanttChartChange,
    GanttChartLink,
    GanttChartMove,
    GanttChartRange,
    GanttColumn,
    GanttMenuRow,
    GanttTask,
    GanttTaskScope,
} from './types';

type Answer<E> = (event: E) => GanttChartAnswer;

export type GanttChartProps<T extends GanttTask = GanttTask> = Omit<
    HTMLAttributes<HTMLDivElement>,
    'onChange' | 'children' | 'defaultValue'
> & {
    /** The chart's root. */
    ref?: Ref<HTMLDivElement>;
    /** The tasks, flat, each under a phase by `parentKey`, in the order they are drawn. */
    tasks: T[];
    /** The task column's name, and the head's title. */
    label?: string;
    /** Whether tasks can be moved, resized, linked, moved in the plan and added. */
    editable?: boolean;
    /** The days shown; unset, the tasks' span with a week either side. */
    range?: { start: string; end: string };
    /** Where an edit may reach; unset, anywhere. */
    bounds?: { start?: string; end?: string };
    /** Today, 'YYYY-MM-DD'; unset, the clock in `timeZone`, read once the chart is mounted. */
    today?: string;
    /** The IANA zone today is read in; the runtime's when unset. */
    timeZone?: string;
    /** The language dates are written in; the page's when unset. */
    locale?: string;
    /** The day a week starts on, for the week scale's marks; the locale's when unset. */
    weekStart?: WeekStart;
    /** The open weekdays, 0 Sunday to 6 Saturday; Monday to Friday when unset. */
    workWeek?: number[];
    /** The closed dates, or a test of a date. */
    closed?: string[] | ((date: string) => boolean);
    /** Whether a change pushes its successors (`push`) or leaves them (`free`). */
    scheduling?: 'push' | 'free';
    /** The column set beside the names, in order: the head's "Columns" chooses and orders it. */
    columns?: GanttColumn[];
    onColumnsChange?: (columns: GanttColumn[]) => void;
    defaultColumns?: GanttColumn[];
    /** Whether the built-in head is drawn; without it the models are the caller's to drive. */
    toolbar?: boolean;
    /** What the box stands on: a card (the default) or the page's own ground. */
    surface?: 'card' | 'page';
    /** More rows in a task's menu, after the chart's own. */
    menuRows?: (task: T) => GanttMenuRow[];
    /** The task's dates or progress changed. */
    onChange?: Answer<GanttChartChange>;
    /** A task moved in the plan. */
    onMove?: Answer<GanttChartMove>;
    /** A dependency was added, changed or removed. */
    onLink?: Answer<GanttChartLink>;
    /** A task was typed in the column; the caller writes it into `tasks`. */
    onAdd?: Answer<GanttChartAdd>;
    /** The open phases' keys; unset, every phase is open. */
    open?: string[];
    onOpenChange?: (open: string[]) => void;
    defaultOpen?: string[];
    /** The selected task's key. */
    selected?: string | null;
    onSelectedChange?: (selected: string | null) => void;
    defaultSelected?: string | null;
    /** The scale of the time. */
    scale?: GanttScale;
    onScaleChange?: (scale: GanttScale) => void;
    defaultScale?: GanttScale;
    /** Whether the critical path is drawn. */
    critical?: boolean;
    onCriticalChange?: (critical: boolean) => void;
    defaultCritical?: boolean;
    /** Whether the baseline is drawn. */
    baseline?: boolean;
    onBaselineChange?: (baseline: boolean) => void;
    defaultBaseline?: boolean;
    /** The task column's width in px, the column set included: 160 to half the box. */
    columnWidth?: number;
    onColumnWidthChange?: (columnWidth: number) => void;
    defaultColumnWidth?: number;
    /** A task was opened: Enter on its row, a double press, or "Open" in its menu. */
    onTaskOpen?: (task: T) => void;
    /** The days drawn changed, or the scale. */
    onRangeChange?: (range: GanttChartRange) => void;
    /** A row's label in the task column; nothing pressable. */
    task?: (scope: GanttTaskScope<T>) => ReactNode;
    /** A bar's text, inside the bar or after it; nothing pressable. */
    bar?: (scope: GanttTaskScope<T>) => ReactNode;
    /** What an empty chart draws, in place of its line. */
    empty?: ReactNode;
};

/**
 * A carry holds by the carried task's key, never by the array it was lifted from, which is the rule
 * `placeCarried` meets: a parent's re-render or a new `tasks` array keeps it, and only the task
 * leaving the tasks ends it, said with its label. The chart draws its rows from `tasks` and the
 * carried place, so it has no list of its own to hand `placeCarried`.
 */
type Carry =
    | {
          kind: 'dates';
          key: string;
          part: 'dates' | 'start' | 'end';
          place: GanttPlace;
          home: GanttPlace;
          /** Where it puts every task, worked out by core's `ganttMoveDates`. */
          moved: GanttMoved;
      }
    | { kind: 'progress'; key: string; progress: number; home: number }
    | {
          kind: 'link';
          key: string;
          target: string | null;
          linkKind: GanttLinkKind;
          lag: number;
      }
    | { kind: 'plan'; key: string; place: TreeCarryPlace; home: TreeCarryPlace; opened: string[] };

type Drawn = { key: string; places: Map<string, GanttPlace>; progress?: number };
type Dragged = { key: string; place: GanttPlace; moved?: GanttMoved; progress?: number };
type Adding = { parentKey: string | null; index: number; after: string | null; value: string };

interface DrawnRow<T> {
    kind: 'task' | 'add';
    key: string;
    tree?: TreeRow<TreeNavNode>;
    task?: T;
    parentKey?: string | null;
    level: number;
}

/** What the chart draws from: replaced whole on every write, never changed in place. */
interface View {
    carry: Carry | null;
    pending: Drawn | null;
    dragged: Dragged | null;
    adding: Adding | null;
    lastFocused: string | null;
    announcement: string;
    alertText: string;
    menuOpen: boolean;
    menuPoint: RowMenuPoint | null;
    menuKey: string | undefined;
    /** The open menu's rows, made as it opens: a row's handler is no part of the draw. */
    menuActions: RowMenuAction[];
    rowHeight: number;
    boxWidth: number;
    separatorDragging: boolean;
    /** A link a pointer draws from a bar's end dot. */
    linkDrag: {
        from: string;
        fromEnd: 'start' | 'end';
        target: string | null;
        toEnd: 'start' | 'end';
        refused: boolean;
    } | null;
    /** A move in the plan a pointer drags by the row's handle. */
    planDrag: { key: string; over: string | null; at: 'before' | 'into' | 'after' } | null;
    depsOpen: boolean;
    depsKey: string | null;
    depsPoint: { x: number; y: number };
    pressedLink: { from: string; to: string } | null;
    linkMenuOpen: boolean;
    linkMenuPoint: RowMenuPoint | null;
    /** While the page prints, every row is drawn open (G-29). */
    printing: boolean;
    /** Today from the clock, read once the chart is mounted, never while it renders. */
    clock: string | null;
    own: {
        open: string[] | undefined;
        selected: string | null;
        scale: GanttScale;
        critical: boolean;
        baseline: boolean;
        columnWidth: number;
        columns: GanttColumn[];
    };
}

/** What the handlers keep between events and nothing draws. */
interface Scratch {
    pressed: {
        key: string;
        kind: 'move' | 'start' | 'end' | 'progress' | 'link';
        day: number;
        home: GanttPlace;
        width: number;
        /** The part and place the drag last worked out, so a move to the same day costs nothing. */
        asked?: string;
    } | null;
    prefix: string;
    prefixTimer: ReturnType<typeof setTimeout> | undefined;
    focusCheck: ReturnType<typeof setTimeout> | undefined;
    separatorStart: { x: number; width: number; rtl: boolean } | null;
    /** The carried task's label, kept so a removal can still say it. */
    carriedLabel: string;
    touches: Map<number, { x: number; y: number }>;
    pinchFrom: number;
    /** Work for after the next commit, as Vue's `nextTick` is. */
    after: (() => void)[];
}

const NO_COLUMNS: GanttColumn[] = [];
const ALL_COLUMNS: readonly GanttColumn[] = ['start', 'end', 'duration', 'progress', 'assignee'];
const LINK_KINDS: readonly GanttLinkKind[] = ['FS', 'SS', 'FF', 'SF'];
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const NO_MOVE: { places: Map<string, GanttPlace>; pushed: GanttMoved['pushed'] } = {
    places: new Map(),
    pushed: [],
};
/** A typed lag in whole working days, a lead negative; `null` for an emptied or unreadable field. */
function lagOf(text: string): number | null {
    if (text.trim() === '') return null;
    const value = Number(text);
    return Number.isFinite(value) ? Math.round(value) : null;
}
const isRtl = (element: Element | null) => element?.closest('[dir]')?.getAttribute('dir') === 'rtl';

function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** The leaves' places a carry, a drag or a waiting answer draws, with the successors it pushes. */
function movedOf(
    carry: Carry | null,
    dragged: Dragged | null,
    pending: Drawn | null,
): { places: Map<string, GanttPlace>; pushed: GanttMoved['pushed'] } {
    if (carry?.kind === 'dates') return carry.moved;
    if (dragged?.moved !== undefined) return dragged.moved;
    if (pending !== null) return { places: new Map(pending.places), pushed: [] };
    return NO_MOVE;
}

/** Every task's place as drawn: its own, or where a carry, a drag or a waiting answer puts it. */
function placesOf<T extends GanttTask>(
    tasks: readonly T[],
    moved: { places: Map<string, GanttPlace> },
): Map<string, GanttPlace> {
    return ganttPlaces(tasks, moved.places);
}

/** The progress drawn: the tasks' own, with what a carry, a drag or a waiting answer shows. */
function progressFor<T extends GanttTask>(
    tasks: readonly T[],
    calendar: GanttCalendar,
    places: Map<string, GanttPlace>,
    carry: Carry | null,
    dragged: Dragged | null,
    pending: Drawn | null,
): Map<string, number> {
    const base = ganttProgress(tasks, calendar, places);
    if (carry?.kind === 'progress') base.set(carry.key, carry.progress);
    if (dragged?.progress !== undefined) base.set(dragged.key, dragged.progress);
    if (pending?.progress !== undefined) base.set(pending.key, pending.progress);
    return base;
}

/** The task rows with the add rows among them, as the plan carry and the add field draw them. */
function drawnRowsOf<T extends GanttTask>(
    tasks: readonly T[],
    byKey: Map<string, T>,
    openKeys: readonly string[],
    carry: Carry | null,
    adding: Adding | null,
    addable: boolean,
    id: string,
): DrawnRow<T>[] {
    let tree: TreeRow<TreeNavNode>[];
    if (carry?.kind === 'plan') {
        const { parentKey, index } = treeCarryResolve(tasks, carry.key, carry.place);
        const planRows = moveTreeRow(tasks, { key: carry.key, parentKey, index });
        tree = treeNavVisible(planRows as unknown as TreeNavNode[], [...openKeys, ...carry.opened]);
    } else {
        tree = treeNavVisible(tasks as unknown as TreeNavNode[], [...openKeys]);
    }
    const out: DrawnRow<T>[] = [];
    tree.forEach((row, index) => {
        const task = byKey.get(row.row.key);
        if (task === undefined) return;
        out.push({ kind: 'task', key: task.key, tree: row, task, level: row.level });
        if (adding !== null && adding.after === task.key) {
            out.push({
                kind: 'add',
                key: `${id}-adding`,
                parentKey: adding.parentKey,
                level: row.level,
            });
        }
        if (!addable) return;
        // The "Add a task" row closes each open phase: after its last drawn descendant.
        let at: TreeRow<TreeNavNode> | undefined = row;
        const next = tree[index + 1];
        const closing: TreeRow<TreeNavNode>[] = [];
        while (
            at !== undefined &&
            at.parent !== null &&
            (next === undefined || next.level < at.level)
        ) {
            const parent = tree.find((each) => each.row.key === at!.parent);
            if (parent === undefined) break;
            if (next !== undefined && next.level > parent.level) break;
            closing.push(parent);
            at = parent;
        }
        for (const phase of closing) {
            out.push({
                kind: 'add',
                key:
                    adding?.after === `${phase.row.key}:end`
                        ? `${id}-adding`
                        : `add:${phase.row.key}`,
                parentKey: phase.row.key,
                level: phase.level + 1,
            });
        }
    });
    // The head's "Add a task" adds at the end of the top level.
    if (adding?.after === 'null:end') {
        out.push({ kind: 'add', key: `${id}-adding`, parentKey: null, level: 1 });
    }
    return out;
}

/** ISO week number of a day. */
function weekNumber(day: number): number {
    const thursday = day + 3 - ((ganttWeekday(day) + 6) % 7);
    const year = new Date(thursday * 86_400_000).getUTCFullYear();
    const first = Math.round(Date.UTC(year, 0, 4) / 86_400_000);
    return 1 + Math.round((thursday - first - 3 + ((ganttWeekday(first) + 6) % 7)) / 7);
}

/** The press's origin: the drag starts on no item of a container (the engine's `origin`). */
function originOf(element: HTMLElement) {
    const rect = element.getBoundingClientRect();
    return {
        container: 'gantt',
        rect: {
            left: rect.left,
            top: rect.top,
            right: rect.right,
            bottom: rect.bottom,
            width: rect.width,
            height: rect.height,
        },
    };
}

/**
 * A Gantt chart: tasks in phases, each a bar over calendar days, with its progress, milestones,
 * dependencies of four kinds with a lag, today's line, weekends and closed days, the critical path,
 * a baseline, assignees and a column set beside the names. Read-only unless `editable`.
 *
 * THE TIME is calendar dates ('YYYY-MM-DD', the end inclusive), counted in UTC days, today read in
 * `timeZone` once the chart is mounted, at four scales (`scale`, controlled with `onScaleChange` or
 * not): `day` (28px a day), `week` (12px), `month` (4px) and `quarter` (1.5px). The head's choice,
 * Ctrl with the wheel, two fingers on the time, and `+` and `-` on the tree step between them.
 * Durations, lags, pushes and the keys' steps count working days: `workWeek` (Monday to Friday by
 * default) less `closed`.
 *
 * READ AS a `role="tree"` task column named by `label`, its rows treeitems whose names say what the
 * bars show and whose descriptions say their dependencies; the time is `aria-hidden`. At rest it is
 * the tree view pattern, one tab stop with a roving `tabIndex`. Space selects the row (and with
 * `editable` lifts its dates); Enter calls `onTaskOpen`, once however long it is held; Shift+F10
 * and the ContextMenu key open the row's menu.
 *
 * EDITING (`editable`; a task's own `readonly` keeps it out of every carry and every push): the
 * dates, the start or the end alone, the progress, a link to another task and the plan, each a
 * carry with the system's carry rules, from Space or the row's menu; a pointer drags a bar, its
 * grips, its progress knob, a link from its end dots and a row by its handle, and a held press
 * starts a drag under a finger. Successors are pushed (`scheduling="push"`), live while carried; a
 * step that would push a locked task, close a loop or leave `bounds` is not taken and says why.
 * "Dependencies…" in a task's menu changes a link's kind and lag or removes it, and a pressed
 * connector offers "Remove the link". Each change goes to an answer, `onChange`, `onMove`, `onLink`
 * or `onAdd`: `true` or nothing keeps it, `false` puts it back, a string puts it back and is said
 * as the reason, and a promise is waited for.
 * A phase's `readonly` keeps every task under it from being moved or pushed; a dependency's lag is a
 * number of working days (a lead negative; an emptied field writes nothing).
 *
 * THE SLOTS round a shared part are boxes (`display: contents`) with the control inside, so a
 * query reaches the control through its box: `gantt-chart-add-first` (the head's "Add a task"),
 * `gantt-chart-field` (the add field), `gantt-chart-lag-field` and `gantt-chart-remove` (a
 * dependency's lag and Remove), e.g. `[data-slot="gantt-chart-lag-field"] input`.
 *
 * A consumer's `onWheel` is called by React after the chart's own Ctrl and wheel step, which is
 * a native listener, because React's wheel listener cannot cancel the page's zoom.
 */
export function GanttChart<T extends GanttTask = GanttTask>({
    ref,
    tasks,
    label,
    editable = false,
    range: rangeProp,
    bounds,
    today,
    timeZone,
    locale: localeProp,
    weekStart,
    workWeek,
    closed,
    scheduling = 'push',
    columns: columnsProp,
    onColumnsChange,
    defaultColumns,
    toolbar = true,
    surface = 'card',
    menuRows,
    onChange,
    onMove,
    onLink,
    onAdd,
    open: openProp,
    onOpenChange,
    defaultOpen,
    selected: selectedProp,
    onSelectedChange,
    defaultSelected,
    scale: scaleProp,
    onScaleChange,
    defaultScale,
    critical: criticalProp,
    onCriticalChange,
    defaultCritical,
    baseline: baselineProp,
    onBaselineChange,
    defaultBaseline,
    columnWidth: columnWidthProp,
    onColumnWidthChange,
    defaultColumnWidth,
    onTaskOpen,
    onRangeChange,
    task: renderTask,
    bar: renderBar,
    empty,
    className,
    style,
    onKeyDown,
    onFocus,
    onBlur,
    onContextMenu,
    ...rest
}: GanttChartProps<T>) {
    const labels = useFamilyLabels(GANTT_CHART_LABELS);
    const id = useId();

    // ---- the store -------------------------------------------------------------------------------

    // A render reads `view`; a handler reads `live.current`, which `write` keeps equal to the view it
    // last asked for, so a handler that writes and reads back in one event sees its own write.
    const [view, setView] = useState<View>(() => ({
        carry: null,
        pending: null,
        dragged: null,
        adding: null,
        lastFocused: null,
        announcement: '',
        alertText: '',
        menuOpen: false,
        menuPoint: null,
        menuKey: undefined,
        menuActions: [],
        rowHeight: 36,
        boxWidth: 0,
        separatorDragging: false,
        linkDrag: null,
        planDrag: null,
        depsOpen: false,
        depsKey: null,
        depsPoint: { x: 0, y: 0 },
        pressedLink: null,
        linkMenuOpen: false,
        linkMenuPoint: null,
        printing: false,
        clock: null,
        own: {
            open: defaultOpen,
            selected: defaultSelected ?? null,
            scale: defaultScale ?? 'day',
            critical: defaultCritical ?? false,
            baseline: defaultBaseline ?? false,
            columnWidth: defaultColumnWidth ?? GANTT_CHART_COLUMN_WIDTH,
            columns: defaultColumns ?? NO_COLUMNS,
        },
    }));
    const live = useRef(view);
    function write(change: (now: View) => View): void {
        const next = change(live.current);
        live.current = next;
        setView(next);
    }
    const scratch = useRef<Scratch>({
        pressed: null,
        prefix: '',
        prefixTimer: undefined,
        focusCheck: undefined,
        separatorStart: null,
        carriedLabel: '',
        touches: new Map(),
        pinchFrom: 0,
        after: [],
    });
    function afterRender(work: () => void): void {
        scratch.current.after.push(work);
        write((now) => ({ ...now }));
    }

    const rootEl = useRef<HTMLDivElement | null>(null);
    const scroller = useRef<HTMLDivElement | null>(null);
    const body = useRef<HTMLDivElement | null>(null);
    const setRoot = (element: HTMLDivElement | null) => {
        rootEl.current = element;
        if (typeof ref === 'function') ref(element);
        else if (ref !== null && ref !== undefined) ref.current = element;
    };

    // ---- the models ------------------------------------------------------------------------------

    const openModel = openProp !== undefined ? openProp : view.own.open;
    const selected = selectedProp !== undefined ? selectedProp : view.own.selected;
    const scaleModel = scaleProp !== undefined ? scaleProp : view.own.scale;
    const critical = criticalProp !== undefined ? criticalProp : view.own.critical;
    const baseline = baselineProp !== undefined ? baselineProp : view.own.baseline;
    const columnWidth = columnWidthProp !== undefined ? columnWidthProp : view.own.columnWidth;
    const columns = columnsProp !== undefined ? columnsProp : view.own.columns;
    const own = <K extends keyof View['own']>(key: K, value: View['own'][K]) =>
        write((now) => ({ ...now, own: { ...now.own, [key]: value } }));
    function setOpenModel(next: string[]): void {
        if (openProp === undefined) own('open', next);
        onOpenChange?.(next);
    }
    function setSelected(next: string | null): void {
        if (selectedProp === undefined) own('selected', next);
        onSelectedChange?.(next);
    }
    function setScale(next: GanttScale): void {
        if (scaleProp === undefined) own('scale', next);
        onScaleChange?.(next);
    }
    function setCritical(next: boolean): void {
        if (criticalProp === undefined) own('critical', next);
        onCriticalChange?.(next);
    }
    function setBaseline(next: boolean): void {
        if (baselineProp === undefined) own('baseline', next);
        onBaselineChange?.(next);
    }
    function setColumnWidth(next: number): void {
        if (columnWidthProp === undefined) own('columnWidth', next);
        onColumnWidthChange?.(next);
    }
    function setColumns(next: GanttColumn[]): void {
        if (columnsProp === undefined) own('columns', next);
        onColumnsChange?.(next);
    }

    // ---- the calendar and the time ---------------------------------------------------------------

    const provided = useUiLanguage();
    const locale = calendarLocale(
        localeProp ??
            (provided ||
                (typeof document !== 'undefined' ? document.documentElement.lang : undefined)),
    );
    const calendar = useMemo<GanttCalendar>(() => ({ workWeek, closed }), [workWeek, closed]);
    const days = useMemo(() => ganttDays(calendar), [calendar]);
    const weekStartDay = resolveWeekStart(weekStart ?? 'locale', locale);
    const scale: GanttScale = isGanttScale(scaleModel) ? scaleModel : 'day';
    const dayWidth = ganttScaleWidth(scale);
    const todayDate = today !== undefined ? today : view.clock;
    const todayDay = ganttDayNumber(todayDate);

    const byKey = useMemo(() => new Map(tasks.map((task) => [task.key, task])), [tasks]);
    const phases = useMemo(() => ganttPhases(tasks), [tasks]);
    const isPhase = (key: string) => phases.has(key);

    const openKeys = useMemo(
        () => (view.printing ? [...phases] : (openModel ?? [...phases])),
        [view.printing, openModel, phases],
    );
    function setOpen(key: string, value: boolean): void {
        const now = openKeys.filter((each) => each !== key);
        setOpenModel(value ? [...now, key] : now);
    }
    const visible = useMemo(
        () => treeNavVisible(tasks as unknown as TreeNavNode[], openKeys),
        [tasks, openKeys],
    );

    // ---- what moves ------------------------------------------------------------------------------

    const moved = useMemo(
        () => movedOf(view.carry, view.dragged, view.pending),
        [view.carry, view.dragged, view.pending],
    );
    const places = useMemo(() => placesOf(tasks, moved), [tasks, moved]);
    const homePlaces = useMemo(() => ganttPlaces(tasks), [tasks]);
    const progressOf = useMemo(
        () => progressFor(tasks, calendar, places, view.carry, view.dragged, view.pending),
        [tasks, calendar, places, view.carry, view.dragged, view.pending],
    );
    const schedule = useMemo(
        () => (critical ? ganttSchedule(tasks, calendar, places) : null),
        [critical, tasks, calendar, places],
    );
    const rangeStart = rangeProp?.start;
    const rangeEnd = rangeProp?.end;
    const range = useMemo(
        () =>
            ganttRange(
                places.values(),
                rangeStart !== undefined && rangeEnd !== undefined
                    ? { start: rangeStart, end: rangeEnd }
                    : undefined,
                todayDate,
            ),
        [places, rangeStart, rangeEnd, todayDate],
    );
    const x = (day: number) => (day - range.start) * dayWidth;
    /** Where an edit may reach: `bounds`, and anywhere where they are unset (the prop's doc). */
    const boundStart = bounds?.start;
    const boundEnd = bounds?.end;
    const limits = useMemo(
        () => ({
            start: ganttDayNumber(boundStart) ?? -Infinity,
            end: ganttDayNumber(boundEnd) ?? Infinity,
        }),
        [boundStart, boundEnd],
    );
    /**
     * Where Home and End reach: `bounds` cut to the range drawn from the tasks where they are (not
     * where a carry has put them), so they reach the first and last place both allow.
     */
    const endLimits = useMemo(() => {
        const drawn = ganttRange(
            homePlaces.values(),
            rangeStart !== undefined && rangeEnd !== undefined
                ? { start: rangeStart, end: rangeEnd }
                : undefined,
            todayDate,
        );
        return {
            start: Math.max(limits.start, drawn.start),
            end: Math.min(limits.end, drawn.end),
        };
    }, [homePlaces, rangeStart, rangeEnd, todayDate, limits]);

    /** Where a dates change of `key` to `place` puts every task (core's `ganttMoveDates`). */
    function moveOf(key: string, place: GanttPlace, part: 'dates' | 'start' | 'end'): GanttMoved {
        return ganttMoveDates(tasks, key, place, part, calendar, { scheduling, limits });
    }

    // ---- the words -------------------------------------------------------------------------------

    const formats = useMemo(
        () => ({
            date: new Intl.DateTimeFormat(locale, {
                day: 'numeric',
                month: 'long',
                timeZone: 'UTC',
            }),
            short: new Intl.DateTimeFormat(locale, {
                day: 'numeric',
                month: 'short',
                timeZone: 'UTC',
            }),
            month: new Intl.DateTimeFormat(locale, {
                month: 'long',
                year: 'numeric',
                timeZone: 'UTC',
            }),
            monthShort: new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }),
        }),
        [locale],
    );
    const said = (day: number) => formats.date.format(new Date(day * 86_400_000));
    const short = (day: number) => formats.short.format(new Date(day * 86_400_000));

    // What locks each task: it, or a phase above it, is read-only or disabled (`ganttLocks`). Built
    // again when the list changes, and it reads each task's flags as it is asked.
    const locks = useMemo(() => ganttLocks(tasks), [tasks]);
    // A task may be edited unless it is locked.
    const canEdit = (task: T) => editable && locks(task.key) === null;
    // Whether a row says and shows it is locked: a read-only task, or one under a read-only phase.
    const lockShown = (task: T) => {
        const by = locks(task.key);
        return editable && by !== null && byKey.get(by)?.readonly === true;
    };
    // Whether a row is drawn and treated as disabled: disabled itself, or under a disabled phase.
    const isOff = (task: T) => {
        if (task.disabled === true) return true;
        const by = locks(task.key);
        return by !== null && by !== task.key && byKey.get(by)?.readonly !== true;
    };
    const answerBusy = () => live.current.pending !== null;

    function nameOf(task: T): string {
        const place = places.get(task.key);
        const base =
            task.baseline === undefined
                ? null
                : ganttDayNumber(task.baseline.end ?? task.baseline.start);
        return ganttWords(
            task,
            {
                start: place === undefined ? undefined : said(place.start),
                end: place === undefined ? undefined : said(place.end),
                workDays:
                    place === undefined
                        ? undefined
                        : ganttWorkDayCount(place.start, place.end, days),
                progress: place === undefined ? undefined : progressOf.get(task.key),
                assignee: task.assignee?.name,
                baselineDelta:
                    baseline && base !== null && place !== undefined
                        ? place.end >= base
                            ? ganttWorkDayCount(base + 1, place.end, days)
                            : -ganttWorkDayCount(place.end + 1, base, days)
                        : undefined,
                critical: schedule?.critical.has(task.key) === true,
                locked: lockShown(task),
            },
            labels,
        );
    }
    function describe(task: T): string {
        return ganttLinks(task)
            .filter((link) => byKey.has(link.key))
            .map((link) => ganttLinkWords(link, byKey.get(link.key)!.label, labels))
            .join('. ');
    }

    // ---- the drawn rows --------------------------------------------------------------------------

    const addable = editable && onAdd !== undefined;
    const rows = useMemo(
        () => drawnRowsOf(tasks, byKey, openKeys, view.carry, view.adding, addable, id),
        [tasks, byKey, openKeys, view.carry, view.adding, addable, id],
    );
    const rowIndex = useMemo(() => new Map(rows.map((row, index) => [row.key, index])), [rows]);
    const taskRows = useMemo(() => rows.filter((row) => row.kind === 'task'), [rows]);

    /** The row that holds the tab stop: the focused one, else the selected, else the first. */
    const tabStop = (() => {
        const keys = taskRows.map((row) => row.key);
        if (view.carry !== null && keys.includes(view.carry.key)) return view.carry.key;
        if (view.lastFocused !== null && keys.includes(view.lastFocused)) return view.lastFocused;
        if (selected !== null && keys.includes(selected)) return selected;
        return keys[0] ?? null;
    })();

    /** Brings a task's bar into view, past the sticky column. */
    function showBar(key: string): void {
        const place = places.get(key);
        const box = scroller.current;
        if (place === undefined || box === null) return;
        const start = x(place.start);
        const end = x(place.end + 1);
        const width = box.clientWidth - columnWidth - 36;
        const left = Math.abs(box.scrollLeft);
        let next = left;
        if (start < left) next = start;
        else if (end > left + width) next = Math.max(start, end - width);
        if (next !== left) box.scrollLeft = isRtl(box) ? -next : next;
    }

    // ---- the live regions ------------------------------------------------------------------------

    function say(text: string): void {
        write((now) => ({
            ...now,
            announcement: now.announcement === text ? `${text}${NO_BREAK_SPACE}` : text,
        }));
    }
    function sayAlert(text: string): void {
        write((now) => ({
            ...now,
            alertText: now.alertText === text ? `${text}${NO_BREAK_SPACE}` : text,
        }));
    }

    // ---- focus -----------------------------------------------------------------------------------

    const rowElement = (key: string) =>
        [
            ...(rootEl.current?.querySelectorAll<HTMLElement>('[data-slot="gantt-chart-name"]') ??
                []),
        ].find((element) => element.dataset.task === key) ?? null;
    function focusRow(key: string): void {
        write((now) => ({ ...now, lastFocused: key }));
        afterRender(() => {
            const element = rowElement(key);
            if (element !== null && document.activeElement !== element) element.focus();
            latest.current.showBar(key);
        });
    }

    // ---- the answers -----------------------------------------------------------------------------

    /** Asks an answer and says what came of it; `drawn` keeps the drop drawn while it waits. */
    function ask<E>(
        answerOf: Answer<E> | undefined,
        event: E,
        name: string,
        kept: string,
        drawn: Drawn | null,
    ): void {
        const settle = (answer: boolean | string | void) => {
            write((now) => ({ ...now, pending: null }));
            const words = latest.current.labels;
            if (answer === false)
                latest.current.say(formatLabel(words.ganttChartPutBack, { label: name }));
            else if (typeof answer === 'string') {
                latest.current.sayAlert(
                    formatLabel(words.ganttChartNotChanged, { label: name, reason: answer }),
                );
            } else latest.current.say(kept);
        };
        let answer: GanttChartAnswer;
        try {
            answer = answerOf?.(event);
        } catch {
            settle(false);
            return;
        }
        if (!isThenable(answer)) {
            settle(answer);
            return;
        }
        write((now) => ({ ...now, pending: drawn ?? { key: '', places: new Map() } }));
        answer.then(settle, () => settle(false));
    }

    function placeWords(key: string, place: GanttPlace, pushed: number): string {
        const task = byKey.get(key);
        if (task === undefined) return '';
        const parts = [
            task.milestone === true
                ? formatLabel(labels.ganttChartMilestone, {
                      label: task.label,
                      date: said(place.start),
                  })
                : formatLabel(labels.ganttChartTask, {
                      label: task.label,
                      start: said(place.start),
                      end: said(place.end),
                  }),
        ];
        if (task.milestone !== true) {
            parts.push(
                formatLabel(labels.ganttChartWorkDays, {
                    count: ganttWorkDayCount(place.start, place.end, days),
                }),
            );
        }
        if (pushed > 0) parts.push(formatLabel(labels.ganttChartTasksAfter, { count: pushed }));
        return parts.join(', ');
    }

    /** The words a refused dates step says. */
    function refusalWords(next: Pick<GanttMoved, 'refused' | 'locked'>): string | null {
        if (next.refused === 'end' || next.refused === 'start') {
            return formatLabel(
                next.refused === 'end' ? labels.ganttChartPlanEnds : labels.ganttChartPlanStarts,
                { date: said(next.refused === 'end' ? limits.end : limits.start) },
            );
        }
        if (next.refused === 'locked') {
            return formatLabel(labels.ganttChartLockedTask, {
                label: byKey.get(next.locked ?? '')?.label ?? '',
            });
        }
        if (next.refused === 'loop') return labels.ganttChartLoop;
        return null;
    }

    /**
     * What a new or changed link does when the chart pushes (core's `ganttLinkPush`, inside
     * `bounds`): the successors it pushes, or why it cannot be made. Nothing when it schedules
     * freely.
     */
    function linkCheck(
        from: string,
        to: string,
        kind: GanttLinkKind,
        lag: number,
    ): GanttLinkPushed {
        if (scheduling === 'free') return { pushed: [] };
        return ganttLinkPush(tasks, from, to, { kind, lag }, calendar, { limits });
    }

    // ---- the keyboard carries --------------------------------------------------------------------

    function setCarry(next: Carry | null): void {
        write((now) => ({ ...now, carry: next }));
    }
    function liftDates(key: string, part: 'dates' | 'start' | 'end'): boolean {
        const task = byKey.get(key);
        const home = homePlaces.get(key);
        if (task === undefined || home === undefined || !canEdit(task) || answerBusy())
            return false;
        if (part !== 'dates' && (task.milestone === true || isPhase(key))) return false;
        setCarry({
            kind: 'dates',
            key,
            part,
            place: home,
            home,
            moved: { place: home, places: new Map(), pushed: [] },
        });
        scratch.current.carriedLabel = task.label;
        setSelected(key);
        say(
            `${formatLabel(labels.ganttChartMoving, { label: task.label })}, ${placeWords(key, home, 0)}`,
        );
        return true;
    }
    function liftProgress(key: string): boolean {
        const task = byKey.get(key);
        if (task === undefined || !canEdit(task) || isPhase(key) || task.milestone === true)
            return false;
        if (answerBusy() || !homePlaces.has(key)) return false;
        const home = ganttClampProgress(task.progress);
        setCarry({ kind: 'progress', key, progress: home, home });
        scratch.current.carriedLabel = task.label;
        say(formatLabel(labels.ganttChartDone, { percent: Math.round(home * 100) }));
        return true;
    }
    const targetsOf = (key: string) =>
        ganttLinkTargets(
            tasks,
            key,
            taskRows.map((row) => row.key),
        );
    function liftLink(key: string): boolean {
        const task = byKey.get(key);
        if (task === undefined || !canEdit(task) || isPhase(key) || answerBusy()) return false;
        if (!homePlaces.has(key)) return false;
        if (!targetsOf(key).some((target) => !target.loop)) {
            say(formatLabel(labels.ganttChartNoTargets, { label: task.label }));
            return false;
        }
        setCarry({ kind: 'link', key, target: null, linkKind: 'FS', lag: 0 });
        scratch.current.carriedLabel = task.label;
        step('down');
        return true;
    }
    function liftPlan(key: string): boolean {
        const task = byKey.get(key);
        if (task === undefined || !canEdit(task) || answerBusy() || onMove === undefined) {
            return false;
        }
        const home = treeCarryHome(tasks, key);
        setCarry({ kind: 'plan', key, place: home, home, opened: [] });
        scratch.current.carriedLabel = task.label;
        sayPlan(labels.treeNavPickedUpIn, labels.treeNavPickedUpTop, key, home);
        return true;
    }
    function sayPlan(inside: string, top: string, key: string, place: TreeCarryPlace): void {
        const words = treeCarryWords(tasks, key, place);
        const values = {
            label: byKey.get(key)?.label ?? '',
            folder: words.folder ?? '',
            position: words.position,
            count: words.count,
        };
        say(formatLabel(words.folder === null ? top : inside, values));
    }

    /** Walks the link carry's targets, skipping and saying any that would loop. */
    function step(direction: 'up' | 'down'): void {
        const current = live.current.carry;
        if (current?.kind !== 'link') return;
        const targets = targetsOf(current.key);
        const from = byKey.get(current.key)?.label ?? '';
        const at = targets.findIndex((each) => each.key === current.target);
        const delta = direction === 'down' ? 1 : -1;
        // The skips and the target are said together, so the one cannot overwrite the other.
        const skipped: string[] = [];
        for (let i = at + delta; i >= 0 && i < targets.length; i += delta) {
            const target = targets[i]!;
            const name = byKey.get(target.key)?.label ?? '';
            if (target.loop) {
                skipped.push(formatLabel(labels.ganttChartSkipped, { label: name, other: from }));
                continue;
            }
            setCarry({ ...current, target: target.key });
            sayLink(skipped);
            afterRender(() => latest.current.showBar(target.key));
            return;
        }
        if (skipped.length > 0) say(skipped.join('. '));
    }
    function sayLink(before: readonly string[] = []): void {
        const current = live.current.carry;
        if (current?.kind !== 'link' || current.target === null) return;
        const words = ganttLinkWords(
            { key: current.key, kind: current.linkKind, lag: current.lag },
            byKey.get(current.key)?.label ?? '',
            labels,
        );
        // A drop here that would push a locked task, or past `bounds`, is said on landing.
        const check = linkCheck(current.key, current.target, current.linkKind, current.lag);
        const refused = check.refused === undefined ? null : refusalWords(check);
        const landed = `${byKey.get(current.target)?.label ?? ''}: ${words}`;
        say([...before, landed, ...(refused === null ? [] : [refused])].join('. '));
    }

    function dropCarry(focus: boolean): void {
        const current = live.current.carry;
        if (current === null) return;
        setCarry(null);
        const task = byKey.get(current.key);
        if (task === undefined) return;
        if (current.kind === 'dates') {
            const words = placeWords(current.key, current.place, current.moved.pushed.length);
            const same =
                current.place.start === current.home.start &&
                current.place.end === current.home.end;
            if (same) say(words);
            else {
                ask(
                    onChange,
                    ganttDatesChange(tasks, current.key, current.part, current.moved, 'key'),
                    task.label,
                    words,
                    { key: current.key, places: new Map(current.moved.places) },
                );
            }
        } else if (current.kind === 'progress') {
            if (current.progress !== current.home) {
                const place = homePlaces.get(current.key)!;
                ask(
                    onChange,
                    {
                        key: current.key,
                        part: 'progress',
                        start: ganttDate(place.start),
                        end: ganttDate(place.end),
                        progress: current.progress,
                        by: 'key',
                        from: {
                            start: ganttDate(place.start),
                            end: ganttDate(place.end),
                            progress: current.home,
                        },
                        pushed: [],
                    },
                    task.label,
                    formatLabel(labels.ganttChartDone, {
                        percent: Math.round(current.progress * 100),
                    }),
                    { key: current.key, places: new Map(), progress: current.progress },
                );
            }
        } else if (current.kind === 'link') {
            const kind = current.linkKind;
            const check =
                current.target === null
                    ? null
                    : linkCheck(current.key, current.target, kind, current.lag);
            if (check !== null && check.refused !== undefined) {
                sayAlert(refusalWords(check) ?? '');
            } else if (current.target !== null && check !== null) {
                ask(
                    onLink,
                    {
                        action: 'add',
                        from: current.key,
                        to: current.target,
                        kind,
                        lag: current.lag,
                        by: 'key',
                        pushed: check.pushed,
                    },
                    byKey.get(current.target)?.label ?? '',
                    ganttLinkWords(
                        { key: current.key, kind, lag: current.lag },
                        task.label,
                        labels,
                    ),
                    null,
                );
            }
        } else {
            const { parentKey, index } = treeCarryResolve(tasks, current.key, current.place);
            const from = treeCarryResolve(tasks, current.key, current.home);
            if (parentKey !== from.parentKey || index !== from.index) {
                if (parentKey !== null && !openKeys.includes(parentKey)) setOpen(parentKey, true);
                const words = treeCarryWords(tasks, current.key, current.place);
                const kept = formatLabel(
                    words.folder === null ? labels.treeNavDroppedTop : labels.treeNavDroppedIn,
                    {
                        label: task.label,
                        folder: words.folder ?? '',
                        position: words.position,
                        count: words.count,
                    },
                );
                ask(
                    onMove,
                    {
                        key: current.key,
                        parentKey,
                        index,
                        by: 'key',
                        from: { parentKey: from.parentKey, index: from.index },
                    },
                    task.label,
                    kept,
                    null,
                );
            }
        }
        if (focus) focusRow(current.key);
    }

    function cancelCarry(focus: boolean): void {
        const current = live.current.carry;
        if (current === null) return;
        setCarry(null);
        const task = byKey.get(current.key);
        if (task !== undefined) say(formatLabel(labels.ganttChartPutBack, { label: task.label }));
        if (focus) focusRow(current.key);
    }

    function carryKeyDown(event: KeyboardEvent<HTMLDivElement>, element: HTMLElement): void {
        const current = live.current.carry!;
        if (isHeldCarryKey(event)) {
            event.preventDefault();
            return;
        }
        if (event.key === ' ' || event.key === 'Enter') {
            event.preventDefault();
            dropCarry(true);
            return;
        }
        if (event.key === 'Tab') {
            dropCarry(false);
            return;
        }
        if (current.kind === 'plan') {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            let next = treeCarryKey(
                tasks,
                [...openKeys, ...current.opened],
                current.key,
                current.place,
                event.key,
                isRtl(element) ? 'rtl' : 'ltr',
            );
            // Up and down pass over a locked phase: a place inside it gives way to the place just
            // after the outermost locked phase round it, or just before it going up.
            const parentOf = (at: string) => byKey.get(at)?.parentKey ?? null;
            if (
                next !== null &&
                (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
                next.place.parentKey !== null &&
                locks(next.place.parentKey) !== null
            ) {
                let phase = next.place.parentKey;
                for (
                    let at = parentOf(phase);
                    at !== null && locks(at) !== null;
                    at = parentOf(at)
                ) {
                    phase = at;
                }
                const parentKey = byKey.has(parentOf(phase) ?? '') ? parentOf(phase) : null;
                const kin = tasks
                    .filter(
                        (each) =>
                            (each.parentKey ?? null) === parentKey && each.key !== current.key,
                    )
                    .map((each) => each.key);
                const at = kin.indexOf(phase);
                const down = event.key === 'ArrowDown';
                next = {
                    place: {
                        parentKey,
                        after: down ? phase : (kin[at - 1] ?? null),
                        before: down ? (kin[at + 1] ?? null) : phase,
                        slot: down ? at + 1 : at,
                    },
                };
            }
            if (next === null) {
                if (event.key.length === 1 || event.key === 'ContextMenu') event.preventDefault();
                return;
            }
            event.preventDefault();
            // Never into a milestone or a locked task (one under a locked phase too), and a locked
            // one says which task locks it.
            const into =
                next.place.parentKey === null ? undefined : byKey.get(next.place.parentKey);
            const lockedBy = into === undefined ? null : locks(into.key);
            if (into !== undefined && (into.milestone === true || lockedBy !== null)) {
                if (lockedBy !== null && !event.repeat) {
                    say(
                        formatLabel(labels.treeNavRefused, {
                            label: scratch.current.carriedLabel,
                            reason: formatLabel(labels.ganttChartLockedTask, {
                                label: byKey.get(lockedBy)?.label ?? into.label,
                            }),
                        }),
                    );
                }
                return;
            }
            setCarry({
                ...current,
                place: next.place,
                opened:
                    next.open !== undefined && !event.repeat
                        ? [...current.opened, next.open]
                        : current.opened,
            });
            sayPlan(labels.treeNavMovedIn, labels.treeNavMovedTop, current.key, next.place);
            if (into !== undefined && !isPhase(into.key)) {
                say(
                    `${live.current.announcement}, ${formatLabel(labels.ganttChartBecomesPhase, {
                        label: into.label,
                    })}`,
                );
            }
            focusRow(current.key);
            return;
        }
        const key = ganttCarryKey(event, isRtl(element));
        if (key === null) return;
        event.preventDefault();
        if (current.kind === 'progress') {
            const progress = ganttProgressStep(current.progress, key);
            if (progress === current.progress) return;
            setCarry({ ...current, progress });
            say(formatLabel(labels.ganttChartDone, { percent: Math.round(progress * 100) }));
            return;
        }
        if (current.kind === 'link') {
            if (key === 'up' || key === 'down') step(key);
            else if (key === 'back' || key === 'forward') {
                setCarry({ ...current, lag: current.lag + (key === 'forward' ? 1 : -1) });
                sayLink();
            } else if (key === 'back-end' || key === 'forward-end') {
                // Shift with an arrow walks the four kinds.
                const at = LINK_KINDS.indexOf(current.linkKind);
                const by = key === 'forward-end' ? 1 : LINK_KINDS.length - 1;
                setCarry({ ...current, linkKind: LINK_KINDS[(at + by) % LINK_KINDS.length]! });
                sayLink();
            }
            return;
        }
        const task = byKey.get(current.key);
        // One reach for the step and its words. Home and End go to the drawn range, never back past
        // where the carry already is (End never moves a task earlier, Home never later).
        const reach =
            key === 'first' || key === 'last'
                ? {
                      start: Math.min(endLimits.start, current.place.start),
                      end: Math.max(endLimits.end, current.place.end),
                  }
                : limits;
        const stepped = ganttDatesStep(
            current.place,
            key as GanttCarryKey,
            current.part,
            calendar,
            reach,
            task?.milestone === true,
        );
        const same = (a: GanttPlace, b: GanttPlace) => a.start === b.start && a.end === b.end;
        // The bound a step was held at, said as the open day the task stops on: only a finite limit
        // of `bounds`, and only on a side the part moves to (the whole task or a milestone either
        // way, its start with Home, its end with End).
        const edge = stepped.clamped ?? (key === 'last' ? 'end' : key === 'first' ? 'start' : null);
        const moves = (side: 'start' | 'end') =>
            current.part === 'dates' || task?.milestone === true || current.part === side;
        const atLimit = (side: 'start' | 'end') =>
            side === 'end'
                ? Number.isFinite(limits.end) && reach.end === limits.end
                : Number.isFinite(limits.start) && reach.start === limits.start;
        const bound =
            edge === null || !moves(edge) || !atLimit(edge)
                ? null
                : formatLabel(
                      edge === 'end' ? labels.ganttChartPlanEnds : labels.ganttChartPlanStarts,
                      {
                          date: said(
                              edge === 'end'
                                  ? ganttOpenDay(reach.end, days, -1)
                                  : ganttOpenDay(reach.start, days),
                          ),
                      },
                  );
        if (same(stepped.place, current.place)) {
            // At the far end a step says the bound it is held at. Home and End with no bound there
            // (the drawn range's end, a carry already past it, or a side the part does not move to)
            // say where the carry is.
            if (bound !== null) say(bound);
            else if (key === 'first' || key === 'last') {
                say(placeWords(current.key, current.place, current.moved?.pushed.length ?? 0));
            }
            return;
        }
        const next = moveOf(current.key, stepped.place, current.part);
        const refusal = refusalWords(next);
        if (refusal !== null) {
            // The step is not taken: the carry stays where it could be drawn.
            say(refusal);
            return;
        }
        const holds = formatLabel(labels.ganttChartLinkHolds, { date: said(next.place.start) });
        if (same(next.place, current.place)) {
            if (next.clamped === 'link') say(holds);
            return;
        }
        setCarry({ ...current, place: next.place, moved: next });
        const words = placeWords(current.key, next.place, next.pushed.length);
        const told = next.clamped === 'link' ? `${words}, ${holds}` : words;
        // A step the bound cut short (a week that only partly fits) says the bound too.
        say(stepped.clamped !== undefined && bound !== null ? `${told}, ${bound}` : told);
        afterRender(() => latest.current.showBar(current.key));
    }

    // ---- the keyboard at rest --------------------------------------------------------------------

    function typeAhead(event: KeyboardEvent<HTMLDivElement>, at: string): void {
        event.preventDefault();
        const kept = scratch.current;
        kept.prefix += event.key;
        clearTimeout(kept.prefixTimer);
        kept.prefixTimer = setTimeout(() => (kept.prefix = ''), TREE_NAV_TYPEAHEAD_MS);
        const found = treeNavTypeAhead(
            taskRows.map((row) => row.task!.label),
            taskRows.findIndex((row) => row.key === at),
            kept.prefix,
        );
        if (found >= 0) focusRow(taskRows[found]!.key);
    }

    function apply(move: TreeNavMove, held: boolean): void {
        if (move.kind === 'focus') {
            focusRow(move.key);
            return;
        }
        if (held) return;
        if (move.kind === 'open') setOpen(move.key, true);
        else if (move.kind === 'close') setOpen(move.key, false);
        else setOpenModel([...openKeys, ...move.keys.filter((key) => !openKeys.includes(key))]);
    }

    function select(key: string): void {
        const task = byKey.get(key);
        if (task === undefined || isOff(task)) return;
        setSelected(key);
    }

    /**
     * Steps the scale. Given a pointer's `clientX` (Ctrl with the wheel, a pinch), the day under it
     * stays under it (G-3); else the focused task's start keeps its place on screen.
     */
    function zoom(by: 1 | -1, clientX?: number): void {
        const next = ganttZoom(scale, by);
        if (next === scale) return;
        const box = scroller.current;
        if (clientX !== undefined && box !== null) {
            const rect = box.getBoundingClientRect();
            const rtl = isRtl(box);
            const offset = rtl ? rect.right - clientX : clientX - rect.left;
            const day = range.start + (Math.abs(box.scrollLeft) + offset - columnPx) / dayWidth;
            setScale(next);
            afterRender(() => {
                const along = latest.current.columnPx + latest.current.x(day) - offset;
                box.scrollLeft = (rtl ? -1 : 1) * Math.max(0, along);
            });
            return;
        }
        const focused = live.current.carry?.key ?? live.current.lastFocused ?? selected;
        const place = focused === null ? undefined : places.get(focused);
        const anchor = place?.start ?? null;
        const before =
            anchor === null || box === null ? null : x(anchor) - Math.abs(box.scrollLeft);
        setScale(next);
        if (anchor !== null && before !== null) {
            afterRender(() => {
                if (box !== null)
                    box.scrollLeft =
                        (isRtl(box) ? -1 : 1) * Math.max(0, latest.current.x(anchor) - before);
            });
        }
    }

    function handleKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        onKeyDown?.(event);
        const element = event.target instanceof HTMLElement ? event.target : null;
        if (element === null || element.dataset.slot !== 'gantt-chart-name') return;
        const key = element.dataset.task!;
        const task = byKey.get(key);
        if (task === undefined) return;
        if (live.current.carry !== null) {
            carryKeyDown(event, element);
            return;
        }
        const modified = event.altKey || event.ctrlKey || event.metaKey;
        if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
            event.preventDefault();
            if (event.repeat) return;
            holdKeyContextmenu(element.ownerDocument);
            // The row may have been scrolled out of sight since it took the focus.
            element.scrollIntoView?.({ block: 'nearest' });
            openMenu(key, startOf(element));
            return;
        }
        if (modified) return;
        const prefix = scratch.current.prefix;
        if (event.key === 'Enter') {
            event.preventDefault();
            if (!event.repeat && !isOff(task)) onTaskOpen?.(task);
            return;
        }
        if (event.key === ' ' && prefix === '') {
            event.preventDefault();
            if (event.repeat) return;
            select(key);
            if (editable) liftDates(key, 'dates');
            return;
        }
        if ((event.key === '+' || event.key === '=' || event.key === '-') && prefix === '') {
            event.preventDefault();
            zoom(event.key === '-' ? 1 : -1);
            return;
        }
        const move = treeNavKey(event.key, visible, key, isRtl(element) ? 'rtl' : 'ltr');
        if (move !== null) {
            event.preventDefault();
            apply(move, event.repeat);
            return;
        }
        if (
            ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', '*'].includes(
                event.key,
            )
        ) {
            event.preventDefault();
            return;
        }
        if (event.key.length === 1) typeAhead(event, key);
    }

    function handleFocus(event: FocusEvent<HTMLDivElement>): void {
        onFocus?.(event);
        const element = event.target instanceof HTMLElement ? event.target : null;
        if (element?.dataset.slot === 'gantt-chart-name') {
            const key = element.dataset.task ?? null;
            write((now) => ({ ...now, lastFocused: key }));
            if (key !== null) showBar(key);
        }
    }

    /** The focus leaving the carried row, by anything but Tab, puts it back. */
    function handleBlur(event: FocusEvent<HTMLDivElement>): void {
        onBlur?.(event);
        const current = live.current.carry;
        // A portalled menu's focus moves reach this handler through React's tree, not the DOM's.
        if (current === null || !(rootEl.current?.contains(event.target) ?? false)) return;
        const kept = scratch.current;
        clearTimeout(kept.focusCheck);
        // A focus that lands on nothing yet may be on its way back: the menu library returns it
        // to the row a task after it closes, so a check that finds the page's body looks again.
        const check = (again: boolean) => {
            kept.focusCheck = undefined;
            if (live.current.carry !== current) return;
            const now = document.activeElement;
            if (now === rowElement(current.key)) return;
            if (again && (now === null || now === document.body)) {
                kept.focusCheck = setTimeout(() => check(false), 0);
                return;
            }
            latest.current.cancelCarry(false);
        };
        kept.focusCheck = setTimeout(() => check(true), 0);
    }

    function handleContextMenu(event: MouseEvent<HTMLDivElement>): void {
        onContextMenu?.(event);
        const element =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>('[data-slot="gantt-chart-name"]')
                : null;
        if (element === null) return;
        if (live.current.carry !== null) {
            event.preventDefault();
            return;
        }
        if (keepsBrowserMenu(event.nativeEvent, element)) return;
        event.preventDefault();
        openMenu(
            element.dataset.task!,
            rowMenuPoint(event.nativeEvent, element) ?? startOf(element),
        );
    }

    // ---- the row's menu ---------------------------------------------------------------------------

    function startOf(element: HTMLElement): { x: number; y: number } {
        const box = element.getBoundingClientRect();
        return { x: isRtl(element) ? box.right : box.left, y: box.bottom };
    }
    function actionsOf(key: string | undefined): RowMenuAction[] {
        const task = key === undefined ? undefined : byKey.get(key);
        if (task === undefined) return [];
        const out = chartActionsOf(task);
        for (const extra of menuRows?.(task) ?? []) {
            out.push({
                label: extra.label,
                testid: extra.testid,
                disabled: extra.disabled,
                handler: extra.handler,
            });
        }
        return out;
    }
    /** The chart's own rows of a task's menu. */
    function chartActionsOf(task: T): RowMenuAction[] {
        const out: RowMenuAction[] = [];
        if (!isOff(task)) {
            out.push({
                label: labels.ganttChartOpen,
                testid: 'gantt-chart-open',
                handler: () => onTaskOpen?.(task),
            });
        }
        if (!editable) return out;
        const locked = !canEdit(task);
        const lockedBy = locks(task.key);
        const reason =
            lockedBy !== null && byKey.get(lockedBy)?.readonly === true
                ? labels.ganttChartLocked
                : undefined;
        const row = (
            name: string,
            testid: string,
            handler: () => void,
            off = false,
        ): RowMenuAction => ({
            label: name,
            testid,
            disabled: locked || off,
            hint: locked ? reason : undefined,
            handler,
        });
        const planned = homePlaces.has(task.key);
        const lift = (work: () => boolean) => () => {
            if (work()) focusRow(task.key);
        };
        if (task.milestone === true) {
            out.push(
                row(
                    labels.ganttChartMoveDate,
                    'gantt-chart-dates',
                    lift(() => liftDates(task.key, 'dates')),
                    !planned,
                ),
            );
        } else if (isPhase(task.key)) {
            out.push(
                row(
                    labels.ganttChartChangeDates,
                    'gantt-chart-dates',
                    lift(() => liftDates(task.key, 'dates')),
                    !planned,
                ),
            );
        } else {
            out.push(
                row(
                    labels.ganttChartChangeDates,
                    'gantt-chart-dates',
                    lift(() => liftDates(task.key, 'dates')),
                    !planned,
                ),
                row(
                    labels.ganttChartChangeStart,
                    'gantt-chart-start',
                    lift(() => liftDates(task.key, 'start')),
                    !planned,
                ),
                row(
                    labels.ganttChartChangeEnd,
                    'gantt-chart-end',
                    lift(() => liftDates(task.key, 'end')),
                    !planned,
                ),
                row(
                    labels.ganttChartChangeProgress,
                    'gantt-chart-progress',
                    lift(() => liftProgress(task.key)),
                    !planned,
                ),
            );
        }
        if (onMove !== undefined) {
            out.push(
                row(
                    labels.ganttChartMoveInPlan,
                    'gantt-chart-plan',
                    lift(() => liftPlan(task.key)),
                ),
            );
        }
        if (!isPhase(task.key) && onLink !== undefined) {
            out.push(
                row(
                    labels.ganttChartLinkTo,
                    'gantt-chart-link',
                    lift(() => liftLink(task.key)),
                    !planned,
                ),
                row(labels.ganttChartDependencies, 'gantt-chart-dependencies', () =>
                    openDependencies(task.key),
                ),
            );
        }
        if (onAdd !== undefined && !isPhase(task.key)) {
            out.push(
                row(labels.ganttChartAddBelow, 'gantt-chart-add-below', () =>
                    startAdding(task.parentKey ?? null, task.key),
                ),
            );
        }
        return out;
    }
    function openMenu(key: string, at: { x: number; y: number }): void {
        const actions = actionsOf(key);
        if (actions.length === 0) return;
        write((now) => ({
            ...now,
            menuKey: key,
            menuPoint: at,
            menuOpen: true,
            menuActions: actions,
        }));
    }
    function returnFocus(): HTMLElement | null {
        // A row that opened the add field hands the focus to the field, never back to its row.
        if (live.current.adding !== null) return fieldElement();
        const key = live.current.menuKey;
        const element = key === undefined ? null : rowElement(key);
        return element?.isConnected === true ? element : null;
    }

    // ---- adding a task ---------------------------------------------------------------------------

    function fieldElement(): HTMLInputElement | null {
        return (
            rootEl.current?.querySelector<HTMLInputElement>(
                '[data-slot="gantt-chart-field"] input',
            ) ?? null
        );
    }
    function startAdding(parentKey: string | null, afterKey: string | null): void {
        write((now) => ({
            ...now,
            adding: { parentKey, index: 0, after: afterKey ?? `${parentKey}:end`, value: '' },
        }));
        // From the row menu, the menu hands its focus to the field as it closes (`returnFocus`).
        if (!live.current.menuOpen) afterRender(() => fieldElement()?.focus());
    }
    const siblingsOf = (parentKey: string | null): T[] =>
        tasks.filter((task) => (task.parentKey ?? null) === parentKey && byKey.has(task.key));
    /** Where a task typed now lands: after which task, and its first open day. */
    function addingPlace(current: Adding) {
        const siblings = siblingsOf(current.parentKey);
        const afterKey = current.after?.endsWith(':end')
            ? siblings[siblings.length - 1]?.key
            : (current.after ?? undefined);
        const before = afterKey === undefined ? undefined : homePlaces.get(afterKey);
        const start = ganttOpenDay((before?.end ?? todayDay ?? range.start) + 1, days);
        return { siblings, afterKey, start };
    }
    function commitAdding(by: GanttBy, keepFocus: boolean): void {
        const current = live.current.adding;
        if (current === null) return;
        const name = current.value.trim();
        write((now) => ({ ...now, adding: null }));
        if (name === '') return;
        const { siblings, afterKey, start } = addingPlace(current);
        const index =
            afterKey === undefined
                ? siblings.length
                : siblings.findIndex((task) => task.key === afterKey) + 1;
        ask(
            onAdd,
            {
                parentKey: current.parentKey,
                index,
                label: name,
                start: ganttDate(start),
                end: ganttDate(start),
                by,
            },
            name,
            name,
            null,
        );
        if (keepFocus && afterKey !== undefined) focusRow(afterKey);
    }
    function onFieldKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        if (event.key === 'Enter') {
            event.preventDefault();
            commitAdding('key', true);
        } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            const afterKey = live.current.adding?.after;
            write((now) => ({ ...now, adding: null }));
            if (afterKey !== undefined && afterKey !== null && !afterKey.endsWith(':end'))
                focusRow(afterKey);
        } else if (event.key === 'Tab') {
            commitAdding('key', false);
        }
    }
    function onFieldBlur(): void {
        const current = live.current.adding;
        if (current !== null && current.value.trim() === '')
            write((now) => ({ ...now, adding: null }));
    }
    const pendingAt = view.adding === null ? null : addingPlace(view.adding).start;

    // ---- the pointer -----------------------------------------------------------------------------

    const timeOf = (element: Element | null): HTMLElement | null =>
        element?.closest<HTMLElement>('[data-slot="gantt-chart-lane"]') ?? null;
    function dayAt(element: HTMLElement, clientX: number): number {
        const rect = element.getBoundingClientRect();
        const along = isRtl(element) ? rect.right - clientX : clientX - rect.left;
        // The week start and the calendar are read from the latest draw: a pointer reads them at
        // event time, and naming them here would keep the compiler off the whole component.
        const { weekStartDay: first, calendar: open } = latest.current;
        return ganttDayAt(along, range.start, scale, first, open);
    }
    /** The one container a drag lands in: the chart's rows, so that a release always has a target. */
    function dragContainers() {
        return body.current === null ? [] : [{ id: 'gantt', element: body.current, items: [] }];
    }
    const setDragged = (next: Dragged | null) => write((now) => ({ ...now, dragged: next }));

    function onDragChange(state: DragState): void {
        const press = scratch.current.pressed;
        if (state.phase !== 'dragging' || press === null || state.point === null) return;
        if (press.kind === 'link') {
            linkDragMove(state.point);
            return;
        }
        const lane = rowElement(press.key)?.parentElement?.querySelector<HTMLElement>(
            '[data-slot="gantt-chart-lane"]',
        );
        if (lane === null || lane === undefined) return;
        if (press.kind === 'progress') {
            const rect = lane.getBoundingClientRect();
            const along = isRtl(lane) ? rect.right - state.point.x : state.point.x - rect.left;
            const share =
                (along - x(press.home.start)) /
                Math.max(1, x(press.home.end + 1) - x(press.home.start));
            setDragged({ key: press.key, place: press.home, progress: ganttProgressAt(share) });
            return;
        }
        const day = dayAt(lane, state.point.x);
        const delta = day - press.day;
        const task = byKey.get(press.key);
        // The bounds' first and last open days: a bar never lands on a closed bound.
        const lo = Number.isFinite(limits.start) ? ganttOpenDay(limits.start, days) : -Infinity;
        const hi = Number.isFinite(limits.end) ? ganttOpenDay(limits.end, days, -1) : Infinity;
        let place: GanttPlace;
        if (press.kind === 'move') {
            // Every kind of bar lands on an open day, inside the limits.
            const start = Math.max(lo, ganttOpenDay(press.home.start + delta, days));
            place =
                task?.milestone === true
                    ? { start, end: start }
                    : isPhase(press.key)
                      ? { start, end: start + (press.home.end - press.home.start) }
                      : ganttMoveTo(press.home, start, days);
        } else if (press.kind === 'start') {
            place = {
                start: Math.min(
                    Math.max(lo, ganttOpenDay(press.home.start + delta, days)),
                    press.home.end,
                ),
                end: press.home.end,
            };
        } else {
            place = {
                start: press.home.start,
                end: Math.max(
                    Math.min(hi, ganttOpenDay(press.home.end + delta, days, -1)),
                    press.home.start,
                ),
            };
        }
        if (place.end > hi) return;
        const part = press.kind === 'move' ? 'dates' : press.kind;
        const asked = `${part} ${place.start} ${place.end}`;
        if (press.asked === asked) return;
        press.asked = asked;
        const next = moveOf(press.key, place, part);
        // A place that cannot be drawn keeps the last one that could.
        if (next.refused !== undefined) return;
        setDragged({ key: press.key, place: next.place, moved: next });
    }
    function onDragDrop(): void {
        const press = scratch.current.pressed;
        scratch.current.pressed = null;
        if (press?.kind === 'link') {
            linkDragDrop();
            return;
        }
        const current = live.current.dragged;
        setDragged(null);
        if (current === null || press === null) return;
        const task = byKey.get(current.key);
        if (task === undefined) return;
        if (press.kind === 'progress') {
            const home = ganttClampProgress(task.progress);
            if (current.progress === undefined || current.progress === home) return;
            ask(
                onChange,
                {
                    key: task.key,
                    part: 'progress',
                    start: ganttDate(press.home.start),
                    end: ganttDate(press.home.end),
                    progress: current.progress,
                    by: 'pointer',
                    from: {
                        start: ganttDate(press.home.start),
                        end: ganttDate(press.home.end),
                        progress: home,
                    },
                    pushed: [],
                },
                task.label,
                formatLabel(labels.ganttChartDone, { percent: Math.round(current.progress * 100) }),
                { key: task.key, places: new Map(), progress: current.progress },
            );
            return;
        }
        if (current.place.start === press.home.start && current.place.end === press.home.end)
            return;
        if (current.moved === undefined) return;
        const change = ganttDatesChange(
            tasks,
            task.key,
            press.kind === 'move' ? 'dates' : press.kind,
            current.moved,
            'pointer',
        );
        const words = placeWords(task.key, current.place, current.moved.pushed.length);
        ask(onChange, change, task.label, words, {
            key: task.key,
            places: new Map(current.moved.places),
        });
    }
    function onDragCancel(): void {
        scratch.current.pressed = null;
        write((now) => ({ ...now, dragged: null, linkDrag: null }));
    }

    const drag = usePointerDrag(body, {
        containers: () => latest.current.dragContainers(),
        axis: 'x',
        reach: Number.MAX_SAFE_INTEGER,
        cursor: 'grabbing',
        onChange: (state) => latest.current.onDragChange(state),
        onDrop: () => latest.current.onDragDrop(),
        onCancel: () => latest.current.onDragCancel(),
    });

    function onBarPointerDown(event: ReactPointerEvent<HTMLElement>, task: T): void {
        if (!canEdit(task) || answerBusy() || live.current.carry !== null) return;
        const home = homePlaces.get(task.key);
        const lane = timeOf(event.currentTarget);
        if (home === undefined || lane === null) return;
        const target = event.target instanceof Element ? event.target : null;
        const edge = target?.closest<HTMLElement>('[data-slot="gantt-chart-grip"]')?.dataset.edge;
        const knob = target !== null && target.closest('[data-slot="gantt-chart-knob"]') !== null;
        const dot = target?.closest<HTMLElement>('[data-slot="gantt-chart-link-dot"]');
        if (dot !== null && dot !== undefined) {
            if (onLink === undefined || isPhase(task.key)) return;
            write((now) => ({
                ...now,
                linkDrag: {
                    from: task.key,
                    fromEnd: dot.dataset.edge === 'start' ? 'start' : 'end',
                    target: null,
                    toEnd: 'start',
                    refused: false,
                },
            }));
            scratch.current.pressed = { key: task.key, kind: 'link', day: 0, home, width: 0 };
            drag.press(event, task.key, { origin: originOf(event.currentTarget) });
            return;
        }
        const kind = knob
            ? 'progress'
            : edge === 'start'
              ? 'start'
              : edge === 'end'
                ? 'end'
                : 'move';
        if (kind === 'progress' && (task.milestone === true || isPhase(task.key))) return;
        scratch.current.pressed = {
            key: task.key,
            kind,
            day: dayAt(lane, event.clientX),
            home,
            width: x(home.end + 1) - x(home.start),
        };
        drag.press(event, task.key, { origin: originOf(event.currentTarget) });
    }
    function onBarClick(task: T): void {
        select(task.key);
        focusRow(task.key);
    }

    // ---- drawing a link and moving in the plan by pointer ----------------------------------------

    /** The drawn row under a viewport point, by the rows' height. */
    function rowAtPoint(y: number): DrawnRow<T> | null {
        const box = body.current?.getBoundingClientRect();
        if (box === undefined) return null;
        const index = Math.floor((y - box.top) / Math.max(1, live.current.rowHeight));
        return rows[index] ?? null;
    }
    /** Whether `to` may come after `from`: a planned task, not a phase, not locked, not linked yet. */
    function linkable(from: string, to: string): boolean {
        if (from === to) return false;
        const task = byKey.get(to);
        if (task === undefined || !canEdit(task) || isPhase(to) || !homePlaces.has(to)) {
            return false;
        }
        return !ganttLinks(task).some((link) => link.key === from);
    }
    function linkDragMove(point: { x: number; y: number }): void {
        const current = live.current.linkDrag;
        if (current === null) return;
        const row = rowAtPoint(point.y);
        const key = row?.kind === 'task' ? row.key : null;
        if (key === null || !linkable(current.from, key)) {
            write((now) => ({ ...now, linkDrag: { ...current, target: null, refused: false } }));
            return;
        }
        const bar = rowElement(key)
            ?.parentElement?.querySelector<HTMLElement>(
                '[data-slot="gantt-chart-bar"], [data-slot="gantt-chart-milestone"]',
            )
            ?.getBoundingClientRect();
        const middle = bar === undefined ? point.x : bar.left + bar.width / 2;
        const rtl = isRtl(body.current);
        const before = rtl ? point.x > middle : point.x < middle;
        const refused = ganttLoop(tasks, current.from, key) !== null;
        write((now) => ({
            ...now,
            linkDrag: { ...current, target: key, toEnd: before ? 'start' : 'end', refused },
        }));
    }
    function linkDragDrop(): void {
        const current = live.current.linkDrag;
        write((now) => ({ ...now, linkDrag: null }));
        if (current === null || current.target === null) return;
        if (current.refused) {
            say(labels.ganttChartLoop);
            return;
        }
        const kind = ganttLinkKind(current.fromEnd, current.toEnd);
        const from = byKey.get(current.from)?.label ?? '';
        const check = linkCheck(current.from, current.target, kind, 0);
        if (check.refused !== undefined) {
            sayAlert(refusalWords(check) ?? '');
            return;
        }
        ask(
            onLink,
            {
                action: 'add',
                from: current.from,
                to: current.target,
                kind,
                lag: 0,
                by: 'pointer',
                pushed: check.pushed,
            },
            byKey.get(current.target)?.label ?? '',
            ganttLinkWords({ key: current.from, kind, lag: 0 }, from, labels),
            null,
        );
    }

    function planDragMove(point: { y: number }): void {
        const current = live.current.planDrag;
        if (current === null) return;
        const row = rowAtPoint(point.y);
        const box = body.current?.getBoundingClientRect();
        if (row === null || row.kind !== 'task' || box === undefined) {
            write((now) => ({ ...now, planDrag: { ...current, over: null } }));
            return;
        }
        const height = live.current.rowHeight;
        const index = rows.indexOf(row);
        const share = (point.y - box.top - index * height) / Math.max(1, height);
        const task = row.task!;
        const branch = ganttDescendants(tasks, current.key);
        if (row.key === current.key || branch.has(row.key)) {
            write((now) => ({ ...now, planDrag: { ...current, over: null } }));
            return;
        }
        // Into any task but a milestone or a locked one (under a locked phase too); else before or
        // after it.
        const into = task.milestone !== true && locks(row.key) === null;
        const at = share < 0.3 ? 'before' : share > 0.7 || !into ? 'after' : 'into';
        write((now) => ({
            ...now,
            planDrag: { key: current.key, over: row.key, at: share < 0.5 && !into ? 'before' : at },
        }));
    }
    function planDragDrop(): void {
        const current = live.current.planDrag;
        write((now) => ({ ...now, planDrag: null }));
        if (current === null || current.over === null) return;
        const task = byKey.get(current.key);
        const over = byKey.get(current.over);
        if (task === undefined || over === undefined) return;
        const siblings = (parent: string | null) =>
            tasks.filter((each) => (each.parentKey ?? null) === parent && each.key !== current.key);
        let parentKey: string | null;
        let index: number;
        if (current.at === 'into') {
            parentKey = over.key;
            index = siblings(over.key).length;
        } else {
            parentKey = byKey.has(over.parentKey ?? '') ? over.parentKey! : null;
            const list = siblings(parentKey);
            index =
                list.findIndex((each) => each.key === over.key) + (current.at === 'after' ? 1 : 0);
        }
        const from = treeCarryResolve(tasks, current.key, treeCarryHome(tasks, current.key));
        if (parentKey === from.parentKey && index === from.index) return;
        // Never into a locked task, or one under a locked phase, as the keyboard refuses it.
        const into = parentKey === null ? undefined : byKey.get(parentKey);
        const lockedBy = into === undefined ? null : locks(into.key);
        if (into !== undefined && lockedBy !== null) {
            sayAlert(
                formatLabel(labels.treeNavRefused, {
                    label: task.label,
                    reason: formatLabel(labels.ganttChartLockedTask, {
                        label: byKey.get(lockedBy)?.label ?? into.label,
                    }),
                }),
            );
            return;
        }
        const words = [
            formatLabel(labels.treeNavDroppedTop, {
                label: task.label,
                folder: '',
                position: index + 1,
                count: siblings(parentKey).length + 1,
            }),
        ];
        if (current.at === 'into' && !isPhase(over.key)) {
            words.push(formatLabel(labels.ganttChartBecomesPhase, { label: over.label }));
        }
        ask(
            onMove,
            { key: current.key, parentKey, index, by: 'pointer', from },
            task.label,
            words.join(', '),
            null,
        );
    }

    const planDragger = usePointerDrag(body, {
        containers: () => latest.current.dragContainers(),
        axis: 'y',
        reach: Number.MAX_SAFE_INTEGER,
        cursor: 'grabbing',
        onChange: (state) => {
            if (state.phase === 'dragging' && state.point !== null)
                latest.current.planDragMove(state.point);
        },
        onDrop: () => latest.current.planDragDrop(),
        onCancel: () => latest.current.write((now) => ({ ...now, planDrag: null })),
    });
    function onHandlePointerDown(event: ReactPointerEvent<HTMLElement>, task: T): void {
        if (!canEdit(task) || answerBusy() || live.current.carry !== null || onMove === undefined) {
            return;
        }
        write((now) => ({ ...now, planDrag: { key: task.key, over: null, at: 'after' } }));
        planDragger.press(event, task.key, { origin: originOf(event.currentTarget) });
    }

    // ---- the dependencies panel and a pressed connector ------------------------------------------

    function openDependencies(key: string): void {
        const element = rowElement(key);
        const point = element === null ? live.current.depsPoint : startOf(element);
        write((now) => ({ ...now, depsKey: key, depsPoint: point }));
        // After the menu has closed and handed its focus back.
        afterRender(() => latest.current.write((now) => ({ ...now, depsOpen: true })));
    }
    function setDepsOpen(open: boolean): void {
        write((now) => ({ ...now, depsOpen: open }));
        const key = live.current.depsKey;
        if (!open && key !== null) focusRow(key);
    }
    const depsTask = view.depsKey === null ? undefined : byKey.get(view.depsKey);
    /** The panel's name, which its trigger carries: the shell names a panel by its trigger. */
    const depsTitle =
        depsTask === undefined
            ? ''
            : formatLabel(labels.ganttChartDependenciesOf, { label: depsTask.label });
    const depsLinks =
        depsTask === undefined
            ? []
            : ganttLinks(depsTask)
                  .filter((link) => byKey.has(link.key))
                  .map((link) => ({
                      link,
                      words: ganttLinkWords(link, byKey.get(link.key)!.label, labels),
                  }));
    const kindOptions: { value: GanttLinkKind; label: string }[] = [
        { value: 'FS', label: labels.ganttChartKindFS },
        { value: 'SS', label: labels.ganttChartKindSS },
        { value: 'FF', label: labels.ganttChartKindFF },
        { value: 'SF', label: labels.ganttChartKindSF },
    ];
    /** Changes a link's kind or lag, from the panel. */
    function changeLink(
        to: string,
        link: GanttResolvedLink,
        next: { kind?: GanttLinkKind; lag?: number },
    ): void {
        const kind = next.kind ?? link.kind;
        const lag = next.lag ?? link.lag;
        if (kind === link.kind && lag === link.lag) return;
        if (!Number.isFinite(lag)) return;
        const from = byKey.get(link.key)?.label ?? '';
        const check = linkCheck(link.key, to, kind, lag);
        if (check.refused !== undefined) {
            sayAlert(refusalWords(check) ?? '');
            return;
        }
        ask(
            onLink,
            {
                action: 'change',
                from: link.key,
                to,
                kind,
                lag,
                by: 'pointer',
                was: { kind: link.kind, lag: link.lag },
                pushed: check.pushed,
            },
            byKey.get(to)?.label ?? '',
            ganttLinkWords({ key: link.key, kind, lag }, from, labels),
            null,
        );
    }
    /** Takes a link out, from the panel or a pressed connector. */
    function removeLink(from: string, to: string): void {
        const task = byKey.get(to);
        const link =
            task === undefined ? undefined : ganttLinks(task).find((each) => each.key === from);
        if (task === undefined || link === undefined) return;
        ask(
            onLink,
            {
                action: 'remove',
                from,
                to,
                kind: link.kind,
                lag: link.lag,
                by: 'pointer',
                was: { kind: link.kind, lag: link.lag },
            },
            task.label,
            formatLabel(labels.ganttChartLinkRemoved, { label: byKey.get(from)?.label ?? '' }),
            null,
        );
    }

    function onConnectorClick(event: MouseEvent<SVGPathElement>, key: string): void {
        const [from, to] = key.split('>') as [string, string];
        const task = byKey.get(to);
        if (task === undefined || !canEdit(task) || onLink === undefined) return;
        write((now) => ({
            ...now,
            pressedLink: { from, to },
            linkMenuPoint: { x: event.clientX, y: event.clientY },
            linkMenuOpen: true,
        }));
    }
    function setLinkMenuOpen(open: boolean): void {
        write((now) => ({
            ...now,
            linkMenuOpen: open,
            pressedLink: open ? now.pressedLink : null,
        }));
    }
    const pressedLink = view.pressedLink;
    const linkMenuActions: RowMenuAction[] =
        pressedLink === null
            ? []
            : [
                  {
                      label: labels.ganttChartRemoveLink,
                      testid: 'gantt-chart-remove-link',
                      handler: () => removeLink(pressedLink.from, pressedLink.to),
                  },
              ];

    // ---- pinching ---------------------------------------------------------------------------------

    /** Two fingers on the time step the scale: apart zooms in, together zooms out (G-3). */
    const spread = () => {
        const [a, b] = [...scratch.current.touches.values()];
        return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
    };
    function onScrollPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
        if (event.pointerType !== 'touch') return;
        const kept = scratch.current;
        kept.touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (kept.touches.size === 2) kept.pinchFrom = spread();
    }
    function onScrollPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
        const kept = scratch.current;
        if (!kept.touches.has(event.pointerId)) return;
        kept.touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (kept.touches.size !== 2 || kept.pinchFrom <= 0) return;
        const ratio = spread() / kept.pinchFrom;
        if (ratio > 1.3 || ratio < 0.77) {
            const [a, b] = [...kept.touches.values()];
            zoom(
                ratio > 1 ? -1 : 1,
                a === undefined || b === undefined ? undefined : (a.x + b.x) / 2,
            );
            kept.pinchFrom = spread();
        }
    }
    function onScrollPointerUp(event: ReactPointerEvent<HTMLDivElement>): void {
        const kept = scratch.current;
        kept.touches.delete(event.pointerId);
        if (kept.touches.size < 2) kept.pinchFrom = 0;
    }

    // ---- the separator ---------------------------------------------------------------------------

    const maxColumn = Math.max(GANTT_CHART_COLUMN_MIN, Math.floor((view.boxWidth || 640) / 2));
    const columnPx = Math.max(
        GANTT_CHART_COLUMN_MIN + columns.length * GANTT_CHART_COLUMN_SIZE,
        Math.min(maxColumn, columnWidth),
    );
    function onSeparatorKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const rtl = isRtl(event.currentTarget);
        let next: number | null = null;
        if (event.key === 'ArrowLeft')
            next = columnPx + (rtl ? 1 : -1) * GANTT_CHART_SEPARATOR_STEP;
        else if (event.key === 'ArrowRight')
            next = columnPx + (rtl ? -1 : 1) * GANTT_CHART_SEPARATOR_STEP;
        else if (event.key === 'Home') next = GANTT_CHART_COLUMN_MIN;
        else if (event.key === 'End') next = maxColumn;
        if (next === null) return;
        event.preventDefault();
        const clamped = Math.max(GANTT_CHART_COLUMN_MIN, Math.min(maxColumn, next));
        if (clamped !== columnWidth) setColumnWidth(clamped);
    }
    function onSeparatorPointerDown(event: ReactPointerEvent<HTMLDivElement>): void {
        if (event.button !== 0) return;
        const element = event.currentTarget;
        scratch.current.separatorStart = {
            x: event.clientX,
            width: columnPx,
            rtl: isRtl(element),
        };
        write((now) => ({ ...now, separatorDragging: true }));
        element.setPointerCapture?.(event.pointerId);
    }
    function onSeparatorPointerMove(event: ReactPointerEvent<HTMLDivElement>): void {
        const start = scratch.current.separatorStart;
        if (start === null) return;
        const delta = (event.clientX - start.x) * (start.rtl ? -1 : 1);
        setColumnWidth(
            Math.max(GANTT_CHART_COLUMN_MIN, Math.min(maxColumn, Math.round(start.width + delta))),
        );
    }
    function onSeparatorPointerUp(): void {
        scratch.current.separatorStart = null;
        write((now) => ({ ...now, separatorDragging: false }));
    }

    // ---- the head --------------------------------------------------------------------------------

    const scaleOptions: { value: GanttScale; label: string }[] = [
        { value: 'day', label: labels.ganttChartScaleDay },
        { value: 'week', label: labels.ganttChartScaleWeek },
        { value: 'month', label: labels.ganttChartScaleMonth },
        { value: 'quarter', label: labels.ganttChartScaleQuarter },
    ];
    function goToday(): void {
        const box = scroller.current;
        if (todayDay === null || box === null) return;
        box.scrollLeft = (isRtl(box) ? -1 : 1) * Math.max(0, x(todayDay) - 3 * dayWidth);
    }
    const columnTitle = (column: GanttColumn) =>
        ({
            start: labels.ganttChartStart,
            end: labels.ganttChartEnd,
            duration: labels.ganttChartDuration,
            progress: labels.ganttChartProgress,
            assignee: labels.ganttChartAssignee,
        })[column];
    const columnDefs = ALL_COLUMNS.map((key) => ({ key, label: columnTitle(key) }));

    const marks = useMemo(() => {
        const upper: { key: string; at: number; text: string }[] = [];
        const lower: { key: string; at: number; text: string }[] = [];
        const rules: number[] = [];
        const { start, end } = range;
        const at = (day: number) => (day - start) * dayWidth;
        for (let day = start; day <= end; day += 1) {
            const date = new Date(day * 86_400_000);
            const first = date.getUTCDate() === 1;
            const month = date.getUTCMonth();
            if (scale === 'day') {
                if (first || day === start)
                    upper.push({ key: `u${day}`, at: at(day), text: formats.month.format(date) });
                lower.push({ key: `l${day}`, at: at(day), text: String(date.getUTCDate()) });
            } else if (scale === 'week') {
                if (first || day === start)
                    upper.push({ key: `u${day}`, at: at(day), text: formats.month.format(date) });
                if (ganttWeekday(day) === weekStartDay) {
                    lower.push({
                        key: `l${day}`,
                        at: at(day),
                        text: formatLabel(labels.ganttChartWeek, { week: weekNumber(day) }),
                    });
                    rules.push(at(day));
                }
            } else if (scale === 'month') {
                if ((first && month === 0) || day === start) {
                    upper.push({
                        key: `u${day}`,
                        at: at(day),
                        text: String(date.getUTCFullYear()),
                    });
                }
                if (first || day === start) {
                    lower.push({
                        key: `l${day}`,
                        at: at(day),
                        text: formats.monthShort.format(date),
                    });
                    if (first) rules.push(at(day));
                }
            } else {
                if ((first && month % 3 === 0) || day === start) {
                    upper.push({
                        key: `u${day}`,
                        at: at(day),
                        text: formatLabel(labels.ganttChartQuarter, {
                            quarter: Math.floor(month / 3) + 1,
                            year: date.getUTCFullYear(),
                        }),
                    });
                }
                if (first) {
                    lower.push({
                        key: `l${day}`,
                        at: at(day),
                        text: formats.monthShort.format(date),
                    });
                    rules.push(at(day));
                }
            }
        }
        return { upper, lower, rules };
    }, [range, dayWidth, scale, formats, weekStartDay, labels]);

    /** The weekends (day scale) and closed days (day and week scales) as runs of px. */
    const shade = useMemo(() => {
        const weekends: { at: number; width: number }[] = [];
        const closures: { at: number; width: number }[] = [];
        if (dayWidth < GANTT_CHART_HATCH_MIN) return { weekends, closures };
        for (let day = range.start; day <= range.end; day += 1) {
            const at = (day - range.start) * dayWidth;
            if (days.closed(day)) closures.push({ at, width: dayWidth });
            else if (scale === 'day' && !days.open(day)) weekends.push({ at, width: dayWidth });
        }
        return { weekends, closures };
    }, [range, dayWidth, days, scale]);

    // ---- the bars and the connectors -------------------------------------------------------------

    function barBox(key: string): { start: number; width: number } | null {
        const place = places.get(key);
        if (place === undefined) return null;
        const start = x(place.start);
        return { start, width: Math.max(GANTT_CHART_BAR_MIN, x(place.end + 1) - start) };
    }
    function homeBox(key: string): { start: number; width: number } | null {
        const place = homePlaces.get(key);
        if (place === undefined) return null;
        const start = x(place.start);
        return { start, width: Math.max(GANTT_CHART_BAR_MIN, x(place.end + 1) - start) };
    }
    function baselineBox(task: T): { start: number; width: number } | null {
        if (!baseline || task.baseline === undefined) return null;
        const start = ganttDayNumber(task.baseline.start);
        if (start === null) return null;
        const end = Math.max(start, ganttDayNumber(task.baseline.end) ?? start);
        return { start: x(start), width: Math.max(GANTT_CHART_BAR_MIN, x(end + 1) - x(start)) };
    }
    /** Whether a bar's title fits inside it, at about 6.5px a character and its padding. */
    const fits = (task: T, width: number) => task.label.length * 6.5 + 14 < width;

    const links = (() => {
        const out: {
            key: string;
            d: string;
            arrow: string;
            selected: boolean;
            critical: boolean;
            lag: { x: number; y: number; text: string } | null;
        }[] = [];
        const height = view.rowHeight;
        for (const task of tasks) {
            const to = rowIndex.get(task.key);
            const toBox = barBox(task.key);
            if (to === undefined || toBox === null) continue;
            for (const link of ganttLinks(task)) {
                const from = rowIndex.get(link.key);
                const fromBox = barBox(link.key);
                if (from === undefined || fromBox === null) continue;
                const points = ganttRoute(
                    { start: fromBox.start, end: fromBox.start + fromBox.width, row: from },
                    { start: toBox.start, end: toBox.start + toBox.width, row: to },
                    link.kind,
                    height,
                );
                const last = points[points.length - 1]!;
                const before = points[points.length - 2]!;
                const towards = last.x >= before.x ? 1 : -1;
                const arrow = `M${last.x} ${last.y} L${last.x - towards * 6} ${last.y - 3.5} L${last.x - towards * 6} ${last.y + 3.5} Z`;
                const turn = points[2] ?? points[1]!;
                out.push({
                    key: `${link.key}>${task.key}`,
                    d: ganttRoutePath(points),
                    arrow,
                    selected:
                        (pressedLink?.from === link.key && pressedLink.to === task.key) ||
                        selected === task.key ||
                        selected === link.key,
                    critical:
                        schedule !== null &&
                        schedule.critical.has(task.key) &&
                        schedule.critical.has(link.key),
                    lag:
                        link.lag === 0
                            ? null
                            : {
                                  x: turn.x,
                                  y: (points[1]!.y + turn.y) / 2,
                                  text: `${link.lag > 0 ? '+' : ''}${link.lag}`,
                              },
                });
            }
        }
        return out;
    })();

    const previewPath = (() => {
        const route = (a: string, b: string, kind: GanttLinkKind) => {
            const from = rowIndex.get(a);
            const to = rowIndex.get(b);
            const one = barBox(a);
            const two = barBox(b);
            if (from === undefined || to === undefined || one === null || two === null) return null;
            return ganttRoutePath(
                ganttRoute(
                    { start: one.start, end: one.start + one.width, row: from },
                    { start: two.start, end: two.start + two.width, row: to },
                    kind,
                    view.rowHeight,
                ),
            );
        };
        const pointer = view.linkDrag;
        if (pointer !== null && pointer.target !== null && !pointer.refused) {
            return route(
                pointer.from,
                pointer.target,
                ganttLinkKind(pointer.fromEnd, pointer.toEnd),
            );
        }
        const current = view.carry;
        if (current?.kind !== 'link' || current.target === null) return null;
        return route(current.key, current.target, current.linkKind);
    })();

    function columnText(task: T, column: GanttColumn): string {
        const place = places.get(task.key);
        switch (column) {
            case 'start':
                return place === undefined ? '' : short(place.start);
            case 'end':
                return place === undefined || task.milestone === true ? '' : short(place.end);
            case 'duration':
                return place === undefined
                    ? ''
                    : String(ganttWorkDayCount(place.start, place.end, days));
            case 'progress':
                return place === undefined || task.milestone === true
                    ? ''
                    : `${Math.round((progressOf.get(task.key) ?? 0) * 100)}%`;
            default:
                return task.assignee?.name ?? '';
        }
    }

    function scopeOf(task: T): GanttTaskScope<T> {
        const place = places.get(task.key);
        return {
            task,
            start: place === undefined ? undefined : ganttDate(place.start),
            end: place === undefined ? undefined : ganttDate(place.end),
            moving: moved.places.has(task.key) || view.carry?.key === task.key,
        };
    }

    // ---- what runs after a commit ----------------------------------------------------------------

    // The functions an event that arrives later (a timer, a promise, a drag, a guard) calls: the
    // latest render's, set as the render is committed.
    const latest = useRef({
        showBar,
        say,
        sayAlert,
        cancelCarry,
        onDragChange,
        onDragDrop,
        onDragCancel,
        planDragMove,
        planDragDrop,
        dragContainers,
        write,
        rowOf: rowElement,
        x,
        columnPx,
        weekStartDay,
        calendar,
        labels,
        zoom,
    });
    useLayoutEffect(() => {
        latest.current = {
            showBar,
            say,
            sayAlert,
            cancelCarry,
            onDragChange,
            onDragDrop,
            onDragCancel,
            planDragMove,
            planDragDrop,
            dragContainers,
            write,
            rowOf: rowElement,
            x,
            columnPx,
            weekStartDay,
            calendar,
            labels,
            zoom,
        };
    });
    // The work a handler left for after the commit, as Vue's `nextTick` is.
    useEffect(() => {
        const queue = scratch.current.after.splice(0);
        for (const work of queue) work();
    });

    // While a task is carried, an Escape from anywhere in the chart puts it back and is hidden from a
    // dialog or a panel round it (core's `carryEscapeGuard`).
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => rootEl.current,
            (event) => {
                const current = live.current.carry;
                if (current !== null)
                    latest.current.cancelCarry(event.target === latest.current.rowOf(current.key));
            },
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const carrying = view.carry !== null;
    useEffect(() => {
        if (carrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [carrying]);
    // The carried task leaving the tasks ends the carry, and says so.
    const gone = view.carry !== null && !byKey.has(view.carry.key);
    useEffect(() => {
        if (!gone) return;
        latest.current.write((now) => ({ ...now, carry: null }));
        latest.current.say(
            formatLabel(latest.current.labels.sortableListRemoved, {
                label: scratch.current.carriedLabel,
            }),
        );
    }, [gone]);

    // The range drawn, said to the caller when it changes, never on mount: the last one said (or
    // the first drawn) is kept, so a StrictMode rerun or a new callback says nothing again.
    const sentRange = useRef<string | null>(null);
    useEffect(() => {
        const at = `${range.start}:${range.end}:${scale}`;
        if (sentRange.current === null || sentRange.current === at) {
            sentRange.current = at;
            return;
        }
        sentRange.current = at;
        onRangeChange?.({ start: ganttDate(range.start), end: ganttDate(range.end), scale });
    }, [range.start, range.end, scale, onRangeChange]);

    // Today from the clock, read once the chart is mounted, never while it renders.
    useEffect(() => {
        if (today !== undefined) return;
        const read = ganttToday(timeZone);
        latest.current.write((now) => ({ ...now, clock: read }));
    }, [today, timeZone]);

    // While the page prints, every phase is drawn open.
    useEffect(() => {
        const before = () => latest.current.write((now) => ({ ...now, printing: true }));
        const after = () => latest.current.write((now) => ({ ...now, printing: false }));
        window.addEventListener('beforeprint', before);
        window.addEventListener('afterprint', after);
        return () => {
            window.removeEventListener('beforeprint', before);
            window.removeEventListener('afterprint', after);
        };
    }, []);

    useEffect(() => {
        const element = rootEl.current;
        const rowsBox = body.current;
        const kept = scratch.current;
        const measure = () => {
            const first = rowsBox?.querySelector<HTMLElement>('[data-slot="gantt-chart-row"]');
            const height = first?.getBoundingClientRect().height ?? 0;
            if (height > 0 && height !== live.current.rowHeight)
                latest.current.write((now) => ({ ...now, rowHeight: height }));
        };
        measure();
        const width = element?.getBoundingClientRect().width ?? 0;
        latest.current.write((now) => ({ ...now, boxWidth: width }));
        let resize: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined' && rowsBox !== null) {
            resize = new ResizeObserver(measure);
            resize.observe(rowsBox);
        }
        // Ctrl with the wheel steps the scale; React's own wheel listener is passive.
        const wheel = (event: WheelEvent) => {
            if (!(event.ctrlKey || event.metaKey) || event.deltaY === 0) return;
            event.preventDefault();
            latest.current.zoom(event.deltaY > 0 ? 1 : -1, event.clientX);
        };
        element?.addEventListener('wheel', wheel, { passive: false });
        return () => {
            resize?.disconnect();
            element?.removeEventListener('wheel', wheel);
            clearTimeout(kept.prefixTimer);
            clearTimeout(kept.focusCheck);
        };
    }, []);
    // The first draw that knows today shows it, when it is in the range.
    const shownToday = useRef(false);
    useEffect(() => {
        if (shownToday.current || todayDay === null) return;
        shownToday.current = true;
        const box = scroller.current;
        if (todayDay >= range.start && todayDay <= range.end && box !== null) {
            box.scrollLeft =
                (isRtl(box) ? -1 : 1) * Math.max(0, latest.current.x(todayDay) - 3 * dayWidth);
        }
    }, [todayDay, range.start, range.end, dayWidth]);

    // ---- the draw --------------------------------------------------------------------------------

    const treeLabel = label ?? labels.ganttChartTasks;
    const carry = view.carry;
    const carriedKey = carry?.kind === 'dates' ? carry.key : null;
    const linkTarget = carry?.kind === 'link' ? carry.target : null;
    const planDrag = view.planDrag;
    const linkDrag = view.linkDrag;
    const planInto =
        planDrag?.at === 'into'
            ? planDrag.over
            : carry?.kind === 'plan'
              ? treeCarryResolve(tasks, carry.key, carry.place).parentKey
              : null;
    const linkKindWords =
        carry?.kind === 'link'
            ? (kindOptions.find((option) => option.value === carry.linkKind)?.label ?? '')
            : '';
    const timeWidth = (range.end - range.start + 1) * dayWidth;
    const nowShown = todayDay !== null && todayDay >= range.start && todayDay <= range.end;
    const menuLabel = byKey.get(view.menuKey ?? '')?.label ?? '';
    const addingKey = `${id}-adding`;

    /** Writes a typed lag, in working days; an emptied field writes nothing. */
    function commitLag(to: string, link: GanttResolvedLink, element: HTMLInputElement): void {
        const lag = lagOf(element.value);
        if (lag === null) {
            element.value = String(link.lag);
            return;
        }
        changeLink(to, link, { lag });
    }

    return (
        <div
            {...rest}
            ref={setRoot}
            data-slot="gantt-chart"
            data-scale={scale}
            className={cn(GANTT_CHART_ROOT, surface === 'page' && GANTT_CHART_ON_PAGE, className)}
            style={{ ...style, '--brix-gantt-col': `${columnPx}px` } as CSSProperties}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            onBlur={handleBlur}
            onContextMenu={handleContextMenu}
        >
            {toolbar ? (
                <div data-slot="gantt-chart-toolbar" className={GANTT_CHART_TOOLBAR}>
                    {label ? <span className={GANTT_CHART_TITLE}>{label}</span> : null}
                    <SegmentedChoice
                        value={scale}
                        options={scaleOptions}
                        groupLabel={labels.ganttChartScale}
                        testidPrefix="gantt-chart-scale"
                        onValueChange={(value: GanttScale) => setScale(value)}
                    />
                    <Button
                        variant="outline"
                        size="sm"
                        data-slot="gantt-chart-today"
                        onClick={goToday}
                    >
                        {labels.calendarViewTodayLabel}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        data-slot="gantt-chart-critical-toggle"
                        aria-pressed={critical ? 'true' : 'false'}
                        onClick={() => setCritical(!critical)}
                    >
                        {labels.ganttChartCritical}
                    </Button>
                    <Button
                        variant="outline"
                        size="sm"
                        data-slot="gantt-chart-baseline-toggle"
                        aria-pressed={baseline ? 'true' : 'false'}
                        onClick={() => setBaseline(!baseline)}
                    >
                        {labels.ganttChartBaseline}
                    </Button>
                    <ColumnMenu
                        visibleKeys={columns}
                        columns={columnDefs}
                        keepOrder
                        reorder
                        compact
                        onVisibleKeysChange={(keys) => setColumns(keys as GanttColumn[])}
                    />
                    {editable && onAdd !== undefined && tasks.length === 0 ? (
                        <span data-slot="gantt-chart-add-first" className={GANTT_CHART_SLOT_BOX}>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => startAdding(null, null)}
                            >
                                {labels.ganttChartAddTask}
                            </Button>
                        </span>
                    ) : null}
                </div>
            ) : null}
            <div className={GANTT_CHART_BOX}>
                <div
                    ref={scroller}
                    data-slot="gantt-chart-scroll"
                    className={GANTT_CHART_SCROLL}
                    style={{ scrollPaddingInline: `${columnPx + 18}px 18px` }}
                    onPointerDown={onScrollPointerDown}
                    onPointerMove={onScrollPointerMove}
                    onPointerUp={onScrollPointerUp}
                    onPointerCancel={onScrollPointerUp}
                >
                    <div className={GANTT_CHART_CONTENT}>
                        <div
                            aria-hidden="true"
                            data-slot="gantt-chart-head"
                            className={GANTT_CHART_HEAD}
                        >
                            <div className={GANTT_CHART_HEAD_NAME}>
                                <span className={GANTT_CHART_HEAD_TITLE}>{treeLabel}</span>
                                {columns.map((column) => (
                                    <span key={column} className={GANTT_CHART_COLUMN}>
                                        {columnTitle(column)}
                                    </span>
                                ))}
                            </div>
                            <div className={GANTT_CHART_CELL}>
                                <div
                                    className={GANTT_CHART_TIME}
                                    style={{ width: `${timeWidth}px` }}
                                >
                                    {marks.rules.map((at) => (
                                        <span
                                            key={`r${at}`}
                                            className={GANTT_CHART_HEAD_RULE}
                                            style={{ insetInlineStart: `${at}px` }}
                                        />
                                    ))}
                                    {marks.upper.map((mark) => (
                                        <span
                                            key={mark.key}
                                            className={cn(
                                                GANTT_CHART_HEAD_MARK,
                                                GANTT_CHART_HEAD_UPPER,
                                            )}
                                            style={{ insetInlineStart: `${mark.at}px` }}
                                        >
                                            {mark.text}
                                        </span>
                                    ))}
                                    {marks.lower.map((mark) => (
                                        <span
                                            key={mark.key}
                                            className={cn(
                                                GANTT_CHART_HEAD_MARK,
                                                GANTT_CHART_HEAD_LOWER,
                                            )}
                                            style={{ insetInlineStart: `${mark.at}px` }}
                                        >
                                            {mark.text}
                                        </span>
                                    ))}
                                    {nowShown ? (
                                        <span
                                            data-slot="gantt-chart-now-dot"
                                            className={GANTT_CHART_NOW_DOT}
                                            style={{
                                                insetInlineStart: `${x(todayDay ?? 0) + dayWidth / 2 - 1}px`,
                                                top: 'auto',
                                                bottom: '-4px',
                                            }}
                                        />
                                    ) : null}
                                </div>
                            </div>
                        </div>
                        <div
                            ref={body}
                            role="tree"
                            aria-label={treeLabel}
                            data-slot="gantt-chart-tree"
                            className={GANTT_CHART_BODY}
                        >
                            <div aria-hidden="true" className={GANTT_CHART_BACKDROP}>
                                <div
                                    className={GANTT_CHART_TIME}
                                    style={{ width: `${timeWidth}px` }}
                                >
                                    <div
                                        className={GANTT_CHART_GRID}
                                        style={{
                                            insetInlineStart: 0,
                                            width: `${timeWidth}px`,
                                            backgroundImage: `repeating-linear-gradient(to right, var(--border) 0 1px, transparent 1px ${dayWidth}px)`,
                                        }}
                                    />
                                    {shade.weekends.map((run) => (
                                        <span
                                            key={`w${run.at}`}
                                            data-slot="gantt-chart-weekend"
                                            className={GANTT_CHART_WEEKEND}
                                            style={{
                                                insetInlineStart: `${run.at}px`,
                                                width: `${run.width}px`,
                                            }}
                                        />
                                    ))}
                                    {shade.closures.map((run) => (
                                        <span
                                            key={`c${run.at}`}
                                            data-slot="gantt-chart-closed"
                                            className={GANTT_CHART_CLOSED}
                                            style={{
                                                insetInlineStart: `${run.at}px`,
                                                width: `${run.width}px`,
                                            }}
                                        />
                                    ))}
                                    <svg
                                        data-slot="gantt-chart-links"
                                        className={GANTT_CHART_LINKS}
                                        width={timeWidth}
                                        height={rows.length * view.rowHeight}
                                        style={{ insetInlineStart: 0 }}
                                    >
                                        {links.map((link) => (
                                            <g
                                                key={link.key}
                                                data-slot="gantt-chart-link"
                                                data-link={link.key}
                                            >
                                                {editable && onLink !== undefined ? (
                                                    <path
                                                        d={link.d}
                                                        data-slot="gantt-chart-link-hit"
                                                        className={GANTT_CHART_LINK_HIT}
                                                        onClick={(event) =>
                                                            onConnectorClick(event, link.key)
                                                        }
                                                    />
                                                ) : null}
                                                <path
                                                    d={link.d}
                                                    className={cn(
                                                        GANTT_CHART_LINK,
                                                        link.critical && GANTT_CHART_LINK_CRITICAL,
                                                        link.selected && GANTT_CHART_LINK_SELECTED,
                                                    )}
                                                />
                                                <path
                                                    d={link.arrow}
                                                    className={cn(
                                                        GANTT_CHART_ARROW,
                                                        link.critical && GANTT_CHART_ARROW_CRITICAL,
                                                        link.selected && GANTT_CHART_ARROW_SELECTED,
                                                    )}
                                                />
                                            </g>
                                        ))}
                                        {previewPath !== null ? (
                                            <path
                                                data-slot="gantt-chart-preview"
                                                d={previewPath}
                                                className={GANTT_CHART_PREVIEW}
                                            />
                                        ) : null}
                                    </svg>
                                    {links
                                        .filter((each) => each.lag !== null)
                                        .map((link) => (
                                            <span
                                                key={`lag-${link.key}`}
                                                data-slot="gantt-chart-lag"
                                                className={GANTT_CHART_LAG}
                                                style={{
                                                    insetInlineStart: `${link.lag!.x + 3}px`,
                                                    top: `${link.lag!.y}px`,
                                                }}
                                            >
                                                {link.lag!.text}
                                            </span>
                                        ))}
                                    {nowShown ? (
                                        <span
                                            data-slot="gantt-chart-now"
                                            className={GANTT_CHART_NOW}
                                            style={{
                                                insetInlineStart: `${x(todayDay ?? 0) + dayWidth / 2}px`,
                                            }}
                                        />
                                    ) : null}
                                </div>
                            </div>
                            {rows.map((row) => (
                                <div
                                    key={row.key}
                                    role="none"
                                    data-slot="gantt-chart-row"
                                    aria-hidden={
                                        row.kind === 'add' && row.key !== addingKey
                                            ? 'true'
                                            : undefined
                                    }
                                    className={GANTT_CHART_ROW}
                                >
                                    {row.kind === 'task' ? taskRow(row) : addRow(row)}
                                </div>
                            ))}
                        </div>
                        {rows.length === 0 ? (
                            <div data-slot="gantt-chart-empty" className={GANTT_CHART_EMPTY}>
                                {hasContent(empty) ? empty : labels.ganttChartEmpty}
                            </div>
                        ) : null}
                    </div>
                </div>
                <div
                    role="separator"
                    tabIndex={0}
                    aria-orientation="vertical"
                    data-slot="gantt-chart-separator"
                    aria-label={labels.ganttChartColumnWidth}
                    aria-valuenow={columnPx}
                    aria-valuemin={GANTT_CHART_COLUMN_MIN}
                    aria-valuemax={maxColumn}
                    data-dragging={view.separatorDragging ? '' : undefined}
                    className={cn(GANTT_CHART_SEPARATOR, GANTT_CHART_SEPARATOR_PLACE)}
                    onKeyDown={onSeparatorKeyDown}
                    onPointerDown={onSeparatorPointerDown}
                    onPointerMove={onSeparatorPointerMove}
                    onPointerUp={onSeparatorPointerUp}
                    onPointerCancel={onSeparatorPointerUp}
                >
                    <span className={GANTT_CHART_SEPARATOR_GRIP} />
                </div>
            </div>
            {carry !== null ? (
                <div aria-hidden="true" data-slot="gantt-chart-hint" className={GANTT_CHART_HINT}>
                    {carry.kind === 'dates' ? (
                        <>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['←']} />
                                <Keycap keys={['→']} />
                                {labels.ganttChartKeyDay}
                            </span>
                            <span>·</span>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['PgUp']} />
                                <Keycap keys={['PgDn']} />
                                {labels.ganttChartKeyWeek}
                            </span>
                            <span>·</span>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['Shift']} />
                                {labels.ganttChartKeyEnd}
                            </span>
                        </>
                    ) : carry.kind === 'progress' ? (
                        <span className={GANTT_CHART_HINT_GROUP}>
                            <Keycap keys={['←']} />
                            <Keycap keys={['→']} />
                            {labels.sortableListHintMove}
                        </span>
                    ) : carry.kind === 'link' ? (
                        <>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['↑']} />
                                <Keycap keys={['↓']} />
                                {labels.ganttChartKeyTarget}
                            </span>
                            <span>·</span>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['←']} />
                                <Keycap keys={['→']} />
                                {labels.ganttChartKeyLag}
                            </span>
                            <span>·</span>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['Shift']} />
                                {labels.ganttChartKeyEnds}
                            </span>
                            <span>·</span>
                            <span data-slot="gantt-chart-hint-kind">{linkKindWords}</span>
                        </>
                    ) : (
                        <>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['↑']} />
                                <Keycap keys={['↓']} />
                                {labels.treeNavHintPlace}
                            </span>
                            <span>·</span>
                            <span className={GANTT_CHART_HINT_GROUP}>
                                <Keycap keys={['←']} />
                                <Keycap keys={['→']} />
                                {labels.treeNavHintOut}
                            </span>
                        </>
                    )}
                    <span>·</span>
                    <span className={GANTT_CHART_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span>·</span>
                    <span className={GANTT_CHART_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.sortableListHintCancel}
                    </span>
                </div>
            ) : null}
            <span
                data-slot="gantt-chart-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={GANTT_CHART_STATUS}
            >
                {view.announcement}
            </span>
            <span
                data-slot="gantt-chart-alert"
                role="alert"
                aria-atomic="true"
                className={GANTT_CHART_STATUS}
            >
                {view.alertText}
            </span>
            <RowActionsMenu
                open={view.menuOpen}
                onOpenChange={(next) => write((now) => ({ ...now, menuOpen: next }))}
                point={view.menuPoint}
                onPointChange={(next) => write((now) => ({ ...now, menuPoint: next }))}
                kebab={false}
                actions={view.menuActions}
                menuLabel={menuLabel}
                returnFocus={returnFocus}
            />
            <RowActionsMenu
                open={view.linkMenuOpen}
                onOpenChange={setLinkMenuOpen}
                point={view.linkMenuPoint}
                onPointChange={(next) => write((now) => ({ ...now, linkMenuPoint: next }))}
                kebab={false}
                actions={linkMenuActions}
                menuLabel={labels.ganttChartDependencies}
            />
            <PopoverPanel
                open={view.depsOpen}
                onOpenChange={setDepsOpen}
                trigger={
                    <span
                        aria-hidden="true"
                        data-slot="gantt-chart-anchor"
                        className={GANTT_CHART_ANCHOR}
                        style={{ left: `${view.depsPoint.x}px`, top: `${view.depsPoint.y}px` }}
                    >
                        <span className={GANTT_CHART_STATUS}>{depsTitle}</span>
                    </span>
                }
                panel={
                    depsTask !== undefined ? (
                        <div data-slot="gantt-chart-dependencies" className={GANTT_CHART_DEPS}>
                            <span aria-hidden="true" className={GANTT_CHART_DEPS_TITLE}>
                                {depsTitle}
                            </span>
                            {depsLinks.length === 0 ? (
                                <span className={GANTT_CHART_DEPS_EMPTY}>
                                    {labels.ganttChartNoDependencies}
                                </span>
                            ) : null}
                            {depsLinks.map((entry) => (
                                <div
                                    key={entry.link.key}
                                    role="group"
                                    aria-label={entry.words}
                                    data-slot="gantt-chart-dependency"
                                    className={GANTT_CHART_DEPS_ROW}
                                >
                                    <span className={GANTT_CHART_DEPS_WORDS}>{entry.words}</span>
                                    <SegmentedChoice
                                        value={entry.link.kind}
                                        options={kindOptions}
                                        groupLabel={labels.ganttChartKind}
                                        testidPrefix={`gantt-chart-kind-${entry.link.key}`}
                                        onValueChange={(kind: GanttLinkKind) =>
                                            changeLink(depsTask.key, entry.link, { kind })
                                        }
                                    />
                                    <div className={GANTT_CHART_HINT_GROUP}>
                                        <span
                                            data-slot="gantt-chart-lag-field"
                                            className={GANTT_CHART_SLOT_BOX}
                                        >
                                            <Input
                                                key={`${entry.link.key}-${entry.link.lag}`}
                                                type="number"
                                                step="1"
                                                defaultValue={entry.link.lag}
                                                aria-label={labels.ganttChartLag}
                                                className={GANTT_CHART_DEPS_LAG}
                                                onBlur={(event) =>
                                                    commitLag(
                                                        depsTask.key,
                                                        entry.link,
                                                        event.currentTarget,
                                                    )
                                                }
                                                onKeyDown={(event) => {
                                                    if (event.key !== 'Enter') return;
                                                    event.preventDefault();
                                                    commitLag(
                                                        depsTask.key,
                                                        entry.link,
                                                        event.currentTarget,
                                                    );
                                                }}
                                            />
                                        </span>
                                        <span
                                            data-slot="gantt-chart-remove"
                                            className={GANTT_CHART_SLOT_BOX}
                                        >
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    removeLink(entry.link.key, depsTask.key)
                                                }
                                            >
                                                {labels.ganttChartRemove}
                                            </Button>
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : null
                }
            />
        </div>
    );

    function taskRow(row: DrawnRow<T>): ReactNode {
        const task = row.task!;
        const tree = row.tree!;
        const isSelected = selected === row.key;
        const description = describe(task);
        const box = barBox(row.key);
        const tone = blockTone(task.tone ?? 'info');
        const done = progressOf.get(row.key) ?? 0;
        const open = () => (isOff(task) ? undefined : onTaskOpen?.(task));
        const barText = renderBar ? renderBar(scopeOf(task)) : task.label;
        return (
            <>
                <div
                    role="treeitem"
                    data-slot="gantt-chart-name"
                    data-task={row.key}
                    data-selected={isSelected ? '' : undefined}
                    data-carried={carry?.key === row.key ? '' : undefined}
                    tabIndex={tabStop === row.key ? 0 : -1}
                    aria-level={row.level}
                    aria-setsize={tree.setSize}
                    aria-posinset={tree.position}
                    aria-expanded={tree.hasChildren ? (tree.open ? 'true' : 'false') : undefined}
                    aria-selected={isSelected ? 'true' : 'false'}
                    aria-disabled={isOff(task) ? 'true' : undefined}
                    aria-label={nameOf(task)}
                    aria-describedby={description ? `${id}-d-${row.key}` : undefined}
                    aria-busy={view.pending?.key === row.key ? 'true' : undefined}
                    className={cn(
                        GANTT_CHART_NAME,
                        isSelected ? GANTT_CHART_NAME_SELECTED : GANTT_CHART_NAME_HOVER,
                        planInto === row.key && GANTT_CHART_NAME_INTO,
                        planDrag?.over === row.key &&
                            planDrag.at === 'before' &&
                            GANTT_CHART_DROP_BEFORE,
                        planDrag?.over === row.key &&
                            planDrag.at === 'after' &&
                            GANTT_CHART_DROP_AFTER,
                        carry?.kind === 'plan' && carry.key === row.key && GANTT_CHART_NAME_LIFTED,
                        isOff(task) && GANTT_CHART_NAME_DISABLED,
                    )}
                    style={{ paddingInlineStart: `${4 + (row.level - 1) * 20}px` }}
                    onClick={() => select(row.key)}
                    onDoubleClick={open}
                >
                    {tree.hasChildren ? (
                        <button
                            type="button"
                            tabIndex={-1}
                            aria-hidden="true"
                            data-slot="gantt-chart-toggle"
                            className={GANTT_CHART_TOGGLE}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={(event) => {
                                event.stopPropagation();
                                setOpen(row.key, !tree.open);
                            }}
                        >
                            <span
                                className={cn(
                                    GANTT_CHART_TOGGLE_GLYPH,
                                    tree.open ? GANTT_CHART_TOGGLE_OPEN : GANTT_CHART_TOGGLE_SHUT,
                                )}
                            >
                                <CaretGlyph direction="right" className={GANTT_CHART_CARET} />
                            </span>
                        </button>
                    ) : (
                        <span className={GANTT_CHART_TOGGLE_SPACER} />
                    )}
                    {editable && onMove !== undefined && canEdit(task) ? (
                        <span
                            aria-hidden="true"
                            data-slot="gantt-chart-handle"
                            className={GANTT_CHART_HANDLE}
                            onPointerDown={(event) => onHandlePointerDown(event, task)}
                        >
                            <GripVerticalIcon className={GANTT_CHART_HANDLE_GLYPH} />
                        </span>
                    ) : null}
                    {description ? (
                        <span id={`${id}-d-${row.key}`} hidden>
                            {description}
                        </span>
                    ) : null}
                    <span
                        className={cn(
                            GANTT_CHART_LABEL,
                            tree.hasChildren && GANTT_CHART_LABEL_PHASE,
                        )}
                    >
                        {renderTask ? renderTask(scopeOf(task)) : task.label}
                    </span>
                    {lockShown(task) ? (
                        <LockIcon
                            aria-hidden="true"
                            data-slot="gantt-chart-lock"
                            className={GANTT_CHART_LOCK}
                        />
                    ) : null}
                    {columns.map((column) => (
                        <span
                            key={column}
                            aria-hidden="true"
                            data-slot="gantt-chart-column"
                            className={cn(
                                GANTT_CHART_COLUMN,
                                (isSelected || planInto === row.key) && GANTT_CHART_COLUMN_STRONG,
                            )}
                        >
                            {columnText(task, column)}
                        </span>
                    ))}
                </div>
                <div aria-hidden="true" className={GANTT_CHART_CELL}>
                    <div
                        data-slot="gantt-chart-lane"
                        className={GANTT_CHART_LANE}
                        style={{ width: `${timeWidth}px` }}
                    >
                        {box === null ? null : tree.hasChildren && !task.milestone ? (
                            <div
                                data-slot="gantt-chart-summary"
                                className={cn(
                                    GANTT_CHART_SUMMARY,
                                    canEdit(task) && GANTT_CHART_BAR_MOVABLE,
                                    schedule?.critical.has(row.key) && GANTT_CHART_CRITICAL,
                                )}
                                style={{
                                    insetInlineStart: `${box.start}px`,
                                    width: `${box.width}px`,
                                }}
                                onPointerDown={(event) => onBarPointerDown(event, task)}
                                onClick={() => onBarClick(task)}
                            >
                                <span
                                    className={GANTT_CHART_SUMMARY_DONE}
                                    style={{ width: `${done * 100}%` }}
                                />
                            </div>
                        ) : task.milestone ? (
                            <>
                                <span
                                    className={GANTT_CHART_AFTER_PLATE}
                                    style={{
                                        insetInlineStart: `${box.start - 2}px`,
                                        width: `${dayWidth + 4}px`,
                                    }}
                                />
                                <span
                                    data-slot="gantt-chart-milestone"
                                    className={cn(
                                        GANTT_CHART_MILESTONE,
                                        canEdit(task) && GANTT_CHART_BAR_MOVABLE,
                                        isSelected && GANTT_CHART_ACTIVE,
                                        schedule?.critical.has(row.key) && GANTT_CHART_CRITICAL,
                                        carriedKey === row.key && GANTT_CHART_LIFTED,
                                    )}
                                    style={{ insetInlineStart: `${box.start + dayWidth / 2}px` }}
                                    onPointerDown={(event) => onBarPointerDown(event, task)}
                                    onClick={() => onBarClick(task)}
                                />
                                <span
                                    className={GANTT_CHART_AFTER}
                                    style={{
                                        insetInlineStart: `${box.start + dayWidth / 2 + 12}px`,
                                    }}
                                >
                                    {task.label}
                                </span>
                            </>
                        ) : (
                            <>
                                {view.dragged?.key === row.key && homeBox(row.key) ? (
                                    <span
                                        className={cn(
                                            GANTT_CHART_BAR,
                                            GANTT_CHART_EDGE,
                                            tone.wash,
                                            GANTT_CHART_GHOST,
                                        )}
                                        style={
                                            {
                                                ...tone.style,
                                                insetInlineStart: `${homeBox(row.key)!.start}px`,
                                                width: `${homeBox(row.key)!.width}px`,
                                            } as CSSProperties
                                        }
                                    />
                                ) : null}
                                <span
                                    className={cn(
                                        GANTT_CHART_PLATE,
                                        baselineBox(task) && GANTT_CHART_PLATE_BASELINE,
                                    )}
                                    style={{
                                        insetInlineStart: `${box.start}px`,
                                        width: `${box.width}px`,
                                    }}
                                />
                                {baselineBox(task) ? (
                                    <span
                                        data-slot="gantt-chart-baseline"
                                        className={GANTT_CHART_BASELINE}
                                        style={{
                                            insetInlineStart: `${baselineBox(task)!.start}px`,
                                            width: `${baselineBox(task)!.width}px`,
                                        }}
                                    />
                                ) : null}
                                <div
                                    data-slot="gantt-chart-bar"
                                    data-task={row.key}
                                    className={cn(
                                        GANTT_CHART_BAR,
                                        tone.wash,
                                        GANTT_CHART_EDGE,
                                        baselineBox(task) && GANTT_CHART_BAR_BASELINE,
                                        canEdit(task) && GANTT_CHART_BAR_MOVABLE,
                                        schedule?.critical.has(row.key) && GANTT_CHART_CRITICAL,
                                        isSelected && GANTT_CHART_ACTIVE,
                                        isSelected &&
                                            canEdit(task) &&
                                            carry === null &&
                                            GANTT_CHART_BAR_OPEN,
                                        (carriedKey === row.key || view.dragged?.key === row.key) &&
                                            GANTT_CHART_LIFTED,
                                        linkTarget === row.key && GANTT_CHART_LIFTED,
                                        linkDrag?.target === row.key &&
                                            (linkDrag.refused
                                                ? GANTT_CHART_REFUSED
                                                : GANTT_CHART_LIFTED),
                                    )}
                                    style={
                                        {
                                            ...tone.style,
                                            insetInlineStart: `${box.start}px`,
                                            width: `${box.width}px`,
                                        } as CSSProperties
                                    }
                                    onPointerDown={(event) => onBarPointerDown(event, task)}
                                    onClick={() => onBarClick(task)}
                                    onDoubleClick={open}
                                >
                                    {fits(task, box.width) ? (
                                        <span className={GANTT_CHART_BAR_TITLE}>{barText}</span>
                                    ) : null}
                                    <span
                                        data-slot="gantt-chart-progress"
                                        className={GANTT_CHART_PROGRESS}
                                        style={{ width: `${done * 100}%` }}
                                    />
                                    {isSelected &&
                                    canEdit(task) &&
                                    carry === null &&
                                    onLink !== undefined ? (
                                        <>
                                            <span
                                                data-slot="gantt-chart-link-dot"
                                                data-edge="start"
                                                className={cn(
                                                    GANTT_CHART_LINK_DOT,
                                                    GANTT_CHART_LINK_DOT_START,
                                                )}
                                            />
                                            <span
                                                data-slot="gantt-chart-link-dot"
                                                data-edge="end"
                                                className={cn(
                                                    GANTT_CHART_LINK_DOT,
                                                    GANTT_CHART_LINK_DOT_END,
                                                )}
                                            />
                                        </>
                                    ) : null}
                                    {isSelected &&
                                    canEdit(task) &&
                                    carry === null &&
                                    box.width >= GRIP_MIN ? (
                                        <>
                                            <span
                                                data-slot="gantt-chart-grip"
                                                data-edge="start"
                                                className={cn(
                                                    GANTT_CHART_GRIP,
                                                    GANTT_CHART_GRIP_START,
                                                )}
                                            >
                                                <span className={GANTT_CHART_GRIP_BAR} />
                                            </span>
                                            <span
                                                data-slot="gantt-chart-grip"
                                                data-edge="end"
                                                className={cn(
                                                    GANTT_CHART_GRIP,
                                                    GANTT_CHART_GRIP_END,
                                                )}
                                            >
                                                <span className={GANTT_CHART_GRIP_BAR} />
                                            </span>
                                            {box.width >= GANTT_CHART_KNOB_MIN ? (
                                                <span
                                                    data-slot="gantt-chart-knob"
                                                    className={GANTT_CHART_KNOB}
                                                    style={{ insetInlineStart: `${done * 100}%` }}
                                                />
                                            ) : null}
                                        </>
                                    ) : null}
                                </div>
                                {!fits(task, box.width) ? (
                                    <span
                                        className={GANTT_CHART_AFTER}
                                        style={{
                                            insetInlineStart: `${box.start + box.width + 4}px`,
                                        }}
                                    >
                                        {barText}
                                    </span>
                                ) : null}
                                {linkDrag?.target === row.key && linkDrag.refused ? (
                                    <span
                                        data-slot="gantt-chart-tip"
                                        className={GANTT_CHART_TIP}
                                        style={{
                                            insetInlineStart: `${box.start + box.width + 8}px`,
                                        }}
                                    >
                                        {labels.ganttChartLoop}
                                    </span>
                                ) : null}
                                {task.assignee ? (
                                    <span
                                        data-slot="gantt-chart-face"
                                        className={GANTT_CHART_FACE}
                                        style={{
                                            insetInlineStart: `${
                                                box.start +
                                                box.width +
                                                (fits(task, box.width)
                                                    ? 4
                                                    : 12 + task.label.length * 6.5)
                                            }px`,
                                        }}
                                    >
                                        {task.assignee.initials}
                                    </span>
                                ) : null}
                            </>
                        )}
                    </div>
                </div>
            </>
        );
    }

    function addRow(row: DrawnRow<T>): ReactNode {
        const isAdding = row.key === addingKey;
        const typing = isAdding && view.adding !== null;
        return (
            <>
                <div
                    className={cn(GANTT_CHART_NAME, GANTT_CHART_NAME_HOVER)}
                    style={{ paddingInlineStart: `${24 + (row.level - 1) * 20}px` }}
                    role={isAdding ? 'treeitem' : 'none'}
                    aria-level={isAdding ? row.level : undefined}
                    aria-label={isAdding ? labels.ganttChartNewTask : undefined}
                >
                    {typing ? (
                        <span data-slot="gantt-chart-field" className={GANTT_CHART_SLOT_BOX}>
                            <Input
                                value={view.adding!.value}
                                onValueChange={(value) =>
                                    write((now) =>
                                        now.adding === null
                                            ? now
                                            : { ...now, adding: { ...now.adding, value } },
                                    )
                                }
                                aria-label={labels.ganttChartNewTask}
                                className={GANTT_CHART_FIELD}
                                onKeyDown={onFieldKeyDown}
                                onBlur={onFieldBlur}
                            />
                        </span>
                    ) : (
                        <button
                            type="button"
                            tabIndex={-1}
                            data-slot="gantt-chart-add"
                            className={GANTT_CHART_ADD}
                            onClick={() => startAdding(row.parentKey ?? null, null)}
                        >
                            + {labels.ganttChartAddTask}
                        </button>
                    )}
                </div>
                <div aria-hidden="true" className={GANTT_CHART_CELL}>
                    <div className={GANTT_CHART_LANE} style={{ width: `${timeWidth}px` }}>
                        {typing && pendingAt !== null ? (
                            <span
                                data-slot="gantt-chart-pending"
                                className={GANTT_CHART_PENDING}
                                style={{
                                    insetInlineStart: `${x(pendingAt)}px`,
                                    width: `${Math.max(GANTT_CHART_BAR_MIN, dayWidth)}px`,
                                }}
                            />
                        ) : null}
                    </div>
                </div>
            </>
        );
    }
}
