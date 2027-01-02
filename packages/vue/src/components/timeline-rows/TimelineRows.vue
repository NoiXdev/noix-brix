<script lang="ts">
// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };
</script>

<script setup lang="ts" generic="T extends TimelineTime = string">
import {
    TIMELINE_ROWS_LABELS,
    availabilityHourMarks,
    availabilityInstant,
    availabilityRepeats,
    availabilityZoneName,
    availabilityZoneShortName,
    calendarLocale,
    calendarText,
    carryEscapeGuard,
    formatLabel,
    isHeldCarryKey,
    isTimeZone,
    timelineAxis,
    timelineCarryKey,
    timelineCarryStep,
    timelineClock,
    timelineDrag,
    timelineFocusKey,
    timelineFocusMove,
    timelineForm,
    timelineFreeLane,
    timelineHitBounds,
    timelineHourMarks,
    timelineLanes,
    timelineMixed,
    timelineRowPlace,
    timelineRunAxis,
    timelineRunSpan,
    timelineShare,
    timelineSpan,
    timelineStep,
    timelineWords,
    zonedDay,
    type AvailabilityAxis,
    type DragState,
    type TimelineDragKind,
    type TimelinePlace,
    type TimelineRowWindow,
    type TimelineSpan,
    type TimelineTime,
    type TimelineWords,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    shallowRef,
    useId,
    useTemplateRef,
    watch,
    watchEffect,
    type FunctionalComponent,
} from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Keycap } from '../keycap';
import Tooltip from '../tooltip/Tooltip.vue';
import {
    TIMELINE_ROWS_AXIS,
    TIMELINE_ROWS_AXIS_UNDER,
    TIMELINE_ROWS_BLOCK,
    TIMELINE_ROWS_BLOCK_GHOST,
    TIMELINE_ROWS_BLOCK_HIT,
    TIMELINE_ROWS_BLOCK_MOVABLE,
    TIMELINE_ROWS_BLOCK_OPEN,
    TIMELINE_ROWS_BLOCK_TIME,
    TIMELINE_ROWS_BLOCK_TITLE,
    TIMELINE_ROWS_BOX,
    TIMELINE_ROWS_CELL,
    TIMELINE_ROWS_CLOSED,
    TIMELINE_ROWS_CLOSED_AFTER,
    TIMELINE_ROWS_CLOSED_BEFORE,
    TIMELINE_ROWS_CONTENT,
    TIMELINE_ROWS_CONTENT_COMPACT,
    TIMELINE_ROWS_COPY,
    TIMELINE_ROWS_COPY_BLOCK,
    TIMELINE_ROWS_DAY_LABEL,
    TIMELINE_ROWS_DAY_LONG,
    TIMELINE_ROWS_DAY_SHORT,
    TIMELINE_ROWS_DAY_RULE,
    TIMELINE_ROWS_DAYS_CONTENT,
    TIMELINE_ROWS_DAYS_HEAD,
    TIMELINE_ROWS_DAYS_PAD,
    TIMELINE_ROWS_DAYS_SCROLL,
    TIMELINE_ROWS_DAYS_SCROLL_COMPACT,
    TIMELINE_ROWS_EDGE,
    TIMELINE_ROWS_HANDLE,
    TIMELINE_ROWS_HANDLE_BAR,
    TIMELINE_ROWS_HANDLE_END,
    TIMELINE_ROWS_HANDLE_START,
    TIMELINE_ROWS_HEAD,
    TIMELINE_ROWS_HEAD_AXIS,
    TIMELINE_ROWS_HEAD_LABEL,
    TIMELINE_ROWS_HEAD_NAME,
    TIMELINE_ROWS_HEAD_TIMELINE,
    TIMELINE_ROWS_HINT,
    TIMELINE_ROWS_HINT_GROUP,
    TIMELINE_ROWS_HOUR_COMPACT,
    TIMELINE_ROWS_HOUR_DAY,
    TIMELINE_ROWS_HOUR_DAYS,
    timelineHourWidth,
    TIMELINE_ROWS_HOUR_LABEL,
    TIMELINE_ROWS_HOUR_LABEL_UNDER_DAY,
    TIMELINE_ROWS_HOUR_LINE,
    TIMELINE_ROWS_LABEL,
    TIMELINE_ROWS_LABEL_ABOVE,
    TIMELINE_ROWS_LABEL_SECONDARY,
    TIMELINE_ROWS_LABEL_SECONDARY_ABOVE,
    TIMELINE_ROWS_LABEL_TEXT,
    TIMELINE_ROWS_LABEL_TEXT_ABOVE,
    TIMELINE_ROWS_LANE,
    TIMELINE_ROWS_LIFTED,
    TIMELINE_ROWS_NAME,
    TIMELINE_ROWS_NAME_ABOVE,
    TIMELINE_ROWS_PAD,
    TIMELINE_ROWS_PLATE,
    TIMELINE_ROWS_ROOT,
    TIMELINE_ROWS_ROW,
    TIMELINE_ROWS_ROW_COMPACT,
    TIMELINE_ROWS_SCROLL,
    TIMELINE_ROWS_STATUS,
    TIMELINE_ROWS_TIMELINE,
    TIMELINE_ROWS_ZONE,
    blockTone,
} from './timelineRowsClasses';
import type { TimelineBlock, TimelineBlockScope, TimelineRow, TimelineRowsAnswer } from './types';
import type { TimelineRowsProps } from './props';

