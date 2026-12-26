<script setup lang="ts" generic="T extends GanttTask = GanttTask">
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
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useAttrs,
    useId,
    useTemplateRef,
    watch,
    type HTMLAttributes,
} from 'vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { Button } from '../button';
import ColumnMenu from '../data-table/ColumnMenu.vue';
import { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
import { GripVerticalIcon, LockIcon } from '../icon';
import { Input } from '../input';
import Keycap from '../keycap/Keycap.vue';
import { PopoverPanel } from '../popover-panel';
import RowActionsMenu from '../row-actions/RowActionsMenu.vue';
import type { RowMenuAction } from '../row-actions/rowActions';
import { SegmentedChoice } from '../segmented-choice';
import { blockTone } from '../timeline-rows/timelineRowsClasses';
import {
    GANTT_CHART_ACTIVE,
    GANTT_CHART_ADD,
    GANTT_CHART_AFTER,
    GANTT_CHART_AFTER_PLATE,
    GANTT_CHART_ARROW,
    GANTT_CHART_ARROW_CRITICAL,
    GANTT_CHART_ARROW_SELECTED,
    GANTT_CHART_BACKDROP,
    GANTT_CHART_BAR,
    GANTT_CHART_BAR_TITLE,
    GANTT_CHART_BODY,
    GANTT_CHART_CARET,
    GANTT_CHART_BAR_BASELINE,
    GANTT_CHART_BAR_MIN,
    GANTT_CHART_BAR_MOVABLE,
    GANTT_CHART_BAR_OPEN,
    GANTT_CHART_BASELINE,
    GANTT_CHART_BOX,
    GANTT_CHART_CELL,
    GANTT_CHART_CLOSED,
    GANTT_CHART_COLUMN,
    GANTT_CHART_COLUMN_MIN,
    GANTT_CHART_COLUMN_SIZE,
    GANTT_CHART_COLUMN_STRONG,
    GANTT_CHART_COLUMN_WIDTH,
    GANTT_CHART_CONTENT,
    GANTT_CHART_CRITICAL,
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
    GANTT_CHART_ANCHOR,
    GANTT_CHART_DEPS,
    GANTT_CHART_DEPS_EMPTY,
    GANTT_CHART_DEPS_LAG,
    GANTT_CHART_SLOT_BOX,
    GANTT_CHART_DEPS_ROW,
    GANTT_CHART_DEPS_TITLE,
    GANTT_CHART_DEPS_WORDS,
    GANTT_CHART_DROP_AFTER,
    GANTT_CHART_DROP_BEFORE,
    GANTT_CHART_REFUSED,
    GANTT_CHART_TIP,
    GANTT_CHART_PENDING,
    GANTT_CHART_PLATE,
    GANTT_CHART_PLATE_BASELINE,
    GANTT_CHART_PREVIEW,
    GANTT_CHART_PROGRESS,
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

/**
 * A Gantt chart: tasks in phases, each a bar over calendar days, with its progress, milestones,
 * dependencies of four kinds with a lag, today's line, weekends and closed days, the critical path,
 * a baseline, assignees and a column set beside the names. Read-only unless `editable`.
 *
 * THE TIME is calendar dates ('YYYY-MM-DD', the end inclusive), counted in UTC days, today read in
 * `timeZone`, at four scales (`scale`, a model): `day` (28px a day), `week` (12px), `month` (4px)
 * and `quarter` (1.5px). The head's choice, Ctrl with the wheel, and `+` and `-` on the tree step
 * between them. Durations, lags, pushes and the keys' steps count working days: `workWeek` (Monday
 * to Friday by default) less `closed`. Weekends are a `--muted` column at the day scale and closed
 * days the availability grid's hatch at the day and week scales.
 *
 * A BAR is its tone's 10% wash on an opaque `--card` plate, its 3px start edge in the tone, its
 * progress a 3px `--primary` strip along its foot. A phase (a task others are drawn under) follows
 * its tasks: a 6px summary bar from its first task's start to its last's end, its done share in
 * `--primary`. A milestone is a 14px `--foreground` diamond at its date. A dependency is an
 * orthogonal connector in 1.5px `--muted-foreground` under the plates, its lag on a plate. With
 * `critical` the critical path's bars take a 2px `--foreground` ring outside a 1px gap and its
 * connectors 2.5px; with `baseline` the planned dates are a 4px bar under a 20px bar.
 *
 * READ AS a `role="tree"` task column named by `label`, its rows treeitems whose names say what
 * the bars show (the dates, working days, progress, assignee, baseline difference and the critical
 * path) and whose descriptions say their dependencies. The time is `aria-hidden`. At rest it is
 * the tree view pattern, one tab stop with a roving `tabindex`: ArrowUp and ArrowDown clamp, Home
 * and End, ArrowRight opens a phase and enters it, ArrowLeft shuts or climbs, `*` opens every shut
 * sibling, a printable key is type-ahead for 500 ms. Space selects the row (and with `editable`
 * lifts its dates); Enter says `task-open`, once however long it is held; Shift+F10 and the
 * ContextMenu key open the row's menu.
 *
 * EDITING (`editable`; a task's own `readonly` keeps it focusable, selectable and openable and out
 * of every carry). Every edit is a carry with the system's carry rules, from Space or the row's
 * menu: the dates (ArrowLeft and ArrowRight a working day in the reading direction, PageUp and
 * PageDown a week, Home and End to the bounds, Shift with an arrow its end alone), the start or
 * the end alone, the progress (5% and 25% steps), a link to another task (ArrowUp and ArrowDown
 * the targets, skipping any that would loop, ArrowLeft and ArrowRight the lag, Shift with them the
 * target's end) and the plan (the sortable tree's depth carry). Space or Enter drops, Tab drops and
 * moves on, and Escape puts everything back and is cancelled in the window's capture phase (core's
 * `carryEscapeGuard`). A pointer drags a bar, its grips and its progress knob, snapped to a day (a
 * week at the quarter scale). Successors are pushed (`scheduling="push"`), live while carried.
 * "Add a task below" and the "Add a task" row at the end of each open phase put a field in the
 * column; Enter adds it. A task's or a phase's `readonly` keeps every task under it from being
 * moved or pushed. "Dependencies…" names each link's row by its predecessor, its lag a number of
 * working days (a lead negative; an emptied field writes nothing).
 *
 * THE SLOTS round a shared part are boxes (`display: contents`) with the control inside, so a
 * query reaches the control through its box: `gantt-chart-add-first` (the head's "Add a task"),
 * `gantt-chart-field` (the add field), `gantt-chart-lag-field` and `gantt-chart-remove` (a
 * dependency's lag and Remove), e.g. `[data-slot="gantt-chart-lag-field"] input`.
 *
 * THE ANSWERS are props, not emits (written `@change`, `@move`, `@link` and `@add`), as on
 * `TimelineRows`: each is called once per drop that changes something, and `true` or nothing keeps
 * it, `false` puts it back, a string puts it back and says "{label} was not changed: {reason}",
 * and a promise is waited for, nothing else movable until it settles. An inline handler that
 * returns a value refuses by it: write a block or a function that returns nothing. A change past
 * `bounds` or a link that would loop never reaches an answer.
 *
 * @slot task { task: GanttTask, start?: string, end?: string, moving: boolean } - A row's label in
 * the task column; nothing pressable.
 * @slot bar { task: GanttTask, start?: string, end?: string, moving: boolean } - A bar's text,
 * inside the bar or after it; nothing pressable.
 * @slot empty - - What an empty chart draws, in place of its line.
 */
defineOptions({ inheritAttrs: false });

type Answer<E> = (event: E) => GanttChartAnswer;

const props = withDefaults(
    defineProps<
        {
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
            /** Today, 'YYYY-MM-DD'; unset, the clock in `timeZone`. */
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
            /** What the box stands on: a card (the default) or the page's own ground. */
            surface?: 'card' | 'page';
            /** More rows in a task's menu, after the chart's own. */
            menuRows?: (task: T) => GanttMenuRow[];
            /** Whether the built-in head is drawn; without it the models are the caller's to drive. */
            toolbar?: boolean;
            /** The task's dates or progress changed (written `@change`). */
            onChange?: Answer<GanttChartChange>;
            /** A task moved in the plan (written `@move`). */
            onMove?: Answer<GanttChartMove>;
            /** A dependency was added, changed or removed (written `@link`). */
            onLink?: Answer<GanttChartLink>;
            /** A task was typed in the column (written `@add`); the caller writes it into `tasks`. */
            onAdd?: Answer<GanttChartAdd>;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onChange'>
    >(),
    {
        label: undefined,
        editable: false,
        range: undefined,
        bounds: undefined,
        today: undefined,
        timeZone: undefined,
        locale: undefined,
        weekStart: undefined,
        workWeek: undefined,
        closed: undefined,
        scheduling: 'push',
        surface: 'card',
        menuRows: undefined,
        toolbar: true,
        onChange: undefined,
        onMove: undefined,
        onLink: undefined,
        onAdd: undefined,
    },
);

/** The open phases' keys; unset, every phase is open. */
const openModel = defineModel<string[] | undefined>('open', { default: undefined });
/** The selected task's key. */
const selected = defineModel<string | null>('selected', { default: null });
/** The scale of the time. */
const scaleModel = defineModel<GanttScale>('scale', { default: 'day' });
/** Whether the critical path is drawn. */
const critical = defineModel<boolean>('critical', { default: false });
/** Whether the baseline is drawn. */
const baseline = defineModel<boolean>('baseline', { default: false });
/** The task column's width in px, the column set included: 160 to half the box. */
const columnWidth = defineModel<number>('columnWidth', { default: GANTT_CHART_COLUMN_WIDTH });
/** The column set beside the names, in order: the head's "Columns" chooses and orders it. */
const columns = defineModel<GanttColumn[]>('columns', { default: () => [] });

const emit = defineEmits<{
    /** A task was opened: Enter on its row, a double press, or "Open" in its menu. */
    'task-open': [task: T];
    /** The days drawn changed, or the scale. */
    'range-change': [range: GanttChartRange];
}>();

defineSlots<{
    task?(scope: GanttTaskScope<T>): unknown;
    bar?(scope: GanttTaskScope<T>): unknown;
    empty?(): unknown;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(GANTT_CHART_LABELS);
const id = useId();
const root = useTemplateRef<HTMLElement>('root');
const scroller = useTemplateRef<HTMLElement>('scroller');
const body = useTemplateRef<HTMLElement>('body');

// ---- the calendar and the time ------------------------------------------------------------------

const pageLanguage = usePageLanguage();
const locale = computed(() => calendarLocale(props.locale ?? pageLanguage.value));
const calendar = computed<GanttCalendar>(() => ({
    workWeek: props.workWeek,
    closed: props.closed,
}));
const days = computed(() => ganttDays(calendar.value));
const weekStartDay = computed(() => resolveWeekStart(props.weekStart ?? 'locale', locale.value));
const scale = computed<GanttScale>(() =>
    isGanttScale(scaleModel.value) ? scaleModel.value : 'day',
);
const dayWidth = computed(() => ganttScaleWidth(scale.value));
// The clock is read after mount, never while rendering: a server and the first client render
// draw no today line, and agree.
const mounted = ref(false);
onMounted(() => (mounted.value = true));
const todayDate = computed(() =>
    props.today !== undefined ? props.today : mounted.value ? ganttToday(props.timeZone) : null,
);
const todayDay = computed(() => ganttDayNumber(todayDate.value));

const byKey = computed(() => new Map(props.tasks.map((task) => [task.key, task])));
const phases = computed(() => ganttPhases(props.tasks));
const isPhase = (key: string) => phases.value.has(key);

/** While the page prints, every row is drawn open (G-29). */
const printing = ref(false);
const openKeys = computed(() =>
    printing.value ? [...phases.value] : (openModel.value ?? [...phases.value]),
);
function setOpen(key: string, value: boolean): void {
    const now = openKeys.value.filter((each) => each !== key);
    openModel.value = value ? [...now, key] : now;
}
const visible = computed(() =>
    treeNavVisible(props.tasks as unknown as TreeNavNode[], openKeys.value),
);

// ---- what moves ---------------------------------------------------------------------------------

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

/** The keyboard's carry, held by the carried task's key. */
const carry = shallowRef<Carry | null>(null);
/** A drop the caller has not answered yet: the places it drew. */
const pending = shallowRef<{
    key: string;
    places: Map<string, GanttPlace>;
    progress?: number;
} | null>(null);
/** The pointer drag's places while a bar is dragged. */
const dragged = shallowRef<{
    key: string;
    place: GanttPlace;
    moved?: GanttMoved;
    progress?: number;
} | null>(null);
/** The carried task's label, kept so a removal can still say it. */
let carriedLabel = '';
/** A task typed in the column. */
const adding = ref<{
    parentKey: string | null;
    index: number;
    after: string | null;
    value: string;
} | null>(null);

/** Where a dates change of `key` to `place` puts every task (core's `ganttMoveDates`). */
function moveOf(key: string, place: GanttPlace, part: 'dates' | 'start' | 'end'): GanttMoved {
    return ganttMoveDates(props.tasks, key, place, part, calendar.value, {
        scheduling: props.scheduling,
        limits: limits.value,
    });
}

/** The leaves' places a carry, a drag or a waiting answer draws, with the successors it pushes. */
const moved = computed<{ places: Map<string, GanttPlace>; pushed: GanttMoved['pushed'] }>(() => {
    const current = carry.value;
    if (current?.kind === 'dates') return current.moved;
    if (dragged.value?.moved !== undefined) return dragged.value.moved;
    if (pending.value !== null) return { places: new Map(pending.value.places), pushed: [] };
    return { places: new Map(), pushed: [] };
});
const places = computed(() => ganttPlaces(props.tasks, moved.value.places));
const homePlaces = computed(() => ganttPlaces(props.tasks));
const progressOf = computed(() => {
    const base = ganttProgress(props.tasks, calendar.value, places.value);
    const current = carry.value;
    if (current?.kind === 'progress') base.set(current.key, current.progress);
    if (dragged.value?.progress !== undefined) base.set(dragged.value.key, dragged.value.progress);
    if (pending.value?.progress !== undefined) base.set(pending.value.key, pending.value.progress);
    return base;
});
const schedule = computed(() => {
    if (!critical.value) return null;
    return ganttSchedule(props.tasks, calendar.value, places.value);
});
const range = computed(() => ganttRange(places.value.values(), props.range, todayDate.value));
const dayCount = computed(() => range.value.end - range.value.start + 1);
const timeWidth = computed(() => dayCount.value * dayWidth.value);
const x = (day: number) => (day - range.value.start) * dayWidth.value;

/** Where an edit may reach: `bounds`, and anywhere where they are unset (the prop's doc). */
const limits = computed(() => ({
    start: ganttDayNumber(props.bounds?.start) ?? -Infinity,
    end: ganttDayNumber(props.bounds?.end) ?? Infinity,
}));
/**
 * Where Home and End reach: `bounds` cut to the range drawn from the tasks where they are (not
 * where a carry has put them), so they reach the first and last place both allow.
 */
const endLimits = computed(() => {
    const drawn = ganttRange(homePlaces.value.values(), props.range, todayDate.value);
    return {
        start: Math.max(limits.value.start, drawn.start),
        end: Math.min(limits.value.end, drawn.end),
    };
});

watch(
    () => [range.value.start, range.value.end, scale.value] as const,
    ([start, end, at]) =>
        emit('range-change', { start: ganttDate(start), end: ganttDate(end), scale: at }),
);

// ---- the words ----------------------------------------------------------------------------------

const dateText = computed(
    () => new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'long', timeZone: 'UTC' }),
);
const shortDate = computed(
    () =>
        new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: 'UTC' }),
);
const monthText = computed(
    () =>
        new Intl.DateTimeFormat(locale.value, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
);
const monthShort = computed(
    () => new Intl.DateTimeFormat(locale.value, { month: 'short', timeZone: 'UTC' }),
);
const said = (day: number) => dateText.value.format(new Date(day * 86_400_000));
const short = (day: number) => shortDate.value.format(new Date(day * 86_400_000));

// What locks each task: it, or a phase above it, is read-only or disabled (`ganttLocks`). Built
// again when the list changes, and it reads each task's flags as it is asked.
const locks = computed(() => ganttLocks(props.tasks));
// A task may be edited unless it is locked.
const canEdit = (task: T) => props.editable && locks.value(task.key) === null;
// Whether a row says and shows it is locked: a read-only task, or one under a read-only phase.
const lockShown = (task: T) => {
    const by = locks.value(task.key);
    return props.editable && by !== null && byKey.value.get(by)?.readonly === true;
};
// Whether a row is drawn and treated as disabled: disabled itself, or under a disabled phase.
const isOff = (task: T) => {
    if (task.disabled === true) return true;
    const by = locks.value(task.key);
    return by !== null && by !== task.key && byKey.value.get(by)?.readonly !== true;
};
const answerBusy = computed(() => pending.value !== null);

function nameOf(task: T): string {
    const place = places.value.get(task.key);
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
                    : ganttWorkDayCount(place.start, place.end, days.value),
            progress: place === undefined ? undefined : progressOf.value.get(task.key),
            assignee: task.assignee?.name,
            baselineDelta:
                baseline.value && base !== null && place !== undefined
                    ? place.end >= base
                        ? ganttWorkDayCount(base + 1, place.end, days.value)
                        : -ganttWorkDayCount(place.end + 1, base, days.value)
                    : undefined,
            critical: schedule.value?.critical.has(task.key) === true,
            locked: lockShown(task),
        },
        labels.value,
    );
}
function describe(task: T): string {
    return ganttLinks(task)
        .filter((link) => byKey.value.has(link.key))
        .map((link) => ganttLinkWords(link, byKey.value.get(link.key)!.label, labels.value))
        .join('. ');
}

