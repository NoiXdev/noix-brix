import {
    AVAILABILITY_GRID_LABELS,
    PRESENCE_WORD_KEYS,
    addDays,
    availabilityAxis,
    availabilityDrag,
    availabilityHourMarks,
    availabilityInstant,
    availabilityKeyMove,
    availabilityPieces,
    availabilityPlace,
    availabilityRange,
    availabilityRowEntries,
    availabilityShift,
    availabilitySnap,
    availabilitySummary,
    availabilityZoneName,
    calendarDate,
    calendarLocale,
    calendarText,
    formatDuration,
    formatLabel,
    isTimeZone,
    normalizePresence,
    zonedDay,
    type AvailabilityAxis,
    type AvailabilityAxisRange,
    type AvailabilityKey,
    type BreakpointName,
    type DragState,
} from '@noix-dev/brix-core';
import {
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
    type CSSProperties,
    type HTMLAttributes,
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
import { Button } from '../button';
import { EmptyState, Skeleton } from '../empty-state';
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, LockIcon } from '../icon';
import { Avatar } from '../presence';
import { RecordAvatar } from '../record-avatar';
import { Tooltip } from '../tooltip';
import {
    AVAILABILITY_AXIS,
    AVAILABILITY_AXIS_BAND,
    AVAILABILITY_BAND,
    AVAILABILITY_BAND_TEXT,
    AVAILABILITY_BAND_ACTIVE,
    AVAILABILITY_BAR,
    AVAILABILITY_BAR_BLOCK,
    AVAILABILITY_BAR_WORDS,
    AVAILABILITY_BLOCK,
    AVAILABILITY_BLOCK_GLYPH,
    AVAILABILITY_BLOCK_TENTATIVE,
    AVAILABILITY_BLOCK_TITLE,
    AVAILABILITY_BOX,
    AVAILABILITY_CELL,
    AVAILABILITY_COMPACT_NAME,
    AVAILABILITY_COMPACT_NAME_TEXT,
    AVAILABILITY_COMPACT_ROW,
    AVAILABILITY_COMPACT_SECONDARY,
    AVAILABILITY_CONTENT,
    AVAILABILITY_CONTROLS,
    AVAILABILITY_CONTROLS_VALUE,
    AVAILABILITY_DAY_LABEL,
    AVAILABILITY_DAY_RULE,
    AVAILABILITY_DRAFT,
    AVAILABILITY_DRAFT_DISABLED,
    AVAILABILITY_EDGE,
    AVAILABILITY_EDGE_AT,
    AVAILABILITY_EDGE_GRIP,
    AVAILABILITY_EMPTY,
    AVAILABILITY_ERROR,
    AVAILABILITY_HANDLE,
    AVAILABILITY_HANDLE_ACTIVE,
    AVAILABILITY_HANDLE_DISABLED,
    AVAILABILITY_HANDLE_INVALID,
    AVAILABILITY_HEAD,
    AVAILABILITY_HEAD_NAME,
    AVAILABILITY_HEAD_TIMELINE,
    AVAILABILITY_HOUR_LABEL,
    AVAILABILITY_HOUR_LABEL_UNDER_DAY,
    AVAILABILITY_LAYER,
    AVAILABILITY_LOADING,
    AVAILABILITY_LOCK,
    AVAILABILITY_NAME,
    AVAILABILITY_NAME_LINES,
    AVAILABILITY_NAME_SECONDARY,
    AVAILABILITY_NAME_TEXT,
    AVAILABILITY_NO_PERMISSION,
    AVAILABILITY_NOW,
    AVAILABILITY_NOW_DOT,
    AVAILABILITY_OFF_HOURS,
    AVAILABILITY_OUT_OF_OFFICE,
    AVAILABILITY_RESOURCE_FACE,
    AVAILABILITY_RETRY,
    AVAILABILITY_ROOT,
    AVAILABILITY_ROW,
    AVAILABILITY_SCROLL,
    AVAILABILITY_STATUS,
    AVAILABILITY_SUGGESTED,
    AVAILABILITY_SUGGESTED_BAND,
    AVAILABILITY_SUGGESTION_LINE,
    AVAILABILITY_SUMMARY,
    AVAILABILITY_SUMMARY_RANGE,
    AVAILABILITY_TIMELINE,
    AVAILABILITY_TITLE,
    AVAILABILITY_TOOLBAR,
    AVAILABILITY_ZONE,
    blockTone,
} from './availabilityGridClasses';
import type {
    AvailabilityBlock,
    AvailabilityDraft,
    AvailabilityRow,
    AvailabilitySuggestion,
} from './types';

export interface AvailabilityGridProps extends Omit<
    HTMLAttributes<HTMLDivElement>,
    'children' | 'defaultValue' | 'onChange'
> {
    /** One per person or resource, in the order drawn. */
    rows: readonly AvailabilityRow[];
    /** The first day shown, 'YYYY-MM-DD'; today in `timeZone` when not given. */
    date?: string;
    /** The first day shown while the parent gives no `date`. */
    defaultDate?: string;
    /** The day the reader asked for. */
    onDateChange?: (date: string) => void;
    /** How many days the timeline shows, 1 to 7. */
    days?: number;
    /** The hours of each day the timeline shows, `[start, end]` in whole hours. */
    hours?: readonly [number, number];
    /** The hours the phone's bars show. */
    compactHours?: readonly [number, number];
    /** The IANA zone every time is drawn and read in, and printed; the runtime's when not given. */
    timeZone?: string;
    /** The proposed meeting; `null` draws none (read-only). */
    draft?: AvailabilityDraft | null;
    /** The proposed meeting while the parent gives no `draft`; none by default (read-only). */
    defaultDraft?: AvailabilityDraft | null;
    /** The range the reader moved, placed or took from the suggestion. */
    onDraftChange?: (draft: AvailabilityDraft) => void;
    /** The minutes every move snaps to: a divisor of 60 from 5 to 60, else 15. */
    snap?: number;
    /** The caller's computed suggestion, drawn dashed with "Use this time". */
    suggestion?: AvailabilitySuggestion | null;
    /** "Use this time" was pressed; the suggestion as given. */
    onSuggestionUse?: (suggestion: AvailabilitySuggestion) => void;
    /** "Try again" on an error row; its id. */
    onRetry?: (id: string) => void;
    /** Where the now line is drawn, an instant; the clock when not given. */
    now?: string | number;
    /** The handles and buttons fade and take nothing. */
    disabled?: boolean;
    /** The range cannot be booked: the handles draw the slider's invalid edge, and both sliders carry `aria-invalid`. */
    invalid?: boolean;
    /** `auto` turns compact below `compactBelow` (full on the server and the first frame); `full` and `compact` always. */
    layout?: 'auto' | 'full' | 'compact';
    /** Where `auto` turns compact: a breakpoint name, or a media query stating the wide side. */
    compactBelow?: BreakpointName | string;
    /** The language days and times are written in; the provided one, else the document's. */
    locale?: string;
    /** The toolbar title's element. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** Replaces the name cell's two lines (not the avatar, and not the row's name for a screen reader). */
    row?: ReactNode | ((scope: { row: AvailabilityRow }) => ReactNode);
    /** Replaces the empty state's title and text. */
    empty?: ReactNode | (() => ReactNode);
}