/**
 * Rows of one day's time, each open in a window of its own, with blocks to move and resize. One
 * row per resource: its label at the start (a name, and a second line that is its window unless
 * the caller gives another), and a shared axis of hours above the rows. Outside a row's window the
 * axis is the muted ground, with a 1px `--muted-foreground` edge at the window's bounds, and no
 * block ever stands there. Times travel as the time picker's `'HH:MM'` on a 24-hour clock
 * (`'24:00'` is the end of the day); the axis is the whole hours round every window unless `axis`
 * is given. Blocks that overlap stack into lanes (core's `timelineLanes`), and the row grows.
 *
 * MOVING AND RESIZING. A POINTER drags a block along the axis and onto another row, and a selected
 * block's edge handles change its start or its end, all snapped to `step` minutes (15 by default)
 * and clamped to the row's window. A block lands in another row only when that row's window can
 * hold its length; over one that cannot, it stays in its own (core's `timelineRowPlace`). Moved to
 * another row by less than half a step along, it keeps its own time, clamped to that row's window.
 * A touch press must be held still for a moment before it drags, so a scroll moves nothing (core's
 * pointer engine). The block stays behind as a ghost and a copy shows where it would land; Escape
 * puts it back. The KEYBOARD carries it as the calendar view's hours do: Space lifts it, ArrowLeft
 * and ArrowRight move it a step in the reading direction, ArrowUp and ArrowDown move it to the
 * nearest row that way whose window holds it, Shift with ArrowLeft or ArrowRight moves its end,
 * everything clamped; Space or Enter drops, Tab drops and moves on, and Escape puts it back and is
 * cancelled in the capture phase (core's `carryEscapeGuard`), so a dialog round the rows stays
 * open. A held Space or Enter acts once. A hint bar under the rows names the keys, and a polite
 * live region says each place. Enter on a block at rest opens it (`open`); so does a double click,
 * or with `open-on="press"` a single press or tap that did not become a drag, an assistive
 * technology's click included, a press that dragged but ended less than half a step from where it
 * began, in the block's own row (a finger held still, a wobble past the 4px threshold, or a drag
 * that came back), which changes no time, also of a block that reaches past its window or starts
 * off the step, and a press on a selected block's edge handle that did not drag (never the focus
 * alone, the click a key makes, a drag Escape put back, nor a carried block; a double click then
 * opens once, whether or not its second press drags).
 *
 * THE HIT AREA. A press lands on a block within 44px of time across, 48px under the touch control
 * size, however narrow the block is drawn: a transparent hit area centred on the block, clamped
 * inside its row's window, so a block at the window's end is never pushed and its hit area never
 * leaves the row. The drawn look and the place do not change. Between two blocks in a lane the
 * nearer one takes the press, the hit areas meeting halfway across the gap (two blocks that touch,
 * with no gap, each get exactly their drawn width), and a drawn block always takes a press before
 * any hit area. A press on a hit area is a press on its block: it
 * focuses and selects it as it goes down, drags it, and opens it as the block does, under either
 * `open-on`.
 *
 * THE ANSWER. Every drop that changes a block's place calls `onChange` (written `@change`) once,
 * with its id, its row, its new start and end, `by` (`'pointer'` or `'key'`), the caller's block
 * and where it was. `true` or nothing keeps it; `false` puts it back and says so as Escape does; a
 * string puts it back and says "{title} was not moved: {reason}" assertively. A promise is waited
 * for: the block stays drawn where it was dropped and none can be moved until it settles, and a
 * rejection or a throw puts it back as `false` does. The rows are the caller's: a kept change is
 * drawn once the caller writes it into `blocks`. `change` is a prop, not an emit, as on `Board`
 * and `TreeNav`, so a handler that returns a value refuses by it: an inline
 * `@change="last = $event.id"` compiles to an arrow that returns the id, a string, and refuses
 * every change with it as the reason. Write such a handler as a block or a function that returns
 * nothing.
 *
 * OVER SEVERAL DAYS, the times are instants (ISO strings with an offset, or epoch ms) read in
 * `timeZone`, as `AvailabilityGrid` takes them (an ISO string with no offset is read in the
 * runtime's zone, as `Date` reads it, and `timeZone` is best given on a server), and the rows are drawn in the grid's box: its
 * scroller, its sticky 160px name column, its head (44px, and 56px with a day's name on a line of
 * its own over the hours), at least 40px an hour with several days and 56px with one (`hourWidth`),
 * filling a wider box, its hour lines, its 2px
 * day rule at each midnight and its "Times in {zone}" line above the box. The axis is the grid's
 * run of hours (core's `availabilityRunAxis`), so a night the clocks go back is an hour longer and
 * its hour from 02:00 is drawn twice, each label and each time in it with the zone's short name,
 * and a night they go forward has no 02:00. A block over midnight is one block, its time plain,
 * and moves, resizes and carries as one; it sits on an opaque plate (`TIMELINE_ROWS_PLATE`), so
 * the hour lines and the day rule never run through its wash. When the run reaches a second day,
 * a block's name and the announcements say each time's day and a row's second line its weekdays.
 * The form is the first time given (the axis, else the first row's window, else the first
 * block): `'HH:MM'` draws today's one day, an instant the days; a time in the other form does not
 * read. A change is written back as ISO strings with the zone's offset then (core's
 * `availabilityInstant`).
 *
 * A LONG LABEL is cut short in its column and shown whole in a tooltip while it is cut, on hover
 * (`Tooltip`'s `only-when-truncated`); the label is no tab stop, so the tooltip has no keyboard
 * trigger, and a screen reader hears the whole label in the row's name. On a narrow screen
 * (`layout`, `compactBelow`, `'sm'` by default) each label is drawn as a full-width line above its
 * row instead, wrapping, and the axis takes the box's whole width: at least 40px an hour or the
 * box, whichever is wider. Over several days that line sticks at the scroller's start and is as
 * wide as the box. The order, the names and the keys are the same in both layouts.
 *
 * READ AS a group per row, named by its label and its second line (two references, so a reader
 * hears a pause between them), holding one button per block whose name is its title, its row and
 * its two times. The blocks are one tab stop with a roving `tabindex`: ArrowLeft and ArrowRight go to the block before or after in the row, ArrowUp
 * and ArrowDown to the nearest row holding a block, at the block closest in time, Home and End to
 * the row's ends, all clamped. A press or the focus selects a block (`selected`), which shows its
 * edge handles. Buttons rather than a grid, because a block is a single thing to press and move,
 * and the time it spans is said in its name rather than by cells. The hour labels, the hour lines
 * and the closed time are hidden from assistive technology; the row's second line says its window.
 *
 * @slot block { block: TimelineBlock, row: TimelineRow, start: string, end: string, moving: boolean }
 * - A block's content, in place of its title and its time. It is inside the block's button: it
 * must hold nothing that can be pressed or focused.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<TimelineRowsProps<T> & /* @vue-ignore */ Omit<ElementPassThrough, 'onChange'>>(),
    {
        step: undefined,
        axis: undefined,
        timeZone: undefined,
        locale: undefined,
        readonly: false,
        openOn: 'double',
        layout: 'auto',
        compactBelow: 'sm',
        hourWidth: undefined,
        onChange: undefined,
    },
);

/** The selected block's id: the one a press or the focus chose, which shows its edge handles. */
const selected = defineModel<string | null>('selected', { default: null });

const emit = defineEmits<{
    /** A block was opened: Enter on it at rest, a double click, or a press with `open-on="press"`. */
    open: [block: TimelineBlock<T>];
}>();

defineSlots<{
    block?(scope: TimelineBlockScope<TimelineBlock<T>, TimelineRow<T>>): unknown;
}>();

const labels = useFamilyLabels(TIMELINE_ROWS_LABELS);
const rootId = useId();
const instructionsId = `${rootId}-instructions`;
const root = useTemplateRef<HTMLElement>('root');
/** The box the pointer engine guards: its touch scroll and its context menu during a drag. */
const box = useTemplateRef<HTMLElement>('box');

const step = computed(() => timelineStep(props.step));

// --- the layout: the label beside its row, or a line above it below `compactBelow` ----------------

const wide = useBreakpoint(() => props.compactBelow, { initial: true });
const compact = computed(
    () => props.layout === 'compact' || (props.layout !== 'full' && !wide.value),
);
/** The box's width in px, measured once mounted: what the line above wraps at over several days. */
const boxWidth = ref<number | null>(null);
let boxObserver: ResizeObserver | undefined;
onMounted(() => {
    const element = box.value;
    if (!element) return;
    boxWidth.value = element.clientWidth || null;
    if (typeof ResizeObserver === 'undefined') return;
    boxObserver = new ResizeObserver(() => (boxWidth.value = element.clientWidth || null));
    boxObserver.observe(element);
});
onBeforeUnmount(() => boxObserver?.disconnect());

// --- the form: one day's 'HH:MM', or instants over several days ------------------------------------

/** The form every time is read in, as the first one given is. */
const instant = computed(
    () =>
        timelineForm(
            props.axis?.start ?? props.rows[0]?.window?.start ?? props.blocks[0]?.start,
        ) === 'instant',
);
const zone = computed(() =>
    props.timeZone !== undefined && isTimeZone(props.timeZone) ? props.timeZone : undefined,
);
const pageLanguage = usePageLanguage();
const locale = computed(() => calendarLocale(props.locale ?? pageLanguage.value));
const text = computed(() => calendarText(locale.value, zone.value));
const mounted = ref(false);
onMounted(() => (mounted.value = true));