// ---- the drawn rows ------------------------------------------------------------------------------

interface DrawnRow {
    kind: 'task' | 'add';
    key: string;
    tree?: TreeRow<TreeNavNode>;
    task?: T;
    /** For the add row: the phase it adds to, and its depth. */
    parentKey?: string | null;
    level: number;
}

/** The tree's rows as the plan carry draws them: the carried row where it would land. */
const planRows = computed(() => {
    const current = carry.value;
    if (current?.kind !== 'plan') return null;
    const { parentKey, index } = treeCarryResolve(props.tasks, current.key, current.place);
    return moveTreeRow(props.tasks, { key: current.key, parentKey, index });
});
const drawnTree = computed(() =>
    planRows.value === null
        ? visible.value
        : treeNavVisible(planRows.value as unknown as TreeNavNode[], [
              ...openKeys.value,
              ...(carry.value?.kind === 'plan' ? carry.value.opened : []),
          ]),
);

const rows = computed<DrawnRow[]>(() => {
    const out: DrawnRow[] = [];
    const tree = drawnTree.value;
    tree.forEach((row, index) => {
        const task = byKey.value.get(row.row.key);
        if (task === undefined) return;
        out.push({ kind: 'task', key: task.key, tree: row, task, level: row.level });
        if (adding.value !== null && adding.value.after === task.key) {
            out.push({
                kind: 'add',
                key: `${id}-adding`,
                parentKey: adding.value.parentKey,
                level: row.level,
            });
        }
        if (!props.editable || props.onAdd === undefined) return;
        // The "Add a task" row closes each open phase: after its last drawn descendant.
        let at: TreeRow<TreeNavNode> | undefined = row;
        let next: TreeRow<TreeNavNode> | undefined = tree[index + 1];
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
            if (adding.value?.after === `${phase.row.key}:end`) {
                out.push({
                    kind: 'add',
                    key: `${id}-adding`,
                    parentKey: phase.row.key,
                    level: phase.level + 1,
                });
            } else {
                out.push({
                    kind: 'add',
                    key: `add:${phase.row.key}`,
                    parentKey: phase.row.key,
                    level: phase.level + 1,
                });
            }
        }
        next = undefined;
    });
    // The head's "Add a task" adds at the end of the top level.
    if (adding.value?.after === 'null:end') {
        out.push({ kind: 'add', key: `${id}-adding`, parentKey: null, level: 1 });
    }
    return out;
});
const rowIndex = computed(() => new Map(rows.value.map((row, index) => [row.key, index])));
const taskRows = computed(() => rows.value.filter((row) => row.kind === 'task'));

/** The row that holds the tab stop: the focused one, else the selected, else the first. */
const lastFocused = ref<string | null>(null);
const tabStop = computed(() => {
    const keys = taskRows.value.map((row) => row.key);
    if (carry.value !== null && keys.includes(carry.value.key)) return carry.value.key;
    if (lastFocused.value !== null && keys.includes(lastFocused.value)) return lastFocused.value;
    if (selected.value !== null && keys.includes(selected.value)) return selected.value;
    return keys[0] ?? null;
});

// ---- the row height and the scroll ---------------------------------------------------------------

const rowHeight = ref(36);
let resize: ResizeObserver | null = null;
function measure(): void {
    const first = body.value?.querySelector<HTMLElement>('[data-slot="gantt-chart-row"]');
    const height = first?.getBoundingClientRect().height ?? 0;
    if (height > 0) rowHeight.value = height;
}
onMounted(() => {
    measure();
    if (typeof ResizeObserver !== 'undefined' && body.value !== null) {
        resize = new ResizeObserver(measure);
        resize.observe(body.value);
    }
    // The first draw that knows today shows it, when it is in the range: once, as soon as today
    // reads (it is read in `timeZone` only once mounted).
    let shown = false;
    const stop = watch(
        todayDay,
        (at) => {
            if (shown || at === null) return;
            shown = true;
            queueMicrotask(() => stop());
            const box = scroller.value;
            if (at >= range.value.start && at <= range.value.end && box !== null) {
                box.scrollLeft = (isRtl(box) ? -1 : 1) * Math.max(0, x(at) - 3 * dayWidth.value);
            }
        },
        { immediate: true, flush: 'post' },
    );
});

/** A typed lag in whole working days, a lead negative; `null` for an emptied or unreadable field. */
function lagOf(text: string): number | null {
    if (text.trim() === '') return null;
    const value = Number(text);
    return Number.isFinite(value) ? Math.round(value) : null;
}
const isRtl = (element: Element | null) => element?.closest('[dir]')?.getAttribute('dir') === 'rtl';

/** Brings a task's bar into view, past the sticky column. */
function showBar(key: string): void {
    const place = places.value.get(key);
    const box = scroller.value;
    if (place === undefined || box === null) return;
    const start = x(place.start);
    const end = x(place.end + 1);
    const view = box.clientWidth - columnWidth.value - 36;
    const left = Math.abs(box.scrollLeft);
    let next = left;
    if (start < left) next = start;
    else if (end > left + view) next = Math.max(start, end - view);
    if (next !== left) box.scrollLeft = isRtl(box) ? -next : next;
}