type Grip = 'time' | 'length' | 'band' | 'start' | 'end';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

const BLOCK_SLOT = '[data-slot="availability-grid-block"]';

/** Two whole hours, the first before the second, from 0 to 24: what the grid can draw. */
const readableHours = ([start, end]: readonly [number, number]): boolean =>
    Number.isInteger(start) && Number.isInteger(end) && start >= 0 && end <= 24 && start < end;

const noSubscription = () => () => {};
const onClient = () => true;
const onServer = () => false;

const toMs = (value: string | number): number =>
    typeof value === 'number' ? value : new Date(value).getTime();

function runtimeZone(): string | undefined {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
        return undefined;
    }
}

function keyOf(event: ReactKeyboardEvent, rtl: boolean): AvailabilityKey | null {
    if (event.altKey || event.ctrlKey || event.metaKey) return null;
    switch (event.key) {
        case 'ArrowUp':
            return 'step-on';
        case 'ArrowDown':
            return 'step-back';
        case 'ArrowRight':
            return rtl ? 'step-back' : 'step-on';
        case 'ArrowLeft':
            return rtl ? 'step-on' : 'step-back';
        case 'PageUp':
            return 'page-on';
        case 'PageDown':
            return 'page-back';
        case 'Home':
            return 'first';
        case 'End':
            return 'last';
        default:
            return null;
    }
}

/** Minutes on the axis at a viewport `x`, over `element`'s box in its reading direction. */
function minutesAt(axis: AvailabilityAxis, element: Element | null, x: number): number | null {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (!(rect.width > 0)) return null;
    const rtl = getComputedStyle(element).direction === 'rtl';
    const share = rtl ? (rect.right - x) / rect.width : (x - rect.left) / rect.width;
    return share * axis.total;
}

/**
 * Free and busy time of people and resources side by side, with a proposed meeting to move: one
 * row per person or resource (a name, a secondary line and an avatar), the hours of one or more
 * days as columns in the zone the caller gives, each row's busy time drawn as blocks, and the
 * proposed range drawn across every row. It answers one question, when these people and these
 * places can meet, and computes nothing about calendars: the caller gives the blocks, the
 * working hours and any suggestion; the grid draws, counts who is free in the range
 * (`availabilitySummary`) and moves the range.
 *
 * THE RANGE is `draft` (with `onDraftChange`, or `defaultDraft`), two instants. Two handles move
 * it, each a `role="slider"`: "Meeting time" moves the whole range and keeps its length, "Meeting
 * length" moves its end, never under one `snap`. A pointer drags either handle, or the range's
 * band in the head (the whole range), or either edge line across the rows (that edge alone), and
 * a press on a row places the range there. Every move snaps to `snap` minutes and stays inside the
 * shown hours, inside one day unless `hours` is `[0, 24]`. `onDraftChange` is called once per key
 * or button press and once when a drag ends, never during it; Escape during a drag puts the range
 * back and calls nothing. `null`, or neither `draft` nor `defaultDraft`, draws no range, no
 * handles and no summary: a picture of free and busy time. A range off the shown days or hours
 * draws neither edges nor handles; the summary still counts it.
 *
 * THE TOOLBAR is the calendar view's: Today, Previous day and Next day move `date` (said through
 * `onDateChange`), and carry a range that was on the shown days by as many days, its times kept.
 *
 * READ AS A TABLE: its caption names the days and the zone, each row header is the name, the
 * secondary line and the presence word, and each cell says the row's blocks and working hours in
 * time order and how the row stands over the range. Blocks are not tab stops; a block's tooltip
 * is for the pointer. A polite line says the summary once the range rests for 500ms, and the day
 * when it changes. On a phone (`layout`, `compactBelow`), one bar per row fits `compactHours` of
 * `date` to the width, and Earlier, Later, Shorter and Longer move the range.
 */