/** Every time the rows are given, in the order the form is read. */
const allTimes = () => [
    props.axis?.start,
    props.axis?.end,
    ...props.rows.flatMap((row) => [row.window?.start, row.window?.end]),
    ...props.blocks.flatMap((block) => [block.start, block.end]),
];
// A time in the other form does not read; said once, in development, so the caller can find it.
let warnedMixed = false;
onMounted(() => {
    if (process.env.NODE_ENV === 'production') return;
    watchEffect(() => {
        if (warnedMixed || !timelineMixed(instant.value ? 'instant' : 'clock', allTimes())) return;
        warnedMixed = true;
        console.warn(
            '[brix] TimelineRows: some times are in the other form. The first time given decides ' +
                "between 'HH:MM' and instants; a time in the other form does not read, so its row " +
                'is open over the whole day or run and its block is not drawn.',
        );
    });
});

/** The grid's run of hours, in the instant form: minutes on it are real minutes from its start. */
const run = computed<AvailabilityAxis | null>(() =>
    instant.value
        ? timelineRunAxis(
              props.rows.map((row) => ({ start: row.window?.start, end: row.window?.end })),
              props.axis,
              zone.value,
          )
        : null,
);
/** Whether the run reaches a second day: the head names each day and the words say them. */
const several = computed(() => (run.value?.days.length ?? 0) > 1);

/** A span in minutes on the axis, read in the form the rows take. */
function spanOf(start: unknown, end: unknown): TimelineSpan | null {
    return run.value ? timelineRunSpan(run.value, start, end) : timelineSpan(start, end);
}
/** The instant (epoch ms) at minutes on the run. */
const msAt = (minutes: number) => (run.value?.bounds[0]?.[0] ?? 0) + minutes * 60_000;
/** A time as it is printed: `'HH:MM'`, or the run's wall time, with the zone's short name in an hour that comes twice. */
function printed(minutes: number): string {
    if (!run.value) return timelineClock(minutes);
    const ms = msAt(minutes);
    const time = text.value.time(ms);
    if (!availabilityRepeats(ms, zone.value)) return time;
    return `${time} ${availabilityZoneShortName(locale.value, zone.value, ms)}`.trim();
}
/** A time as it is written back: `'HH:MM'`, or an ISO string with the zone's offset then. */
function written(minutes: number, side: 'start' | 'end'): string {
    return run.value ? availabilityInstant(run.value, minutes, side) : timelineClock(minutes);
}
/** The day a time on the run falls on, 'YYYY-MM-DD'. */
const dayOf = (minutes: number) => zonedDay(msAt(minutes), zone.value);
/** A time with its day's name, for the announcements over several days. */
const withDay = (minutes: number) =>
    formatLabel(labels.value.timelineRowsDayTime, {
        day: text.value.dayName(dayOf(minutes)),
        time: printed(minutes),
    });

/** The rows as the maths reads them; a window that does not read is the whole day, or the run. */
const rowWindows = computed<TimelineRowWindow[]>(() =>
    props.rows.map((row) => ({
        id: row.id,
        window: spanOf(row.window?.start, row.window?.end) ?? {
            start: 0,
            end: run.value ? run.value.total : 24 * 60,
        },
    })),
);
const windowOf = (rowId: string) => rowWindows.value.find((row) => row.id === rowId)?.window;
const rowOf = (rowId: string) => props.rows.find((row) => row.id === rowId);

const axis = computed<TimelineSpan>(() => {
    if (run.value) return { start: 0, end: run.value.total };
    const given = props.axis ? timelineSpan(props.axis.start, props.axis.end) : null;
    // A given axis that does not read falls back to the windows'.
    return timelineAxis(
        rowWindows.value.filter((row) => props.rows.some((given) => given.id === row.id)),
        given,
    );
});
/**
 * The hour labels: every whole hour of the day, or the grid's marks over the run, an hour that comes
 * twice labelled at both of its starts with the zone's short name.
 */
const hourMarks = computed(() => {
    const shown = run.value;
    if (shown) {
        return availabilityHourMarks(shown).map((mark) => ({
            key: `${mark.day}-${mark.hour}-${mark.repeat ?? 0}`,
            text: text.value.hour(mark.hour),
            zone:
                mark.repeat === undefined
                    ? ''
                    : availabilityZoneShortName(locale.value, zone.value, msAt(mark.at)),
            share: share(mark.at),
        }));
    }
    return timelineHourMarks(axis.value)
        .filter((at) => at < axis.value.end)
        .map((at) => ({ key: String(at), text: timelineClock(at), zone: '', share: share(at) }));
});
const share = (minutes: number) => `${timelineShare(minutes, axis.value) * 100}%`;
/** Over several days, each day's name at its start in the head. */
const dayMarks = computed(() =>
    several.value && run.value
        ? run.value.days.map((day, index) => ({
              key: day,
              share: share(run.value!.starts[index]!),
              width: share(
                  (run.value!.starts[index + 1] ?? run.value!.total) - run.value!.starts[index]!,
              ),
              label: text.value.dayName(day),
              short: text.value.dayNameShort?.(day) ?? text.value.dayName(day),
          }))
        : [],
);
/** The grid's day rule at each midnight on the run. */
const dayRules = computed(() => (run.value ? run.value.starts.slice(1).map(share) : []));
/** The timeline's least width over the run: `hourWidth`, else 40px an hour with several days, 56px with one. */
const timelineWidth = computed(() =>
    run.value
        ? `${(run.value.total / 60) * timelineHourWidth(props.hourWidth, several.value ? TIMELINE_ROWS_HOUR_DAYS : TIMELINE_ROWS_HOUR_DAY)}px`
        : undefined,
);
/** Over several days a row's timeline sits in the grid's cell; today's form takes none. */
const cellAttrs = computed(() => (run.value ? { class: TIMELINE_ROWS_CELL } : {}));
/** Today's form: a row's axis with no wrapper, its children as they are. */
const Bare: FunctionalComponent = (_props, { slots }) => slots.default?.();
const hourShare = computed(() => (run.value ? `calc(100% * 60 / ${run.value.total})` : undefined));
/** What the content's class and style are: the compact layout's minimum, and the box's width. */
const contentClass = computed(() => {
    if (run.value) return TIMELINE_ROWS_DAYS_CONTENT;
    return compact.value ? TIMELINE_ROWS_CONTENT_COMPACT : TIMELINE_ROWS_CONTENT;
});
const contentStyle = computed((): Record<string, string> | undefined => {
    if (!compact.value) return undefined;
    if (run.value) {
        if (!boxWidth.value) return undefined;
        const measured: Record<string, string> = { '--brix-timeline-box': `${boxWidth.value}px` };
        return measured;
    }
    const hours = (axis.value.end - axis.value.start) / 60;
    const least: Record<string, string> = {
        '--brix-timeline-axis-min': `${hours * timelineHourWidth(props.hourWidth, TIMELINE_ROWS_HOUR_COMPACT)}px`,
    };
    return least;
});
const scrollClass = computed(() => {
    if (!run.value) return TIMELINE_ROWS_SCROLL;
    return compact.value ? TIMELINE_ROWS_DAYS_SCROLL_COMPACT : TIMELINE_ROWS_DAYS_SCROLL;
});

