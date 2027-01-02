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
    type CarryEscapeGuard,
    type DragState,
    type TimelineDragKind,
    type TimelinePlace,
    type TimelineRowWindow,
    type TimelineSpan,
    type BreakpointName,
    type TimelineTime,
    type TimelineWords,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type ComponentPropsWithRef,
    type CSSProperties,
    type KeyboardEvent as ReactKeyboardEvent,
    type MouseEvent as ReactMouseEvent,
    type PointerEvent as ReactPointerEvent,
    type ReactNode,
} from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { Keycap } from '../keycap';
import { Tooltip } from '../tooltip';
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
import type {
    TimelineBlock,
    TimelineBlockScope,
    TimelineRow,
    TimelineRowsAnswer,
    TimelineRowsChange,
} from './types';

export type TimelineRowsProps<T extends TimelineTime = string> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onChange'
> & {
    /** The rows, top to bottom. */
    rows: TimelineRow<T>[];
    /** The blocks, each on a row by `rowId`. */
    blocks: TimelineBlock<T>[];
    /** The minutes a move snaps to: a whole number from 1 to 1440. */
    step?: number;
    /**
     * The shown time as `'HH:MM'`, or as two instants over several days; unset, the whole hours
     * round every row's window.
     */
    axis?: { start: TimelineTime; end: TimelineTime };
    /**
     * The IANA zone instants are drawn and read in; the runtime's when unset. Give it when the rows
     * are drawn on a server, whose zone is not the reader's, or the two draw different hours.
     */
    timeZone?: string;
    /** The language days, times and the zone are written in; the page's when unset. */
    locale?: string;
    /** Whether nothing can be moved; a block still selects and opens. */
    readonly?: boolean;
    /**
     * What opens a block besides Enter: `'double'`, a double click (the default), or `'press'`, a
     * single press or tap that changed nothing, or a drag that ended in the block's row less than
     * half a step from where it began. The focus never opens.
     */
    openOn?: 'double' | 'press';
    /**
     * `auto` draws each row's label as a line above its row below `compactBelow` (beside it on the
     * server and the first frame); `full` keeps the label beside its row and `compact` above it
     * always.
     */
    layout?: 'auto' | 'full' | 'compact';
    /** Where `auto` turns compact: a breakpoint name, or a media query stating the wide side. */
    compactBelow?: BreakpointName | string;
    /**
     * The least px an hour takes, at least 24: over several days (instants), and for one day below
     * `compactBelow`. A wider box is filled, and a longer run scrolls. Unset, 40 with several days
     * and 56 with one, and 40 for one day of `'HH:MM'` times.
     */
    hourWidth?: number;
    /**
     * A block was moved or resized: its id, its row, its new start and end, how, the block and
     * where it was. `false` puts it back; a string puts it back and is said as the reason; a
     * promise is waited for.
     */
    onChange?: (change: TimelineRowsChange<TimelineBlock<T>>) => TimelineRowsAnswer;
    /** The selected block's id, which shows its edge handles (controlled). */
    selected?: string | null;
    /** The selected block's id to start with (uncontrolled). */
    defaultSelected?: string | null;
    /** A press or the focus selected a block. */
    onSelectedChange?: (id: string | null) => void;
    /** A block was opened: Enter on it at rest, a double click, or a press with `openOn="press"`. */
    onOpen?: (block: TimelineBlock<T>) => void;
    /**
     * A block's content, in place of its title and its time: a node, or a function of the block,
     * its row, its drawn start and end and whether it is carried. It is inside the block's button:
     * it must hold nothing that can be pressed or focused.
     */
    block?:
        ReactNode | ((scope: TimelineBlockScope<TimelineBlock<T>, TimelineRow<T>>) => ReactNode);
};

interface Carry {
    id: string;
    place: TimelinePlace;
    home: TimelinePlace;
    title: string;
}

/** Appended to a line that is the same as the last one, so the live region still changes. */
const NO_BREAK_SPACE = String.fromCharCode(0xa0);

const samePlace = (a: TimelinePlace, b: TimelinePlace) =>
    a.rowId === b.rowId && a.start === b.start && a.end === b.end;

/** Whether an answer is a promise to wait for; a plain answer is taken at once. */
function isThenable(value: unknown): value is PromiseLike<boolean | string | void> {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as { then?: unknown }).then === 'function'
    );
}

/** The reading direction, from the nearest `dir`, as the calendar reads it. */
const isRtl = (element: Element) => element.closest('[dir]')?.getAttribute('dir') === 'rtl';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

const noSubscription = () => () => {};
const onClient = () => true;
const onServer = () => false;