export function AvailabilityGrid({
    rows,
    date: dateProp,
    defaultDate,
    onDateChange,
    days = 1,
    hours = [7, 19],
    compactHours = [8, 18],
    timeZone,
    draft: draftProp,
    defaultDraft = null,
    onDraftChange,
    snap: snapProp = 15,
    suggestion = null,
    onSuggestionUse,
    onRetry,
    now,
    disabled = false,
    invalid = false,
    layout = 'auto',
    compactBelow = 'sm',
    locale: localeProp,
    titleAs: TitleTag = 'h2',
    row: rowSlot,
    empty,
    className,
    ...rest
}: AvailabilityGridProps) {
    const labels = useFamilyLabels(AVAILABILITY_GRID_LABELS);
    const uid = useId();
    const captionId = `${uid}-caption`;

    // --- the clock ---------------------------------------------------------------------------------
    // False on the server and while hydrating, true on the client: the clock and the runtime's
    // zone are the reader's, which a server cannot know.
    const mounted = useSyncExternalStore(noSubscription, onClient, onServer);
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => {
        const ticking = setInterval(() => setClock(Date.now()), 60_000);
        return () => clearInterval(ticking);
    }, []);
    const nowMs = now === undefined ? clock : toMs(now);

    // --- language, zone and days -------------------------------------------------------------------
    const zone = timeZone !== undefined && isTimeZone(timeZone) ? timeZone : undefined;
    const provided = useUiLanguage();
    const locale = calendarLocale(
        localeProp ??
            (provided ||
                (typeof document !== 'undefined' ? document.documentElement.lang : undefined)),
    );
    const text = useMemo(() => calendarText(locale, zone), [locale, zone]);
    const today = zonedDay(nowMs, zone);

    const [given, setDate] = useControllableState<string | undefined>({
        value: dateProp,
        defaultValue: defaultDate,
        onChange: (next) => {
            if (next !== undefined) onDateChange?.(next);
        },
    });
    const date = calendarDate(given ?? today) ?? today;

    const wide = useBreakpoint(compactBelow, { initial: true });
    const compact = layout === 'compact' || (layout !== 'full' && !wide);
    const [hourFrom, hourTo] = hours;
    const [compactFrom, compactTo] = compactHours;
    const axis = useMemo(
        () =>
            compact
                ? availabilityAxis(date, 1, [compactFrom, compactTo], zone)
                : availabilityAxis(date, days, [hourFrom, hourTo], zone),
        [compact, date, days, hourFrom, hourTo, compactFrom, compactTo, zone],
    );
    const snap = availabilitySnap(snapProp);
    /** One hour's share of the timeline, for the hour lines. */
    const hourShare = `calc(100% * 60 / ${axis.total})`;
    /** The timeline's width at full width: 56px an hour for one day, 40px for several. */
    const timelineWidth = (axis.total / 60) * (axis.days.length > 1 ? 40 : 56);
    const percent = (minutes: number) => `${(minutes / axis.total) * 100}%`;
    const box = (from: number, to: number): CSSProperties => ({
        insetInlineStart: percent(from),
        width: percent(to - from),
    });

    const shownDays = axis.days;
    const title =
        shownDays.length === 1
            ? text.fullDate(shownDays[0]!)
            : `${text.fullDate(shownDays[0]!)} – ${text.fullDate(shownDays.at(-1)!)}`;
    // The runtime's zone is the reader's, which a server cannot know: named only once mounted.
    const zoneName = availabilityZoneName(
        locale,
        zone ?? (mounted ? runtimeZone() : undefined),
        `${date}T12:00:00Z`,
    );
    const caption = zoneName
        ? formatLabel(labels.availabilityGridCaption, { days: title, zone: zoneName })
        : formatLabel(labels.availabilityGridCaptionDays, { days: title });

    // --- what cannot be read, said once in development -----------------------------------------------
    const warned = useRef(new Set<string>());
    const [hoursFrom, hoursTo] = hours;
    const [compactHoursFrom, compactHoursTo] = compactHours;
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        const warnOnce = (what: string, words: string) => {
            if (warned.current.has(what)) return;
            warned.current.add(what);
            console.warn(words);
        };
        if (dateProp !== undefined && calendarDate(dateProp) === null) {
            warnOnce(
                `date ${String(dateProp)}`,
                `Warning: \`AvailabilityGrid\` cannot read the date ${JSON.stringify(dateProp)}.\n\n` +
                    "It draws today instead. Give a day as 'YYYY-MM-DD'.",
            );
        }
        for (const [name, value] of [
            ['hours', [hoursFrom, hoursTo]],
            ['compactHours', [compactHoursFrom, compactHoursTo]],
        ] as const) {
            if (readableHours(value)) continue;
            warnOnce(
                `${name} ${JSON.stringify(value)}`,
                `Warning: \`AvailabilityGrid\` cannot draw the ${name} ${JSON.stringify(value)}.\n\n` +
                    'It draws 07:00 to 19:00 instead. Give two whole hours, the first before the second, from 0 to 24.',
            );
        }
        if (availabilitySnap(snapProp) !== snapProp) {
            warnOnce(
                `snap ${String(snapProp)}`,
                `Warning: \`AvailabilityGrid\` cannot snap to ${JSON.stringify(snapProp)} minutes.\n\n` +
                    'It snaps to 15 minutes instead. Give a divisor of 60 from 5 to 60.',
            );
        }
    }, [dateProp, hoursFrom, hoursTo, compactHoursFrom, compactHoursTo, snapProp]);

    // --- the range ----------------------------------------------------------------------------------
    const [draft, setDraft] = useControllableState<AvailabilityDraft | null>({
        value: draftProp,
        defaultValue: defaultDraft,
        onChange: (next) => {
            if (next !== null) onDraftChange?.(next);
        },
    });
    /** The range a pointer drag proposes, drawn in place of the draft until the drag ends. */
    const [dragged, setDragged] = useState<AvailabilityAxisRange | null>(null);
    const draftRange = availabilityRange(axis, draft);
    const range = dragged ?? draftRange;
    const editable = draft !== null && !disabled;

    /** A range on the axis as the two instants it stands for. */
    const instants = (next: AvailabilityAxisRange): AvailabilityDraft => ({
        start: availabilityInstant(axis, next.start, 'start'),
        end: availabilityInstant(axis, next.end, 'end'),
    });

    const write = (next: AvailabilityAxisRange): void => {
        if (draftRange && draftRange.start === next.start && draftRange.end === next.end) return;
        setDraft(instants(next));
    };

    // During a drag the summary counts the range drawn, so its times and its counts agree.
    const counted = dragged ? instants(dragged) : draft;
    const countedStart = counted?.start;
    const countedEnd = counted?.end;
    const summary = useMemo(
        () =>
            availabilitySummary(
                rows,
                countedStart !== undefined && countedEnd !== undefined
                    ? { start: countedStart, end: countedEnd }
                    : null,
            ),
        [rows, countedStart, countedEnd],
    );
    const time = (instant: string | number) => text.time(instant);
    const rangeText = range
        ? {
              start: time(availabilityInstant(axis, range.start, 'start')),
              end: time(availabilityInstant(axis, range.end, 'end')),
          }
        : draft
          ? { start: time(draft.start), end: time(draft.end) }
          : null;
    const summaryWords = formatLabel(labels.availabilityGridSummary, {
        free: text.number(summary.free),
        busy: text.number(summary.busy),
        tentative: text.number(summary.tentative),
        hidden: text.number(summary.hidden),
    });

    // --- the handles ---------------------------------------------------------------------------------
    const timeHandle = useRef<HTMLSpanElement>(null);
    let timeValue = '';
    let lengthValue = '';
    let bounds: {
        time: { min: number; max: number; now: number };
        length: { min: number; max: number; now: number };
    } | null = null;
    if (range && rangeText) {
        const day = axis.days[Math.min(axis.days.length - 1, Math.floor(range.start / axis.span))]!;
        timeValue = formatLabel(labels.availabilityGridTimeValue, {
            ...rangeText,
            day: text.dayName(day),
        });
        lengthValue = formatLabel(labels.availabilityGridLengthValue, {
            duration: formatDuration(Math.round(range.end - range.start)),
            end: rangeText.end,
        });
        const first = availabilityKeyMove(axis, range, 'time', 'first', snap);
        const last = availabilityKeyMove(axis, range, 'time', 'last', snap);
        const longest = availabilityKeyMove(axis, range, 'length', 'last', snap);
        bounds = {
            time: { min: first.start, max: last.start, now: range.start },
            length: { min: snap, max: longest.end - range.start, now: range.end - range.start },
        };
    }

    const onHandleKey = (event: ReactKeyboardEvent<HTMLElement>, handle: 'time' | 'length') => {
        if (!range || !editable || dragged !== null) return;
        const key = keyOf(event, getComputedStyle(event.currentTarget).direction === 'rtl');
        if (key === null) return;
        event.preventDefault();
        write(availabilityKeyMove(axis, range, handle, key, snap));
    };

    /** A phone's button: one snap either way, on the time or the length. */
    const nudge = (handle: 'time' | 'length', key: AvailabilityKey) => {
        if (!range || !editable) return;
        write(availabilityKeyMove(axis, range, handle, key, snap));
    };

    // --- the pointer -----------------------------------------------------------------------------------
    const scroller = useRef<HTMLDivElement>(null);
    const headTimeline = useRef<HTMLDivElement>(null);
    const pressed = useRef<{ at: number | null; range: AvailabilityAxisRange; grip: Grip } | null>(
        null,
    );
    /** A drag that just ended swallows the click its release makes on a row. */
    const dropped = useRef(0);
    const live = useRef({ axis, snap, write });
    useLayoutEffect(() => {
        live.current = { axis, snap, write };
    });
    /**
     * The range the drag in hand proposes, written as it moves: a release in the same tick as the
     * last move reads it here, before any render has carried it into `dragged`.
     */
    const proposed = useRef<AvailabilityAxisRange | null>(null);
    /** The grip the drag in hand holds, for the handle's `data-dragging`. */
    const [grip, setGrip] = useState<Grip>('band');

    const drag = usePointerDrag(scroller, {
        containers: () =>
            headTimeline.current ? [{ id: 'axis', element: headTimeline.current, items: [] }] : [],
        axis: 'x',
        reach: Number.MAX_SAFE_INTEGER,
        cursor: 'grabbing',
        onChange: (state: DragState) => {
            const held = pressed.current;
            if (state.phase !== 'dragging' || state.point === null || held === null) return;
            if (held.at === null) return;
            const at = minutesAt(live.current.axis, headTimeline.current, state.point.x);
            if (at === null) return;
            const kind =
                held.grip === 'length' || held.grip === 'end'
                    ? 'end'
                    : held.grip === 'start'
                      ? 'start'
                      : 'move';
            const next = availabilityDrag(
                live.current.axis,
                held.range,
                kind,
                at - held.at,
                live.current.snap,
            );
            proposed.current = next;
            setDragged(next);
        },
        onDrop: () => {
            const next = proposed.current;
            proposed.current = null;
            setDragged(null);
            dropped.current = Date.now();
            if (next) live.current.write(next);
        },
        onCancel: () => {
            proposed.current = null;
            setDragged(null);
            dropped.current = Date.now();
        },
    });
    const draggingGrip = drag.state.phase === 'dragging' ? grip : null;

    const press = (event: ReactPointerEvent<HTMLElement>, grip: Grip) => {
        if (!range || !editable) return;
        if (drag.state.phase === 'idle') {
            pressed.current = {
                at: minutesAt(axis, headTimeline.current, event.clientX),
                range,
                grip,
            };
            setGrip(grip);
        }
        const rect = event.currentTarget.getBoundingClientRect();
        drag.press(event, grip, {
            origin: {
                container: 'axis',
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

    /** A press on a row's free time places the range there, its length kept. */
    const place = (event: ReactMouseEvent<HTMLElement>) => {
        if (!editable || event.button !== 0 || Date.now() - dropped.current < 300) return;
        // A press on a block is not a press on free time.
        if (event.target instanceof Element && event.target.closest(BLOCK_SLOT)) return;
        const at = minutesAt(axis, event.currentTarget, event.clientX);
        if (at === null || !draft) return;
        const length = range
            ? range.end - range.start
            : (toMs(draft.end) - toMs(draft.start)) / 60_000;
        write(availabilityPlace(axis, at, Number.isFinite(length) ? length : 60, snap));
    };

    // --- the toolbar ---------------------------------------------------------------------------------
    const goTo = (next: string) => {
        const by = Math.round(
            (new Date(`${next}T00:00:00Z`).getTime() - new Date(`${date}T00:00:00Z`).getTime()) /
                86_400_000,
        );
        if (by === 0) return;
        setDate(next);
        if (draft && draftRange && !disabled) {
            setDraft(availabilityShift(draft, by, zone) as AvailabilityDraft);
        }
    };

    const takeSuggestion = () => {
        if (!suggestion) return;
        setDraft({ start: suggestion.start, end: suggestion.end });
        // After the press's render has committed, whether or not the parent took the range.
        queueMicrotask(() => timeHandle.current?.focus());
        onSuggestionUse?.(suggestion);
    };

    const suggestionBox = suggestion ? availabilityRange(axis, suggestion) : null;
    const suggestionLine = suggestion
        ? formatLabel(labels.availabilityGridSuggestion, {
              label: suggestion.label ?? labels.availabilityGridSuggested,
              start: time(suggestion.start),
              end: time(suggestion.end),
          })
        : '';

    // --- what is drawn ---------------------------------------------------------------------------------
    /** Each hour's label at the real minute its wall hour starts (a day the clocks change keeps it). */
    const hourMarks = availabilityHourMarks(axis).map((mark) => ({
        key: `${mark.day}-${mark.hour}`,
        at: mark.at,
        label: text.hour(mark.hour),
    }));
    const several = axis.days.length > 1;
    /** With several days, each day's name on its own line above its hours. */
    const dayMarks = several
        ? axis.days.map((day, index) => ({
              key: day,
              at: index * axis.span,
              label: text.dayName(day),
          }))
        : [];
    const dayRules = axis.days.slice(1).map((_, i) => (i + 1) * axis.span);

    let nowAt: number | null = null;
    if (now !== undefined || mounted) {
        const pieces = availabilityPieces(axis, nowMs, nowMs + 1);
        nowAt = pieces.length > 0 ? pieces[0]!.from : null;
    }

    /** A block's word, for its title where it has none and for the row's cell. */
    const kindWord = (kind: string | undefined): string => {
        if (kind === 'tentative') return labels.availabilityGridTentative;
        if (kind === 'out-of-office') return labels.availabilityGridOutOfOffice;
        if (kind === 'working-hours') return labels.availabilityGridWorkingHours;
        return labels.availabilityGridBusy;
    };
    const blockText = (block: AvailabilityBlock) =>
        block.title?.trim() ? block.title : kindWord(block.kind);

    const drawnBlocks = (row: AvailabilityRow) =>
        (row.blocks ?? []).flatMap((block, index) => {
            const tone = blockTone(block.tone);
            const kind = block.kind ?? 'busy';
            const look =
                kind === 'out-of-office'
                    ? AVAILABILITY_OUT_OF_OFFICE
                    : kind === 'tentative'
                      ? AVAILABILITY_BLOCK_TENTATIVE
                      : cn(tone.fill, tone.ink);
            const tip = formatLabel(labels.availabilityGridSpan, {
                what: blockText(block),
                start: time(block.start),
                end: time(block.end),
            });
            return availabilityPieces(axis, block.start, block.end).map((piece, part) => ({
                key: `${index}-${part}`,
                from: piece.from,
                to: piece.to,
                kind,
                title: blockText(block),
                titled: kind !== 'busy' || tone.titled,
                tip,
                look,
                style: tone.style as CSSProperties,
            }));
        });

    const offHours = (row: AvailabilityRow) => {
        const spans = row.workingHours;
        if (!spans || spans.length === 0) return [];
        const working = spans
            .flatMap((span) => availabilityPieces(axis, span.start, span.end))
            .sort((a, b) => a.from - b.from);
        const off: { from: number; to: number }[] = [];
        let at = 0;
        for (const piece of working) {
            if (piece.from > at) off.push({ from: at, to: piece.from });
            at = Math.max(at, piece.to);
        }
        if (at < axis.total) off.push({ from: at, to: axis.total });
        return off;
    };

    const cellWords = (row: AvailabilityRow): string => {
        const access = row.access ?? 'shown';
        if (access === 'no-permission') return labels.availabilityGridNoPermission;
        if (access === 'loading') return labels.availabilityGridLoading;
        if (access === 'error') return labels.availabilityGridError;
        const lines = availabilityRowEntries(row, axis).map((entry) => {
            const span = formatLabel(labels.availabilityGridSpan, {
                what: kindWord(entry.kind),
                start: time(entry.start),
                end: time(entry.end),
            });
            const words = entry.title ? `${span}, ${entry.title}` : span;
            return `${
                several && entry.day
                    ? formatLabel(labels.availabilityGridOnDay, {
                          day: text.dayName(entry.day),
                          span: words,
                      })
                    : words
            }.`;
        });
        const state = draft ? summary.states[row.id] : undefined;
        if (state === 'busy') lines.push(`${labels.availabilityGridBusyInDraft}.`);
        else if (state === 'tentative') lines.push(`${labels.availabilityGridTentativeInDraft}.`);
        else if (state === 'free') lines.push(`${labels.availabilityGridFreeInDraft}.`);
        return lines.join(' ');
    };

    const presenceWord = (row: AvailabilityRow): string => {
        // A resource has no presence, and a row the viewer may not see says none either.
        if ((row.kind ?? 'person') === 'resource' || row.access === 'no-permission') return '';
        const presence = normalizePresence(row.presence);
        if (presence === undefined || presence === 'hidden') return '';
        const key = PRESENCE_WORD_KEYS[presence] as Exclude<
            (typeof PRESENCE_WORD_KEYS)[keyof typeof PRESENCE_WORD_KEYS],
            'presenceHidden'
        >;
        return labels[key];
    };

    /** A row's avatar is the presence family's, without a badge when the viewer may not see it. */
    const facePresence = (row: AvailabilityRow) =>
        (row.access ?? 'shown') === 'no-permission' ? undefined : row.presence;

    const rowLines = (row: AvailabilityRow): ReactNode =>
        typeof rowSlot === 'function' ? rowSlot({ row }) : rowSlot;

    // --- the status line -----------------------------------------------------------------------------
    const [status, setStatus] = useState('');
    const say = (words: string) => setStatus((was) => (was === words ? `${words}\u200B` : words));
    const rested =
        draft && rangeText && dragged === null
            ? formatLabel(labels.availabilityGridStatus, { ...rangeText, summary: summaryWords })
            : '';
    // Said once the range has rested, and only when it changed: not on mount, and not again when
    // StrictMode runs the effect twice.
    const restedBefore = useRef(rested);
    useEffect(() => {
        if (!rested || restedBefore.current === rested) return;
        const resting = setTimeout(() => {
            restedBefore.current = rested;
            say(rested);
        }, 500);
        return () => clearTimeout(resting);
    }, [rested]);
    // A crossing between the presentations changes the days drawn without the reader asking: silent.
    const said = useRef<{ title: string; compact: boolean } | null>(null);
    useEffect(() => {
        const was = said.current;
        said.current = { title, compact };
        if (was === null || was.title === title) return;
        if (was.compact === compact) say(title);
    }, [title, compact]);

    const lengthText = range ? formatDuration(Math.round(range.end - range.start)) : '';
    const handleClass = cn(
        AVAILABILITY_HANDLE,
        disabled ? AVAILABILITY_HANDLE_DISABLED : AVAILABILITY_HANDLE_ACTIVE,
        AVAILABILITY_HANDLE_INVALID,
    );
    const emptyContent = typeof empty === 'function' ? empty() : empty;

    return (
        <div
            {...rest}
            data-slot="availability-grid"
            data-layout={compact ? 'compact' : 'full'}
            data-days={several ? 'several' : undefined}
            className={cn(AVAILABILITY_ROOT, className)}
        >
            <div data-slot="availability-grid-toolbar" className={AVAILABILITY_TOOLBAR}>
                <Button type="button" variant="outline" size="sm" onClick={() => goTo(today)}>
                    {labels.calendarViewTodayLabel}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={labels.calendarViewPreviousDay}
                    onClick={() => goTo(addDays(date, -1))}
                >
                    <ChevronLeftIcon className="rtl:-scale-x-100" />
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={labels.calendarViewNextDay}
                    onClick={() => goTo(addDays(date, 1))}
                >
                    <ChevronRightIcon className="rtl:-scale-x-100" />
                </Button>
                <TitleTag data-slot="availability-grid-title" className={AVAILABILITY_TITLE}>
                    {title}
                </TitleTag>
                {zoneName ? (
                    <span className={AVAILABILITY_ZONE}>
                        {formatLabel(labels.availabilityGridZone, { zone: zoneName })}
                    </span>
                ) : null}
            </div>

            {(draft && rangeText) || suggestion ? (
                <div data-slot="availability-grid-summary" className={AVAILABILITY_SUMMARY}>
                    {draft && rangeText ? (
                        <span>
                            <span className={AVAILABILITY_SUMMARY_RANGE}>
                                {rangeText.start}–{rangeText.end}
                            </span>{' '}
                            · {summaryWords}
                        </span>
                    ) : null}
                    {suggestion ? (
                        <>
                            <span
                                data-slot="availability-grid-suggestion"
                                className={AVAILABILITY_SUGGESTION_LINE}
                            >
                                {suggestionLine}
                            </span>
                            {draft !== null ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    disabled={disabled}
                                    onClick={takeSuggestion}
                                >
                                    {labels.availabilityGridUseSuggestion}
                                </Button>
                            ) : null}
                        </>
                    ) : null}
                </div>
            ) : null}

            <div className={AVAILABILITY_BOX}>
                {rows.length === 0 ? (
                    <div className={AVAILABILITY_EMPTY}>
                        {emptyContent ?? (
                            <EmptyState
                                title={labels.availabilityGridEmptyTitle}
                                description={labels.availabilityGridEmptyText}
                            />
                        )}
                    </div>
                ) : compact ? (
                    <>
                        <div className={AVAILABILITY_AXIS} aria-hidden="true">
                            {hourMarks
                                .filter((_, i) => i % 2 === 0)
                                .map((mark) => (
                                    <span
                                        key={mark.key}
                                        className={AVAILABILITY_HOUR_LABEL}
                                        style={{ insetInlineStart: percent(mark.at) }}
                                    >
                                        {mark.label}
                                    </span>
                                ))}
                            {range ? (
                                <span
                                    data-slot="availability-grid-band"
                                    className={cn(AVAILABILITY_BAND, AVAILABILITY_AXIS_BAND)}
                                    style={box(range.start, range.end)}
                                />
                            ) : null}
                        </div>
                        <div
                            role="table"
                            aria-labelledby={captionId}
                            data-slot="availability-grid-table"
                        >
                            <div role="rowgroup">
                                {rows.map((row) => (
                                    <div
                                        key={row.id}
                                        role="row"
                                        data-slot="availability-grid-row"
                                        data-access={row.access ?? 'shown'}
                                        className={AVAILABILITY_COMPACT_ROW}
                                    >
                                        <div
                                            role="rowheader"
                                            data-slot="availability-grid-name"
                                            className={AVAILABILITY_COMPACT_NAME}
                                        >
                                            {row.kind === 'resource' ? (
                                                <RecordAvatar
                                                    initials={row.initials ?? row.name.slice(0, 2)}
                                                    src={row.src ?? undefined}
                                                    aria-hidden="true"
                                                    className={cn(
                                                        AVAILABILITY_RESOURCE_FACE,
                                                        'size-[22px] text-[9px]',
                                                    )}
                                                />
                                            ) : (
                                                <Avatar
                                                    name={row.name}
                                                    src={row.src}
                                                    initials={row.initials}
                                                    presence={facePresence(row)}
                                                    size="xs"
                                                    decorative
                                                />
                                            )}
                                            <span className={AVAILABILITY_COMPACT_NAME_TEXT}>
                                                {row.name}
                                            </span>
                                            {row.secondary ? (
                                                <span className={AVAILABILITY_COMPACT_SECONDARY}>
                                                    {row.secondary}
                                                </span>
                                            ) : null}
                                            {presenceWord(row) ? (
                                                <span className="sr-only">
                                                    , {presenceWord(row)}
                                                </span>
                                            ) : null}
                                        </div>
                                        <div role="cell" data-slot="availability-grid-timeline">
                                            <div
                                                data-slot="availability-grid-bar"
                                                className={AVAILABILITY_BAR}
                                                style={
                                                    {
                                                        '--brix-availability-hour': hourShare,
                                                    } as CSSProperties
                                                }
                                                aria-hidden="true"
                                                onClick={place}
                                            >
                                                {offHours(row).map((off) => (
                                                    <span
                                                        key={`off-${off.from}`}
                                                        data-slot="availability-grid-off-hours"
                                                        className={AVAILABILITY_OFF_HOURS}
                                                        style={box(off.from, off.to)}
                                                    />
                                                ))}
                                                {(row.access ?? 'shown') === 'shown' ? (
                                                    drawnBlocks(row).map((block) => (
                                                        <span
                                                            key={block.key}
                                                            data-slot="availability-grid-block"
                                                            data-kind={block.kind}
                                                            className={cn(
                                                                AVAILABILITY_BAR_BLOCK,
                                                                block.look,
                                                            )}
                                                            style={{
                                                                ...block.style,
                                                                ...box(block.from, block.to),
                                                            }}
                                                        />
                                                    ))
                                                ) : row.access === 'no-permission' ? (
                                                    <span className={AVAILABILITY_BAR_WORDS}>
                                                        <LockIcon className={AVAILABILITY_LOCK} />
                                                        {labels.availabilityGridNoPermission}
                                                    </span>
                                                ) : row.access === 'loading' ? (
                                                    <Skeleton
                                                        shape="block"
                                                        className="h-full w-2/5 rounded-[3px]"
                                                    />
                                                ) : null}
                                                {suggestionBox ? (
                                                    <span
                                                        className={AVAILABILITY_SUGGESTED}
                                                        style={box(
                                                            suggestionBox.start,
                                                            suggestionBox.end,
                                                        )}
                                                    />
                                                ) : null}
                                                {range ? (
                                                    <>
                                                        <span
                                                            className={AVAILABILITY_EDGE}
                                                            style={{
                                                                insetInlineStart: percent(
                                                                    range.start,
                                                                ),
                                                            }}
                                                        />
                                                        <span
                                                            className={AVAILABILITY_EDGE}
                                                            style={{
                                                                insetInlineStart: percent(
                                                                    range.end,
                                                                ),
                                                            }}
                                                        />
                                                    </>
                                                ) : null}
                                                {nowAt !== null ? (
                                                    <span
                                                        className={AVAILABILITY_NOW}
                                                        style={{ insetInlineStart: percent(nowAt) }}
                                                    />
                                                ) : null}
                                            </div>
                                            {row.access === 'error' ? (
                                                <span
                                                    className={cn(
                                                        AVAILABILITY_ERROR,
                                                        'static mt-1',
                                                    )}
                                                >
                                                    <span aria-hidden="true">
                                                        {labels.availabilityGridError}
                                                    </span>{' '}
                                                    <button
                                                        type="button"
                                                        className={AVAILABILITY_RETRY}
                                                        onClick={() => onRetry?.(row.id)}
                                                    >
                                                        {labels.availabilityGridRetry}
                                                    </button>
                                                </span>
                                            ) : null}
                                            <span className={AVAILABILITY_STATUS}>
                                                {cellWords(row)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </>
                ) : (
                    <div
                        ref={scroller}
                        data-slot="availability-grid-scroller"
                        className={AVAILABILITY_SCROLL}
                    >
                        <div className={AVAILABILITY_CONTENT}>
                            <div
                                role="table"
                                aria-labelledby={captionId}
                                data-slot="availability-grid-table"
                            >
                                <div role="rowgroup">
                                    <div role="row" className={AVAILABILITY_HEAD}>
                                        <div role="columnheader" className={AVAILABILITY_HEAD_NAME}>
                                            {labels.availabilityGridPeople}
                                        </div>
                                        <div role="columnheader" className={AVAILABILITY_CELL}>
                                            <span className="sr-only">
                                                {labels.availabilityGridTimes}
                                            </span>
                                            <div
                                                ref={headTimeline}
                                                data-slot="availability-grid-axis"
                                                className={AVAILABILITY_HEAD_TIMELINE}
                                                style={{ width: `${timelineWidth}px` }}
                                                aria-hidden="true"
                                            >
                                                {dayMarks.map((mark) => (
                                                    <span
                                                        key={mark.key}
                                                        className={AVAILABILITY_DAY_LABEL}
                                                        style={{
                                                            insetInlineStart: percent(mark.at),
                                                        }}
                                                    >
                                                        {mark.label}
                                                    </span>
                                                ))}
                                                {hourMarks.map((mark) => (
                                                    <span
                                                        key={mark.key}
                                                        className={cn(
                                                            AVAILABILITY_HOUR_LABEL,
                                                            several &&
                                                                AVAILABILITY_HOUR_LABEL_UNDER_DAY,
                                                        )}
                                                        style={{
                                                            insetInlineStart: percent(mark.at),
                                                        }}
                                                    >
                                                        {mark.label}
                                                    </span>
                                                ))}
                                                {suggestionBox ? (
                                                    <span
                                                        data-slot="availability-grid-suggested"
                                                        className={AVAILABILITY_SUGGESTED_BAND}
                                                        style={box(
                                                            suggestionBox.start,
                                                            suggestionBox.end,
                                                        )}
                                                    >
                                                        {labels.availabilityGridSuggested}
                                                    </span>
                                                ) : null}
                                                {range ? (
                                                    <span
                                                        data-slot="availability-grid-band"
                                                        className={cn(
                                                            AVAILABILITY_BAND,
                                                            editable && AVAILABILITY_BAND_ACTIVE,
                                                        )}
                                                        style={box(range.start, range.end)}
                                                        onPointerDown={(event) =>
                                                            press(event, 'band')
                                                        }
                                                    >
                                                        <span className={AVAILABILITY_BAND_TEXT}>
                                                            {rangeText?.start}–{rangeText?.end}
                                                        </span>
                                                    </span>
                                                ) : null}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div role="rowgroup">
                                    {rows.map((row) => (
                                        <div
                                            key={row.id}
                                            role="row"
                                            data-slot="availability-grid-row"
                                            data-access={row.access ?? 'shown'}
                                            className={AVAILABILITY_ROW}
                                        >
                                            <div
                                                role="rowheader"
                                                data-slot="availability-grid-name"
                                                className={AVAILABILITY_NAME}
                                            >
                                                {row.kind === 'resource' ? (
                                                    <RecordAvatar
                                                        initials={
                                                            row.initials ?? row.name.slice(0, 2)
                                                        }
                                                        src={row.src ?? undefined}
                                                        aria-hidden="true"
                                                        className={AVAILABILITY_RESOURCE_FACE}
                                                    />
                                                ) : (
                                                    <Avatar
                                                        name={row.name}
                                                        src={row.src}
                                                        initials={row.initials}
                                                        presence={facePresence(row)}
                                                        size="sm"
                                                        decorative
                                                    />
                                                )}
                                                {rowSlot !== undefined ? (
                                                    <span className={AVAILABILITY_NAME_LINES}>
                                                        <span aria-hidden="true">
                                                            {rowLines(row)}
                                                        </span>
                                                        <span className="sr-only">
                                                            {row.name}
                                                            {row.secondary
                                                                ? `, ${row.secondary}`
                                                                : null}
                                                        </span>
                                                    </span>
                                                ) : (
                                                    <span className={AVAILABILITY_NAME_LINES}>
                                                        <span className={AVAILABILITY_NAME_TEXT}>
                                                            {row.name}
                                                        </span>
                                                        {row.secondary ? (
                                                            <span
                                                                className={
                                                                    AVAILABILITY_NAME_SECONDARY
                                                                }
                                                            >
                                                                <span className="sr-only">, </span>
                                                                {row.secondary}
                                                            </span>
                                                        ) : null}
                                                    </span>
                                                )}
                                                {presenceWord(row) ? (
                                                    <span className="sr-only">
                                                        , {presenceWord(row)}
                                                    </span>
                                                ) : null}
                                            </div>
                                            <div role="cell" className={AVAILABILITY_CELL}>
                                                <div
                                                    data-slot="availability-grid-timeline"
                                                    className={AVAILABILITY_TIMELINE}
                                                    style={
                                                        {
                                                            width: `${timelineWidth}px`,
                                                            '--brix-availability-hour': hourShare,
                                                        } as CSSProperties
                                                    }
                                                    onClick={place}
                                                >
                                                    {offHours(row).map((off) => (
                                                        <span
                                                            key={`off-${off.from}`}
                                                            data-slot="availability-grid-off-hours"
                                                            aria-hidden="true"
                                                            className={AVAILABILITY_OFF_HOURS}
                                                            style={box(off.from, off.to)}
                                                        />
                                                    ))}
                                                    {dayRules.map((at) => (
                                                        <span
                                                            key={`day-${at}`}
                                                            aria-hidden="true"
                                                            className={AVAILABILITY_DAY_RULE}
                                                            style={{
                                                                insetInlineStart: percent(at),
                                                            }}
                                                        />
                                                    ))}
                                                    {(row.access ?? 'shown') === 'shown' ? (
                                                        drawnBlocks(row).map((block) => (
                                                            <Tooltip
                                                                key={block.key}
                                                                content={block.tip}
                                                                trigger={
                                                                    <span
                                                                        data-slot="availability-grid-block"
                                                                        data-kind={block.kind}
                                                                        aria-hidden="true"
                                                                        className={cn(
                                                                            AVAILABILITY_BLOCK,
                                                                            block.look,
                                                                        )}
                                                                        style={{
                                                                            ...block.style,
                                                                            ...box(
                                                                                block.from,
                                                                                block.to,
                                                                            ),
                                                                        }}
                                                                    >
                                                                        {block.kind ===
                                                                        'out-of-office' ? (
                                                                            <ClockIcon
                                                                                className={
                                                                                    AVAILABILITY_BLOCK_GLYPH
                                                                                }
                                                                            />
                                                                        ) : null}
                                                                        {block.titled &&
                                                                        (block.to - block.from) *
                                                                            (timelineWidth /
                                                                                axis.total) >=
                                                                            64 ? (
                                                                            <span
                                                                                className={
                                                                                    AVAILABILITY_BLOCK_TITLE
                                                                                }
                                                                            >
                                                                                {block.title}
                                                                            </span>
                                                                        ) : null}
                                                                    </span>
                                                                }
                                                            />
                                                        ))
                                                    ) : row.access === 'no-permission' ? (
                                                        <span
                                                            aria-hidden="true"
                                                            className={AVAILABILITY_NO_PERMISSION}
                                                        >
                                                            <LockIcon
                                                                className={AVAILABILITY_LOCK}
                                                            />
                                                            {labels.availabilityGridNoPermission}
                                                        </span>
                                                    ) : row.access === 'loading' ? (
                                                        <span
                                                            aria-hidden="true"
                                                            className={AVAILABILITY_LOADING}
                                                        >
                                                            <Skeleton
                                                                shape="block"
                                                                className="h-3.5 w-1/4 rounded-[3px]"
                                                            />
                                                            <Skeleton
                                                                shape="block"
                                                                className="h-3.5 w-1/6 rounded-[3px]"
                                                            />
                                                        </span>
                                                    ) : row.access === 'error' ? (
                                                        <span className={AVAILABILITY_ERROR}>
                                                            <span aria-hidden="true">
                                                                {labels.availabilityGridError}
                                                            </span>{' '}
                                                            <button
                                                                type="button"
                                                                className={AVAILABILITY_RETRY}
                                                                onClick={(event) => {
                                                                    event.stopPropagation();
                                                                    onRetry?.(row.id);
                                                                }}
                                                            >
                                                                {labels.availabilityGridRetry}
                                                            </button>
                                                        </span>
                                                    ) : null}
                                                    <span className={AVAILABILITY_STATUS}>
                                                        {cellWords(row)}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div
                                aria-hidden="true"
                                className={AVAILABILITY_LAYER}
                                style={{ width: `${timelineWidth}px` }}
                            >
                                {suggestionBox ? (
                                    <span
                                        className={AVAILABILITY_SUGGESTED}
                                        style={box(suggestionBox.start, suggestionBox.end)}
                                    />
                                ) : null}
                                {nowAt !== null ? (
                                    <span
                                        data-slot="availability-grid-now"
                                        className={AVAILABILITY_NOW}
                                        style={{ insetInlineStart: percent(nowAt) }}
                                    >
                                        <span className={AVAILABILITY_NOW_DOT} />
                                    </span>
                                ) : null}
                                {range ? (
                                    <>
                                        <span
                                            className={AVAILABILITY_EDGE_AT}
                                            style={{ insetInlineStart: percent(range.start) }}
                                        >
                                            <span className={AVAILABILITY_EDGE} />
                                            {editable ? (
                                                <span
                                                    data-slot="availability-grid-start-edge"
                                                    className={AVAILABILITY_EDGE_GRIP}
                                                    onPointerDown={(event) => press(event, 'start')}
                                                />
                                            ) : null}
                                        </span>
                                        <span
                                            className={AVAILABILITY_EDGE_AT}
                                            style={{ insetInlineStart: percent(range.end) }}
                                        >
                                            <span className={AVAILABILITY_EDGE} />
                                            {editable ? (
                                                <span
                                                    data-slot="availability-grid-end-edge"
                                                    className={AVAILABILITY_EDGE_GRIP}
                                                    onPointerDown={(event) => press(event, 'end')}
                                                />
                                            ) : null}
                                        </span>
                                    </>
                                ) : null}
                            </div>

                            {range ? (
                                <div
                                    role="group"
                                    aria-label={labels.availabilityGridDraft}
                                    data-slot="availability-grid-draft"
                                    className={cn(
                                        AVAILABILITY_DRAFT,
                                        disabled && AVAILABILITY_DRAFT_DISABLED,
                                    )}
                                    style={{ width: `${timelineWidth}px` }}
                                >
                                    <span
                                        ref={timeHandle}
                                        role="slider"
                                        data-slot="availability-grid-draft-time"
                                        tabIndex={disabled ? undefined : 0}
                                        aria-label={labels.availabilityGridTime}
                                        aria-valuemin={bounds?.time.min}
                                        aria-valuemax={bounds?.time.max}
                                        aria-valuenow={bounds?.time.now}
                                        aria-valuetext={timeValue}
                                        aria-disabled={disabled || undefined}
                                        aria-invalid={invalid || undefined}
                                        data-dragging={draggingGrip === 'time' ? '' : undefined}
                                        className={handleClass}
                                        style={{ insetInlineStart: percent(range.start) }}
                                        onKeyDown={(event) => onHandleKey(event, 'time')}
                                        onPointerDown={(event) => press(event, 'time')}
                                    />
                                    <span
                                        role="slider"
                                        data-slot="availability-grid-draft-length"
                                        tabIndex={disabled ? undefined : 0}
                                        aria-label={labels.availabilityGridLength}
                                        aria-valuemin={bounds?.length.min}
                                        aria-valuemax={bounds?.length.max}
                                        aria-valuenow={bounds?.length.now}
                                        aria-valuetext={lengthValue}
                                        aria-disabled={disabled || undefined}
                                        aria-invalid={invalid || undefined}
                                        data-dragging={draggingGrip === 'length' ? '' : undefined}
                                        className={handleClass}
                                        style={{ insetInlineStart: percent(range.end) }}
                                        onKeyDown={(event) => onHandleKey(event, 'length')}
                                        onPointerDown={(event) => press(event, 'length')}
                                    />
                                </div>
                            ) : null}
                        </div>
                    </div>
                )}
            </div>

            {compact && range && rows.length > 0 ? (
                <div data-slot="availability-grid-controls" className={AVAILABILITY_CONTROLS}>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => nudge('time', 'step-back')}
                    >
                        {labels.availabilityGridEarlier}
                    </Button>
                    <span className={AVAILABILITY_CONTROLS_VALUE}>
                        {rangeText?.start}–{rangeText?.end}
                    </span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => nudge('time', 'step-on')}
                    >
                        {labels.availabilityGridLater}
                    </Button>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => nudge('length', 'step-back')}
                    >
                        {labels.availabilityGridShorter}
                    </Button>
                    <span className={AVAILABILITY_CONTROLS_VALUE}>{lengthText}</span>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={disabled}
                        onClick={() => nudge('length', 'step-on')}
                    >
                        {labels.availabilityGridLonger}
                    </Button>
                </div>
            ) : null}

            <span id={captionId} className={AVAILABILITY_STATUS}>
                {caption}
            </span>
            <span
                data-slot="availability-grid-status"
                role="status"
                aria-live="polite"
                className={AVAILABILITY_STATUS}
            >
                {status}
            </span>
        </div>
    );
}