// The runtime's zone is the reader's, which a server cannot know: named only once mounted.
const zoneLine = computed(() => {
    if (!run.value) return '';
    const id = zone.value ?? (mounted.value ? runtimeZone() : undefined);
    const name = availabilityZoneName(locale.value, id, msAt(0));
    return name ? formatLabel(labels.value.timelineRowsZone, { zone: name }) : '';
});
function runtimeZone(): string | undefined {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
        return undefined;
    }
}

/** A block's place in its data, or `null` when its times or its row do not read. */
function dataPlace(block: TimelineBlock<T>): TimelinePlace | null {
    const span = spanOf(block.start, block.end);
    if (span === null || !windowOf(block.rowId)) return null;
    return { rowId: block.rowId, ...span };
}

const byId = computed(() => new Map(props.blocks.map((block) => [String(block.id), block])));

// --- the moving block ------------------------------------------------------------------------------

interface Carry {
    id: string;
    place: TimelinePlace;
    home: TimelinePlace;
    title: string;
}
/** The keyboard's carry, held by the carried block's id. */
const carry = shallowRef<Carry | null>(null);
/** A drop the caller has not answered yet: the block is drawn where it was dropped. */
const pending = shallowRef<{ id: string; place: TimelinePlace } | null>(null);
/** The pointer drag's place, while a block is dragged. */
const dragged = shallowRef<{ id: string; place: TimelinePlace } | null>(null);

/** Where each block is drawn now: the carry's or the waiting drop's place, else its data's. */
const shownPlaces = computed(() => {
    const places = new Map<string, TimelinePlace>();
    for (const block of props.blocks) {
        const id = String(block.id);
        const data = dataPlace(block);
        if (data === null) continue;
        if (carry.value?.id === id) places.set(id, carry.value.place);
        else if (pending.value?.id === id) places.set(id, pending.value.place);
        else places.set(id, data);
    }
    return places;
});

/** The block that moves: carried, or dropped and waiting for its answer. */
const movingId = computed(() => carry.value?.id ?? pending.value?.id ?? null);

/**
 * Each row's lanes at rest, from the blocks' data. While a block moves the others keep them and it
 * takes the lowest lane free where it is drawn (core's `timelineFreeLane`), so nothing around it
 * jumps; the lanes are worked out anew once the move is settled and the caller's data has it.
 */
const restLanes = computed(
    () =>
        new Map(
            props.rows.map((row) => {
                const entries = props.blocks.flatMap((block) => {
                    const place = dataPlace(block);
                    return place !== null && place.rowId === row.id
                        ? [{ id: String(block.id), place }]
                        : [];
                });
                const rest = timelineLanes(
                    entries.map((entry) => entry.place),
                    (_, index) => entries[index]!.id,
                );
                return [row.id, rest] as const;
            }),
        ),
);

/** Each row's drawn blocks with their lanes, and its lane count. */
const layout = computed(() =>
    props.rows.map((row) => {
        const entries = props.blocks
            .map((block) => ({
                block,
                id: String(block.id),
                place: shownPlaces.value.get(String(block.id)),
            }))
            .filter(
                (entry): entry is { block: TimelineBlock<T>; id: string; place: TimelinePlace } =>
                    entry.place !== undefined && entry.place.rowId === row.id,
            );
        const rest = restLanes.value.get(row.id);
        const still = entries
            .filter((entry) => entry.id !== movingId.value)
            .map((entry) => ({ ...entry, lane: rest?.lanes.get(entry.id) ?? 0 }));
        // In the data's order, so the moving block's element is never moved (which would blur it).
        const drawn = entries.map(
            (entry) =>
                still.find((other) => other.id === entry.id) ?? {
                    ...entry,
                    lane: timelineFreeLane(
                        still.map((other) => ({ ...other.place, lane: other.lane })),
                        entry.place,
                    ),
                },
        );
        const count = Math.max(rest?.count ?? 1, ...drawn.map((entry) => entry.lane + 1));
        const rowWindow = windowOf(row.id)!;
        const spans = drawn.map((entry) => ({ ...entry.place, lane: entry.lane }));
        return {
            row,
            window: rowWindow,
            // Over several days the first lane is the grid's 48px row.
            height: run.value
                ? count * TIMELINE_ROWS_LANE + 2 * TIMELINE_ROWS_DAYS_PAD - TIMELINE_ROWS_PAD
                : count * TIMELINE_ROWS_LANE + TIMELINE_ROWS_PAD,
            blocks: drawn,
            // Each block's hit area, in the blocks' order: computed once for the row.
            hits: spans.map((span) => timelineHitBounds(spans, span, rowWindow)),
        };
    }),
);

/** The blocks in the focus order: by row, then by start. */
const focusBlocks = computed(() =>
    layout.value.flatMap(({ row, blocks }) =>
        blocks
            .map((entry) => ({ id: entry.id, rowId: row.id, start: entry.place.start }))
            .sort((a, b) => a.start - b.start),
    ),
);
/** The block that holds the tab stop: the selected one, else the first. */
const tabStop = computed(() => {
    const ids = focusBlocks.value.map((block) => block.id);
    if (selected.value !== null && ids.includes(selected.value)) return selected.value;
    return ids[0] ?? null;
});

const movable = (block: TimelineBlock<T>) => !props.readonly && !block.locked;

/** The words a block is named and announced by; over several days each time with its day. */
function words(block: TimelineBlock<T>, place: TimelinePlace): TimelineWords {
    const row = rowOf(place.rowId)?.label ?? '';
    if (!run.value) return timelineWords(block.title, row, place);
    const at = several.value ? withDay : printed;
    return { title: block.title, row, start: at(place.start), end: at(place.end) };
}
function nameOf(block: TimelineBlock<T>, place: TimelinePlace): string {
    if (!several.value)
        return formatLabel(labels.value.timelineRowsBlock, { ...words(block, place) });
    return formatLabel(labels.value.timelineRowsBlockDays, {
        title: block.title,
        row: rowOf(place.rowId)?.label ?? '',
        startDay: text.value.dayName(dayOf(place.start)),
        start: printed(place.start),
        endDay: text.value.dayName(dayOf(place.end)),
        end: printed(place.end),
    });
}
const secondLine = (row: TimelineRow<T>) => {
    if (row.secondary !== undefined) return row.secondary;
    const window = windowOf(row.id)!;
    if (!several.value) return timeLine(window);
    const startDay = text.value.weekday(dayOf(window.start));
    const endDay = text.value.weekday(dayOf(window.end));
    // A window inside one day says its weekday once, before the two times.
    if (dayOf(window.start) === dayOf(window.end)) {
        return formatLabel(labels.value.timelineRowsWindow, {
            start: formatLabel(labels.value.timelineRowsDayTime, {
                day: startDay,
                time: printed(window.start),
            }),
            end: printed(window.end),
        });
    }
    return formatLabel(labels.value.timelineRowsWindowDays, {
        startDay,
        start: printed(window.start),
        endDay,
        end: printed(window.end),
    });
};
const timeLine = (place: TimelineSpan) =>
    formatLabel(labels.value.timelineRowsWindow, {
        start: printed(place.start),
        end: printed(place.end),
    });