// ---- the live regions ----------------------------------------------------------------------------

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const alertText = ref('');
function sayAlert(text: string): void {
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

// ---- focus ---------------------------------------------------------------------------------------

const rowElement = (key: string) =>
    [...(root.value?.querySelectorAll<HTMLElement>('[data-slot="gantt-chart-name"]') ?? [])].find(
        (element) => element.dataset.task === key,
    ) ?? null;
function focusRow(key: string): void {
    lastFocused.value = key;
    void nextTick(() => {
        const element = rowElement(key);
        if (element !== null && document.activeElement !== element) element.focus();
        showBar(key);
    });
}

// ---- the answers ---------------------------------------------------------------------------------

function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** Asks an answer and says what came of it; `drawn` keeps the drop drawn while it waits. */
function ask<E>(
    answerOf: Answer<E> | undefined,
    event: E,
    label: string,
    kept: string,
    drawn: { key: string; places: Map<string, GanttPlace>; progress?: number } | null,
): void {
    const settle = (answer: boolean | string | void) => {
        pending.value = null;
        if (answer === false) say(formatLabel(labels.value.ganttChartPutBack, { label }));
        else if (typeof answer === 'string') {
            sayAlert(formatLabel(labels.value.ganttChartNotChanged, { label, reason: answer }));
        } else say(kept);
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
    pending.value = drawn ?? { key: '', places: new Map() };
    answer.then(settle, () => settle(false));
}

function placeWords(key: string, place: GanttPlace, pushed = moved.value.pushed.length): string {
    const task = byKey.value.get(key);
    if (task === undefined) return '';
    const parts = [
        task.milestone === true
            ? formatLabel(labels.value.ganttChartMilestone, {
                  label: task.label,
                  date: said(place.start),
              })
            : formatLabel(labels.value.ganttChartTask, {
                  label: task.label,
                  start: said(place.start),
                  end: said(place.end),
              }),
    ];
    if (task.milestone !== true) {
        parts.push(
            formatLabel(labels.value.ganttChartWorkDays, {
                count: ganttWorkDayCount(place.start, place.end, days.value),
            }),
        );
    }
    if (pushed > 0) parts.push(formatLabel(labels.value.ganttChartTasksAfter, { count: pushed }));
    return parts.join(', ');
}

/** The words a refused or held dates step says. */
function refusalWords(next: Pick<GanttMoved, 'refused' | 'locked'>): string | null {
    if (next.refused === 'end' || next.refused === 'start') {
        return formatLabel(
            next.refused === 'end'
                ? labels.value.ganttChartPlanEnds
                : labels.value.ganttChartPlanStarts,
            { date: said(next.refused === 'end' ? limits.value.end : limits.value.start) },
        );
    }
    if (next.refused === 'locked') {
        return formatLabel(labels.value.ganttChartLockedTask, {
            label: byKey.value.get(next.locked ?? '')?.label ?? '',
        });
    }
    if (next.refused === 'loop') return labels.value.ganttChartLoop;
    return null;
}

// ---- the keyboard carries -------------------------------------------------------------------------

function liftDates(key: string, part: 'dates' | 'start' | 'end'): boolean {
    const task = byKey.value.get(key);
    const home = homePlaces.value.get(key);
    if (task === undefined || home === undefined || !canEdit(task) || answerBusy.value)
        return false;
    if (part !== 'dates' && (task.milestone === true || isPhase(key))) return false;
    carry.value = {
        kind: 'dates',
        key,
        part,
        place: home,
        home,
        moved: { place: home, places: new Map(), pushed: [] },
    };
    carriedLabel = task.label;
    selected.value = key;
    say(
        `${formatLabel(labels.value.ganttChartMoving, { label: task.label })}, ${placeWords(key, home)}`,
    );
    return true;
}
function liftProgress(key: string): boolean {
    const task = byKey.value.get(key);
    if (task === undefined || !canEdit(task) || isPhase(key) || task.milestone === true)
        return false;
    if (answerBusy.value || !homePlaces.value.has(key)) return false;
    const home = ganttClampProgress(task.progress);
    carry.value = { kind: 'progress', key, progress: home, home };
    carriedLabel = task.label;
    say(formatLabel(labels.value.ganttChartDone, { percent: Math.round(home * 100) }));
    return true;
}
const linkTargets = computed(() => {
    const current = carry.value;
    if (current?.kind !== 'link') return [];
    return ganttLinkTargets(
        props.tasks,
        current.key,
        taskRows.value.map((row) => row.key),
    );
});
function liftLink(key: string): boolean {
    const task = byKey.value.get(key);
    if (task === undefined || !canEdit(task) || isPhase(key) || answerBusy.value) return false;
    if (!homePlaces.value.has(key)) return false;
    const targets = ganttLinkTargets(
        props.tasks,
        key,
        taskRows.value.map((row) => row.key),
    );
    if (!targets.some((target) => !target.loop)) {
        say(formatLabel(labels.value.ganttChartNoTargets, { label: task.label }));
        return false;
    }
    carry.value = { kind: 'link', key, target: null, linkKind: 'FS', lag: 0 };
    carriedLabel = task.label;
    step('down');
    return true;
}
function liftPlan(key: string): boolean {
    const task = byKey.value.get(key);
    if (task === undefined || !canEdit(task) || answerBusy.value || props.onMove === undefined) {
        return false;
    }
    const home = treeCarryHome(props.tasks, key);
    carry.value = { kind: 'plan', key, place: home, home, opened: [] };
    carriedLabel = task.label;
    sayPlan(labels.value.treeNavPickedUpIn, labels.value.treeNavPickedUpTop, key, home);
    return true;
}
function sayPlan(inside: string, top: string, key: string, place: TreeCarryPlace): void {
    const words = treeCarryWords(props.tasks, key, place);
    const task = byKey.value.get(key);
    const values = {
        label: task?.label ?? '',
        folder: words.folder ?? '',
        position: words.position,
        count: words.count,
    };
    say(formatLabel(words.folder === null ? top : inside, values));
}

/** Walks the link carry's targets, skipping and saying any that would loop. */
function step(direction: 'up' | 'down'): void {
    const current = carry.value;
    if (current?.kind !== 'link') return;
    const targets = linkTargets.value;
    const from = byKey.value.get(current.key)?.label ?? '';
    const at = targets.findIndex((each) => each.key === current.target);
    const delta = direction === 'down' ? 1 : -1;
    // The skips and the target are said together, so the one cannot overwrite the other.
    const skipped: string[] = [];
    for (let i = at + delta; i >= 0 && i < targets.length; i += delta) {
        const target = targets[i]!;
        const label = byKey.value.get(target.key)?.label ?? '';
        if (target.loop) {
            skipped.push(formatLabel(labels.value.ganttChartSkipped, { label, other: from }));
            continue;
        }
        carry.value = { ...current, target: target.key };
        sayLink(skipped);
        focusBar(target.key);
        return;
    }
    if (skipped.length > 0) say(skipped.join('. '));
}
function focusBar(key: string): void {
    void nextTick(() => showBar(key));
}
function kindOf(current: Extract<Carry, { kind: 'link' }>): GanttLinkKind {
    return current.linkKind;
}
const LINK_KINDS: readonly GanttLinkKind[] = ['FS', 'SS', 'FF', 'SF'];
function sayLink(before: readonly string[] = []): void {
    const current = carry.value;
    if (current?.kind !== 'link' || current.target === null) return;
    const kind = kindOf(current);
    const words = ganttLinkWords(
        { key: current.key, kind, lag: current.lag },
        byKey.value.get(current.key)?.label ?? '',
        labels.value,
    );
    // A drop here that would push a locked task, or past `bounds`, is said on landing.
    const check = linkCheck(current.key, current.target, kind, current.lag);
    const refused = check.refused === undefined ? null : refusalWords(check);
    const landed = `${byKey.value.get(current.target)?.label ?? ''}: ${words}`;
    say([...before, landed, ...(refused === null ? [] : [refused])].join('. '));
}

function dropCarry(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    // The drop's words and its change are read while the carry is still drawn.
    const carried =
        current.kind === 'dates'
            ? {
                  change: ganttDatesChange(
                      props.tasks,
                      current.key,
                      current.part,
                      current.moved,
                      'key',
                  ),
                  drawn: new Map(current.moved.places),
                  words: placeWords(current.key, current.place),
              }
            : null;
    carry.value = null;
    const task = byKey.value.get(current.key);
    if (task === undefined) return;
    if (current.kind === 'dates') {
        if (carried === null) return;
        const same =
            current.place.start === current.home.start && current.place.end === current.home.end;
        if (same) {
            say(carried.words);
        } else {
            ask(props.onChange, carried.change, task.label, carried.words, {
                key: current.key,
                places: carried.drawn,
            });
        }
    } else if (current.kind === 'progress') {
        if (current.progress !== current.home) {
            const place = homePlaces.value.get(current.key)!;
            ask(
                props.onChange,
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
                formatLabel(labels.value.ganttChartDone, {
                    percent: Math.round(current.progress * 100),
                }),
                { key: current.key, places: new Map(), progress: current.progress },
            );
        }
    } else if (current.kind === 'link') {
        const kind = kindOf(current);
        const check =
            current.target === null
                ? null
                : linkCheck(current.key, current.target, kind, current.lag);
        if (check !== null && check.refused !== undefined) {
            sayAlert(refusalWords(check) ?? '');
        } else if (current.target !== null && check !== null) {
            ask(
                props.onLink,
                {
                    action: 'add',
                    from: current.key,
                    to: current.target,
                    kind,
                    lag: current.lag,
                    by: 'key',
                    pushed: check.pushed,
                },
                byKey.value.get(current.target)?.label ?? '',
                ganttLinkWords(
                    { key: current.key, kind, lag: current.lag },
                    task.label,
                    labels.value,
                ),
                null,
            );
        }
    } else {
        const { parentKey, index } = treeCarryResolve(props.tasks, current.key, current.place);
        const from = treeCarryResolve(props.tasks, current.key, current.home);
        if (parentKey !== from.parentKey || index !== from.index) {
            if (parentKey !== null && !openKeys.value.includes(parentKey)) setOpen(parentKey, true);
            const words = treeCarryWords(props.tasks, current.key, current.place);
            const kept = formatLabel(
                words.folder === null
                    ? labels.value.treeNavDroppedTop
                    : labels.value.treeNavDroppedIn,
                {
                    label: task.label,
                    folder: words.folder ?? '',
                    position: words.position,
                    count: words.count,
                },
            );
            ask(
                props.onMove,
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

/**
 * What a new or changed link does when the chart pushes (core's `ganttLinkPush`, inside `bounds`):
 * the successors it pushes, or why it cannot be made. Nothing when it schedules freely.
 */
function linkCheck(from: string, to: string, kind: GanttLinkKind, lag: number): GanttLinkPushed {
    if (props.scheduling === 'free') return { pushed: [] };
    return ganttLinkPush(props.tasks, from, to, { kind, lag }, calendar.value, {
        limits: limits.value,
    });
}

function cancelCarry(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const task = byKey.value.get(current.key);
    if (task !== undefined) say(formatLabel(labels.value.ganttChartPutBack, { label: task.label }));
    if (focus) focusRow(current.key);
}

function carryKeydown(event: KeyboardEvent, element: HTMLElement): void {
    const current = carry.value!;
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
            props.tasks,
            [...openKeys.value, ...current.opened],
            current.key,
            current.place,
            event.key,
            isRtl(element) ? 'rtl' : 'ltr',
        );
        // Up and down pass over a locked phase: a place inside it gives way to the place just
        // after the outermost locked phase round it, or just before it going up.
        const parentOf = (at: string) => byKey.value.get(at)?.parentKey ?? null;
        if (
            next !== null &&
            (event.key === 'ArrowDown' || event.key === 'ArrowUp') &&
            next.place.parentKey !== null &&
            locks.value(next.place.parentKey) !== null
        ) {
            let phase = next.place.parentKey;
            for (
                let at = parentOf(phase);
                at !== null && locks.value(at) !== null;
                at = parentOf(at)
            ) {
                phase = at;
            }
            const parentKey = byKey.value.has(parentOf(phase) ?? '') ? parentOf(phase) : null;
            const kin = props.tasks
                .filter(
                    (each) => (each.parentKey ?? null) === parentKey && each.key !== current.key,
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
        // Never into a milestone or a locked task (one under a locked phase too), and a locked one
        // says which task locks it.
        const into =
            next.place.parentKey === null ? undefined : byKey.value.get(next.place.parentKey);
        const lockedBy = into === undefined ? null : locks.value(into.key);
        if (into !== undefined && (into.milestone === true || lockedBy !== null)) {
            if (lockedBy !== null && !event.repeat) {
                say(
                    formatLabel(labels.value.treeNavRefused, {
                        label: carriedLabel,
                        reason: formatLabel(labels.value.ganttChartLockedTask, {
                            label: byKey.value.get(lockedBy)?.label ?? into.label,
                        }),
                    }),
                );
            }
            return;
        }
        carry.value = {
            ...current,
            place: next.place,
            opened:
                next.open !== undefined && !event.repeat
                    ? [...current.opened, next.open]
                    : current.opened,
        };
        sayPlan(labels.value.treeNavMovedIn, labels.value.treeNavMovedTop, current.key, next.place);
        if (into !== undefined && !isPhase(into.key)) {
            say(
                `${announcement.value}, ${formatLabel(labels.value.ganttChartBecomesPhase, {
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
        carry.value = { ...current, progress };
        say(formatLabel(labels.value.ganttChartDone, { percent: Math.round(progress * 100) }));
        return;
    }
    if (current.kind === 'link') {
        if (key === 'up' || key === 'down') step(key);
        else if (key === 'back' || key === 'forward') {
            carry.value = { ...current, lag: current.lag + (key === 'forward' ? 1 : -1) };
            sayLink();
        } else if (key === 'back-end' || key === 'forward-end') {
            // Shift with an arrow walks the four kinds.
            const at = LINK_KINDS.indexOf(current.linkKind);
            const by = key === 'forward-end' ? 1 : LINK_KINDS.length - 1;
            carry.value = { ...current, linkKind: LINK_KINDS[(at + by) % LINK_KINDS.length]! };
            sayLink();
        }
        return;
    }
    const task = byKey.value.get(current.key);
    // One reach for the step and its words. Home and End go to the drawn range, never back past
    // where the carry already is (End never moves a task earlier, Home never later).
    const reach =
        key === 'first' || key === 'last'
            ? {
                  start: Math.min(endLimits.value.start, current.place.start),
                  end: Math.max(endLimits.value.end, current.place.end),
              }
            : limits.value;
    const stepped = ganttDatesStep(
        current.place,
        key as GanttCarryKey,
        current.part,
        calendar.value,
        reach,
        task?.milestone === true,
    );
    const same = (a: GanttPlace, b: GanttPlace) => a.start === b.start && a.end === b.end;
    // The bound a step was held at, said as the open day the task stops on: only a finite limit of
    // `bounds`, and only on a side the part moves to (the whole task or a milestone either way, its
    // start with Home, its end with End).
    const edge = stepped.clamped ?? (key === 'last' ? 'end' : key === 'first' ? 'start' : null);
    const moves = (side: 'start' | 'end') =>
        current.part === 'dates' || task?.milestone === true || current.part === side;
    const atLimit = (side: 'start' | 'end') =>
        side === 'end'
            ? Number.isFinite(limits.value.end) && reach.end === limits.value.end
            : Number.isFinite(limits.value.start) && reach.start === limits.value.start;
    const bound =
        edge === null || !moves(edge) || !atLimit(edge)
            ? null
            : formatLabel(
                  edge === 'end'
                      ? labels.value.ganttChartPlanEnds
                      : labels.value.ganttChartPlanStarts,
                  {
                      date: said(
                          edge === 'end'
                              ? ganttOpenDay(reach.end, days.value, -1)
                              : ganttOpenDay(reach.start, days.value),
                      ),
                  },
              );
    if (same(stepped.place, current.place)) {
        // At the far end a step says the bound it is held at. Home and End with no bound there (the
        // drawn range's end, a carry already past it, or a side the part does not move to) say where
        // the carry is.
        if (bound !== null) say(bound);
        else if (key === 'first' || key === 'last') say(placeWords(current.key, current.place));
        return;
    }
    const next = moveOf(current.key, stepped.place, current.part);
    const refusal = refusalWords(next);
    if (refusal !== null) {
        // The step is not taken: the carry stays where it could be drawn.
        say(refusal);
        return;
    }
    if (same(next.place, current.place)) {
        if (next.clamped === 'link') {
            say(formatLabel(labels.value.ganttChartLinkHolds, { date: said(next.place.start) }));
        }
        return;
    }
    carry.value = { ...current, place: next.place, moved: next };
    const words =
        next.clamped === 'link'
            ? `${placeWords(current.key, next.place)}, ${formatLabel(labels.value.ganttChartLinkHolds, { date: said(next.place.start) })}`
            : placeWords(current.key, next.place);
    // A step the bound cut short (a week that only partly fits) says the bound too.
    say(stepped.clamped !== undefined && bound !== null ? `${words}, ${bound}` : words);
    void nextTick(() => showBar(current.key));
}

// While a task is carried, an Escape from anywhere in the chart puts it back and is hidden from a
// dialog or a panel round it (core's `carryEscapeGuard`).
const carryGuard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancelCarry(event.target === rowElement(current.key));
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? carryGuard.arm() : carryGuard.disarm()),
);
// The carried task leaving the tasks ends the carry, and says so.
watch(
    () => carry.value !== null && !byKey.value.has(carry.value.key),
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        say(formatLabel(labels.value.sortableListRemoved, { label: carriedLabel }));
    },
);

// ---- the keyboard at rest ---------------------------------------------------------------------------

let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;
function typeAhead(event: KeyboardEvent, at: string): void {
    event.preventDefault();
    prefix += event.key;
    clearTimeout(prefixTimer);
    prefixTimer = setTimeout(() => (prefix = ''), TREE_NAV_TYPEAHEAD_MS);
    const list = taskRows.value;
    const found = treeNavTypeAhead(
        list.map((row) => row.task!.label),
        list.findIndex((row) => row.key === at),
        prefix,
    );
    if (found >= 0) focusRow(list[found]!.key);
}

function apply(move: TreeNavMove, held: boolean): void {
    if (move.kind === 'focus') {
        focusRow(move.key);
        return;
    }
    if (held) return;
    if (move.kind === 'open') setOpen(move.key, true);
    else if (move.kind === 'close') setOpen(move.key, false);
    else
        openModel.value = [
            ...openKeys.value,
            ...move.keys.filter((key) => !openKeys.value.includes(key)),
        ];
}

function select(key: string): void {
    const task = byKey.value.get(key);
    if (task === undefined || isOff(task)) return;
    selected.value = key;
}

/**
 * Steps the scale. Given a pointer's `clientX` (Ctrl with the wheel, a pinch), the day under it
 * stays under it (G-3); else the focused task's start keeps its place on screen.
 */
function zoom(by: 1 | -1, clientX?: number): void {
    const next = ganttZoom(scale.value, by);
    if (next === scale.value) return;
    const box = scroller.value;
    if (clientX !== undefined && box !== null) {
        const rect = box.getBoundingClientRect();
        const rtl = isRtl(box);
        const offset = rtl ? rect.right - clientX : clientX - rect.left;
        const day =
            range.value.start +
            (Math.abs(box.scrollLeft) + offset - columnPx.value) / dayWidth.value;
        scaleModel.value = next;
        void nextTick(() => {
            const along = columnPx.value + (day - range.value.start) * dayWidth.value - offset;
            box.scrollLeft = (rtl ? -1 : 1) * Math.max(0, along);
        });
        return;
    }
    const focused = carry.value?.key ?? lastFocused.value ?? selected.value;
    const place = focused === null ? undefined : places.value.get(focused);
    const anchor = place?.start ?? null;
    const before = anchor === null || box === null ? null : x(anchor) - Math.abs(box.scrollLeft);
    scaleModel.value = next;
    if (anchor !== null && before !== null) {
        void nextTick(() => {
            if (box !== null)
                box.scrollLeft = (isRtl(box) ? -1 : 1) * Math.max(0, x(anchor) - before);
        });
    }
}

function onKeydown(event: Event): void {
    if (!(event instanceof KeyboardEvent)) return;
    const element = event.target instanceof HTMLElement ? event.target : null;
    if (element === null || element.dataset.slot !== 'gantt-chart-name') return;
    const key = element.dataset.task!;
    const task = byKey.value.get(key);
    if (task === undefined) return;
    if (carry.value !== null) {
        carryKeydown(event, element);
        return;
    }
    const modified = event.altKey || event.ctrlKey || event.metaKey;
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey && !modified)) {
        event.preventDefault();
        if (event.repeat) return;
        holdKeyContextmenu(element.ownerDocument);
        openMenu(key, startOf(element));
        return;
    }
    if (modified) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        if (!event.repeat && !isOff(task)) emit('task-open', task);
        return;
    }
    if (event.key === ' ' && prefix === '') {
        event.preventDefault();
        if (event.repeat) return;
        select(key);
        if (props.editable) liftDates(key, 'dates');
        return;
    }
    if ((event.key === '+' || event.key === '=' || event.key === '-') && prefix === '') {
        event.preventDefault();
        zoom(event.key === '-' ? 1 : -1);
        return;
    }
    const move = treeNavKey(event.key, visible.value, key, isRtl(element) ? 'rtl' : 'ltr');
    if (move !== null) {
        event.preventDefault();
        apply(move, event.repeat);
        return;
    }
    if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', '*'].includes(event.key)
    ) {
        event.preventDefault();
        return;
    }
    if (event.key.length === 1) typeAhead(event, key);
}

function onFocusin(event: Event): void {
    const element = event.target instanceof HTMLElement ? event.target : null;
    if (element?.dataset.slot === 'gantt-chart-name') {
        lastFocused.value = element.dataset.task ?? null;
        showBar(lastFocused.value!);
    }
}

let focusCheck: ReturnType<typeof setTimeout> | undefined;
/** The focus leaving the carried row, by anything but Tab, puts it back. */
function onFocusout(): void {
    const current = carry.value;
    if (current === null) return;
    clearTimeout(focusCheck);
    focusCheck = setTimeout(() => {
        focusCheck = undefined;
        if (carry.value === current && document.activeElement !== rowElement(current.key)) {
            cancelCarry(false);
        }
    }, 0);
}

function onWheel(event: Event): void {
    if (!(event instanceof WheelEvent) || !(event.ctrlKey || event.metaKey) || event.deltaY === 0) {
        return;
    }
    event.preventDefault();
    zoom(event.deltaY > 0 ? 1 : -1, event.clientX);
}

function onContextmenu(event: Event): void {
    if (!(event instanceof MouseEvent)) return;
    const element =
        event.target instanceof Element
            ? event.target.closest<HTMLElement>('[data-slot="gantt-chart-name"]')
            : null;
    if (element === null) return;
    if (carry.value !== null) {
        event.preventDefault();
        return;
    }
    if (keepsBrowserMenu(event, element)) return;
    event.preventDefault();
    openMenu(element.dataset.task!, rowMenuPoint(event, element) ?? startOf(element));
}

// ---- the row's menu --------------------------------------------------------------------------------

const menuOpen = ref(false);
const menuPoint = ref<{ x: number; y: number } | null>(null);
const menuKey = ref<string>();
function startOf(element: HTMLElement): { x: number; y: number } {
    const box = element.getBoundingClientRect();
    return { x: isRtl(element) ? box.right : box.left, y: box.bottom };
}
function actionsOf(key: string | undefined): RowMenuAction[] {
    const task = key === undefined ? undefined : byKey.value.get(key);
    if (task === undefined) return [];
    const out = chartActionsOf(task);
    for (const extra of props.menuRows?.(task) ?? []) {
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
            label: labels.value.ganttChartOpen,
            testid: 'gantt-chart-open',
            handler: () => emit('task-open', task),
        });
    }
    if (!props.editable) return out;
    const locked = !canEdit(task);
    const lockedBy = locks.value(task.key);
    const reason =
        lockedBy !== null && byKey.value.get(lockedBy)?.readonly === true
            ? labels.value.ganttChartLocked
            : undefined;
    const row = (
        label: string,
        testid: string,
        handler: () => void,
        off = false,
    ): RowMenuAction => ({
        label,
        testid,
        disabled: locked || off,
        hint: locked ? reason : undefined,
        handler,
    });
    const planned = homePlaces.value.has(task.key);
    const lift = (fn: () => boolean) => () => {
        if (fn()) focusRow(task.key);
    };
    if (task.milestone === true) {
        out.push(
            row(
                labels.value.ganttChartMoveDate,
                'gantt-chart-dates',
                lift(() => liftDates(task.key, 'dates')),
                !planned,
            ),
        );
    } else if (isPhase(task.key)) {
        out.push(
            row(
                labels.value.ganttChartChangeDates,
                'gantt-chart-dates',
                lift(() => liftDates(task.key, 'dates')),
                !planned,
            ),
        );
    } else {
        out.push(
            row(
                labels.value.ganttChartChangeDates,
                'gantt-chart-dates',
                lift(() => liftDates(task.key, 'dates')),
                !planned,
            ),
        );
        out.push(
            row(
                labels.value.ganttChartChangeStart,
                'gantt-chart-start',
                lift(() => liftDates(task.key, 'start')),
                !planned,
            ),
        );
        out.push(
            row(
                labels.value.ganttChartChangeEnd,
                'gantt-chart-end',
                lift(() => liftDates(task.key, 'end')),
                !planned,
            ),
        );
        out.push(
            row(
                labels.value.ganttChartChangeProgress,
                'gantt-chart-progress',
                lift(() => liftProgress(task.key)),
                !planned,
            ),
        );
    }
    if (props.onMove !== undefined) {
        out.push(
            row(
                labels.value.ganttChartMoveInPlan,
                'gantt-chart-plan',
                lift(() => liftPlan(task.key)),
            ),
        );
    }
    if (!isPhase(task.key) && props.onLink !== undefined) {
        out.push(
            row(
                labels.value.ganttChartLinkTo,
                'gantt-chart-link',
                lift(() => liftLink(task.key)),
                !planned,
            ),
        );
    }
    if (!isPhase(task.key) && props.onLink !== undefined) {
        out.push(
            row(labels.value.ganttChartDependencies, 'gantt-chart-dependencies', () =>
                openDependencies(task.key),
            ),
        );
    }
    if (props.onAdd !== undefined && !isPhase(task.key)) {
        out.push(
            row(labels.value.ganttChartAddBelow, 'gantt-chart-add-below', () =>
                startAdding(task.parentKey ?? null, task.key),
            ),
        );
    }
    return out;
}
const menuActions = computed(() => actionsOf(menuKey.value));
const menuLabel = computed(() => byKey.value.get(menuKey.value ?? '')?.label ?? '');
function openMenu(key: string, at: { x: number; y: number }): void {
    if (actionsOf(key).length === 0) return;
    menuKey.value = key;
    menuPoint.value = at;
    menuOpen.value = true;
}
function returnFocus(): HTMLElement | null {
    // A row that opened the add field hands the focus to the field, never back to its row.
    if (adding.value !== null) return fieldElement();
    const element = menuKey.value === undefined ? null : rowElement(menuKey.value);
    return element?.isConnected === true ? element : null;
}

// ---- adding a task -----------------------------------------------------------------------------------

function fieldElement(): HTMLInputElement | null {
    return (
        root.value?.querySelector<HTMLInputElement>('[data-slot="gantt-chart-field"] input') ?? null
    );
}
function startAdding(parentKey: string | null, after: string | null): void {
    adding.value = { parentKey, index: 0, after: after ?? `${parentKey}:end`, value: '' };
    // From the row menu, the menu hands its focus to the field as it closes (`returnFocus`).
    if (!menuOpen.value) void nextTick(() => fieldElement()?.focus());
}
function siblingsOf(parentKey: string | null): T[] {
    return props.tasks.filter(
        (task) => (task.parentKey ?? null) === parentKey && byKey.value.has(task.key),
    );
}
function commitAdding(by: GanttBy, keepFocus: boolean): void {
    const current = adding.value;
    if (current === null) return;
    const label = current.value.trim();
    adding.value = null;
    if (label === '') return;
    const siblings = siblingsOf(current.parentKey);
    const afterKey = current.after?.endsWith(':end')
        ? siblings[siblings.length - 1]?.key
        : (current.after ?? undefined);
    const index =
        afterKey === undefined
            ? siblings.length
            : siblings.findIndex((task) => task.key === afterKey) + 1;
    const before = afterKey === undefined ? undefined : homePlaces.value.get(afterKey);
    const start = ganttOpenDay(
        (before?.end ?? todayDay.value ?? range.value.start) + 1,
        days.value,
    );
    ask(
        props.onAdd,
        {
            parentKey: current.parentKey,
            index,
            label,
            start: ganttDate(start),
            end: ganttDate(start),
            by,
        },
        label,
        label,
        null,
    );
    if (keepFocus && afterKey !== undefined) focusRow(afterKey);
}
function onFieldKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
        event.preventDefault();
        commitAdding('key', true);
    } else if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const after = adding.value?.after;
        adding.value = null;
        if (after !== undefined && after !== null && !after.endsWith(':end')) focusRow(after);
    } else if (event.key === 'Tab') {
        commitAdding('key', false);
    }
}
function onFieldBlur(): void {
    if (adding.value !== null && adding.value.value.trim() === '') adding.value = null;
}
const pendingBar = computed(() => {
    const current = adding.value;
    if (current === null) return null;
    const siblings = siblingsOf(current.parentKey);
    const afterKey = current.after?.endsWith(':end')
        ? siblings[siblings.length - 1]?.key
        : (current.after ?? undefined);
    const before =
        afterKey === undefined || afterKey === null ? undefined : homePlaces.value.get(afterKey);
    const start = ganttOpenDay(
        (before?.end ?? todayDay.value ?? range.value.start) + 1,
        days.value,
    );
    return { start, end: start };
});

// ---- the pointer -----------------------------------------------------------------------------------

let pressed: {
    key: string;
    kind: 'move' | 'start' | 'end' | 'progress' | 'link';
    day: number;
    home: GanttPlace;
    width: number;
    /** The part and place the drag last worked out, so a move to the same day costs nothing. */
    asked?: string;
} | null = null;
const timeOf = (element: Element | null): HTMLElement | null =>
    element?.closest<HTMLElement>('[data-slot="gantt-chart-lane"]') ?? null;
function dayAt(element: HTMLElement, clientX: number): number {
    const rect = element.getBoundingClientRect();
    const along = isRtl(element) ? rect.right - clientX : clientX - rect.left;
    return ganttDayAt(along, range.value.start, scale.value, weekStartDay.value, calendar.value);
}

/** The one container a drag lands in: the chart's rows, so that a release always has a target. */
function dragContainers() {
    return body.value === null ? [] : [{ id: 'gantt', element: body.value, items: [] }];
}
const drag = usePointerDrag(body, {
    containers: dragContainers,
    axis: 'x',
    reach: Number.MAX_SAFE_INTEGER,
    cursor: 'grabbing',
    onChange: (state: DragState) => {
        if (state.phase !== 'dragging' || pressed === null || state.point === null) return;
        if (pressed.kind === 'link') {
            linkDragMove(state.point);
            return;
        }
        const lane = rowElement(pressed.key)?.parentElement?.querySelector<HTMLElement>(
            '[data-slot="gantt-chart-lane"]',
        );
        if (lane === null || lane === undefined) return;
        const press = pressed;
        if (press.kind === 'progress') {
            const rect = lane.getBoundingClientRect();
            const along = isRtl(lane) ? rect.right - state.point.x : state.point.x - rect.left;
            const share =
                (along - x(press.home.start)) /
                Math.max(1, x(press.home.end + 1) - x(press.home.start));
            dragged.value = { key: press.key, place: press.home, progress: ganttProgressAt(share) };
            return;
        }
        const day = dayAt(lane, state.point.x);
        const delta = day - press.day;
        const task = byKey.value.get(press.key);
        // The bounds' first and last open days: a bar never lands on a closed bound.
        const lo = Number.isFinite(limits.value.start)
            ? ganttOpenDay(limits.value.start, days.value)
            : -Infinity;
        const hi = Number.isFinite(limits.value.end)
            ? ganttOpenDay(limits.value.end, days.value, -1)
            : Infinity;
        let place: GanttPlace;
        if (press.kind === 'move') {
            // Every kind of bar lands on an open day, inside the limits.
            const start = Math.max(lo, ganttOpenDay(press.home.start + delta, days.value));
            place =
                task?.milestone === true
                    ? { start, end: start }
                    : isPhase(press.key)
                      ? { start, end: start + (press.home.end - press.home.start) }
                      : ganttMoveTo(press.home, start, days.value);
        } else if (press.kind === 'start') {
            place = {
                start: Math.min(
                    Math.max(lo, ganttOpenDay(press.home.start + delta, days.value)),
                    press.home.end,
                ),
                end: press.home.end,
            };
        } else {
            place = {
                start: press.home.start,
                end: Math.max(
                    Math.min(hi, ganttOpenDay(press.home.end + delta, days.value, -1)),
                    press.home.start,
                ),
            };
        }
        if (place.end > hi) return;
        const part = press.kind === 'move' ? 'dates' : (press.kind as 'start' | 'end');
        const asked = `${part} ${place.start} ${place.end}`;
        if (press.asked === asked) return;
        press.asked = asked;
        const next = moveOf(press.key, place, part);
        // A place that cannot be drawn keeps the last one that could.
        if (next.refused !== undefined) return;
        dragged.value = { key: press.key, place: next.place, moved: next };
    },
    onDrop: () => {
        if (pressed?.kind === 'link') {
            pressed = null;
            linkDragDrop();
            return;
        }
        const current = dragged.value;
        const press = pressed;
        dragged.value = null;
        pressed = null;
        if (current === null || press === null) return;
        const task = byKey.value.get(current.key);
        if (task === undefined) return;
        if (press.kind === 'progress') {
            const home = ganttClampProgress(task.progress);
            if (current.progress === undefined || current.progress === home) return;
            ask(
                props.onChange,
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
                formatLabel(labels.value.ganttChartDone, {
                    percent: Math.round(current.progress * 100),
                }),
                { key: task.key, places: new Map(), progress: current.progress },
            );
            return;
        }
        if (current.place.start === press.home.start && current.place.end === press.home.end)
            return;
        if (current.moved === undefined) return;
        const change = ganttDatesChange(
            props.tasks,
            task.key,
            press.kind === 'move' ? 'dates' : (press.kind as 'start' | 'end'),
            current.moved,
            'pointer',
        );
        const words = placeWords(task.key, current.place, current.moved.pushed.length);
        ask(props.onChange, change, task.label, words, {
            key: task.key,
            places: new Map(current.moved.places),
        });
    },
    onCancel: () => {
        dragged.value = null;
        linkDrag.value = null;
        pressed = null;
    },
});

function onBarPointerdown(event: PointerEvent, task: T): void {
    if (!canEdit(task) || answerBusy.value || carry.value !== null) return;
    const home = homePlaces.value.get(task.key);
    const lane = timeOf(event.currentTarget as Element);
    if (home === undefined || lane === null) return;
    const target = event.target instanceof Element ? event.target : null;
    const edge = target?.closest<HTMLElement>('[data-slot="gantt-chart-grip"]')?.dataset.edge;
    const knob = target?.closest('[data-slot="gantt-chart-knob"]') !== null && target !== null;
    const dot = target?.closest<HTMLElement>('[data-slot="gantt-chart-link-dot"]');
    if (dot !== null && dot !== undefined) {
        if (props.onLink === undefined || isPhase(task.key)) return;
        linkDrag.value = {
            from: task.key,
            fromEnd: dot.dataset.edge === 'start' ? 'start' : 'end',
            target: null,
            toEnd: 'start',
            refused: false,
        };
        pressed = { key: task.key, kind: 'link', day: 0, home, width: 0 };
        drag.press(event, task.key, { origin: originOf(event.currentTarget as HTMLElement) });
        return;
    }
    const kind = knob ? 'progress' : edge === 'start' ? 'start' : edge === 'end' ? 'end' : 'move';
    if (kind === 'progress' && (task.milestone === true || isPhase(task.key))) return;
    pressed = {
        key: task.key,
        kind,
        day: dayAt(lane, event.clientX),
        home,
        width: x(home.end + 1) - x(home.start),
    };
    drag.press(event, task.key, { origin: originOf(event.currentTarget as HTMLElement) });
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
function onBarClick(task: T): void {
    select(task.key);
    focusRow(task.key);
}

// ---- drawing a link and moving in the plan by pointer --------------------------------------------

/** A link a pointer draws from a bar's end dot. */
const linkDrag = shallowRef<{
    from: string;
    fromEnd: 'start' | 'end';
    target: string | null;
    toEnd: 'start' | 'end';
    refused: boolean;
} | null>(null);
/** A move in the plan a pointer drags by the row's handle: the row it would land by, and how. */
const planDrag = shallowRef<{
    key: string;
    over: string | null;
    at: 'before' | 'into' | 'after';
} | null>(null);

/** The drawn row under a viewport point, by the rows' height. */
function rowAtPoint(y: number): DrawnRow | null {
    const box = body.value?.getBoundingClientRect();
    if (box === undefined) return null;
    const index = Math.floor((y - box.top) / Math.max(1, rowHeight.value));
    return rows.value[index] ?? null;
}
/** Whether `to` may come after `from`: a planned task, not a phase, not locked, not linked yet. */
function linkable(from: string, to: string): boolean {
    if (from === to) return false;
    const task = byKey.value.get(to);
    if (task === undefined || !canEdit(task) || isPhase(to) || !homePlaces.value.has(to)) {
        return false;
    }
    return !ganttLinks(task).some((link) => link.key === from);
}
function linkDragMove(point: { x: number; y: number }): void {
    const current = linkDrag.value;
    if (current === null) return;
    const row = rowAtPoint(point.y);
    const key = row?.kind === 'task' ? row.key : null;
    if (key === null || !linkable(current.from, key)) {
        linkDrag.value = { ...current, target: null, refused: false };
        return;
    }
    const bar = rowElement(key)
        ?.parentElement?.querySelector<HTMLElement>(
            '[data-slot="gantt-chart-bar"], [data-slot="gantt-chart-milestone"]',
        )
        ?.getBoundingClientRect();
    const middle = bar === undefined ? point.x : bar.left + bar.width / 2;
    const rtl = isRtl(body.value);
    const before = rtl ? point.x > middle : point.x < middle;
    const refused = ganttLoop(props.tasks, current.from, key) !== null;
    linkDrag.value = { ...current, target: key, toEnd: before ? 'start' : 'end', refused };
}
function linkDragDrop(): void {
    const current = linkDrag.value;
    linkDrag.value = null;
    if (current === null || current.target === null) return;
    if (current.refused) {
        say(labels.value.ganttChartLoop);
        return;
    }
    const kind = ganttLinkKind(current.fromEnd, current.toEnd);
    const from = byKey.value.get(current.from)?.label ?? '';
    const check = linkCheck(current.from, current.target, kind, 0);
    if (check.refused !== undefined) {
        sayAlert(refusalWords(check) ?? '');
        return;
    }
    ask(
        props.onLink,
        {
            action: 'add',
            from: current.from,
            to: current.target,
            kind,
            lag: 0,
            by: 'pointer',
            pushed: check.pushed,
        },
        byKey.value.get(current.target)?.label ?? '',
        ganttLinkWords({ key: current.from, kind, lag: 0 }, from, labels.value),
        null,
    );
}

function planDragMove(point: { y: number }): void {
    const current = planDrag.value;
    if (current === null) return;
    const row = rowAtPoint(point.y);
    const box = body.value?.getBoundingClientRect();
    if (row === null || row.kind !== 'task' || box === undefined) {
        planDrag.value = { ...current, over: null };
        return;
    }
    const index = rows.value.indexOf(row);
    const share = (point.y - box.top - index * rowHeight.value) / Math.max(1, rowHeight.value);
    const task = row.task!;
    const branch = ganttDescendants(props.tasks, current.key);
    if (row.key === current.key || branch.has(row.key)) {
        planDrag.value = { ...current, over: null };
        return;
    }
    // Into any task but a milestone or a locked one (under a locked phase too); else before or
    // after it.
    const into = task.milestone !== true && locks.value(row.key) === null;
    const at = share < 0.3 ? 'before' : share > 0.7 || !into ? 'after' : 'into';
    planDrag.value = { key: current.key, over: row.key, at: share < 0.5 && !into ? 'before' : at };
}
function planDragDrop(): void {
    const current = planDrag.value;
    planDrag.value = null;
    if (current === null || current.over === null) return;
    const task = byKey.value.get(current.key);
    const over = byKey.value.get(current.over);
    if (task === undefined || over === undefined) return;
    const siblings = (parent: string | null) =>
        props.tasks.filter(
            (each) => (each.parentKey ?? null) === parent && each.key !== current.key,
        );
    let parentKey: string | null;
    let index: number;
    if (current.at === 'into') {
        parentKey = over.key;
        index = siblings(over.key).length;
    } else {
        parentKey = byKey.value.has(over.parentKey ?? '') ? over.parentKey! : null;
        const list = siblings(parentKey);
        index = list.findIndex((each) => each.key === over.key) + (current.at === 'after' ? 1 : 0);
    }
    const from = treeCarryResolve(
        props.tasks,
        current.key,
        treeCarryHome(props.tasks, current.key),
    );
    if (parentKey === from.parentKey && index === from.index) return;
    // Never into a locked task, or one under a locked phase, as the keyboard refuses it.
    const into = parentKey === null ? undefined : byKey.value.get(parentKey);
    const lockedBy = into === undefined ? null : locks.value(into.key);
    if (into !== undefined && lockedBy !== null) {
        sayAlert(
            formatLabel(labels.value.treeNavRefused, {
                label: task.label,
                reason: formatLabel(labels.value.ganttChartLockedTask, {
                    label: byKey.value.get(lockedBy)?.label ?? into.label,
                }),
            }),
        );
        return;
    }
    const words = [
        formatLabel(labels.value.treeNavDroppedTop, {
            label: task.label,
            folder: '',
            position: index + 1,
            count: siblings(parentKey).length + 1,
        }),
    ];
    if (current.at === 'into' && !isPhase(over.key)) {
        words.push(formatLabel(labels.value.ganttChartBecomesPhase, { label: over.label }));
    }
    ask(
        props.onMove,
        { key: current.key, parentKey, index, by: 'pointer', from },
        task.label,
        words.join(', '),
        null,
    );
}

const planDrag_ = usePointerDrag(body, {
    containers: dragContainers,
    axis: 'y',
    reach: Number.MAX_SAFE_INTEGER,
    cursor: 'grabbing',
    onChange: (state: DragState) => {
        if (state.phase === 'dragging' && state.point !== null) planDragMove(state.point);
    },
    onDrop: () => planDragDrop(),
    onCancel: () => (planDrag.value = null),
});
function onHandlePointerdown(event: PointerEvent, task: T): void {
    if (!canEdit(task) || answerBusy.value || carry.value !== null || props.onMove === undefined) {
        return;
    }
    planDrag.value = { key: task.key, over: null, at: 'after' };
    planDrag_.press(event, task.key, { origin: originOf(event.currentTarget as HTMLElement) });
}

// ---- the dependencies panel and a pressed connector ------------------------------------------------

const depsOpen = ref(false);
const depsKey = ref<string | null>(null);
const depsPoint = ref<{ x: number; y: number }>({ x: 0, y: 0 });
function openDependencies(key: string): void {
    const element = rowElement(key);
    if (element !== null) depsPoint.value = startOf(element);
    depsKey.value = key;
    // After the menu has closed and handed its focus back.
    void nextTick(() => (depsOpen.value = true));
}
watch(depsOpen, (open) => {
    if (!open && depsKey.value !== null) focusRow(depsKey.value);
});
const depsTask = computed(() =>
    depsKey.value === null ? undefined : byKey.value.get(depsKey.value),
);
/** The panel's name, which its trigger carries: the shell names a panel by its trigger. */
const depsTitle = computed(() =>
    depsTask.value === undefined
        ? ''
        : formatLabel(labels.value.ganttChartDependenciesOf, { label: depsTask.value.label }),
);
const depsLinks = computed(() => {
    const task = depsTask.value;
    if (task === undefined) return [];
    return ganttLinks(task)
        .filter((link) => byKey.value.has(link.key))
        .map((link) => ({
            link,
            words: ganttLinkWords(link, byKey.value.get(link.key)!.label, labels.value),
        }));
});
const kindOptions = computed(() => [
    { value: 'FS' as GanttLinkKind, label: labels.value.ganttChartKindFS },
    { value: 'SS' as GanttLinkKind, label: labels.value.ganttChartKindSS },
    { value: 'FF' as GanttLinkKind, label: labels.value.ganttChartKindFF },
    { value: 'SF' as GanttLinkKind, label: labels.value.ganttChartKindSF },
]);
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
    const from = byKey.value.get(link.key)?.label ?? '';
    const check = linkCheck(link.key, to, kind, lag);
    if (check.refused !== undefined) {
        sayAlert(refusalWords(check) ?? '');
        return;
    }
    ask(
        props.onLink,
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
        byKey.value.get(to)?.label ?? '',
        ganttLinkWords({ key: link.key, kind, lag }, from, labels.value),
        null,
    );
}
/** Writes a typed lag, in working days; an emptied field writes nothing and shows the lag again. */
function commitLag(to: string, link: GanttResolvedLink, element: HTMLInputElement): void {
    const lag = lagOf(element.value);
    if (lag === null) {
        element.value = String(link.lag);
        return;
    }
    changeLink(to, link, { lag });
}
/** Takes a link out, from the panel or a pressed connector. */
function removeLink(from: string, to: string): void {
    const task = byKey.value.get(to);
    const link =
        task === undefined ? undefined : ganttLinks(task).find((each) => each.key === from);
    if (task === undefined || link === undefined) return;
    ask(
        props.onLink,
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
        formatLabel(labels.value.ganttChartLinkRemoved, {
            label: byKey.value.get(from)?.label ?? '',
        }),
        null,
    );
}

const pressedLink = ref<{ from: string; to: string } | null>(null);
const linkMenuOpen = ref(false);
const linkMenuPoint = ref<{ x: number; y: number } | null>(null);
function onConnectorClick(event: MouseEvent, key: string): void {
    const [from, to] = key.split('>') as [string, string];
    const task = byKey.value.get(to);
    if (task === undefined || !canEdit(task) || props.onLink === undefined) return;
    pressedLink.value = { from, to };
    linkMenuPoint.value = { x: event.clientX, y: event.clientY };
    linkMenuOpen.value = true;
}
watch(linkMenuOpen, (open) => {
    if (!open) pressedLink.value = null;
});
const linkMenuActions = computed<RowMenuAction[]>(() => {
    const current = pressedLink.value;
    if (current === null) return [];
    return [
        {
            label: labels.value.ganttChartRemoveLink,
            testid: 'gantt-chart-remove-link',
            handler: () => removeLink(current.from, current.to),
        },
    ];
});

// ---- printing and pinching ----------------------------------------------------------------------------

function beforePrint(): void {
    printing.value = true;
}
function afterPrint(): void {
    printing.value = false;
}
onMounted(() => {
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);
});

/** Two fingers on the time step the scale: apart zooms in, together zooms out (G-3). */
const touches = new Map<number, { x: number; y: number }>();
let pinchFrom = 0;
const spread = () => {
    const [a, b] = [...touches.values()];
    return a === undefined || b === undefined ? 0 : Math.hypot(a.x - b.x, a.y - b.y);
};
function onScrollPointerdown(event: PointerEvent): void {
    if (event.pointerType !== 'touch') return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size === 2) pinchFrom = spread();
}
function onScrollPointermove(event: PointerEvent): void {
    if (!touches.has(event.pointerId)) return;
    touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches.size !== 2 || pinchFrom <= 0) return;
    const ratio = spread() / pinchFrom;
    if (ratio > 1.3 || ratio < 0.77) {
        const [a, b] = [...touches.values()];
        zoom(ratio > 1 ? -1 : 1, a === undefined || b === undefined ? undefined : (a.x + b.x) / 2);
        pinchFrom = spread();
    }
}
function onScrollPointerup(event: PointerEvent): void {
    touches.delete(event.pointerId);
    if (touches.size < 2) pinchFrom = 0;
}

const columnDefs = computed(() =>
    (['start', 'end', 'duration', 'progress', 'assignee'] as const).map((key) => ({
        key,
        label: columnTitle(key),
    })),
);

// ---- the separator --------------------------------------------------------------------------------

const boxWidth = ref(0);
const maxColumn = computed(() =>
    Math.max(GANTT_CHART_COLUMN_MIN, Math.floor((boxWidth.value || 640) / 2)),
);
const columnPx = computed(() => {
    const least = GANTT_CHART_COLUMN_MIN + columns.value.length * GANTT_CHART_COLUMN_SIZE;
    return Math.max(least, Math.min(maxColumn.value, columnWidth.value));
});
onMounted(() => (boxWidth.value = root.value?.getBoundingClientRect().width ?? 0));
function onSeparatorKeydown(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const rtl = isRtl(event.currentTarget as Element);
    let next: number | null = null;
    if (event.key === 'ArrowLeft')
        next = columnPx.value + (rtl ? 1 : -1) * GANTT_CHART_SEPARATOR_STEP;
    else if (event.key === 'ArrowRight')
        next = columnPx.value + (rtl ? -1 : 1) * GANTT_CHART_SEPARATOR_STEP;
    else if (event.key === 'Home') next = GANTT_CHART_COLUMN_MIN;
    else if (event.key === 'End') next = maxColumn.value;
    if (next === null) return;
    event.preventDefault();
    const clamped = Math.max(GANTT_CHART_COLUMN_MIN, Math.min(maxColumn.value, next));
    if (clamped !== columnWidth.value) columnWidth.value = clamped;
}
let separatorStart: { x: number; width: number; rtl: boolean } | null = null;
const separatorDragging = ref(false);
function onSeparatorPointerdown(event: PointerEvent): void {
    if (event.button !== 0) return;
    const element = event.currentTarget as HTMLElement;
    separatorStart = { x: event.clientX, width: columnPx.value, rtl: isRtl(element) };
    separatorDragging.value = true;
    element.setPointerCapture?.(event.pointerId);
}
function onSeparatorPointermove(event: PointerEvent): void {
    if (separatorStart === null) return;
    const delta = (event.clientX - separatorStart.x) * (separatorStart.rtl ? -1 : 1);
    columnWidth.value = Math.max(
        GANTT_CHART_COLUMN_MIN,
        Math.min(maxColumn.value, Math.round(separatorStart.width + delta)),
    );
}
function onSeparatorPointerup(): void {
    separatorStart = null;
    separatorDragging.value = false;
}

// ---- the head ------------------------------------------------------------------------------------

const scaleOptions = computed(() => [
    { value: 'day' as GanttScale, label: labels.value.ganttChartScaleDay },
    { value: 'week' as GanttScale, label: labels.value.ganttChartScaleWeek },
    { value: 'month' as GanttScale, label: labels.value.ganttChartScaleMonth },
    { value: 'quarter' as GanttScale, label: labels.value.ganttChartScaleQuarter },
]);
function goToday(): void {
    const at = todayDay.value;
    const box = scroller.value;
    if (at === null || box === null) return;
    box.scrollLeft = (isRtl(box) ? -1 : 1) * Math.max(0, x(at) - 3 * dayWidth.value);
}

/** ISO week number of a day. */
function weekNumber(day: number): number {
    const thursday = day + 3 - ((ganttWeekday(day) + 6) % 7);
    const year = new Date(thursday * 86_400_000).getUTCFullYear();
    const first = Math.round(Date.UTC(year, 0, 4) / 86_400_000);
    return 1 + Math.round((thursday - first - 3 + ((ganttWeekday(first) + 6) % 7)) / 7);
}

const headMarks = computed(() => {
    const upper: { key: string; at: number; text: string }[] = [];
    const lower: { key: string; at: number; text: string }[] = [];
    const rules: number[] = [];
    const { start, end } = range.value;
    for (let day = start; day <= end; day += 1) {
        const date = new Date(day * 86_400_000);
        const first = date.getUTCDate() === 1;
        const month = date.getUTCMonth();
        if (scale.value === 'day') {
            if (first || day === start)
                upper.push({ key: `u${day}`, at: x(day), text: monthText.value.format(date) });
            lower.push({ key: `l${day}`, at: x(day), text: String(date.getUTCDate()) });
        } else if (scale.value === 'week') {
            if (first || day === start)
                upper.push({ key: `u${day}`, at: x(day), text: monthText.value.format(date) });
            if (ganttWeekday(day) === weekStartDay.value) {
                lower.push({
                    key: `l${day}`,
                    at: x(day),
                    text: formatLabel(labels.value.ganttChartWeek, { week: weekNumber(day) }),
                });
                rules.push(x(day));
            }
        } else if (scale.value === 'month') {
            if ((first && month === 0) || day === start) {
                upper.push({ key: `u${day}`, at: x(day), text: String(date.getUTCFullYear()) });
            }
            if (first || day === start) {
                lower.push({ key: `l${day}`, at: x(day), text: monthShort.value.format(date) });
                if (first) rules.push(x(day));
            }
        } else {
            if ((first && month % 3 === 0) || day === start) {
                upper.push({
                    key: `u${day}`,
                    at: x(day),
                    text: formatLabel(labels.value.ganttChartQuarter, {
                        quarter: Math.floor(month / 3) + 1,
                        year: date.getUTCFullYear(),
                    }),
                });
            }
            if (first) {
                lower.push({ key: `l${day}`, at: x(day), text: monthShort.value.format(date) });
                rules.push(x(day));
            }
        }
    }
    return { upper, lower, rules };
});

/** The weekends (day scale) and closed days (day and week scales) as runs of px. */
const shading = computed(() => {
    const weekends: { at: number; width: number }[] = [];
    const closures: { at: number; width: number }[] = [];
    if (dayWidth.value < GANTT_CHART_HATCH_MIN) return { weekends, closures };
    for (let day = range.value.start; day <= range.value.end; day += 1) {
        if (days.value.closed(day)) closures.push({ at: x(day), width: dayWidth.value });
        else if (scale.value === 'day' && !days.value.open(day))
            weekends.push({ at: x(day), width: dayWidth.value });
    }
    return { weekends, closures };
});

// ---- the bars and the connectors -----------------------------------------------------------------

const carriedKey = computed(() => (carry.value?.kind === 'dates' ? carry.value.key : null));
const movingKeys = computed(() => new Set(moved.value.places.keys()));

function barBox(key: string): { start: number; width: number } | null {
    const place = places.value.get(key);
    if (place === undefined) return null;
    const start = x(place.start);
    return { start, width: Math.max(GANTT_CHART_BAR_MIN, x(place.end + 1) - start) };
}
function homeBox(key: string): { start: number; width: number } | null {
    const place = homePlaces.value.get(key);
    if (place === undefined) return null;
    const start = x(place.start);
    return { start, width: Math.max(GANTT_CHART_BAR_MIN, x(place.end + 1) - start) };
}
function baselineBox(task: T): { start: number; width: number } | null {
    if (!baseline.value || task.baseline === undefined) return null;
    const start = ganttDayNumber(task.baseline.start);
    if (start === null) return null;
    const end = Math.max(start, ganttDayNumber(task.baseline.end) ?? start);
    return { start: x(start), width: Math.max(GANTT_CHART_BAR_MIN, x(end + 1) - x(start)) };
}
/** Whether a bar's title fits inside it, at about 6.5px a character and its padding. */
const fits = (task: T, width: number) => task.label.length * 6.5 + 14 < width;

const connectors = computed(() => {
    const out: {
        key: string;
        d: string;
        arrow: string;
        selected: boolean;
        critical: boolean;
        lag: { x: number; y: number; text: string } | null;
    }[] = [];
    const height = rowHeight.value;
    for (const task of props.tasks) {
        const to = rowIndex.value.get(task.key);
        const toBox = barBox(task.key);
        if (to === undefined || toBox === null) continue;
        for (const link of ganttLinks(task)) {
            const from = rowIndex.value.get(link.key);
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
            const crit =
                schedule.value !== null &&
                schedule.value.critical.has(task.key) &&
                schedule.value.critical.has(link.key);
            const turn = points[2] ?? points[1]!;
            out.push({
                key: `${link.key}>${task.key}`,
                d: ganttRoutePath(points),
                arrow,
                selected:
                    (pressedLink.value?.from === link.key && pressedLink.value.to === task.key) ||
                    selected.value === task.key ||
                    selected.value === link.key,
                critical: crit,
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
});

const preview = computed(() => {
    const pointer = linkDrag.value;
    if (pointer !== null && pointer.target !== null && !pointer.refused) {
        const from = rowIndex.value.get(pointer.from);
        const to = rowIndex.value.get(pointer.target);
        const a = barBox(pointer.from);
        const b = barBox(pointer.target);
        if (from === undefined || to === undefined || a === null || b === null) return null;
        return ganttRoutePath(
            ganttRoute(
                { start: a.start, end: a.start + a.width, row: from },
                { start: b.start, end: b.start + b.width, row: to },
                ganttLinkKind(pointer.fromEnd, pointer.toEnd),
                rowHeight.value,
            ),
        );
    }
    const current = carry.value;
    if (current?.kind !== 'link' || current.target === null) return null;
    const from = rowIndex.value.get(current.key);
    const to = rowIndex.value.get(current.target);
    const a = barBox(current.key);
    const b = barBox(current.target);
    if (from === undefined || to === undefined || a === null || b === null) return null;
    return ganttRoutePath(
        ganttRoute(
            { start: a.start, end: a.start + a.width, row: from },
            { start: b.start, end: b.start + b.width, row: to },
            kindOf(current),
            rowHeight.value,
        ),
    );
});
const linkTarget = computed(() => (carry.value?.kind === 'link' ? carry.value.target : null));
const planInto = computed(() => {
    if (planDrag.value?.at === 'into') return planDrag.value.over;
    const current = carry.value;
    if (current?.kind !== 'plan') return null;
    return treeCarryResolve(props.tasks, current.key, current.place).parentKey;
});

function columnText(task: T, column: GanttColumn): string {
    const place = places.value.get(task.key);
    switch (column) {
        case 'start':
            return place === undefined ? '' : short(place.start);
        case 'end':
            return place === undefined || task.milestone === true ? '' : short(place.end);
        case 'duration':
            return place === undefined
                ? ''
                : String(ganttWorkDayCount(place.start, place.end, days.value));
        case 'progress':
            return place === undefined || task.milestone === true
                ? ''
                : `${Math.round((progressOf.value.get(task.key) ?? 0) * 100)}%`;
        default:
            return task.assignee?.name ?? '';
    }
}
const columnTitle = (column: GanttColumn) =>
    ({
        start: labels.value.ganttChartStart,
        end: labels.value.ganttChartEnd,
        duration: labels.value.ganttChartDuration,
        progress: labels.value.ganttChartProgress,
        assignee: labels.value.ganttChartAssignee,
    })[column];

function scopeOf(task: T): GanttTaskScope<T> {
    const place = places.value.get(task.key);
    return {
        task,
        start: place === undefined ? undefined : ganttDate(place.start),
        end: place === undefined ? undefined : ganttDate(place.end),
        moving: movingKeys.value.has(task.key) || carry.value?.key === task.key,
    };
}

const hintKind = computed(() => carry.value?.kind ?? null);
const linkKindWords = computed(() => {
    const current = carry.value;
    if (current?.kind !== 'link') return '';
    return kindOptions.value.find((option) => option.value === kindOf(current))?.label ?? '';
});

onBeforeUnmount(() => {
    window.removeEventListener('beforeprint', beforePrint);
    window.removeEventListener('afterprint', afterPrint);
    carryGuard.dispose();
    clearTimeout(prefixTimer);
    clearTimeout(focusCheck);
    resize?.disconnect();
});

function rootAttrs(): Record<string, unknown> {
    return consumerFirst(
        { ...attrs },
        { onKeydown, onFocusin, onFocusout, onContextmenu, onWheel },
    );
}
const rootClass = computed(() =>
    cn(GANTT_CHART_ROOT, props.surface === 'page' && GANTT_CHART_ON_PAGE, props.class),
);
const treeLabel = computed(() => props.label ?? labels.value.ganttChartTasks);
</script>

<template>
    <div
        ref="root"
        v-bind="rootAttrs()"
        data-slot="gantt-chart"
        :data-scale="scale"
        :class="rootClass"
        :style="{ '--brix-gantt-col': `${columnPx}px` }"
    >
        <div v-if="toolbar" data-slot="gantt-chart-toolbar" :class="GANTT_CHART_TOOLBAR">
            <span v-if="label" :class="GANTT_CHART_TITLE">{{ label }}</span>
            <SegmentedChoice
                :model-value="scale"
                :options="scaleOptions"
                :group-label="labels.ganttChartScale"
                testid-prefix="gantt-chart-scale"
                @update:model-value="(value: GanttScale) => (scaleModel = value)"
            />
            <Button variant="outline" size="sm" data-slot="gantt-chart-today" @click="goToday">{{
                labels.calendarViewTodayLabel
            }}</Button>
            <Button
                variant="outline"
                size="sm"
                data-slot="gantt-chart-critical-toggle"
                :aria-pressed="critical ? 'true' : 'false'"
                @click="critical = !critical"
                >{{ labels.ganttChartCritical }}</Button
            >
            <Button
                variant="outline"
                size="sm"
                data-slot="gantt-chart-baseline-toggle"
                :aria-pressed="baseline ? 'true' : 'false'"
                @click="baseline = !baseline"
                >{{ labels.ganttChartBaseline }}</Button
            >
            <ColumnMenu
                :visible-keys="columns"
                :columns="columnDefs"
                keep-order
                reorder
                compact
                @update:visible-keys="(keys: string[]) => (columns = keys as GanttColumn[])"
            />
            <span
                v-if="editable && onAdd && tasks.length === 0"
                data-slot="gantt-chart-add-first"
                :class="GANTT_CHART_SLOT_BOX"
                ><Button variant="outline" size="sm" @click="startAdding(null, null)">{{
                    labels.ganttChartAddTask
                }}</Button></span
            >
        </div>
        <div :class="GANTT_CHART_BOX">
            <div
                ref="scroller"
                data-slot="gantt-chart-scroll"
                :class="GANTT_CHART_SCROLL"
                :style="{ scrollPaddingInline: `${columnPx + 18}px 18px` }"
                @pointerdown="onScrollPointerdown"
                @pointermove="onScrollPointermove"
                @pointerup="onScrollPointerup"
                @pointercancel="onScrollPointerup"
            >
                <div :class="GANTT_CHART_CONTENT">
                    <div aria-hidden="true" data-slot="gantt-chart-head" :class="GANTT_CHART_HEAD">
                        <div :class="GANTT_CHART_HEAD_NAME">
                            <span :class="GANTT_CHART_HEAD_TITLE">{{ treeLabel }}</span>
                            <span
                                v-for="column in columns"
                                :key="column"
                                :class="GANTT_CHART_COLUMN"
                                >{{ columnTitle(column) }}</span
                            >
                        </div>
                        <div :class="GANTT_CHART_CELL">
                            <div :class="GANTT_CHART_TIME" :style="{ width: `${timeWidth}px` }">
                                <span
                                    v-for="at in headMarks.rules"
                                    :key="`r${at}`"
                                    :class="GANTT_CHART_HEAD_RULE"
                                    :style="{ insetInlineStart: `${at}px` }"
                                />
                                <span
                                    v-for="mark in headMarks.upper"
                                    :key="mark.key"
                                    :class="cn(GANTT_CHART_HEAD_MARK, GANTT_CHART_HEAD_UPPER)"
                                    :style="{ insetInlineStart: `${mark.at}px` }"
                                    >{{ mark.text }}</span
                                >
                                <span
                                    v-for="mark in headMarks.lower"
                                    :key="mark.key"
                                    :class="cn(GANTT_CHART_HEAD_MARK, GANTT_CHART_HEAD_LOWER)"
                                    :style="{ insetInlineStart: `${mark.at}px` }"
                                    >{{ mark.text }}</span
                                >
                                <span
                                    v-if="
                                        todayDay !== null &&
                                        todayDay >= range.start &&
                                        todayDay <= range.end
                                    "
                                    data-slot="gantt-chart-now-dot"
                                    :class="GANTT_CHART_NOW_DOT"
                                    :style="{
                                        insetInlineStart: `${x(todayDay) + dayWidth / 2 - 1}px`,
                                        top: 'auto',
                                        bottom: '-4px',
                                    }"
                                />
                            </div>
                        </div>
                    </div>
                    <div
                        ref="body"
                        role="tree"
                        :aria-label="treeLabel"
                        data-slot="gantt-chart-tree"
                        :class="GANTT_CHART_BODY"
                    >
                        <div aria-hidden="true" :class="GANTT_CHART_BACKDROP">
                            <div :class="GANTT_CHART_TIME" :style="{ width: `${timeWidth}px` }">
                                <div
                                    :class="GANTT_CHART_GRID"
                                    :style="{
                                        insetInlineStart: 0,
                                        width: `${timeWidth}px`,
                                        backgroundImage: `repeating-linear-gradient(to right, var(--border) 0 1px, transparent 1px ${dayWidth}px)`,
                                    }"
                                />
                                <span
                                    v-for="run in shading.weekends"
                                    :key="`w${run.at}`"
                                    data-slot="gantt-chart-weekend"
                                    :class="GANTT_CHART_WEEKEND"
                                    :style="{
                                        insetInlineStart: `${run.at}px`,
                                        width: `${run.width}px`,
                                    }"
                                />
                                <span
                                    v-for="run in shading.closures"
                                    :key="`c${run.at}`"
                                    data-slot="gantt-chart-closed"
                                    :class="GANTT_CHART_CLOSED"
                                    :style="{
                                        insetInlineStart: `${run.at}px`,
                                        width: `${run.width}px`,
                                    }"
                                />
                                <svg
                                    data-slot="gantt-chart-links"
                                    :class="GANTT_CHART_LINKS"
                                    :width="timeWidth"
                                    :height="rows.length * rowHeight"
                                    :style="{ insetInlineStart: 0 }"
                                >
                                    <g
                                        v-for="link in connectors"
                                        :key="link.key"
                                        data-slot="gantt-chart-link"
                                        :data-link="link.key"
                                    >
                                        <path
                                            v-if="editable && onLink"
                                            :d="link.d"
                                            data-slot="gantt-chart-link-hit"
                                            :class="GANTT_CHART_LINK_HIT"
                                            @click="onConnectorClick($event, link.key)"
                                        />
                                        <path
                                            :d="link.d"
                                            :class="
                                                cn(
                                                    GANTT_CHART_LINK,
                                                    link.critical && GANTT_CHART_LINK_CRITICAL,
                                                    link.selected && GANTT_CHART_LINK_SELECTED,
                                                )
                                            "
                                        />
                                        <path
                                            :d="link.arrow"
                                            :class="
                                                cn(
                                                    GANTT_CHART_ARROW,
                                                    link.critical && GANTT_CHART_ARROW_CRITICAL,
                                                    link.selected && GANTT_CHART_ARROW_SELECTED,
                                                )
                                            "
                                        />
                                    </g>
                                    <path
                                        v-if="preview"
                                        data-slot="gantt-chart-preview"
                                        :d="preview"
                                        :class="GANTT_CHART_PREVIEW"
                                    />
                                </svg>
                                <span
                                    v-for="link in connectors.filter((each) => each.lag !== null)"
                                    :key="`lag-${link.key}`"
                                    data-slot="gantt-chart-lag"
                                    :class="GANTT_CHART_LAG"
                                    :style="{
                                        insetInlineStart: `${link.lag!.x + 3}px`,
                                        top: `${link.lag!.y}px`,
                                    }"
                                    >{{ link.lag!.text }}</span
                                >
                                <span
                                    v-if="
                                        todayDay !== null &&
                                        todayDay >= range.start &&
                                        todayDay <= range.end
                                    "
                                    data-slot="gantt-chart-now"
                                    :class="GANTT_CHART_NOW"
                                    :style="{ insetInlineStart: `${x(todayDay) + dayWidth / 2}px` }"
                                />
                            </div>
                        </div>
                        <div
                            v-for="row in rows"
                            :key="row.key"
                            role="none"
                            data-slot="gantt-chart-row"
                            :aria-hidden="
                                row.kind === 'add' && row.key !== `${id}-adding`
                                    ? 'true'
                                    : undefined
                            "
                            :class="GANTT_CHART_ROW"
                        >
                            <template v-if="row.kind === 'task'">
                                <div
                                    role="treeitem"
                                    data-slot="gantt-chart-name"
                                    :data-task="row.key"
                                    :data-selected="selected === row.key ? '' : undefined"
                                    :data-carried="carry?.key === row.key ? '' : undefined"
                                    :tabindex="tabStop === row.key ? 0 : -1"
                                    :aria-level="row.level"
                                    :aria-setsize="row.tree!.setSize"
                                    :aria-posinset="row.tree!.position"
                                    :aria-expanded="
                                        row.tree!.hasChildren
                                            ? row.tree!.open
                                                ? 'true'
                                                : 'false'
                                            : undefined
                                    "
                                    :aria-selected="selected === row.key ? 'true' : 'false'"
                                    :aria-disabled="isOff(row.task!) ? 'true' : undefined"
                                    :aria-label="nameOf(row.task!)"
                                    :aria-describedby="
                                        describe(row.task!) ? `${id}-d-${row.key}` : undefined
                                    "
                                    :aria-busy="pending?.key === row.key ? 'true' : undefined"
                                    :class="
                                        cn(
                                            GANTT_CHART_NAME,
                                            selected === row.key
                                                ? GANTT_CHART_NAME_SELECTED
                                                : GANTT_CHART_NAME_HOVER,
                                            planInto === row.key && GANTT_CHART_NAME_INTO,
                                            planDrag?.over === row.key &&
                                                planDrag.at === 'before' &&
                                                GANTT_CHART_DROP_BEFORE,
                                            planDrag?.over === row.key &&
                                                planDrag.at === 'after' &&
                                                GANTT_CHART_DROP_AFTER,
                                            carry?.kind === 'plan' &&
                                                carry.key === row.key &&
                                                GANTT_CHART_NAME_LIFTED,
                                            isOff(row.task!) && GANTT_CHART_NAME_DISABLED,
                                        )
                                    "
                                    :style="{ paddingInlineStart: `${4 + (row.level - 1) * 20}px` }"
                                    @click="select(row.key)"
                                    @dblclick="
                                        isOff(row.task!) ? undefined : emit('task-open', row.task!)
                                    "
                                >
                                    <button
                                        v-if="row.tree!.hasChildren"
                                        type="button"
                                        tabindex="-1"
                                        aria-hidden="true"
                                        data-slot="gantt-chart-toggle"
                                        :class="GANTT_CHART_TOGGLE"
                                        @mousedown.prevent
                                        @click.stop="setOpen(row.key, !row.tree!.open)"
                                    >
                                        <span
                                            :class="
                                                cn(
                                                    GANTT_CHART_TOGGLE_GLYPH,
                                                    row.tree!.open
                                                        ? GANTT_CHART_TOGGLE_OPEN
                                                        : GANTT_CHART_TOGGLE_SHUT,
                                                )
                                            "
                                            ><CaretGlyph
                                                direction="right"
                                                :class="GANTT_CHART_CARET"
                                        /></span>
                                    </button>
                                    <span v-else :class="GANTT_CHART_TOGGLE_SPACER" />
                                    <span
                                        v-if="editable && onMove && canEdit(row.task!)"
                                        aria-hidden="true"
                                        data-slot="gantt-chart-handle"
                                        :class="GANTT_CHART_HANDLE"
                                        @pointerdown="onHandlePointerdown($event, row.task!)"
                                        ><GripVerticalIcon :class="GANTT_CHART_HANDLE_GLYPH"
                                    /></span>
                                    <span
                                        v-if="describe(row.task!)"
                                        :id="`${id}-d-${row.key}`"
                                        hidden
                                        >{{ describe(row.task!) }}</span
                                    >
                                    <span
                                        :class="
                                            cn(
                                                GANTT_CHART_LABEL,
                                                row.tree!.hasChildren && GANTT_CHART_LABEL_PHASE,
                                            )
                                        "
                                    >
                                        <slot name="task" v-bind="scopeOf(row.task!)">{{
                                            row.task!.label
                                        }}</slot>
                                    </span>
                                    <LockIcon
                                        v-if="lockShown(row.task!)"
                                        aria-hidden="true"
                                        data-slot="gantt-chart-lock"
                                        :class="GANTT_CHART_LOCK"
                                    />
                                    <span
                                        v-for="column in columns"
                                        :key="column"
                                        aria-hidden="true"
                                        data-slot="gantt-chart-column"
                                        :class="
                                            cn(
                                                GANTT_CHART_COLUMN,
                                                (selected === row.key || planInto === row.key) &&
                                                    GANTT_CHART_COLUMN_STRONG,
                                            )
                                        "
                                        >{{ columnText(row.task!, column) }}</span
                                    >
                                </div>
                                <div aria-hidden="true" :class="GANTT_CHART_CELL">
                                    <div
                                        data-slot="gantt-chart-lane"
                                        :class="GANTT_CHART_LANE"
                                        :style="{ width: `${timeWidth}px` }"
                                    >
                                        <template v-if="barBox(row.key) !== null">
                                            <template
                                                v-if="row.tree!.hasChildren && !row.task!.milestone"
                                            >
                                                <div
                                                    data-slot="gantt-chart-summary"
                                                    :class="
                                                        cn(
                                                            GANTT_CHART_SUMMARY,
                                                            canEdit(row.task!) &&
                                                                GANTT_CHART_BAR_MOVABLE,
                                                            schedule?.critical.has(row.key) &&
                                                                GANTT_CHART_CRITICAL,
                                                        )
                                                    "
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start}px`,
                                                        width: `${barBox(row.key)!.width}px`,
                                                    }"
                                                    @pointerdown="
                                                        onBarPointerdown($event, row.task!)
                                                    "
                                                    @click="onBarClick(row.task!)"
                                                >
                                                    <span
                                                        :class="GANTT_CHART_SUMMARY_DONE"
                                                        :style="{
                                                            width: `${(progressOf.get(row.key) ?? 0) * 100}%`,
                                                        }"
                                                    />
                                                </div>
                                            </template>
                                            <template v-else-if="row.task!.milestone">
                                                <span
                                                    :class="GANTT_CHART_AFTER_PLATE"
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start - 2}px`,
                                                        width: `${dayWidth + 4}px`,
                                                    }"
                                                />
                                                <span
                                                    data-slot="gantt-chart-milestone"
                                                    :class="
                                                        cn(
                                                            GANTT_CHART_MILESTONE,
                                                            canEdit(row.task!) &&
                                                                GANTT_CHART_BAR_MOVABLE,
                                                            selected === row.key &&
                                                                GANTT_CHART_ACTIVE,
                                                            schedule?.critical.has(row.key) &&
                                                                GANTT_CHART_CRITICAL,
                                                            carriedKey === row.key &&
                                                                GANTT_CHART_LIFTED,
                                                        )
                                                    "
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start + dayWidth / 2}px`,
                                                    }"
                                                    @pointerdown="
                                                        onBarPointerdown($event, row.task!)
                                                    "
                                                    @click="onBarClick(row.task!)"
                                                />
                                                <span
                                                    :class="GANTT_CHART_AFTER"
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start + dayWidth / 2 + 12}px`,
                                                    }"
                                                    >{{ row.task!.label }}</span
                                                >
                                            </template>
                                            <template v-else>
                                                <span
                                                    v-if="
                                                        dragged?.key === row.key && homeBox(row.key)
                                                    "
                                                    :class="
                                                        cn(
                                                            GANTT_CHART_BAR,
                                                            GANTT_CHART_EDGE,
                                                            blockTone(row.task!.tone ?? 'info')
                                                                .wash,
                                                            GANTT_CHART_GHOST,
                                                        )
                                                    "
                                                    :style="{
                                                        ...blockTone(row.task!.tone ?? 'info')
                                                            .style,
                                                        insetInlineStart: `${homeBox(row.key)!.start}px`,
                                                        width: `${homeBox(row.key)!.width}px`,
                                                    }"
                                                />
                                                <span
                                                    :class="
                                                        cn(
                                                            GANTT_CHART_PLATE,
                                                            baselineBox(row.task!) &&
                                                                GANTT_CHART_PLATE_BASELINE,
                                                        )
                                                    "
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start}px`,
                                                        width: `${barBox(row.key)!.width}px`,
                                                    }"
                                                />
                                                <span
                                                    v-if="baselineBox(row.task!)"
                                                    data-slot="gantt-chart-baseline"
                                                    :class="GANTT_CHART_BASELINE"
                                                    :style="{
                                                        insetInlineStart: `${baselineBox(row.task!)!.start}px`,
                                                        width: `${baselineBox(row.task!)!.width}px`,
                                                    }"
                                                />
                                                <div
                                                    data-slot="gantt-chart-bar"
                                                    :data-task="row.key"
                                                    :class="
                                                        cn(
                                                            GANTT_CHART_BAR,
                                                            blockTone(row.task!.tone ?? 'info')
                                                                .wash,
                                                            GANTT_CHART_EDGE,
                                                            baselineBox(row.task!) &&
                                                                GANTT_CHART_BAR_BASELINE,
                                                            canEdit(row.task!) &&
                                                                GANTT_CHART_BAR_MOVABLE,
                                                            schedule?.critical.has(row.key) &&
                                                                GANTT_CHART_CRITICAL,
                                                            selected === row.key &&
                                                                GANTT_CHART_ACTIVE,
                                                            selected === row.key &&
                                                                canEdit(row.task!) &&
                                                                carry === null &&
                                                                GANTT_CHART_BAR_OPEN,
                                                            (carriedKey === row.key ||
                                                                dragged?.key === row.key) &&
                                                                GANTT_CHART_LIFTED,
                                                            linkTarget === row.key &&
                                                                GANTT_CHART_LIFTED,
                                                            linkDrag?.target === row.key &&
                                                                (linkDrag.refused
                                                                    ? GANTT_CHART_REFUSED
                                                                    : GANTT_CHART_LIFTED),
                                                        )
                                                    "
                                                    :style="{
                                                        ...blockTone(row.task!.tone ?? 'info')
                                                            .style,
                                                        insetInlineStart: `${barBox(row.key)!.start}px`,
                                                        width: `${barBox(row.key)!.width}px`,
                                                    }"
                                                    @pointerdown="
                                                        onBarPointerdown($event, row.task!)
                                                    "
                                                    @click="onBarClick(row.task!)"
                                                    @dblclick="
                                                        isOff(row.task!)
                                                            ? undefined
                                                            : emit('task-open', row.task!)
                                                    "
                                                >
                                                    <span
                                                        v-if="
                                                            fits(row.task!, barBox(row.key)!.width)
                                                        "
                                                        :class="GANTT_CHART_BAR_TITLE"
                                                        ><slot
                                                            name="bar"
                                                            v-bind="scopeOf(row.task!)"
                                                            >{{ row.task!.label }}</slot
                                                        ></span
                                                    >
                                                    <span
                                                        data-slot="gantt-chart-progress"
                                                        :class="GANTT_CHART_PROGRESS"
                                                        :style="{
                                                            width: `${(progressOf.get(row.key) ?? 0) * 100}%`,
                                                        }"
                                                    />
                                                    <template
                                                        v-if="
                                                            selected === row.key &&
                                                            canEdit(row.task!) &&
                                                            carry === null &&
                                                            onLink
                                                        "
                                                    >
                                                        <span
                                                            data-slot="gantt-chart-link-dot"
                                                            data-edge="start"
                                                            :class="
                                                                cn(
                                                                    GANTT_CHART_LINK_DOT,
                                                                    GANTT_CHART_LINK_DOT_START,
                                                                )
                                                            "
                                                        />
                                                        <span
                                                            data-slot="gantt-chart-link-dot"
                                                            data-edge="end"
                                                            :class="
                                                                cn(
                                                                    GANTT_CHART_LINK_DOT,
                                                                    GANTT_CHART_LINK_DOT_END,
                                                                )
                                                            "
                                                        />
                                                    </template>
                                                    <template
                                                        v-if="
                                                            selected === row.key &&
                                                            canEdit(row.task!) &&
                                                            carry === null &&
                                                            barBox(row.key)!.width >= GRIP_MIN
                                                        "
                                                    >
                                                        <span
                                                            data-slot="gantt-chart-grip"
                                                            data-edge="start"
                                                            :class="
                                                                cn(
                                                                    GANTT_CHART_GRIP,
                                                                    GANTT_CHART_GRIP_START,
                                                                )
                                                            "
                                                            ><span :class="GANTT_CHART_GRIP_BAR"
                                                        /></span>
                                                        <span
                                                            data-slot="gantt-chart-grip"
                                                            data-edge="end"
                                                            :class="
                                                                cn(
                                                                    GANTT_CHART_GRIP,
                                                                    GANTT_CHART_GRIP_END,
                                                                )
                                                            "
                                                            ><span :class="GANTT_CHART_GRIP_BAR"
                                                        /></span>
                                                        <span
                                                            v-if="
                                                                barBox(row.key)!.width >=
                                                                GANTT_CHART_KNOB_MIN
                                                            "
                                                            data-slot="gantt-chart-knob"
                                                            :class="GANTT_CHART_KNOB"
                                                            :style="{
                                                                insetInlineStart: `${(progressOf.get(row.key) ?? 0) * 100}%`,
                                                            }"
                                                        />
                                                    </template>
                                                </div>
                                                <span
                                                    v-if="!fits(row.task!, barBox(row.key)!.width)"
                                                    :class="GANTT_CHART_AFTER"
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start + barBox(row.key)!.width + 4}px`,
                                                    }"
                                                    ><slot name="bar" v-bind="scopeOf(row.task!)">{{
                                                        row.task!.label
                                                    }}</slot></span
                                                >
                                                <span
                                                    v-if="
                                                        linkDrag?.target === row.key &&
                                                        linkDrag.refused
                                                    "
                                                    data-slot="gantt-chart-tip"
                                                    :class="GANTT_CHART_TIP"
                                                    :style="{
                                                        insetInlineStart: `${barBox(row.key)!.start + barBox(row.key)!.width + 8}px`,
                                                    }"
                                                    >{{ labels.ganttChartLoop }}</span
                                                >
                                                <span
                                                    v-if="row.task!.assignee"
                                                    data-slot="gantt-chart-face"
                                                    :class="GANTT_CHART_FACE"
                                                    :style="{
                                                        insetInlineStart: `${
                                                            barBox(row.key)!.start +
                                                            barBox(row.key)!.width +
                                                            (fits(row.task!, barBox(row.key)!.width)
                                                                ? 4
                                                                : 12 + row.task!.label.length * 6.5)
                                                        }px`,
                                                    }"
                                                    >{{ row.task!.assignee.initials }}</span
                                                >
                                            </template>
                                        </template>
                                    </div>
                                </div>
                            </template>
                            <template v-else>
                                <div
                                    :class="cn(GANTT_CHART_NAME, GANTT_CHART_NAME_HOVER)"
                                    :style="{
                                        paddingInlineStart: `${24 + (row.level - 1) * 20}px`,
                                    }"
                                    :role="row.key === `${id}-adding` ? 'treeitem' : 'none'"
                                    :aria-level="row.key === `${id}-adding` ? row.level : undefined"
                                    :aria-label="
                                        row.key === `${id}-adding`
                                            ? labels.ganttChartNewTask
                                            : undefined
                                    "
                                >
                                    <span
                                        v-if="row.key === `${id}-adding` && adding"
                                        data-slot="gantt-chart-field"
                                        :class="GANTT_CHART_SLOT_BOX"
                                        ><Input
                                            v-model="adding.value"
                                            :aria-label="labels.ganttChartNewTask"
                                            :class="GANTT_CHART_FIELD"
                                            @keydown="onFieldKeydown"
                                            @blur="onFieldBlur"
                                    /></span>
                                    <button
                                        v-else
                                        type="button"
                                        tabindex="-1"
                                        data-slot="gantt-chart-add"
                                        :class="GANTT_CHART_ADD"
                                        @click="startAdding(row.parentKey ?? null, null)"
                                    >
                                        + {{ labels.ganttChartAddTask }}
                                    </button>
                                </div>
                                <div aria-hidden="true" :class="GANTT_CHART_CELL">
                                    <div
                                        :class="GANTT_CHART_LANE"
                                        :style="{ width: `${timeWidth}px` }"
                                    >
                                        <span
                                            v-if="row.key === `${id}-adding` && pendingBar"
                                            data-slot="gantt-chart-pending"
                                            :class="GANTT_CHART_PENDING"
                                            :style="{
                                                insetInlineStart: `${x(pendingBar.start)}px`,
                                                width: `${Math.max(GANTT_CHART_BAR_MIN, dayWidth)}px`,
                                            }"
                                        />
                                    </div>
                                </div>
                            </template>
                        </div>
                    </div>
                    <div
                        v-if="rows.length === 0"
                        data-slot="gantt-chart-empty"
                        :class="GANTT_CHART_EMPTY"
                    >
                        <slot name="empty">{{ labels.ganttChartEmpty }}</slot>
                    </div>
                </div>
            </div>
            <div
                role="separator"
                tabindex="0"
                aria-orientation="vertical"
                data-slot="gantt-chart-separator"
                :aria-label="labels.ganttChartColumnWidth"
                :aria-valuenow="columnPx"
                :aria-valuemin="GANTT_CHART_COLUMN_MIN"
                :aria-valuemax="maxColumn"
                :data-dragging="separatorDragging ? '' : undefined"
                :class="cn(GANTT_CHART_SEPARATOR, GANTT_CHART_SEPARATOR_PLACE)"
                @keydown="onSeparatorKeydown"
                @pointerdown="onSeparatorPointerdown"
                @pointermove="onSeparatorPointermove"
                @pointerup="onSeparatorPointerup"
                @pointercancel="onSeparatorPointerup"
            >
                <span :class="GANTT_CHART_SEPARATOR_GRIP" />
            </div>
        </div>
        <div
            v-if="hintKind !== null"
            aria-hidden="true"
            data-slot="gantt-chart-hint"
            :class="GANTT_CHART_HINT"
        >
            <template v-if="hintKind === 'dates'">
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['←']" /><Keycap :keys="['→']" />{{
                        labels.ganttChartKeyDay
                    }}</span
                >
                <span>·</span>
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['PgUp']" /><Keycap :keys="['PgDn']" />{{
                        labels.ganttChartKeyWeek
                    }}</span
                >
                <span>·</span>
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['Shift']" />{{ labels.ganttChartKeyEnd }}</span
                >
            </template>
            <template v-else-if="hintKind === 'progress'">
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['←']" /><Keycap :keys="['→']" />{{
                        labels.sortableListHintMove
                    }}</span
                >
            </template>
            <template v-else-if="hintKind === 'link'">
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['↑']" /><Keycap :keys="['↓']" />{{
                        labels.ganttChartKeyTarget
                    }}</span
                >
                <span>·</span>
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['←']" /><Keycap :keys="['→']" />{{
                        labels.ganttChartKeyLag
                    }}</span
                >
                <span>·</span>
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['Shift']" />{{ labels.ganttChartKeyEnds }}</span
                >
                <span>·</span>
                <span data-slot="gantt-chart-hint-kind">{{ linkKindWords }}</span>
            </template>
            <template v-else>
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['↑']" /><Keycap :keys="['↓']" />{{
                        labels.treeNavHintPlace
                    }}</span
                >
                <span>·</span>
                <span :class="GANTT_CHART_HINT_GROUP"
                    ><Keycap :keys="['←']" /><Keycap :keys="['→']" />{{
                        labels.treeNavHintOut
                    }}</span
                >
            </template>
            <span>·</span>
            <span :class="GANTT_CHART_HINT_GROUP"
                ><Keycap :keys="[labels.sortableListKeySpace]" />{{
                    labels.sortableListHintDrop
                }}</span
            >
            <span>·</span>
            <span :class="GANTT_CHART_HINT_GROUP"
                ><Keycap :keys="['Esc']" />{{ labels.sortableListHintCancel }}</span
            >
        </div>
        <span
            data-slot="gantt-chart-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            :class="GANTT_CHART_STATUS"
            >{{ announcement }}</span
        >
        <span
            data-slot="gantt-chart-alert"
            role="alert"
            aria-atomic="true"
            :class="GANTT_CHART_STATUS"
            >{{ alertText }}</span
        >
        <RowActionsMenu
            v-model:open="menuOpen"
            v-model:point="menuPoint"
            :kebab="false"
            :actions="menuActions"
            :menu-label="menuLabel"
            :return-focus="returnFocus"
        />
        <RowActionsMenu
            v-model:open="linkMenuOpen"
            v-model:point="linkMenuPoint"
            :kebab="false"
            :actions="linkMenuActions"
            :menu-label="labels.ganttChartDependencies"
        />
        <PopoverPanel v-model:open="depsOpen">
            <template #trigger>
                <span
                    aria-hidden="true"
                    data-slot="gantt-chart-anchor"
                    :class="GANTT_CHART_ANCHOR"
                    :style="{ left: `${depsPoint.x}px`, top: `${depsPoint.y}px` }"
                    ><span :class="GANTT_CHART_STATUS">{{ depsTitle }}</span></span
                >
            </template>
            <template #panel>
                <div v-if="depsTask" data-slot="gantt-chart-dependencies" :class="GANTT_CHART_DEPS">
                    <span aria-hidden="true" :class="GANTT_CHART_DEPS_TITLE">{{ depsTitle }}</span>
                    <span v-if="depsLinks.length === 0" :class="GANTT_CHART_DEPS_EMPTY">{{
                        labels.ganttChartNoDependencies
                    }}</span>
                    <div
                        v-for="entry in depsLinks"
                        :key="entry.link.key"
                        role="group"
                        :aria-label="entry.words"
                        data-slot="gantt-chart-dependency"
                        :class="GANTT_CHART_DEPS_ROW"
                    >
                        <span :class="GANTT_CHART_DEPS_WORDS">{{ entry.words }}</span>
                        <SegmentedChoice
                            :model-value="entry.link.kind"
                            :options="kindOptions"
                            :group-label="labels.ganttChartKind"
                            :testid-prefix="`gantt-chart-kind-${entry.link.key}`"
                            @update:model-value="
                                (kind: GanttLinkKind) =>
                                    changeLink(depsTask!.key, entry.link, { kind })
                            "
                        />
                        <div :class="GANTT_CHART_HINT_GROUP">
                            <span data-slot="gantt-chart-lag-field" :class="GANTT_CHART_SLOT_BOX"
                                ><Input
                                    type="number"
                                    step="1"
                                    :model-value="entry.link.lag"
                                    :aria-label="labels.ganttChartLag"
                                    :class="GANTT_CHART_DEPS_LAG"
                                    @change="
                                        (event: Event) =>
                                            commitLag(
                                                depsTask!.key,
                                                entry.link,
                                                event.target as HTMLInputElement,
                                            )
                                    "
                            /></span>
                            <span data-slot="gantt-chart-remove" :class="GANTT_CHART_SLOT_BOX"
                                ><Button
                                    variant="outline"
                                    size="sm"
                                    @click="removeLink(entry.link.key, depsTask!.key)"
                                    >{{ labels.ganttChartRemove }}</Button
                                ></span
                            >
                        </div>
                    </div>
                </div>
            </template>
        </PopoverPanel>
    </div>
</template>