function runtimeZone(): string | undefined {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
        return undefined;
    }
}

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
 * live region says each place. Enter on a block at rest opens it (`onOpen`); so does a double
 * click, or with `openOn="press"` a single press or tap that did not become a drag, an assistive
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
 * `openOn`.
 *
 * THE ANSWER. Every drop that changes a block's place calls `onChange` once, with its id, its
 * row, its new start and end, `by` (`'pointer'` or `'key'`), the caller's block and where it was.
 * `true` or nothing keeps it; `false` puts it back and says so as Escape does; a string puts it
 * back and says "{title} was not moved: {reason}" assertively. A promise is waited for: the block
 * stays drawn where it was dropped and none can be moved until it settles, and a rejection or a
 * throw puts it back as `false` does. The rows are the caller's: a kept change is drawn once the
 * caller writes it into `blocks`. A handler written as an expression arrow returns what the
 * expression gives, so `onChange={(change) => setLast(change.id)}` returns nothing and keeps,
 * while `onChange={(change) => change.id}` refuses every change with the id as the reason.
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
 * (`Tooltip`'s `onlyWhenTruncated`); the label is no tab stop, so the tooltip has no keyboard
 * trigger, and a screen reader hears the whole label in the row's name. On a narrow screen
 * (`layout`, `compactBelow`, `'sm'` by default) each label is drawn as a full-width line above its
 * row instead, wrapping, and the axis takes the box's whole width: at least 40px an hour or the
 * box, whichever is wider. Over several days that line sticks at the scroller's start and is as
 * wide as the box. The order, the names and the keys are the same in both layouts.
 *
 * READ AS a group per row, named by its label and its second line (two references, so a reader
 * hears a pause between them), holding one button per block whose name is its title, its row and
 * its two times. The blocks are one tab stop with a roving `tabIndex`: ArrowLeft and ArrowRight go
 * to the block before or after in the row, ArrowUp and ArrowDown to the nearest row holding a
 * block, at the block closest in time, Home and End to the row's ends, all clamped. A press or the
 * focus selects a block (`selected`), which shows its edge handles. Buttons rather than a grid,
 * because a block is a single thing to press and move, and the time it spans is said in its name
 * rather than by cells. The hour labels, the hour lines and the closed time are hidden from
 * assistive technology; the row's second line says its window.
 */
export function TimelineRows<T extends TimelineTime = string>({
    rows,
    blocks,
    step: stepProp,
    axis: axisProp,
    timeZone,
    locale: localeProp,
    readonly = false,
    openOn = 'double',
    layout: layoutProp = 'auto',
    compactBelow = 'sm',
    hourWidth,
    onChange,
    selected: selectedProp,
    defaultSelected = null,
    onSelectedChange,
    onOpen,
    block: blockContent,
    className,
    ref,
    ...rest
}: TimelineRowsProps<T>) {
    const labels = useFamilyLabels(TIMELINE_ROWS_LABELS);
    const rootId = useId();
    const instructionsId = `${rootId}-instructions`;
    const rootRef = useRef<HTMLDivElement | null>(null);
    /** The box the pointer engine guards: its touch scroll and its context menu during a drag. */
    const boxRef = useRef<HTMLDivElement | null>(null);

    const [selectedValue, setSelected] = useControllableState<string | null | undefined>({
        value: selectedProp,
        defaultValue: defaultSelected,
        onChange: (next) => onSelectedChange?.(next ?? null),
    });
    const selected = selectedValue ?? null;

    const step = timelineStep(stepProp);

    // --- the layout: the label beside its row, or a line above it below `compactBelow` ------------
    const wide = useBreakpoint(compactBelow, { initial: true });
    const compact = layoutProp === 'compact' || (layoutProp !== 'full' && !wide);
    /** The box's width in px, measured once mounted: what the line above wraps at over several days. */
    const [boxWidth, setBoxWidth] = useState<number | null>(null);
    useEffect(() => {
        const element = boxRef.current;
        if (!element) return;
        setBoxWidth(element.clientWidth || null);
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => setBoxWidth(element.clientWidth || null));
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // --- the form: one day's 'HH:MM', or instants over several days ---------------------------------

    /** The form every time is read in, as the first one given is. */
    const instant =
        timelineForm(axisProp?.start ?? rows[0]?.window?.start ?? blocks[0]?.start) === 'instant';
    const zone = timeZone !== undefined && isTimeZone(timeZone) ? timeZone : undefined;
    const provided = useUiLanguage();
    const locale = calendarLocale(
        localeProp ??
            (provided ||
                (typeof document !== 'undefined' ? document.documentElement.lang : undefined)),
    );
    const text = useMemo(() => calendarText(locale, zone), [locale, zone]);
    // False on the server and while hydrating: the runtime's zone is the reader's.
    const mounted = useSyncExternalStore(noSubscription, onClient, onServer);

    // A time in the other form does not read; said once, in development, so the caller can find it.
    const warnedMixed = useRef(false);
    useEffect(() => {
        if (warnedMixed.current || process.env.NODE_ENV === 'production') return;
        const times = [
            axisProp?.start,
            axisProp?.end,
            ...rows.flatMap((row) => [row.window?.start, row.window?.end]),
            ...blocks.flatMap((block) => [block.start, block.end]),
        ];
        if (!timelineMixed(instant ? 'instant' : 'clock', times)) return;
        warnedMixed.current = true;
        console.warn(
            '[brix] TimelineRows: some times are in the other form. The first time given decides ' +
                "between 'HH:MM' and instants; a time in the other form does not read, so its row " +
                'is open over the whole day or run and its block is not drawn.',
        );
    });

    /** The grid's run of hours, in the instant form: minutes on it are real minutes from its start. */
    const run = useMemo<AvailabilityAxis | null>(
        () =>
            instant
                ? timelineRunAxis(
                      rows.map((row) => ({ start: row.window?.start, end: row.window?.end })),
                      axisProp,
                      zone,
                  )
                : null,
        [instant, rows, axisProp, zone],
    );
    /** Whether the run reaches a second day: the head names each day and the words say them. */
    const several = (run?.days.length ?? 0) > 1;

    /** A span in minutes on the axis, read in the form the rows take. */
    const spanOf = (start: unknown, end: unknown): TimelineSpan | null =>
        run ? timelineRunSpan(run, start, end) : timelineSpan(start, end);
    /** The instant (epoch ms) at minutes on the run. */
    const msAt = (minutes: number) => (run?.bounds[0]?.[0] ?? 0) + minutes * 60_000;
    /** A time as it is printed: `'HH:MM'`, or the run's wall time, with the zone's short name in an hour that comes twice. */
    const printed = (minutes: number): string => {
        if (!run) return timelineClock(minutes);
        const ms = msAt(minutes);
        const time = text.time(ms);
        if (!availabilityRepeats(ms, zone)) return time;
        return `${time} ${availabilityZoneShortName(locale, zone, ms)}`.trim();
    };
    /** A time as it is written back: `'HH:MM'`, or an ISO string with the zone's offset then. */
    const written = (minutes: number, side: 'start' | 'end'): string =>
        run ? availabilityInstant(run, minutes, side) : timelineClock(minutes);
    /** The day a time on the run falls on, 'YYYY-MM-DD'. */
    const dayOf = (minutes: number) => zonedDay(msAt(minutes), zone);
    /** A time with its day's name, for the announcements over several days. */
    const withDay = (minutes: number) =>
        formatLabel(labels.timelineRowsDayTime, {
            day: text.dayName(dayOf(minutes)),
            time: printed(minutes),
        });

    /** The rows as the maths reads them; a window that does not read is the whole day, or the run. */
    const rowWindows = useMemo<TimelineRowWindow[]>(
        () =>
            rows.map((row) => ({
                id: row.id,
                window: (run
                    ? timelineRunSpan(run, row.window?.start, row.window?.end)
                    : timelineSpan(row.window?.start, row.window?.end)) ?? {
                    start: 0,
                    end: run ? run.total : 24 * 60,
                },
            })),
        [rows, run],
    );
    const windowOf = (rowId: string) => rowWindows.find((row) => row.id === rowId)?.window;
    const rowOf = (rowId: string) => rows.find((row) => row.id === rowId);

    // A given axis that does not read falls back to the windows'.
    const givenAxis = axisProp && !run ? timelineSpan(axisProp.start, axisProp.end) : null;
    const axis = run ? { start: 0, end: run.total } : timelineAxis(rowWindows, givenAxis);
    const share = (minutes: number) => `${timelineShare(minutes, axis) * 100}%`;
    /**
     * The hour labels: every whole hour of the day, or the grid's marks over the run, an hour that
     * comes twice labelled at both of its starts with the zone's short name.
     */
    const hourMarks = run
        ? availabilityHourMarks(run).map((mark) => ({
              key: `${mark.day}-${mark.hour}-${mark.repeat ?? 0}`,
              text: text.hour(mark.hour),
              zone:
                  mark.repeat === undefined
                      ? ''
                      : availabilityZoneShortName(locale, zone, msAt(mark.at)),
              share: share(mark.at),
          }))
        : timelineHourMarks(axis)
              .filter((at) => at < axis.end)
              .map((at) => ({
                  key: String(at),
                  text: timelineClock(at),
                  zone: '',
                  share: share(at),
              }));
    /** Over several days, each day's name at its start in the head. */
    const dayMarks =
        several && run
            ? run.days.map((day, index) => ({
                  key: day,
                  share: share(run.starts[index]!),
                  width: share((run.starts[index + 1] ?? run.total) - run.starts[index]!),
                  label: text.dayName(day),
                  short: text.dayNameShort?.(day) ?? text.dayName(day),
              }))
            : [];
    /** The grid's day rule at each midnight on the run. */
    const dayRules = run ? run.starts.slice(1).map(share) : [];
    /** The timeline's least width over the run: `hourWidth`, else 40px an hour with several days, 56px with one. */
    const timelineWidth = run
        ? `${(run.total / 60) * timelineHourWidth(hourWidth, several ? TIMELINE_ROWS_HOUR_DAYS : TIMELINE_ROWS_HOUR_DAY)}px`
        : undefined;
    /** Over several days a row's timeline sits in the grid's cell; today's form takes none. */
    const wrapCell = (node: ReactNode) =>
        run ? <div className={TIMELINE_ROWS_CELL}>{node}</div> : node;
    const hourShare = run ? `calc(100% * 60 / ${run.total})` : undefined;
    /** The content's style below `compactBelow`: one day's minimum, or the box's width. */
    const contentStyle: CSSProperties | undefined = !compact
        ? undefined
        : run
          ? boxWidth
              ? ({ '--brix-timeline-box': `${boxWidth}px` } as CSSProperties)
              : undefined
          : ({
                '--brix-timeline-axis-min': `${((axis.end - axis.start) / 60) * timelineHourWidth(hourWidth, TIMELINE_ROWS_HOUR_COMPACT)}px`,
            } as CSSProperties);
    // The runtime's zone is the reader's, which a server cannot know: named only once mounted.
    const zoneName = run
        ? availabilityZoneName(locale, zone ?? (mounted ? runtimeZone() : undefined), msAt(0))
        : '';
    const zoneLine = zoneName ? formatLabel(labels.timelineRowsZone, { zone: zoneName }) : '';

    /** A block's place in its data, or `null` when its times or its row do not read. */
    const dataPlace = (block: TimelineBlock<T>): TimelinePlace | null => {
        const span = spanOf(block.start, block.end);
        if (span === null || !windowOf(block.rowId)) return null;
        return { rowId: block.rowId, ...span };
    };
    const byId = new Map(blocks.map((block) => [String(block.id), block]));

    // --- the moving block -------------------------------------------------------------------------

    /** The keyboard's carry, held by the carried block's id. */
    const [carry, setCarryState] = useState<Carry | null>(null);
    const carryRef = useRef<Carry | null>(null);
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    /** A drop the caller has not answered yet: the block is drawn where it was dropped. */
    const [pending, setPendingState] = useState<{ id: string; place: TimelinePlace } | null>(null);
    const pendingRef = useRef<{ id: string; place: TimelinePlace } | null>(null);
    const setPending = (next: { id: string; place: TimelinePlace } | null) => {
        pendingRef.current = next;
        setPendingState(next);
    };
    /** The pointer drag's place, while a block is dragged. */
    const [dragged, setDragged] = useState<{ id: string; place: TimelinePlace } | null>(null);
    const draggedRef = useRef<{ id: string; place: TimelinePlace } | null>(null);

    /** Where each block is drawn now: the carry's or the waiting drop's place, else its data's. */
    const shownPlaces = new Map<string, TimelinePlace>();
    for (const block of blocks) {
        const id = String(block.id);
        const data = dataPlace(block);
        if (data === null) continue;
        if (carry?.id === id) shownPlaces.set(id, carry.place);
        else if (pending?.id === id) shownPlaces.set(id, pending.place);
        else shownPlaces.set(id, data);
    }

    /** The block that moves: carried, or dropped and waiting for its answer. */
    const movingId = carry?.id ?? pending?.id ?? null;

    /**
     * Each row's lanes at rest, from the blocks' data. While a block moves the others keep them and
     * it takes the lowest lane free where it is drawn (core's `timelineFreeLane`), so nothing around
     * it jumps; the lanes are worked out anew once the move is settled and the caller's data has it.
     */
    const restLanes = new Map(
        rows.map((row) => {
            const entries = blocks.flatMap((block) => {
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
    );

    /** Each row's drawn blocks with their lanes, and its lane count. */
    const layout = rows.map((row) => {
        const entries = blocks
            .map((block) => ({
                block,
                id: String(block.id),
                place: shownPlaces.get(String(block.id)),
            }))
            .filter(
                (entry): entry is { block: TimelineBlock<T>; id: string; place: TimelinePlace } =>
                    entry.place !== undefined && entry.place.rowId === row.id,
            );
        const rest = restLanes.get(row.id);
        const still = entries
            .filter((entry) => entry.id !== movingId)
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
            height: run
                ? count * TIMELINE_ROWS_LANE + 2 * TIMELINE_ROWS_DAYS_PAD - TIMELINE_ROWS_PAD
                : count * TIMELINE_ROWS_LANE + TIMELINE_ROWS_PAD,
            blocks: drawn,
            // Each block's hit area, in the blocks' order: computed once for the row.
            hits: spans.map((span) => timelineHitBounds(spans, span, rowWindow)),
        };
    });

    /** The blocks in the focus order: by row, then by start. */
    const focusBlocks = layout.flatMap(({ row, blocks: drawn }) =>
        drawn
            .map((entry) => ({ id: entry.id, rowId: row.id, start: entry.place.start }))
            .sort((a, b) => a.start - b.start),
    );
    const focusIds = focusBlocks.map((block) => block.id);
    /** The block that holds the tab stop: the selected one, else the first. */
    const tabStop =
        selected !== null && focusIds.includes(selected) ? selected : (focusIds[0] ?? null);

    const movable = (block: TimelineBlock<T>) => !readonly && !block.locked;

    /** The words a block is named and announced by; over several days each time with its day. */
    const words = (block: TimelineBlock<T>, place: TimelinePlace): TimelineWords => {
        const row = rowOf(place.rowId)?.label ?? '';
        if (!run) return timelineWords(block.title, row, place);
        const at = several ? withDay : printed;
        return { title: block.title, row, start: at(place.start), end: at(place.end) };
    };
    const nameOf = (block: TimelineBlock<T>, place: TimelinePlace) => {
        if (!several) return formatLabel(labels.timelineRowsBlock, { ...words(block, place) });
        return formatLabel(labels.timelineRowsBlockDays, {
            title: block.title,
            row: rowOf(place.rowId)?.label ?? '',
            startDay: text.dayName(dayOf(place.start)),
            start: printed(place.start),
            endDay: text.dayName(dayOf(place.end)),
            end: printed(place.end),
        });
    };
    const timeLine = (place: TimelineSpan) =>
        formatLabel(labels.timelineRowsWindow, {
            start: printed(place.start),
            end: printed(place.end),
        });
    const secondLine = (row: TimelineRow<T>) => {
        if (row.secondary !== undefined) return row.secondary;
        const window = windowOf(row.id)!;
        if (!several) return timeLine(window);
        const startDay = text.weekday(dayOf(window.start));
        const endDay = text.weekday(dayOf(window.end));
        // A window inside one day says its weekday once, before the two times.
        if (dayOf(window.start) === dayOf(window.end)) {
            return formatLabel(labels.timelineRowsWindow, {
                start: formatLabel(labels.timelineRowsDayTime, {
                    day: startDay,
                    time: printed(window.start),
                }),
                end: printed(window.end),
            });
        }
        return formatLabel(labels.timelineRowsWindowDays, {
            startDay,
            start: printed(window.start),
            endDay,
            end: printed(window.end),
        });
    };

    const blockStyle = (place: TimelineSpan, lane: number) => {
        const width = (timelineShare(place.end, axis) - timelineShare(place.start, axis)) * 100;
        if (run) {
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
    };

    // --- the live regions -------------------------------------------------------------------------

    const [announcement, setAnnouncement] = useState('');
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    /** The assertive region: the reason a caller refused a change. */
    const [alertText, setAlertText] = useState('');
    const sayAlert = (text: string) =>
        setAlertText((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));

    // --- focus ------------------------------------------------------------------------------------

    const blockElement = (id: string) =>
        [
            ...(rootRef.current?.querySelectorAll<HTMLElement>(
                '[data-slot="timeline-rows-block"]',
            ) ?? []),
        ].find((element) => element.dataset.block === id) ?? null;

    /** A block to put the focus back on once it is drawn in its new place. */
    const refocusRef = useRef<string | null>(null);
    useLayoutEffect(() => {
        const id = refocusRef.current;
        if (id === null) return;
        refocusRef.current = null;
        const element = blockElement(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });
    const [, redraw] = useState(0);
    /** Puts the focus back on a block after it was drawn in another place. */
    const refocus = (id: string) => {
        refocusRef.current = id;
        redraw((count) => count + 1);
    };

    // --- the answer -------------------------------------------------------------------------------

    /** Asks the caller about a drop that changed a block's place, and says the outcome. */
    const ask = (
        block: TimelineBlock<T>,
        home: TimelinePlace,
        place: TimelinePlace,
        by: 'pointer' | 'key',
        focus: boolean,
    ) => {
        const id = String(block.id);
        const dropped = formatLabel(labels.timelineRowsDropped, { ...words(block, place) });
        const cancelled = formatLabel(labels.timelineRowsCancelled, { ...words(block, home) });
        const settle = (answer: boolean | string | void) => {
            setPending(null);
            if (answer === false) say(cancelled);
            else if (typeof answer === 'string') {
                sayAlert(
                    formatLabel(labels.timelineRowsRefused, {
                        title: block.title,
                        reason: answer,
                    }),
                );
            } else say(dropped);
            // Only a drop that asked for the focus takes it back, and only while nothing else holds
            // it: a Tab drop, or a reader who moved on while the answer was awaited, keeps it there.
            if (focus) {
                const active = document.activeElement;
                if (active === null || active === document.body || active === blockElement(id)) {
                    refocus(id);
                }
            }
        };
        let answer: TimelineRowsAnswer;
        try {
            answer = onChange?.({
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
        setPending({ id, place });
        answer.then(settle, () => settle(false));
    };

    // --- the keyboard carry -----------------------------------------------------------------------

    const lift = (block: TimelineBlock<T>) => {
        const home = dataPlace(block);
        if (home === null) return;
        setCarry({ id: String(block.id), place: home, home, title: block.title });
        say(formatLabel(labels.timelineRowsPickedUp, { ...words(block, home) }));
    };

    const dropCarry = (focus: boolean) => {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        const block = byId.get(current.id);
        if (block === undefined) return;
        if (samePlace(current.place, current.home)) {
            say(formatLabel(labels.timelineRowsDropped, { ...words(block, current.place) }));
        } else {
            // Drawn where it was dropped until the caller answers.
            setPending({ id: current.id, place: current.place });
            ask(block, current.home, current.place, 'key', focus);
        }
        if (focus) refocus(current.id);
    };

    const cancelCarry = (focus: boolean) => {
        const current = carryRef.current;
        if (current === null) return;
        setCarry(null);
        const block = byId.get(current.id);
        if (block !== undefined) {
            say(formatLabel(labels.timelineRowsCancelled, { ...words(block, current.home) }));
        }
        if (focus) refocus(current.id);
    };

    const moveCarry = (event: ReactKeyboardEvent<HTMLElement>) => {
        const current = carryRef.current;
        if (current === null) return;
        const key = timelineCarryKey(event, isRtl(event.currentTarget));
        if (key === null) return;
        event.preventDefault();
        const next = timelineCarryStep(rowWindows, current.place, key, step);
        if (samePlace(next, current.place)) return;
        setCarry({ ...current, place: next });
        const block = byId.get(current.id);
        if (block !== undefined) {
            say(formatLabel(labels.timelineRowsMoved, { ...words(block, next) }));
        }
        if (next.rowId !== current.place.rowId) refocus(current.id);
    };

    /**
     * The block whose Enter or Space is down: the click a browser makes of that key (`detail` 0) is
     * the key's, which opens or lifts on its own, never a press. It is forgotten once that click has
     * been taken, once the key is up and its click is past, when the focus leaves the block, and on
     * the next pointer press, so a key whose keyup lands elsewhere (a dialog Enter opened) blocks no
     * later press.
     */
    const keyed = useRef<string | null>(null);
    const keyedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(keyedTimer.current), []);
    const onBlockKeyUp = () => {
        clearTimeout(keyedTimer.current);
        keyedTimer.current = setTimeout(() => {
            keyed.current = null;
            keyedTimer.current = undefined;
        }, 0);
    };

    const onBlockKeyDown = (event: ReactKeyboardEvent<HTMLElement>, block: TimelineBlock<T>) => {
        const id = String(block.id);
        if (event.key === ' ' || event.key === 'Enter') keyed.current = id;
        const current = carryRef.current;
        if (isHeldCarryKey(event.nativeEvent) && (event.key === ' ' || current !== null)) {
            event.preventDefault();
            return;
        }
        if (current === null || current.id !== id) {
            if (event.altKey || event.ctrlKey || event.metaKey) return;
            if (event.key === ' ') {
                event.preventDefault();
                if (!movable(block) || pendingRef.current !== null) return;
                if (drag.state.phase !== 'idle') return;
                if (current !== null) cancelCarry(false);
                lift(block);
                return;
            }
            if (event.key === 'Enter') {
                event.preventDefault();
                // A held Enter opens once.
                if (!event.shiftKey && !event.repeat) onOpen?.(block);
                return;
            }
            const key = timelineFocusKey(event, isRtl(event.currentTarget));
            if (key === null) return;
            event.preventDefault();
            const next = timelineFocusMove(
                rows.map((row) => row.id),
                focusBlocks,
                id,
                key,
            );
            if (next !== null && next !== id) {
                setSelected(next);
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
                moveCarry(event);
        }
    };

    /** The focus-out check that is waiting, cleared by the next one and on unmount. */
    const carryFocusCheck = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    /** The focus leaving the carried block, by anything but Tab, puts it back. */
    const onBlockBlur = () => {
        keyed.current = null;
        const current = carryRef.current;
        if (current === null) return;
        clearTimeout(carryFocusCheck.current);
        // Later than the refocus after a move to another row, which happens after its render.
        carryFocusCheck.current = setTimeout(() => {
            carryFocusCheck.current = undefined;
            if (
                carryRef.current === current &&
                document.activeElement !== blockElement(current.id)
            ) {
                cancelCarry(false);
            }
        }, 0);
    };
    useEffect(() => () => clearTimeout(carryFocusCheck.current), []);

    // The carried block leaving the blocks ends the carry, and says so.
    const carriedGone = carry !== null && !byId.has(carry.id);
    useEffect(() => {
        const current = carryRef.current;
        if (!carriedGone || current === null) return;
        setCarry(null);
        say(formatLabel(labels.timelineRowsRemoved, { title: current.title }));
        // eslint-disable-next-line react-hooks/exhaustive-deps -- only the carried block leaving
    }, [carriedGone]);

    // While a block is carried, an Escape from anywhere in the rows puts it back and is hidden from
    // a dialog or a panel round them (core's `carryEscapeGuard`); the next Escape is theirs.
    const cancelCarryRef = useRef(cancelCarry);
    useLayoutEffect(() => {
        cancelCarryRef.current = cancelCarry;
    });
    const carryGuard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => rootRef.current,
            (event) => {
                const current = carryRef.current;
                if (current !== null) {
                    cancelCarryRef.current(event.target === blockElement(current.id));
                }
            },
        );
        carryGuard.current = made;
        return () => {
            made.dispose();
            carryGuard.current = null;
        };
    }, []);
    const carrying = carry !== null;
    useEffect(() => {
        if (carrying) carryGuard.current?.arm();
        else carryGuard.current?.disarm();
    }, [carrying]);

    // --- the pointer ------------------------------------------------------------------------------

    const axisElements = useRef(new Map<string, HTMLElement>());
    /**
     * The press that started a drag: the block, what it moves, the minute it was pressed at, and
     * its click count, which the `mousedown` after the `pointerdown` gives (a pointer event's own
     * `detail` is 0), so that the second press of a double click never opens on its drop.
     */
    const pressed = useRef<{
        id: string;
        kind: TimelineDragKind;
        at: number;
        home: TimelinePlace;
        clicks: number;
    } | null>(null);

    /** Minutes on the axis at a viewport `x`, over `element`'s box in its reading direction. */
    const minutesAt = (element: Element | undefined, x: number): number | null => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        if (!(rect.width > 0)) return null;
        const along = isRtl(element) ? (rect.right - x) / rect.width : (x - rect.left) / rect.width;
        return axis.start + along * (axis.end - axis.start);
    };

    const draggedPlace = (state: DragState): TimelinePlace | null => {
        const press = pressed.current;
        if (press === null || state.point === null) return null;
        const at = minutesAt(axisElements.current.get(press.home.rowId), state.point.x);
        if (at === null) return null;
        const delta = at - press.at;
        const home = press.home;
        if (press.kind !== 'move') {
            return {
                rowId: home.rowId,
                ...timelineDrag(home, press.kind, delta, windowOf(home.rowId)!, step),
            };
        }
        // Snapped from half a step on, then clamped into the row under the pointer when it holds the block.
        const moved = timelineDrag(home, 'move', delta, { start: -Infinity, end: Infinity }, step);
        const landed = timelineRowPlace(
            rowWindows,
            { rowId: home.rowId, ...moved },
            state.target?.container ?? null,
        );
        // Neither half a step along nor onto another row: the block has not moved, so it keeps its own
        // place, which the clamp would change for a block that reaches past its window.
        return moved.start === home.start && landed.rowId === home.rowId ? home : landed;
    };

    const showDragged = (next: { id: string; place: TimelinePlace } | null) => {
        draggedRef.current = next;
        setDragged(next);
    };

    const drag = usePointerDrag(boxRef, {
        containers: () =>
            rows.flatMap((row) => {
                const element = axisElements.current.get(row.id);
                return element ? [{ id: row.id, element, items: [] }] : [];
            }),
        axis: 'both',
        reach: Number.MAX_SAFE_INTEGER,
        cursor: 'grabbing',
        onChange: (state) => {
            const press = pressed.current;
            if (state.phase !== 'dragging' || press === null) return;
            const place = draggedPlace(state);
            if (place !== null) showDragged({ id: press.id, place });
        },
        onDrop: () => {
            const current = draggedRef.current;
            const press = pressed.current;
            showDragged(null);
            pressed.current = null;
            if (press === null) return;
            const block = byId.get(press.id);
            if (block === undefined) return;
            // A drag that changed nothing is a press: the engine swallows its click, so it selects
            // and, with `openOn="press"`, opens here, once, as the click would have; not on a
            // double click's second press, as the click would not.
            if (current === null || samePlace(current.place, press.home)) {
                setSelected(press.id);
                if (openOn === 'press' && press.clicks < 2) onOpen?.(block);
                return;
            }
            const focused = document.activeElement === blockElement(current.id);
            setPending({ id: current.id, place: current.place });
            ask(block, press.home, current.place, 'pointer', focused);
        },
        onCancel: () => {
            showDragged(null);
            pressed.current = null;
        },
    });

    /** A press on a block, or on its hit area, whose drag starts from the block's own box. */
    const onBlockPointerDown = (event: ReactPointerEvent<HTMLElement>, block: TimelineBlock<T>) => {
        keyed.current = null;
        const id = String(block.id);
        if (!movable(block) || pendingRef.current !== null || carryRef.current !== null) return;
        const home = dataPlace(block);
        const element = blockElement(id);
        if (home === null || element === null) return;
        if (drag.state.phase === 'idle') {
            const edge =
                event.target instanceof Element
                    ? event.target.closest<HTMLElement>('[data-slot="timeline-rows-handle"]')
                          ?.dataset.edge
                    : undefined;
            const at = minutesAt(axisElements.current.get(home.rowId), event.clientX);
            if (at === null) return;
            const kind: TimelineDragKind =
                edge === 'start' ? 'start' : edge === 'end' ? 'end' : 'move';
            pressed.current = { id, kind, at, home, clicks: 1 };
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
    };

    /** The press's click count, from the `mousedown` that follows its `pointerdown`. */
    const onBlockMouseDown = (event: ReactMouseEvent<HTMLElement>, block: TimelineBlock<T>) => {
        const press = pressed.current;
        if (press !== null && press.id === String(block.id)) press.clicks = event.detail;
    };

    /**
     * A press selects; core's pointer engine swallows the click a drag's release makes, so a click
     * that arrives, on the block or on an edge handle, is a press that did not move. With
     * `openOn="press"` it opens too, an assistive technology's included: not the click a key makes
     * (Enter opens and Space lifts on their own), not a double click's second (`detail` 2 or more),
     * and not while the block is carried.
     */
    const onBlockClick = (event: ReactMouseEvent<HTMLElement>, block: TimelineBlock<T>) => {
        const id = String(block.id);
        setSelected(id);
        const byKey = event.detail === 0 && keyed.current === id;
        keyed.current = null;
        if (openOn !== 'press' || event.detail >= 2) return;
        if (byKey || carryRef.current?.id === id) return;
        onOpen?.(block);
    };

    const onBlockDoubleClick = (block: TimelineBlock<T>) => {
        if (openOn === 'double') onOpen?.(block);
    };

    /**
     * A press beside a narrow block, on its hit area, is a press on the block: it takes the focus,
     * and so the selection, as the press goes down, so a drag from there starts on a selected block.
     */
    const onHitPointerDown = (event: ReactPointerEvent<HTMLElement>, block: TimelineBlock<T>) => {
        blockElement(String(block.id))?.focus({ preventScroll: true });
        onBlockPointerDown(event, block);
    };

    /** A hit area's place: the block's own top and height, and its stretch of the row. */
    const hitStyle = (item: { place: TimelinePlace; lane: number }, bounds: TimelineSpan) => {
        const own = blockStyle(item.place, item.lane);
        return {
            top: own.top,
            height: own.height,
            '--brix-timeline-hit-start': own.insetInlineStart,
            '--brix-timeline-hit-width': own.width,
            '--brix-timeline-hit-from': share(bounds.start),
            '--brix-timeline-hit-to': share(bounds.end),
        } as CSSProperties;
    };

    const copyBlock =
        dragged !== null && drag.state.phase === 'dragging' ? byId.get(dragged.id) : undefined;
    const copy =
        dragged !== null && copyBlock !== undefined
            ? { block: copyBlock, place: dragged.place }
            : null;

    const content = (
        scope: TimelineBlockScope<TimelineBlock<T>, TimelineRow<T>>,
        fallback: ReactNode,
    ) => {
        if (blockContent === undefined || blockContent === null) return fallback;
        return typeof blockContent === 'function' ? blockContent(scope) : blockContent;
    };

    return (
        <div
            {...rest}
            ref={(element) => {
                rootRef.current = element;
                if (typeof ref === 'function') ref(element);
                else if (ref) ref.current = element;
            }}
            data-slot="timeline-rows"
            data-days={run ? (several ? 'several' : 'one') : undefined}
            className={cn(TIMELINE_ROWS_ROOT, className)}
        >
            {zoneLine ? (
                <p data-slot="timeline-rows-zone" className={TIMELINE_ROWS_ZONE}>
                    {zoneLine}
                </p>
            ) : null}
            <div ref={boxRef} className={TIMELINE_ROWS_BOX}>
                <div
                    className={
                        !run
                            ? TIMELINE_ROWS_SCROLL
                            : compact
                              ? TIMELINE_ROWS_DAYS_SCROLL_COMPACT
                              : TIMELINE_ROWS_DAYS_SCROLL
                    }
                >
                    <div
                        className={
                            run
                                ? TIMELINE_ROWS_DAYS_CONTENT
                                : compact
                                  ? TIMELINE_ROWS_CONTENT_COMPACT
                                  : TIMELINE_ROWS_CONTENT
                        }
                        style={contentStyle}
                    >
                        {run ? (
                            <div
                                aria-hidden="true"
                                data-slot="timeline-rows-head"
                                data-days={several ? 'several' : undefined}
                                className={TIMELINE_ROWS_DAYS_HEAD}
                            >
                                {compact ? null : <div className={TIMELINE_ROWS_HEAD_NAME} />}
                                <div className={TIMELINE_ROWS_CELL}>
                                    <div
                                        className={TIMELINE_ROWS_HEAD_TIMELINE}
                                        style={{ minWidth: timelineWidth }}
                                    >
                                        {dayMarks.map((mark) => (
                                            <span
                                                key={mark.key}
                                                data-slot="timeline-rows-day"
                                                className={TIMELINE_ROWS_DAY_LABEL}
                                                style={{
                                                    insetInlineStart: mark.share,
                                                    width: mark.width,
                                                }}
                                            >
                                                <span className={TIMELINE_ROWS_DAY_LONG}>
                                                    {mark.label}
                                                </span>
                                                <span className={TIMELINE_ROWS_DAY_SHORT}>
                                                    {mark.short}
                                                </span>
                                            </span>
                                        ))}
                                        {hourMarks.map((mark) => (
                                            <span
                                                key={mark.key}
                                                data-slot="timeline-rows-hour"
                                                className={cn(
                                                    TIMELINE_ROWS_HOUR_LABEL,
                                                    several && TIMELINE_ROWS_HOUR_LABEL_UNDER_DAY,
                                                )}
                                                style={{ insetInlineStart: mark.share }}
                                            >
                                                {mark.text}
                                                {mark.zone ? (
                                                    <>
                                                        <br />
                                                        {mark.zone}
                                                    </>
                                                ) : null}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        ) : (
                            <div
                                aria-hidden="true"
                                data-slot="timeline-rows-head"
                                className={TIMELINE_ROWS_HEAD}
                            >
                                {compact ? null : <div className={TIMELINE_ROWS_HEAD_LABEL} />}
                                <div className={TIMELINE_ROWS_HEAD_AXIS}>
                                    {hourMarks.map((mark) => (
                                        <span
                                            key={mark.key}
                                            className={TIMELINE_ROWS_HOUR_LABEL}
                                            style={{ insetInlineStart: mark.share }}
                                        >
                                            {mark.text}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}
                        {layout.map((entry, rowIndex) => {
                            const second = secondLine(entry.row);
                            const nameId = `${rootId}-row-${rowIndex}`;
                            const windowId = `${rootId}-window-${rowIndex}`;
                            return (
                                <div
                                    key={entry.row.id}
                                    role="group"
                                    aria-labelledby={
                                        second !== '' ? `${nameId} ${windowId}` : nameId
                                    }
                                    data-slot="timeline-rows-row"
                                    data-row={entry.row.id}
                                    className={cn(
                                        TIMELINE_ROWS_ROW,
                                        compact && TIMELINE_ROWS_ROW_COMPACT,
                                    )}
                                >
                                    {compact ? (
                                        <div
                                            data-slot="timeline-rows-label"
                                            className={cn(
                                                TIMELINE_ROWS_LABEL_ABOVE,
                                                run && TIMELINE_ROWS_NAME_ABOVE,
                                            )}
                                        >
                                            <span
                                                id={nameId}
                                                className={TIMELINE_ROWS_LABEL_TEXT_ABOVE}
                                            >
                                                {entry.row.label}
                                            </span>
                                            {second !== '' ? (
                                                <span
                                                    id={windowId}
                                                    className={TIMELINE_ROWS_LABEL_SECONDARY_ABOVE}
                                                >
                                                    {second}
                                                </span>
                                            ) : null}
                                        </div>
                                    ) : (
                                        <div
                                            data-slot="timeline-rows-label"
                                            className={
                                                run ? TIMELINE_ROWS_NAME : TIMELINE_ROWS_LABEL
                                            }
                                        >
                                            <Tooltip
                                                onlyWhenTruncated
                                                trigger={
                                                    <span
                                                        id={nameId}
                                                        tabIndex={-1}
                                                        className={TIMELINE_ROWS_LABEL_TEXT}
                                                    >
                                                        {entry.row.label}
                                                    </span>
                                                }
                                                content={entry.row.label}
                                            />
                                            {second !== '' ? (
                                                <span
                                                    id={windowId}
                                                    className={TIMELINE_ROWS_LABEL_SECONDARY}
                                                >
                                                    {second}
                                                </span>
                                            ) : null}
                                        </div>
                                    )}
                                    {wrapCell(
                                        <div
                                            ref={(element) => {
                                                if (element) {
                                                    axisElements.current.set(entry.row.id, element);
                                                } else axisElements.current.delete(entry.row.id);
                                            }}
                                            data-slot="timeline-rows-axis"
                                            className={
                                                run
                                                    ? TIMELINE_ROWS_TIMELINE
                                                    : compact
                                                      ? TIMELINE_ROWS_AXIS_UNDER
                                                      : TIMELINE_ROWS_AXIS
                                            }
                                            style={
                                                {
                                                    height: `${entry.height}px`,
                                                    minWidth: timelineWidth,
                                                    '--brix-availability-hour': hourShare,
                                                } as CSSProperties
                                            }
                                        >
                                            {run
                                                ? null
                                                : hourMarks.map((mark) => (
                                                      <span
                                                          key={mark.key}
                                                          aria-hidden="true"
                                                          className={TIMELINE_ROWS_HOUR_LINE}
                                                          style={{ insetInlineStart: mark.share }}
                                                      />
                                                  ))}
                                            {entry.window.start > axis.start ? (
                                                <span
                                                    aria-hidden="true"
                                                    data-slot="timeline-rows-closed"
                                                    className={cn(
                                                        TIMELINE_ROWS_CLOSED,
                                                        TIMELINE_ROWS_CLOSED_BEFORE,
                                                    )}
                                                    style={{
                                                        insetInlineStart: 0,
                                                        width: share(entry.window.start),
                                                    }}
                                                />
                                            ) : null}
                                            {entry.window.end < axis.end ? (
                                                <span
                                                    aria-hidden="true"
                                                    data-slot="timeline-rows-closed"
                                                    className={cn(
                                                        TIMELINE_ROWS_CLOSED,
                                                        TIMELINE_ROWS_CLOSED_AFTER,
                                                    )}
                                                    style={{
                                                        insetInlineStart: share(entry.window.end),
                                                        insetInlineEnd: 0,
                                                    }}
                                                />
                                            ) : null}
                                            {dayRules.map((at) => (
                                                <span
                                                    key={`day-${at}`}
                                                    aria-hidden="true"
                                                    data-slot="timeline-rows-day-rule"
                                                    className={TIMELINE_ROWS_DAY_RULE}
                                                    style={{ insetInlineStart: at }}
                                                />
                                            ))}
                                            {run
                                                ? entry.blocks.map((item) => (
                                                      <span
                                                          key={`plate-${item.id}`}
                                                          aria-hidden="true"
                                                          data-slot="timeline-rows-plate"
                                                          className={TIMELINE_ROWS_PLATE}
                                                          style={blockStyle(item.place, item.lane)}
                                                      />
                                                  ))
                                                : null}
                                            {entry.blocks.map((item, index) => (
                                                <span
                                                    key={`hit-${item.id}`}
                                                    aria-hidden="true"
                                                    data-slot="timeline-rows-hit"
                                                    className={cn(
                                                        TIMELINE_ROWS_BLOCK_HIT,
                                                        movable(item.block) &&
                                                            TIMELINE_ROWS_BLOCK_MOVABLE,
                                                    )}
                                                    style={hitStyle(item, entry.hits[index]!)}
                                                    onPointerDown={(event) =>
                                                        onHitPointerDown(event, item.block)
                                                    }
                                                    // The span takes no focus: a mouse press's default
                                                    // would move it off the block just focused.
                                                    onMouseDown={(event) => {
                                                        event.preventDefault();
                                                        onBlockMouseDown(event, item.block);
                                                    }}
                                                    onClick={(event) =>
                                                        onBlockClick(event, item.block)
                                                    }
                                                    onDoubleClick={() =>
                                                        onBlockDoubleClick(item.block)
                                                    }
                                                />
                                            ))}
                                            {entry.blocks.map((item) => {
                                                const tone = blockTone(item.block.tone);
                                                const isSelected = selected === item.id;
                                                const isCarried = carry?.id === item.id;
                                                return (
                                                    <button
                                                        key={item.id}
                                                        type="button"
                                                        data-slot="timeline-rows-block"
                                                        data-block={item.id}
                                                        data-selected={isSelected ? '' : undefined}
                                                        data-carried={isCarried ? '' : undefined}
                                                        tabIndex={tabStop === item.id ? 0 : -1}
                                                        aria-label={nameOf(item.block, item.place)}
                                                        aria-describedby={
                                                            movable(item.block)
                                                                ? instructionsId
                                                                : undefined
                                                        }
                                                        aria-busy={
                                                            pending?.id === item.id
                                                                ? true
                                                                : undefined
                                                        }
                                                        className={cn(
                                                            TIMELINE_ROWS_BLOCK,
                                                            tone.wash,
                                                            TIMELINE_ROWS_EDGE,
                                                            movable(item.block) &&
                                                                TIMELINE_ROWS_BLOCK_MOVABLE,
                                                            isSelected &&
                                                                movable(item.block) &&
                                                                carry === null &&
                                                                TIMELINE_ROWS_BLOCK_OPEN,
                                                            isCarried && TIMELINE_ROWS_LIFTED,
                                                            copy?.block === item.block &&
                                                                TIMELINE_ROWS_BLOCK_GHOST,
                                                        )}
                                                        style={
                                                            {
                                                                ...tone.style,
                                                                ...blockStyle(
                                                                    item.place,
                                                                    item.lane,
                                                                ),
                                                            } as CSSProperties
                                                        }
                                                        onKeyDown={(event) =>
                                                            onBlockKeyDown(event, item.block)
                                                        }
                                                        onKeyUp={onBlockKeyUp}
                                                        onFocus={() => {
                                                            // As the Vue model does, an unchanged id is not reported.
                                                            if (selected !== item.id)
                                                                setSelected(item.id);
                                                        }}
                                                        onBlur={onBlockBlur}
                                                        onPointerDown={(event) =>
                                                            onBlockPointerDown(event, item.block)
                                                        }
                                                        onMouseDown={(event) =>
                                                            onBlockMouseDown(event, item.block)
                                                        }
                                                        onClick={(event) =>
                                                            onBlockClick(event, item.block)
                                                        }
                                                        onDoubleClick={() =>
                                                            onBlockDoubleClick(item.block)
                                                        }
                                                    >
                                                        {content(
                                                            {
                                                                block: item.block,
                                                                row: entry.row,
                                                                start: written(
                                                                    item.place.start,
                                                                    'start',
                                                                ),
                                                                end: written(item.place.end, 'end'),
                                                                moving: isCarried,
                                                            },
                                                            <>
                                                                <span
                                                                    className={
                                                                        TIMELINE_ROWS_BLOCK_TITLE
                                                                    }
                                                                >
                                                                    {item.block.title}
                                                                </span>
                                                                <span
                                                                    dir={run ? 'ltr' : undefined}
                                                                    className={
                                                                        TIMELINE_ROWS_BLOCK_TIME
                                                                    }
                                                                >
                                                                    {timeLine(item.place)}
                                                                </span>
                                                            </>,
                                                        )}
                                                        {isSelected &&
                                                        movable(item.block) &&
                                                        carry === null ? (
                                                            <>
                                                                <span
                                                                    aria-hidden="true"
                                                                    data-slot="timeline-rows-handle"
                                                                    data-edge="start"
                                                                    className={cn(
                                                                        TIMELINE_ROWS_HANDLE,
                                                                        TIMELINE_ROWS_HANDLE_START,
                                                                    )}
                                                                >
                                                                    <span
                                                                        className={
                                                                            TIMELINE_ROWS_HANDLE_BAR
                                                                        }
                                                                    />
                                                                </span>
                                                                <span
                                                                    aria-hidden="true"
                                                                    data-slot="timeline-rows-handle"
                                                                    data-edge="end"
                                                                    className={cn(
                                                                        TIMELINE_ROWS_HANDLE,
                                                                        TIMELINE_ROWS_HANDLE_END,
                                                                    )}
                                                                >
                                                                    <span
                                                                        className={
                                                                            TIMELINE_ROWS_HANDLE_BAR
                                                                        }
                                                                    />
                                                                </span>
                                                            </>
                                                        ) : null}
                                                    </button>
                                                );
                                            })}
                                            {copy !== null && copy.place.rowId === entry.row.id ? (
                                                <div
                                                    aria-hidden="true"
                                                    data-slot="timeline-rows-copy"
                                                    className={TIMELINE_ROWS_COPY}
                                                    style={
                                                        run
                                                            ? blockStyle(copy.place, 0)
                                                            : {
                                                                  insetInlineStart: share(
                                                                      copy.place.start,
                                                                  ),
                                                                  width: blockStyle(copy.place, 0)
                                                                      .width,
                                                              }
                                                    }
                                                >
                                                    <div
                                                        className={cn(
                                                            TIMELINE_ROWS_BLOCK,
                                                            blockTone(copy.block.tone).wash,
                                                            TIMELINE_ROWS_EDGE,
                                                            TIMELINE_ROWS_COPY_BLOCK,
                                                            TIMELINE_ROWS_LIFTED,
                                                        )}
                                                        style={
                                                            blockTone(copy.block.tone)
                                                                .style as CSSProperties
                                                        }
                                                    >
                                                        {content(
                                                            {
                                                                block: copy.block,
                                                                row: entry.row,
                                                                start: written(
                                                                    copy.place.start,
                                                                    'start',
                                                                ),
                                                                end: written(copy.place.end, 'end'),
                                                                moving: true,
                                                            },
                                                            <>
                                                                <span
                                                                    className={
                                                                        TIMELINE_ROWS_BLOCK_TITLE
                                                                    }
                                                                >
                                                                    {copy.block.title}
                                                                </span>
                                                                <span
                                                                    dir={run ? 'ltr' : undefined}
                                                                    className={
                                                                        TIMELINE_ROWS_BLOCK_TIME
                                                                    }
                                                                >
                                                                    {timeLine(copy.place)}
                                                                </span>
                                                            </>,
                                                        )}
                                                    </div>
                                                </div>
                                            ) : null}
                                        </div>,
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
            {carry !== null ? (
                <div
                    aria-hidden="true"
                    data-slot="timeline-rows-hint"
                    className={TIMELINE_ROWS_HINT}
                >
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        {labels.sortableListHintMove}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['↑']} />
                        <Keycap keys={['↓']} />
                        {labels.timelineRowsHintRow}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['Shift']} />
                        <Keycap keys={['←']} />
                        <Keycap keys={['→']} />
                        {labels.timelineRowsHintEnd}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={[labels.sortableListKeySpace]} />
                        {labels.sortableListHintDrop}
                    </span>
                    <span>·</span>
                    <span className={TIMELINE_ROWS_HINT_GROUP}>
                        <Keycap keys={['Esc']} />
                        {labels.sortableListHintCancel}
                    </span>
                </div>
            ) : null}
            <span id={instructionsId} hidden>
                {labels.timelineRowsInstructions}
            </span>
            <span
                data-slot="timeline-rows-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={TIMELINE_ROWS_STATUS}
            >
                {announcement}
            </span>
            <span
                data-slot="timeline-rows-alert"
                role="alert"
                aria-atomic="true"
                className={TIMELINE_ROWS_STATUS}
            >
                {alertText}
            </span>
        </div>
    );
}