function blockStyle(place: TimelineSpan, lane: number) {
    const width =
        (timelineShare(place.end, axis.value) - timelineShare(place.start, axis.value)) * 100;
    if (run.value) {
        // Over several days a block keeps 1px from its neighbours and the rules, on its plate.
        return {
            insetInlineStart: `calc(${share(place.start)} + 1px)`,
            width: `calc(${width}% - 2px)`,
            top: `${TIMELINE_ROWS_DAYS_PAD + lane * TIMELINE_ROWS_LANE}px`,
            height: `${TIMELINE_ROWS_LANE - TIMELINE_ROWS_PAD}px`,
        };
    }
    return {
        insetInlineStart: share(place.start),
        width: `${width}%`,
        top: `${TIMELINE_ROWS_PAD + lane * TIMELINE_ROWS_LANE}px`,
        height: `${TIMELINE_ROWS_LANE - TIMELINE_ROWS_PAD}px`,
    };
}

// --- the live regions --------------------------------------------------------------------------------

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
/** The assertive region: the reason a caller refused a change. */
const alertText = ref('');
function sayAlert(text: string): void {
    alertText.value = alertText.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}

// --- focus -------------------------------------------------------------------------------------------

const blockElement = (id: string) =>
    [
        ...(root.value?.querySelectorAll<HTMLElement>('[data-slot="timeline-rows-block"]') ?? []),
    ].find((element) => element.dataset.block === id) ?? null;

/** Puts the focus back on a block after it was drawn in another place. */
function refocus(id: string): void {
    void nextTick(() => {
        const element = blockElement(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });
}

/** The reading direction, from the nearest `dir`, as the calendar reads it. */
const isRtl = (element: Element) => element.closest('[dir]')?.getAttribute('dir') === 'rtl';

// --- the answer ----------------------------------------------------------------------------------------

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** Asks the caller about a drop that changed a block's place, and says the outcome. */
function ask(
    block: TimelineBlock<T>,
    home: TimelinePlace,
    place: TimelinePlace,
    by: 'pointer' | 'key',
    focus: boolean,
) {
    const id = String(block.id);
    const dropped = formatLabel(labels.value.timelineRowsDropped, { ...words(block, place) });
    const cancelled = formatLabel(labels.value.timelineRowsCancelled, { ...words(block, home) });
    const settle = (answer: boolean | string | void) => {
        pending.value = null;
        if (answer === false) say(cancelled);
        else if (typeof answer === 'string') {
            sayAlert(
                formatLabel(labels.value.timelineRowsRefused, {
                    title: block.title,
                    reason: answer,
                }),
            );
        } else say(dropped);
        // Only a drop that asked for the focus takes it back, and only while nothing else holds it:
        // a Tab drop, or a reader who moved on while the answer was awaited, keeps the focus there.
        if (focus) {
            const active = document.activeElement;
            if (active === null || active === document.body || active === blockElement(id)) {
                refocus(id);
            }
        }
    };
    let answer: TimelineRowsAnswer;
    try {
        answer = props.onChange?.({
            id,
            rowId: place.rowId,
            start: written(place.start, 'start'),
            end: written(place.end, 'end'),
            by,
            block,
            from: {
                rowId: home.rowId,
                start: written(home.start, 'start'),
                end: written(home.end, 'end'),
            },
        });
    } catch {
        settle(false);
        return;
    }
    if (!isThenable(answer)) {
        settle(answer);
        return;
    }
    pending.value = { id, place };
    answer.then(settle, () => settle(false));
}

const samePlace = (a: TimelinePlace, b: TimelinePlace) =>
    a.rowId === b.rowId && a.start === b.start && a.end === b.end;

// --- the keyboard carry --------------------------------------------------------------------------------

function lift(block: TimelineBlock<T>): void {
    const home = dataPlace(block);
    if (home === null) return;
    const id = String(block.id);
    carry.value = { id, place: home, home, title: block.title };
    say(formatLabel(labels.value.timelineRowsPickedUp, { ...words(block, home) }));
}

function dropCarry(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const block = byId.value.get(current.id);
    if (block === undefined) return;
    if (samePlace(current.place, current.home)) {
        say(formatLabel(labels.value.timelineRowsDropped, { ...words(block, current.place) }));
    } else {
        // Drawn where it was dropped until the caller answers.
        pending.value = { id: current.id, place: current.place };
        ask(block, current.home, current.place, 'key', focus);
    }
    if (focus) refocus(current.id);
}

function cancelCarry(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    const block = byId.value.get(current.id);
    if (block !== undefined) {
        say(formatLabel(labels.value.timelineRowsCancelled, { ...words(block, current.home) }));
    }
    if (focus) refocus(current.id);
}

function moveCarry(event: KeyboardEvent, target: HTMLElement): void {
    const current = carry.value;
    if (current === null) return;
    const key = timelineCarryKey(event, isRtl(target));
    if (key === null) return;
    event.preventDefault();
    const next = timelineCarryStep(rowWindows.value, current.place, key, step.value);
    if (samePlace(next, current.place)) return;
    carry.value = { ...current, place: next };
    const block = byId.value.get(current.id);
    if (block !== undefined) {
        say(formatLabel(labels.value.timelineRowsMoved, { ...words(block, next) }));
    }
    if (next.rowId !== current.place.rowId) refocus(current.id);
}

/**
 * The block whose Enter or Space is down: the click a browser makes of that key (`detail` 0) is the
 * key's, which opens or lifts on its own, never a press. It is forgotten once that click has been
 * taken, once the key is up and its click is past, when the focus leaves the block, and on the next
 * pointer press, so a key whose keyup lands elsewhere (a dialog Enter opened) blocks no later press.
 */
let keyed: string | null = null;
let keyedTimer: ReturnType<typeof setTimeout> | undefined;

function onBlockKeyup(): void {
    clearTimeout(keyedTimer);
    keyedTimer = setTimeout(() => {
        keyed = null;
        keyedTimer = undefined;
    }, 0);
}

function onBlockKeydown(event: KeyboardEvent, block: TimelineBlock<T>): void {
    const id = String(block.id);
    if (event.key === ' ' || event.key === 'Enter') keyed = id;
    const target = event.currentTarget as HTMLElement;
    const current = carry.value;
    if (isHeldCarryKey(event) && (event.key === ' ' || current !== null)) {
        event.preventDefault();
        return;
    }
    if (current === null || current.id !== id) {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === ' ') {
            event.preventDefault();
            if (!movable(block) || pending.value !== null) return;
            if (drag.state.value.phase !== 'idle') return;
            if (current !== null) cancelCarry(false);
            lift(block);
            return;
        }
        if (event.key === 'Enter') {
            event.preventDefault();
            // A held Enter opens once.
            if (!event.shiftKey && !event.repeat) emit('open', block);
            return;
        }
        const key = timelineFocusKey(event, isRtl(target));
        if (key === null) return;
        event.preventDefault();
        const next = timelineFocusMove(
            props.rows.map((row) => row.id),
            focusBlocks.value,
            id,
            key,
        );
        if (next !== null && next !== id) {
            selected.value = next;
            blockElement(next)?.focus();
        }
        return;
    }
    switch (event.key) {
        case ' ':
        case 'Enter':
            event.preventDefault();
            dropCarry(true);
            return;
        case 'Tab':
            dropCarry(false);
            return;
        case 'Home':
        case 'End':
        case 'PageUp':
        case 'PageDown':
            event.preventDefault();
            return;
        default:
            moveCarry(event, target);
    }
}

/** The focus-out check that is waiting, cleared by the next one and on unmount. */
let carryFocusCheck: ReturnType<typeof setTimeout> | undefined;
/** The focus leaving the carried block, by anything but Tab, puts it back. */
function onBlockFocusout(): void {
    keyed = null;
    const current = carry.value;
    if (current === null) return;
    clearTimeout(carryFocusCheck);
    // Later than the refocus after a move to another row, which happens in a microtask.
    carryFocusCheck = setTimeout(() => {
        carryFocusCheck = undefined;
        if (carry.value === current && document.activeElement !== blockElement(current.id)) {
            cancelCarry(false);
        }
    }, 0);
}

// The carried block leaving the blocks ends the carry, and says so.
watch(
    () => carry.value !== null && !byId.value.has(carry.value.id),
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        say(formatLabel(labels.value.timelineRowsRemoved, { title: current.title }));
    },
);

// While a block is carried, an Escape from anywhere in the rows puts it back and is hidden from a
// dialog or a panel round them (core's `carryEscapeGuard`); the next Escape is theirs.
const carryGuard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancelCarry(event.target === blockElement(current.id));
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? carryGuard.arm() : carryGuard.disarm()),
);

// --- the pointer -------------------------------------------------------------------------------------

const axisElements = new Map<string, HTMLElement>();
function setAxis(rowId: string, element: unknown): void {
    if (element instanceof HTMLElement) axisElements.set(rowId, element);
    else axisElements.delete(rowId);
}
/**
 * The press that started a drag: the block, what it moves, the minute it was pressed at, and its
 * click count, which the `mousedown` after the `pointerdown` gives (a pointer event's own `detail`
 * is 0), so that the second press of a double click never opens on its drop.
 */
let pressed: {
    id: string;
    kind: TimelineDragKind;
    at: number;
    home: TimelinePlace;
    clicks: number;
} | null = null;

/** Minutes on the axis at a viewport `x`, over `element`'s box in its reading direction. */
function minutesAt(element: Element | undefined, x: number): number | null {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (!(rect.width > 0)) return null;
    const along = isRtl(element) ? (rect.right - x) / rect.width : (x - rect.left) / rect.width;
    return axis.value.start + along * (axis.value.end - axis.value.start);
}

function draggedPlace(state: DragState): TimelinePlace | null {
    if (pressed === null || state.point === null) return null;
    const at = minutesAt(axisElements.get(pressed.home.rowId), state.point.x);
    if (at === null) return null;
    const delta = at - pressed.at;
    const home = pressed.home;
    if (pressed.kind !== 'move') {
        return {
            rowId: home.rowId,
            ...timelineDrag(home, pressed.kind, delta, windowOf(home.rowId)!, step.value),
        };
    }
    // Snapped from half a step on, then clamped into the row under the pointer when it holds the block.
    const moved = timelineDrag(
        home,
        'move',
        delta,
        { start: -Infinity, end: Infinity },
        step.value,
    );
    const landed = timelineRowPlace(
        rowWindows.value,
        { rowId: home.rowId, ...moved },
        state.target?.container ?? null,
    );
    // Neither half a step along nor onto another row: the block has not moved, so it keeps its own
    // place, which the clamp would change for a block that reaches past its window.
    return moved.start === home.start && landed.rowId === home.rowId ? home : landed;
}

const drag = usePointerDrag(box, {
    containers: () =>
        props.rows.flatMap((row) => {
            const element = axisElements.get(row.id);
            return element ? [{ id: row.id, element, items: [] }] : [];
        }),
    axis: 'both',
    reach: Number.MAX_SAFE_INTEGER,
    cursor: 'grabbing',
    onChange: (state) => {
        if (state.phase !== 'dragging' || pressed === null) return;
        const place = draggedPlace(state);
        if (place !== null) dragged.value = { id: pressed.id, place };
    },
    onDrop: () => {
        const current = dragged.value;
        const press = pressed;
        dragged.value = null;
        pressed = null;
        if (press === null) return;
        const block = byId.value.get(press.id);
        if (block === undefined) return;
        // A drag that changed nothing is a press: the engine swallows its click, so it selects and,
        // with `open-on="press"`, opens here, once, as the click would have; not on a double
        // click's second press, as the click would not.
        if (current === null || samePlace(current.place, press.home)) {
            selected.value = press.id;
            if (props.openOn === 'press' && press.clicks < 2) emit('open', block);
            return;
        }
        const focused = document.activeElement === blockElement(current.id);
        pending.value = { id: current.id, place: current.place };
        ask(block, press.home, current.place, 'pointer', focused);
    },
    onCancel: () => {
        dragged.value = null;
        pressed = null;
    },
});

/** A press on a block, or on its hit area, whose drag starts from the block's own box. */
function onBlockPointerdown(event: PointerEvent, block: TimelineBlock<T>): void {
    keyed = null;
    const id = String(block.id);
    if (!movable(block) || pending.value !== null || carry.value !== null) return;
    const home = dataPlace(block);
    const element = blockElement(id);
    if (home === null || element === null) return;
    if (drag.state.value.phase === 'idle') {
        const edge =
            event.target instanceof Element
                ? event.target.closest<HTMLElement>('[data-slot="timeline-rows-handle"]')?.dataset
                      .edge
                : undefined;
        const at = minutesAt(axisElements.get(home.rowId), event.clientX);
        if (at === null) return;
        const kind: TimelineDragKind = edge === 'start' ? 'start' : edge === 'end' ? 'end' : 'move';
        pressed = { id, kind, at, home, clicks: 1 };
    }
    const rect = element.getBoundingClientRect();
    drag.press(event, id, {
        origin: {
            container: home.rowId,
            rect: {
                left: rect.left,
                top: rect.top,
                right: rect.right,
                bottom: rect.bottom,
                width: rect.width,
                height: rect.height,
            },
        },
    });
}

/** The press's click count, from the `mousedown` that follows its `pointerdown`. */
function onBlockMousedown(event: MouseEvent, block: TimelineBlock<T>): void {
    if (pressed !== null && pressed.id === String(block.id)) pressed.clicks = event.detail;
}

/**
 * A press selects; core's pointer engine swallows the click a drag's release makes, so a click
 * that arrives, on the block or on an edge handle, is a press that did not move. With
 * `open-on="press"` it opens too, an assistive technology's included: not the click a key makes
 * (Enter opens and Space lifts on their own), not a double click's second (`detail` 2 or more),
 * and not while the block is carried.
 */
function onBlockClick(event: MouseEvent, block: TimelineBlock<T>): void {
    const id = String(block.id);
    selected.value = id;
    const byKey = event.detail === 0 && keyed === id;
    keyed = null;
    if (props.openOn !== 'press' || event.detail >= 2) return;
    if (byKey || carry.value?.id === id) return;
    emit('open', block);
}

function onBlockDblclick(block: TimelineBlock<T>): void {
    if (props.openOn === 'double') emit('open', block);
}

/**
 * A press beside a narrow block, on its hit area, is a press on the block: it takes the focus,
 * and so the selection, as the press goes down, so a drag from there starts on a selected block.
 */
function onHitPointerdown(event: PointerEvent, block: TimelineBlock<T>): void {
    blockElement(String(block.id))?.focus({ preventScroll: true });
    onBlockPointerdown(event, block);
}

/** A hit area's place: the block's own top and height, and its stretch of the row. */
function hitStyle(item: { place: TimelinePlace; lane: number }, bounds: TimelineSpan) {
    const own = blockStyle(item.place, item.lane);
    return {
        top: own.top,
        height: own.height,
        '--brix-timeline-hit-start': own.insetInlineStart,
        '--brix-timeline-hit-width': own.width,
        '--brix-timeline-hit-from': share(bounds.start),
        '--brix-timeline-hit-to': share(bounds.end),
    };
}

const copy = computed(() => {
    const current = dragged.value;
    if (current === null || drag.state.value.phase !== 'dragging') return null;
    const block = byId.value.get(current.id);
    return block === undefined ? null : { block, place: current.place };
});

onBeforeUnmount(() => {
    carryGuard.dispose();
    clearTimeout(keyedTimer);
    clearTimeout(carryFocusCheck);
    carryFocusCheck = undefined;
});

const rootClass = computed(() => cn(TIMELINE_ROWS_ROOT, props.class));
</script>

<template>
    <div
        ref="root"
        v-bind="$attrs"
        data-slot="timeline-rows"
        :data-days="run ? (several ? 'several' : 'one') : undefined"
        :class="rootClass"
    >
        <p v-if="zoneLine" data-slot="timeline-rows-zone" :class="TIMELINE_ROWS_ZONE">
            {{ zoneLine }}
        </p>
        <div ref="box" :class="TIMELINE_ROWS_BOX">
            <div :class="scrollClass">
                <div :class="contentClass" :style="contentStyle">
                    <div
                        v-if="run"
                        aria-hidden="true"
                        data-slot="timeline-rows-head"
                        :data-days="several ? 'several' : undefined"
                        :class="TIMELINE_ROWS_DAYS_HEAD"
                    >
                        <div v-if="!compact" :class="TIMELINE_ROWS_HEAD_NAME" />
                        <div :class="TIMELINE_ROWS_CELL">
                            <div
                                :class="TIMELINE_ROWS_HEAD_TIMELINE"
                                :style="{ minWidth: timelineWidth }"
                            >
                                <span
                                    v-for="mark in dayMarks"
                                    :key="mark.key"
                                    data-slot="timeline-rows-day"
                                    :class="TIMELINE_ROWS_DAY_LABEL"
                                    :style="{ insetInlineStart: mark.share, width: mark.width }"
                                    ><span :class="TIMELINE_ROWS_DAY_LONG">{{ mark.label }}</span
                                    ><span :class="TIMELINE_ROWS_DAY_SHORT">{{
                                        mark.short
                                    }}</span></span
                                >
                                <span
                                    v-for="mark in hourMarks"
                                    :key="mark.key"
                                    data-slot="timeline-rows-hour"
                                    :class="
                                        cn(
                                            TIMELINE_ROWS_HOUR_LABEL,
                                            several && TIMELINE_ROWS_HOUR_LABEL_UNDER_DAY,
                                        )
                                    "
                                    :style="{ insetInlineStart: mark.share }"
                                    >{{ mark.text
                                    }}<template v-if="mark.zone"
                                        ><br />{{ mark.zone }}</template
                                    ></span
                                >
                            </div>
                        </div>
                    </div>
                    <div
                        v-else
                        aria-hidden="true"
                        data-slot="timeline-rows-head"
                        :class="TIMELINE_ROWS_HEAD"
                    >
                        <div v-if="!compact" :class="TIMELINE_ROWS_HEAD_LABEL" />
                        <div :class="TIMELINE_ROWS_HEAD_AXIS">
                            <span
                                v-for="mark in hourMarks"
                                :key="mark.key"
                                :class="TIMELINE_ROWS_HOUR_LABEL"
                                :style="{ insetInlineStart: mark.share }"
                                >{{ mark.text }}</span
                            >
                        </div>
                    </div>
                    <div
                        v-for="(entry, rowIndex) in layout"
                        :key="entry.row.id"
                        role="group"
                        :aria-labelledby="
                            secondLine(entry.row) !== ''
                                ? `${rootId}-row-${rowIndex} ${rootId}-window-${rowIndex}`
                                : `${rootId}-row-${rowIndex}`
                        "
                        data-slot="timeline-rows-row"
                        :data-row="entry.row.id"
                        :class="cn(TIMELINE_ROWS_ROW, compact && TIMELINE_ROWS_ROW_COMPACT)"
                    >
                        <div
                            v-if="compact"
                            data-slot="timeline-rows-label"
                            :class="cn(TIMELINE_ROWS_LABEL_ABOVE, run && TIMELINE_ROWS_NAME_ABOVE)"
                        >
                            <span
                                :id="`${rootId}-row-${rowIndex}`"
                                :class="TIMELINE_ROWS_LABEL_TEXT_ABOVE"
                                >{{ entry.row.label }}</span
                            >
                            <span
                                v-if="secondLine(entry.row) !== ''"
                                :id="`${rootId}-window-${rowIndex}`"
                                :class="TIMELINE_ROWS_LABEL_SECONDARY_ABOVE"
                                >{{ secondLine(entry.row) }}</span
                            >
                        </div>
                        <div
                            v-else
                            data-slot="timeline-rows-label"
                            :class="run ? TIMELINE_ROWS_NAME : TIMELINE_ROWS_LABEL"
                        >
                            <Tooltip only-when-truncated>
                                <template #trigger>
                                    <span
                                        :id="`${rootId}-row-${rowIndex}`"
                                        tabindex="-1"
                                        :class="TIMELINE_ROWS_LABEL_TEXT"
                                        >{{ entry.row.label }}</span
                                    >
                                </template>
                                <template #content>{{ entry.row.label }}</template>
                            </Tooltip>
                            <span
                                v-if="secondLine(entry.row) !== ''"
                                :id="`${rootId}-window-${rowIndex}`"
                                :class="TIMELINE_ROWS_LABEL_SECONDARY"
                                >{{ secondLine(entry.row) }}</span
                            >
                        </div>
                        <component :is="run ? 'div' : Bare" v-bind="cellAttrs">
                            <div
                                :ref="(element) => setAxis(entry.row.id, element)"
                                data-slot="timeline-rows-axis"
                                :class="
                                    run
                                        ? TIMELINE_ROWS_TIMELINE
                                        : compact
                                          ? TIMELINE_ROWS_AXIS_UNDER
                                          : TIMELINE_ROWS_AXIS
                                "
                                :style="{
                                    height: `${entry.height}px`,
                                    minWidth: timelineWidth,
                                    '--brix-availability-hour': hourShare,
                                }"
                            >
                                <template v-if="!run">
                                    <span
                                        v-for="mark in hourMarks"
                                        :key="mark.key"
                                        aria-hidden="true"
                                        :class="TIMELINE_ROWS_HOUR_LINE"
                                        :style="{ insetInlineStart: mark.share }"
                                    />
                                </template>
                                <span
                                    v-if="entry.window.start > axis.start"
                                    aria-hidden="true"
                                    data-slot="timeline-rows-closed"
                                    :class="cn(TIMELINE_ROWS_CLOSED, TIMELINE_ROWS_CLOSED_BEFORE)"
                                    :style="{
                                        insetInlineStart: 0,
                                        width: share(entry.window.start),
                                    }"
                                />
                                <span
                                    v-if="entry.window.end < axis.end"
                                    aria-hidden="true"
                                    data-slot="timeline-rows-closed"
                                    :class="cn(TIMELINE_ROWS_CLOSED, TIMELINE_ROWS_CLOSED_AFTER)"
                                    :style="{
                                        insetInlineStart: share(entry.window.end),
                                        insetInlineEnd: 0,
                                    }"
                                />
                                <span
                                    v-for="at in dayRules"
                                    :key="`day-${at}`"
                                    aria-hidden="true"
                                    data-slot="timeline-rows-day-rule"
                                    :class="TIMELINE_ROWS_DAY_RULE"
                                    :style="{ insetInlineStart: at }"
                                />
                                <template v-if="run">
                                    <span
                                        v-for="item in entry.blocks"
                                        :key="`plate-${item.id}`"
                                        aria-hidden="true"
                                        data-slot="timeline-rows-plate"
                                        :class="TIMELINE_ROWS_PLATE"
                                        :style="blockStyle(item.place, item.lane)"
                                    />
                                </template>
                                <span
                                    v-for="(item, index) in entry.blocks"
                                    :key="`hit-${item.id}`"
                                    aria-hidden="true"
                                    data-slot="timeline-rows-hit"
                                    :class="
                                        cn(
                                            TIMELINE_ROWS_BLOCK_HIT,
                                            movable(item.block) && TIMELINE_ROWS_BLOCK_MOVABLE,
                                        )
                                    "
                                    :style="hitStyle(item, entry.hits[index]!)"
                                    @pointerdown="onHitPointerdown($event, item.block)"
                                    @mousedown.prevent="onBlockMousedown($event, item.block)"
                                    @click="onBlockClick($event, item.block)"
                                    @dblclick="onBlockDblclick(item.block)"
                                />
                                <button
                                    v-for="item in entry.blocks"
                                    :key="item.id"
                                    type="button"
                                    data-slot="timeline-rows-block"
                                    :data-block="item.id"
                                    :data-selected="selected === item.id ? '' : undefined"
                                    :data-carried="carry?.id === item.id ? '' : undefined"
                                    :tabindex="tabStop === item.id ? 0 : -1"
                                    :aria-label="nameOf(item.block, item.place)"
                                    :aria-describedby="
                                        movable(item.block) ? instructionsId : undefined
                                    "
                                    :aria-busy="pending?.id === item.id ? 'true' : undefined"
                                    :class="
                                        cn(
                                            TIMELINE_ROWS_BLOCK,
                                            blockTone(item.block.tone).wash,
                                            TIMELINE_ROWS_EDGE,
                                            movable(item.block) && TIMELINE_ROWS_BLOCK_MOVABLE,
                                            selected === item.id &&
                                                movable(item.block) &&
                                                carry === null &&
                                                TIMELINE_ROWS_BLOCK_OPEN,
                                            carry?.id === item.id && TIMELINE_ROWS_LIFTED,
                                            copy?.block === item.block && TIMELINE_ROWS_BLOCK_GHOST,
                                        )
                                    "
                                    :style="{
                                        ...blockTone(item.block.tone).style,
                                        ...blockStyle(item.place, item.lane),
                                    }"
                                    @keydown="onBlockKeydown($event, item.block)"
                                    @keyup="onBlockKeyup"
                                    @focus="selected = item.id"
                                    @focusout="onBlockFocusout"
                                    @pointerdown="onBlockPointerdown($event, item.block)"
                                    @mousedown="onBlockMousedown($event, item.block)"
                                    @click="onBlockClick($event, item.block)"
                                    @dblclick="onBlockDblclick(item.block)"
                                >
                                    <slot
                                        name="block"
                                        :block="item.block"
                                        :row="entry.row"
                                        :start="written(item.place.start, 'start')"
                                        :end="written(item.place.end, 'end')"
                                        :moving="carry?.id === item.id"
                                    >
                                        <span :class="TIMELINE_ROWS_BLOCK_TITLE">{{
                                            item.block.title
                                        }}</span>
                                        <span
                                            :dir="run ? 'ltr' : undefined"
                                            :class="TIMELINE_ROWS_BLOCK_TIME"
                                            >{{ timeLine(item.place) }}</span
                                        >
                                    </slot>
                                    <template
                                        v-if="
                                            selected === item.id &&
                                            movable(item.block) &&
                                            carry === null
                                        "
                                    >
                                        <span
                                            aria-hidden="true"
                                            data-slot="timeline-rows-handle"
                                            data-edge="start"
                                            :class="
                                                cn(TIMELINE_ROWS_HANDLE, TIMELINE_ROWS_HANDLE_START)
                                            "
                                            ><span :class="TIMELINE_ROWS_HANDLE_BAR"
                                        /></span>
                                        <span
                                            aria-hidden="true"
                                            data-slot="timeline-rows-handle"
                                            data-edge="end"
                                            :class="
                                                cn(TIMELINE_ROWS_HANDLE, TIMELINE_ROWS_HANDLE_END)
                                            "
                                            ><span :class="TIMELINE_ROWS_HANDLE_BAR"
                                        /></span>
                                    </template>
                                </button>
                                <div
                                    v-if="copy !== null && copy.place.rowId === entry.row.id"
                                    aria-hidden="true"
                                    data-slot="timeline-rows-copy"
                                    :class="TIMELINE_ROWS_COPY"
                                    :style="
                                        run
                                            ? blockStyle(copy.place, 0)
                                            : {
                                                  insetInlineStart: share(copy.place.start),
                                                  width: blockStyle(copy.place, 0).width,
                                              }
                                    "
                                >
                                    <div
                                        :class="
                                            cn(
                                                TIMELINE_ROWS_BLOCK,
                                                blockTone(copy.block.tone).wash,
                                                TIMELINE_ROWS_EDGE,
                                                TIMELINE_ROWS_COPY_BLOCK,
                                                TIMELINE_ROWS_LIFTED,
                                            )
                                        "
                                        :style="blockTone(copy.block.tone).style"
                                    >
                                        <slot
                                            name="block"
                                            :block="copy.block"
                                            :row="entry.row"
                                            :start="written(copy.place.start, 'start')"
                                            :end="written(copy.place.end, 'end')"
                                            :moving="true"
                                        >
                                            <span :class="TIMELINE_ROWS_BLOCK_TITLE">{{
                                                copy.block.title
                                            }}</span>
                                            <span
                                                :dir="run ? 'ltr' : undefined"
                                                :class="TIMELINE_ROWS_BLOCK_TIME"
                                                >{{ timeLine(copy.place) }}</span
                                            >
                                        </slot>
                                    </div>
                                </div>
                            </div>
                        </component>
                    </div>
                </div>
            </div>
        </div>
        <div
            v-if="carry !== null"
            aria-hidden="true"
            data-slot="timeline-rows-hint"
            :class="TIMELINE_ROWS_HINT"
        >
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['←']" />
                <Keycap :keys="['→']" />
                {{ labels.sortableListHintMove }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['↑']" />
                <Keycap :keys="['↓']" />
                {{ labels.timelineRowsHintRow }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['Shift']" />
                <Keycap :keys="['←']" />
                <Keycap :keys="['→']" />
                {{ labels.timelineRowsHintEnd }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="[labels.sortableListKeySpace]" />
                {{ labels.sortableListHintDrop }}
            </span>
            <span>·</span>
            <span :class="TIMELINE_ROWS_HINT_GROUP">
                <Keycap :keys="['Esc']" />
                {{ labels.sortableListHintCancel }}
            </span>
        </div>
        <span :id="instructionsId" hidden>{{ labels.timelineRowsInstructions }}</span>
        <span
            data-slot="timeline-rows-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            :class="TIMELINE_ROWS_STATUS"
            >{{ announcement }}</span
        >
        <span
            data-slot="timeline-rows-alert"
            role="alert"
            aria-atomic="true"
            :class="TIMELINE_ROWS_STATUS"
            >{{ alertText }}</span
        >
    </div>
</template>
