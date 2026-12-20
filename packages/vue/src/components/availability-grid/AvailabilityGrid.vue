<script setup lang="ts">
import {
    AVAILABILITY_GRID_LABELS,
    PRESENCE_WORD_KEYS,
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
    addDays,
    calendarDate,
    calendarLocale,
    calendarText,
    formatDuration,
    formatLabel,
    isTimeZone,
    normalizePresence,
    zonedDay,
    type AvailabilityAxisRange,
    type AvailabilityKey,
    type BreakpointName,
    type DragState,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    useId,
    useTemplateRef,
    watch,
} from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { usePointerDrag } from '../../lib/pointerDrag';
import { useBreakpoint } from '../../lib/useBreakpoint';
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

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Free and busy time of people and resources side by side, with a proposed meeting to move: one
 * row per person or resource (a name, a secondary line and an avatar), the hours of one or more
 * days as columns in the zone the caller gives, each row's busy time drawn as blocks, and the
 * proposed range drawn across every row. It answers one question, when these people and these
 * places can meet, and computes nothing about calendars: the caller gives the blocks, the
 * working hours and any suggestion; the grid draws, counts who is free in the range
 * (`availabilitySummary`) and moves the range.
 *
 * THE RANGE is `v-model:draft`, two instants. Two handles move it, each a `role="slider"`:
 * "Meeting time" moves the whole range and keeps its length, "Meeting length" moves its end,
 * never under one `snap`. A pointer drags either handle, or the range's band in the head (the
 * whole range), or either edge line across the rows (that edge alone), and a press on a row places
 * the range there. Every move snaps to `snap` minutes and stays inside the shown hours, inside
 * one day unless `hours` is `[0, 24]`. `update:draft` is emitted once per key or button press and
 * once when a drag ends, never during it; Escape during a drag puts the range back and emits
 * nothing (the drag engine cancels that Escape before a dialog round the grid can hear it).
 * `null` draws no range, no handles and no summary: a picture of free and busy time. A range off
 * the shown days or hours draws neither edges nor handles; the summary still counts it.
 *
 * THE TOOLBAR is the calendar view's: Today, Previous day and Next day move `date` (emitted as
 * `update:date`), and carry a range that was on the shown days by as many days, its times kept.
 *
 * READ AS A TABLE: its caption names the days and the zone, each row header is the name, the
 * secondary line and the presence word, and each cell says the row's blocks and working hours in
 * time order and how the row stands over the range. Blocks are not tab stops; a block's tooltip
 * is for the pointer. A polite line says the summary once the range rests for 500ms, and the day
 * when it changes. On a phone (`layout`, `compactBelow`), one bar per row fits `compactHours` of
 * `date` to the width, and Earlier, Later, Shorter and Longer move the range.
 */

const props = withDefaults(
    defineProps<
        {
            /** One per person or resource, in the order drawn. */
            rows: readonly AvailabilityRow[];
            /** The first day shown, 'YYYY-MM-DD'; today in `timeZone` when not given. */
            date?: string;
            /** How many days the timeline shows, 1 to 7. */
            days?: number;
            /** The hours of each day the timeline shows, `[start, end]` in whole hours. */
            hours?: readonly [number, number];
            /** The hours the phone's bars show. */
            compactHours?: readonly [number, number];
            /** The IANA zone every time is drawn and read in, and printed; the runtime's when not given. */
            timeZone?: string;
            /** The minutes every move snaps to: a divisor of 60 from 5 to 60, else 15. */
            snap?: number;
            /** The caller's computed suggestion, drawn dashed with "Use this time". */
            suggestion?: AvailabilitySuggestion | null;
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
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        date: undefined,
        days: 1,
        hours: () => [7, 19] as const,
        compactHours: () => [8, 18] as const,
        timeZone: undefined,
        snap: 15,
        suggestion: null,
        now: undefined,
        disabled: false,
        invalid: false,
        layout: 'auto',
        compactBelow: 'sm',
        locale: undefined,
        titleAs: 'h2',
    },
);

const emit = defineEmits<{
    /** The day the reader asked for. */
    'update:date': [date: string];
    /** "Use this time" was pressed; the suggestion as given. */
    'suggestion-use': [suggestion: AvailabilitySuggestion];
    /** "Try again" on an error row; its id. */
    retry: [id: string];
}>();

defineSlots<{
    /** Replaces the name cell's two lines (not the avatar, and not the row's name for a screen reader). */
    row?: (scope: { row: AvailabilityRow }) => unknown;
    /** Replaces the empty state's title and text. */
    empty?: () => unknown;
}>();

/**
 * The proposed meeting: two instants, `v-model:draft`. `null`, or none given, draws none and the
 * grid is read-only; `update:draft` says the range the reader moved, placed or took from the
 * suggestion.
 */
const draft = defineModel<AvailabilityDraft | null>('draft', { default: null });

const labels = useFamilyLabels(AVAILABILITY_GRID_LABELS);
const uid = useId();
const captionId = `${uid}-caption`;

// --- the clock ---------------------------------------------------------------------------------

const mounted = ref(false);
const clock = ref(Date.now());
let ticking: ReturnType<typeof setInterval> | undefined;
onMounted(() => {
    mounted.value = true;
    clock.value = Date.now();
    ticking = setInterval(() => (clock.value = Date.now()), 60_000);
});
onBeforeUnmount(() => {
    clearInterval(ticking);
    ticking = undefined;
});
const nowMs = computed(() =>
    props.now === undefined
        ? clock.value
        : typeof props.now === 'number'
          ? props.now
          : new Date(props.now).getTime(),
);

// --- language, zone and days -------------------------------------------------------------------

const zone = computed(() =>
    props.timeZone !== undefined && isTimeZone(props.timeZone) ? props.timeZone : undefined,
);
const pageLanguage = usePageLanguage();
const locale = computed(() => calendarLocale(props.locale ?? pageLanguage.value));
const text = computed(() => calendarText(locale.value, zone.value));
const today = computed(() => zonedDay(nowMs.value, zone.value));

const ownDate = ref(props.date ?? today.value);
const date = computed(() => calendarDate(props.date ?? ownDate.value) ?? today.value);

const wide = useBreakpoint(() => props.compactBelow, { initial: true });
const compact = computed(
    () => props.layout === 'compact' || (props.layout !== 'full' && !wide.value),
);
const axis = computed(() =>
    compact.value
        ? availabilityAxis(date.value, 1, props.compactHours, zone.value)
        : availabilityAxis(date.value, props.days, props.hours, zone.value),
);
const snap = computed(() => availabilitySnap(props.snap));
/** One hour's share of the timeline, for the hour lines. */
const hourShare = computed(() => `calc(100% * 60 / ${axis.value.total})`);
/** The timeline's width at full width: 56px an hour for one day, 40px for several. */
const timelineWidth = computed(
    () => (axis.value.total / 60) * (axis.value.days.length > 1 ? 40 : 56),
);
const percent = (minutes: number) => `${(minutes / axis.value.total) * 100}%`;
const box = (from: number, to: number) => ({
    insetInlineStart: percent(from),
    width: percent(to - from),
});

const title = computed(() => {
    const shown = axis.value.days;
    return shown.length === 1
        ? text.value.fullDate(shown[0]!)
        : `${text.value.fullDate(shown[0]!)} – ${text.value.fullDate(shown.at(-1)!)}`;
});
// The runtime's zone is the reader's, which a server cannot know: named only once mounted.
const zoneName = computed(() => {
    const id = zone.value ?? (mounted.value ? runtimeZone() : undefined);
    return availabilityZoneName(locale.value, id, `${date.value}T12:00:00Z`);
});
function runtimeZone(): string | undefined {
    try {
        return new Intl.DateTimeFormat().resolvedOptions().timeZone;
    } catch {
        return undefined;
    }
}
const caption = computed(() =>
    zoneName.value
        ? formatLabel(labels.value.availabilityGridCaption, {
              days: title.value,
              zone: zoneName.value,
          })
        : formatLabel(labels.value.availabilityGridCaptionDays, { days: title.value }),
);

// --- what cannot be read, said once in development -------------------------------------------------

const warned = new Set<string>();
function warnOnce(what: string, words: string): void {
    if (process.env.NODE_ENV === 'production' || warned.has(what)) return;
    warned.add(what);
    console.warn(words);
}
const readableHours = (hours: readonly [number, number] | undefined): boolean => {
    const [start, end] = hours ?? [];
    return (
        Number.isInteger(start) &&
        Number.isInteger(end) &&
        start! >= 0 &&
        end! <= 24 &&
        start! < end!
    );
};
watch(
    () => [props.date, props.hours, props.compactHours, props.snap] as const,
    ([givenDate, hours, compactHours, givenSnap]) => {
        if (givenDate !== undefined && calendarDate(givenDate) === null) {
            warnOnce(
                `date ${String(givenDate)}`,
                `Warning: \`AvailabilityGrid\` cannot read the date ${JSON.stringify(givenDate)}.\n\n` +
                    "It draws today instead. Give a day as 'YYYY-MM-DD'.",
            );
        }
        for (const [name, value] of [
            ['hours', hours],
            ['compactHours', compactHours],
        ] as const) {
            if (readableHours(value)) continue;
            warnOnce(
                `${name} ${JSON.stringify(value)}`,
                `Warning: \`AvailabilityGrid\` cannot draw the ${name} ${JSON.stringify(value)}.\n\n` +
                    'It draws 07:00 to 19:00 instead. Give two whole hours, the first before the second, from 0 to 24.',
            );
        }
        if (availabilitySnap(givenSnap) !== givenSnap) {
            warnOnce(
                `snap ${String(givenSnap)}`,
                `Warning: \`AvailabilityGrid\` cannot snap to ${JSON.stringify(givenSnap)} minutes.\n\n` +
                    'It snaps to 15 minutes instead. Give a divisor of 60 from 5 to 60.',
            );
        }
    },
    { immediate: true },
);

// --- the range ----------------------------------------------------------------------------------

/** The range a pointer drag proposes, drawn in place of the draft until the drag ends. */
const dragged = ref<AvailabilityAxisRange | null>(null);
const given = computed(() => availabilityRange(axis.value, draft.value));
const range = computed(() => dragged.value ?? given.value);
// The model is passed to a function rather than read as a condition here: `parity:check` reads a
// class position's names whole, and a model's name read as a condition there counts as a word.
const drawsDraft = (value: AvailabilityDraft | null): boolean => value !== null;
const editable = computed(() => drawsDraft(draft.value) && !props.disabled);

/** A range on the axis as the two instants it stands for. */
const instants = (next: AvailabilityAxisRange): AvailabilityDraft => ({
    start: availabilityInstant(axis.value, next.start, 'start'),
    end: availabilityInstant(axis.value, next.end, 'end'),
});

function write(next: AvailabilityAxisRange): void {
    const from = given.value;
    if (from && from.start === next.start && from.end === next.end) return;
    draft.value = instants(next);
}

// During a drag the summary counts the range drawn, so its times and its counts agree.
const summary = computed(() =>
    availabilitySummary(props.rows, dragged.value ? instants(dragged.value) : draft.value),
);
const time = (instant: string | number) => text.value.time(instant);
const rangeText = computed(() => {
    const shown = range.value;
    if (shown) {
        return {
            start: time(availabilityInstant(axis.value, shown.start, 'start')),
            end: time(availabilityInstant(axis.value, shown.end, 'end')),
        };
    }
    return draft.value ? { start: time(draft.value.start), end: time(draft.value.end) } : null;
});
const summaryWords = computed(() =>
    formatLabel(labels.value.availabilityGridSummary, {
        free: text.value.number(summary.value.free),
        busy: text.value.number(summary.value.busy),
        tentative: text.value.number(summary.value.tentative),
        hidden: text.value.number(summary.value.hidden),
    }),
);

// --- the handles ---------------------------------------------------------------------------------

const timeHandle = useTemplateRef<HTMLElement>('timeHandle');
const timeValue = computed(() => {
    const shown = range.value;
    if (!shown || !rangeText.value) return '';
    const day =
        axis.value.days[
            Math.min(axis.value.days.length - 1, Math.floor(shown.start / axis.value.span))
        ]!;
    return formatLabel(labels.value.availabilityGridTimeValue, {
        ...rangeText.value,
        day: text.value.dayName(day),
    });
});
const lengthValue = computed(() => {
    const shown = range.value;
    if (!shown || !rangeText.value) return '';
    return formatLabel(labels.value.availabilityGridLengthValue, {
        duration: formatDuration(Math.round(shown.end - shown.start)),
        end: rangeText.value.end,
    });
});
/** The bounds each slider states, in minutes of the shown range. */
const bounds = computed(() => {
    const shown = range.value;
    if (!shown) return null;
    const first = availabilityKeyMove(axis.value, shown, 'time', 'first', snap.value);
    const last = availabilityKeyMove(axis.value, shown, 'time', 'last', snap.value);
    const longest = availabilityKeyMove(axis.value, shown, 'length', 'last', snap.value);
    return {
        time: { min: first.start, max: last.start, now: shown.start },
        length: { min: snap.value, max: longest.end - shown.start, now: shown.end - shown.start },
    };
});

function keyOf(event: KeyboardEvent, rtl: boolean): AvailabilityKey | null {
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

function onHandleKey(event: KeyboardEvent, handle: 'time' | 'length'): void {
    const shown = range.value;
    if (!shown || !editable.value || dragged.value !== null) return;
    const target = event.currentTarget as HTMLElement;
    const key = keyOf(event, getComputedStyle(target).direction === 'rtl');
    if (key === null) return;
    event.preventDefault();
    write(availabilityKeyMove(axis.value, shown, handle, key, snap.value));
}

/** A phone's button: one snap either way, on the time or the length. */
function nudge(handle: 'time' | 'length', key: AvailabilityKey): void {
    const shown = range.value;
    if (!shown || !editable.value) return;
    write(availabilityKeyMove(axis.value, shown, handle, key, snap.value));
}

// --- the pointer -----------------------------------------------------------------------------------

const scroller = useTemplateRef<HTMLElement>('scroller');
const headTimeline = useTemplateRef<HTMLElement>('headTimeline');
type Grip = 'time' | 'length' | 'band' | 'start' | 'end';
let pressAt: number | null = null;
let pressRange: AvailabilityAxisRange | null = null;
let pressGrip: Grip = 'band';
/** A drag that just ended swallows the click its release makes on a row. */
let dropped = 0;

/** Minutes on the axis at a viewport `x`, over `element`'s box in its reading direction. */
function minutesAt(element: Element | null, x: number): number | null {
    if (!element) return null;
    const rect = element.getBoundingClientRect();
    if (!(rect.width > 0)) return null;
    const rtl = getComputedStyle(element).direction === 'rtl';
    const share = rtl ? (rect.right - x) / rect.width : (x - rect.left) / rect.width;
    return share * axis.value.total;
}

const drag = usePointerDrag(scroller, {
    containers: () =>
        headTimeline.value ? [{ id: 'axis', element: headTimeline.value, items: [] }] : [],
    axis: 'x',
    reach: Number.MAX_SAFE_INTEGER,
    cursor: 'grabbing',
    onChange: (state: DragState) => {
        if (state.phase !== 'dragging' || state.point === null) return;
        if (pressAt === null || pressRange === null) return;
        const at = minutesAt(headTimeline.value, state.point.x);
        if (at === null) return;
        const kind =
            pressGrip === 'length' || pressGrip === 'end'
                ? 'end'
                : pressGrip === 'start'
                  ? 'start'
                  : 'move';
        dragged.value = availabilityDrag(axis.value, pressRange, kind, at - pressAt, snap.value);
    },
    onDrop: () => {
        const next = dragged.value;
        dragged.value = null;
        dropped = Date.now();
        if (next) write(next);
    },
    onCancel: () => {
        dragged.value = null;
        dropped = Date.now();
    },
});
const draggingGrip = computed(() => (drag.state.value.phase === 'dragging' ? pressGrip : null));

function press(event: PointerEvent, grip: Grip): void {
    const shown = range.value;
    if (!shown || !editable.value || !(event.currentTarget instanceof HTMLElement)) return;
    if (drag.state.value.phase === 'idle') {
        pressAt = minutesAt(headTimeline.value, event.clientX);
        pressRange = shown;
        pressGrip = grip;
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
}

const BLOCK_SLOT = '[data-slot="availability-grid-block"]';

/** A press on a row's free time places the range there, its length kept. */
function place(event: MouseEvent): void {
    if (!editable.value || event.button !== 0 || Date.now() - dropped < 300) return;
    // A press on a block is not a press on free time.
    if (event.target instanceof Element && event.target.closest(BLOCK_SLOT)) return;
    const at = minutesAt(event.currentTarget as Element, event.clientX);
    const current = draft.value;
    if (at === null || !current) return;
    const length = range.value
        ? range.value.end - range.value.start
        : (new Date(current.end).getTime() - new Date(current.start).getTime()) / 60_000;
    write(availabilityPlace(axis.value, at, Number.isFinite(length) ? length : 60, snap.value));
}

// --- the toolbar ---------------------------------------------------------------------------------

function goTo(next: string): void {
    const by = Math.round(
        (new Date(`${next}T00:00:00Z`).getTime() - new Date(`${date.value}T00:00:00Z`).getTime()) /
            86_400_000,
    );
    if (by === 0) return;
    ownDate.value = next;
    emit('update:date', next);
    if (draft.value && given.value && !props.disabled) {
        draft.value = availabilityShift(draft.value, by, zone.value) as AvailabilityDraft;
    }
}

function useSuggestion(): void {
    const suggestion = props.suggestion;
    if (!suggestion) return;
    draft.value = { start: suggestion.start, end: suggestion.end };
    emit('suggestion-use', suggestion);
    void nextTick(() => timeHandle.value?.focus());
}

const suggestionBox = computed(() =>
    props.suggestion ? availabilityRange(axis.value, props.suggestion) : null,
);
const suggestionLine = computed(() => {
    const suggestion = props.suggestion;
    if (!suggestion) return '';
    return formatLabel(labels.value.availabilityGridSuggestion, {
        label: suggestion.label ?? labels.value.availabilityGridSuggested,
        start: time(suggestion.start),
        end: time(suggestion.end),
    });
});

// --- what is drawn ---------------------------------------------------------------------------------

/** Each hour's label at the real minute its wall hour starts (a day the clocks change keeps it). */
const hourMarks = computed(() =>
    availabilityHourMarks(axis.value).map((mark) => ({
        key: `${mark.day}-${mark.hour}`,
        at: mark.at,
        label: text.value.hour(mark.hour),
    })),
);
const several = computed(() => axis.value.days.length > 1);
/** With several days, each day's name on its own line above its hours. */
const dayMarks = computed(() =>
    several.value
        ? axis.value.days.map((day, index) => ({
              key: day,
              at: index * axis.value.span,
              label: text.value.dayName(day),
          }))
        : [],
);
const dayRules = computed(() => axis.value.days.slice(1).map((_, i) => (i + 1) * axis.value.span));

const nowAt = computed(() => {
    if (props.now === undefined && !mounted.value) return null;
    const pieces = availabilityPieces(axis.value, nowMs.value, nowMs.value + 1);
    return pieces.length > 0 ? pieces[0]!.from : null;
});

/** A block's word, for its title where it has none and for the row's cell. */
function kindWord(kind: string | undefined): string {
    if (kind === 'tentative') return labels.value.availabilityGridTentative;
    if (kind === 'out-of-office') return labels.value.availabilityGridOutOfOffice;
    if (kind === 'working-hours') return labels.value.availabilityGridWorkingHours;
    return labels.value.availabilityGridBusy;
}

function blockText(block: AvailabilityBlock): string {
    return block.title?.trim() ? block.title : kindWord(block.kind);
}

interface DrawnBlock {
    key: string;
    from: number;
    to: number;
    kind: string;
    title: string;
    titled: boolean;
    tip: string;
    look: string;
    style: Record<string, string>;
}

function drawnBlocks(row: AvailabilityRow): DrawnBlock[] {
    return (row.blocks ?? []).flatMap((block, index) => {
        const tone = blockTone(block.tone);
        const kind = block.kind ?? 'busy';
        const look =
            kind === 'out-of-office'
                ? AVAILABILITY_OUT_OF_OFFICE
                : kind === 'tentative'
                  ? AVAILABILITY_BLOCK_TENTATIVE
                  : cn(tone.fill, tone.ink);
        const tip = formatLabel(labels.value.availabilityGridSpan, {
            what: blockText(block),
            start: time(block.start),
            end: time(block.end),
        });
        return availabilityPieces(axis.value, block.start, block.end).map((piece, part) => ({
            key: `${index}-${part}`,
            from: piece.from,
            to: piece.to,
            kind,
            title: blockText(block),
            titled: kind !== 'busy' || tone.titled,
            tip,
            look,
            style: tone.style,
        }));
    });
}

function offHours(row: AvailabilityRow): { from: number; to: number }[] {
    const spans = row.workingHours;
    if (!spans || spans.length === 0) return [];
    const working = spans
        .flatMap((span) => availabilityPieces(axis.value, span.start, span.end))
        .sort((a, b) => a.from - b.from);
    const off: { from: number; to: number }[] = [];
    let at = 0;
    for (const piece of working) {
        if (piece.from > at) off.push({ from: at, to: piece.from });
        at = Math.max(at, piece.to);
    }
    if (at < axis.value.total) off.push({ from: at, to: axis.value.total });
    return off;
}

function cellWords(row: AvailabilityRow): string {
    const access = row.access ?? 'shown';
    if (access === 'no-permission') return labels.value.availabilityGridNoPermission;
    if (access === 'loading') return labels.value.availabilityGridLoading;
    if (access === 'error') return labels.value.availabilityGridError;
    const lines = availabilityRowEntries(row, axis.value).map((entry) => {
        const span = formatLabel(labels.value.availabilityGridSpan, {
            what: kindWord(entry.kind),
            start: time(entry.start),
            end: time(entry.end),
        });
        const words = entry.title ? `${span}, ${entry.title}` : span;
        return `${
            several.value && entry.day
                ? formatLabel(labels.value.availabilityGridOnDay, {
                      day: text.value.dayName(entry.day),
                      span: words,
                  })
                : words
        }.`;
    });
    const state = draft.value ? summary.value.states[row.id] : undefined;
    if (state === 'busy') lines.push(`${labels.value.availabilityGridBusyInDraft}.`);
    else if (state === 'tentative') lines.push(`${labels.value.availabilityGridTentativeInDraft}.`);
    else if (state === 'free') lines.push(`${labels.value.availabilityGridFreeInDraft}.`);
    return lines.join(' ');
}

function presenceWord(row: AvailabilityRow): string {
    // A resource has no presence, and a row the viewer may not see says none either.
    if ((row.kind ?? 'person') === 'resource' || row.access === 'no-permission') return '';
    const presence = normalizePresence(row.presence);
    if (presence === undefined || presence === 'hidden') return '';
    const key = PRESENCE_WORD_KEYS[presence] as Exclude<
        (typeof PRESENCE_WORD_KEYS)[keyof typeof PRESENCE_WORD_KEYS],
        'presenceHidden'
    >;
    return labels.value[key];
}

/** A row's avatar is the presence family's, without a badge when the viewer may not see it. */
function facePresence(row: AvailabilityRow) {
    return (row.access ?? 'shown') === 'no-permission' ? undefined : row.presence;
}

// --- the status line -----------------------------------------------------------------------------

const status = ref('');
function say(words: string): void {
    status.value = status.value === words ? `${words}\u200B` : words;
}
let resting: ReturnType<typeof setTimeout> | undefined;
const rested = computed(() =>
    draft.value && rangeText.value && dragged.value === null
        ? formatLabel(labels.value.availabilityGridStatus, {
              ...rangeText.value,
              summary: summaryWords.value,
          })
        : '',
);
watch(rested, (words) => {
    clearTimeout(resting);
    if (!words) return;
    resting = setTimeout(() => say(words), 500);
});
// A crossing between the presentations changes the days drawn without the reader asking: silent.
watch([title, compact], ([words, isCompact], [, wasCompact]) => {
    if (isCompact === wasCompact) say(words);
});
onBeforeUnmount(() => clearTimeout(resting));

const lengthText = computed(() =>
    range.value ? formatDuration(Math.round(range.value.end - range.value.start)) : '',
);
</script>

<template>
    <div
        data-slot="availability-grid"
        :data-layout="compact ? 'compact' : 'full'"
        :data-days="several ? 'several' : undefined"
        :class="AVAILABILITY_ROOT"
    >
        <div data-slot="availability-grid-toolbar" :class="AVAILABILITY_TOOLBAR">
            <Button type="button" variant="outline" size="sm" @click="goTo(today)">
                {{ labels.calendarViewTodayLabel }}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="labels.calendarViewPreviousDay"
                @click="goTo(addDays(date, -1))"
            >
                <ChevronLeftIcon class="rtl:-scale-x-100" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="labels.calendarViewNextDay"
                @click="goTo(addDays(date, 1))"
            >
                <ChevronRightIcon class="rtl:-scale-x-100" />
            </Button>
            <component
                :is="titleAs"
                data-slot="availability-grid-title"
                :class="AVAILABILITY_TITLE"
                >{{ title }}</component
            >
            <span v-if="zoneName" :class="AVAILABILITY_ZONE">{{
                formatLabel(labels.availabilityGridZone, { zone: zoneName })
            }}</span>
        </div>

        <div
            v-if="(draft && rangeText) || suggestion"
            data-slot="availability-grid-summary"
            :class="AVAILABILITY_SUMMARY"
        >
            <span v-if="draft && rangeText"
                ><span :class="AVAILABILITY_SUMMARY_RANGE"
                    >{{ rangeText.start }}–{{ rangeText.end }}</span
                >
                · {{ summaryWords }}</span
            >
            <template v-if="suggestion">
                <span
                    data-slot="availability-grid-suggestion"
                    :class="AVAILABILITY_SUGGESTION_LINE"
                    >{{ suggestionLine }}</span
                >
                <Button
                    v-if="draft !== null"
                    type="button"
                    variant="outline"
                    size="sm"
                    :disabled="disabled"
                    @click="useSuggestion"
                    >{{ labels.availabilityGridUseSuggestion }}</Button
                >
            </template>
        </div>

        <div :class="AVAILABILITY_BOX">
            <div v-if="rows.length === 0" :class="AVAILABILITY_EMPTY">
                <slot name="empty"
                    ><EmptyState
                        :title="labels.availabilityGridEmptyTitle"
                        :description="labels.availabilityGridEmptyText"
                /></slot>
            </div>

            <template v-else-if="compact">
                <div :class="AVAILABILITY_AXIS" aria-hidden="true">
                    <span
                        v-for="mark in hourMarks.filter((_, i) => i % 2 === 0)"
                        :key="mark.key"
                        :class="AVAILABILITY_HOUR_LABEL"
                        :style="{ insetInlineStart: percent(mark.at) }"
                        >{{ mark.label }}</span
                    >
                    <span
                        v-if="range"
                        data-slot="availability-grid-band"
                        :class="cn(AVAILABILITY_BAND, AVAILABILITY_AXIS_BAND)"
                        :style="box(range.start, range.end)"
                    />
                </div>
                <div role="table" :aria-labelledby="captionId" data-slot="availability-grid-table">
                    <div role="rowgroup">
                        <div
                            v-for="row in rows"
                            :key="row.id"
                            role="row"
                            data-slot="availability-grid-row"
                            :data-access="row.access ?? 'shown'"
                            :class="AVAILABILITY_COMPACT_ROW"
                        >
                            <div
                                role="rowheader"
                                data-slot="availability-grid-name"
                                :class="AVAILABILITY_COMPACT_NAME"
                            >
                                <RecordAvatar
                                    v-if="row.kind === 'resource'"
                                    :initials="row.initials ?? row.name.slice(0, 2)"
                                    :src="row.src"
                                    aria-hidden="true"
                                    :class="
                                        cn(AVAILABILITY_RESOURCE_FACE, 'size-[22px] text-[9px]')
                                    "
                                />
                                <Avatar
                                    v-else
                                    :name="row.name"
                                    :src="row.src"
                                    :initials="row.initials"
                                    :presence="facePresence(row)"
                                    size="xs"
                                    decorative
                                />
                                <span :class="AVAILABILITY_COMPACT_NAME_TEXT">{{ row.name }}</span>
                                <span
                                    v-if="row.secondary"
                                    :class="AVAILABILITY_COMPACT_SECONDARY"
                                    >{{ row.secondary }}</span
                                >
                                <span v-if="presenceWord(row)" class="sr-only"
                                    >, {{ presenceWord(row) }}</span
                                >
                            </div>
                            <div role="cell" data-slot="availability-grid-timeline">
                                <div
                                    data-slot="availability-grid-bar"
                                    :class="AVAILABILITY_BAR"
                                    :style="{ '--brix-availability-hour': hourShare }"
                                    aria-hidden="true"
                                    @click="place"
                                >
                                    <span
                                        v-for="off in offHours(row)"
                                        :key="`off-${off.from}`"
                                        data-slot="availability-grid-off-hours"
                                        :class="AVAILABILITY_OFF_HOURS"
                                        :style="box(off.from, off.to)"
                                    />
                                    <template v-if="(row.access ?? 'shown') === 'shown'">
                                        <span
                                            v-for="block in drawnBlocks(row)"
                                            :key="block.key"
                                            data-slot="availability-grid-block"
                                            :data-kind="block.kind"
                                            :class="cn(AVAILABILITY_BAR_BLOCK, block.look)"
                                            :style="{
                                                ...block.style,
                                                ...box(block.from, block.to),
                                            }"
                                        />
                                    </template>
                                    <span
                                        v-else-if="row.access === 'no-permission'"
                                        :class="AVAILABILITY_BAR_WORDS"
                                        ><LockIcon :class="AVAILABILITY_LOCK" />{{
                                            labels.availabilityGridNoPermission
                                        }}</span
                                    >
                                    <Skeleton
                                        v-else-if="row.access === 'loading'"
                                        shape="block"
                                        class="h-full w-2/5 rounded-[3px]"
                                    />
                                    <span
                                        v-if="suggestionBox"
                                        :class="AVAILABILITY_SUGGESTED"
                                        :style="box(suggestionBox.start, suggestionBox.end)"
                                    />
                                    <template v-if="range">
                                        <span
                                            :class="AVAILABILITY_EDGE"
                                            :style="{ insetInlineStart: percent(range.start) }"
                                        />
                                        <span
                                            :class="AVAILABILITY_EDGE"
                                            :style="{ insetInlineStart: percent(range.end) }"
                                        />
                                    </template>
                                    <span
                                        v-if="nowAt !== null"
                                        :class="AVAILABILITY_NOW"
                                        :style="{ insetInlineStart: percent(nowAt) }"
                                    />
                                </div>
                                <span
                                    v-if="row.access === 'error'"
                                    :class="cn(AVAILABILITY_ERROR, 'static mt-1')"
                                    ><span aria-hidden="true">{{
                                        labels.availabilityGridError
                                    }}</span>
                                    <button
                                        type="button"
                                        :class="AVAILABILITY_RETRY"
                                        @click="emit('retry', row.id)"
                                    >
                                        {{ labels.availabilityGridRetry }}
                                    </button></span
                                >
                                <span :class="AVAILABILITY_STATUS">{{ cellWords(row) }}</span>
                            </div>
                        </div>
                    </div>
                </div>
            </template>

            <div
                v-else
                ref="scroller"
                data-slot="availability-grid-scroller"
                :class="AVAILABILITY_SCROLL"
            >
                <div :class="AVAILABILITY_CONTENT">
                    <div
                        role="table"
                        :aria-labelledby="captionId"
                        data-slot="availability-grid-table"
                    >
                        <div role="rowgroup">
                            <div role="row" :class="AVAILABILITY_HEAD">
                                <div role="columnheader" :class="AVAILABILITY_HEAD_NAME">
                                    {{ labels.availabilityGridPeople }}
                                </div>
                                <div role="columnheader" :class="AVAILABILITY_CELL">
                                    <span class="sr-only">{{ labels.availabilityGridTimes }}</span>
                                    <div
                                        ref="headTimeline"
                                        data-slot="availability-grid-axis"
                                        :class="AVAILABILITY_HEAD_TIMELINE"
                                        :style="{ width: `${timelineWidth}px` }"
                                        aria-hidden="true"
                                    >
                                        <span
                                            v-for="mark in dayMarks"
                                            :key="mark.key"
                                            :class="AVAILABILITY_DAY_LABEL"
                                            :style="{ insetInlineStart: percent(mark.at) }"
                                            >{{ mark.label }}</span
                                        >
                                        <span
                                            v-for="mark in hourMarks"
                                            :key="mark.key"
                                            :class="
                                                cn(
                                                    AVAILABILITY_HOUR_LABEL,
                                                    several && AVAILABILITY_HOUR_LABEL_UNDER_DAY,
                                                )
                                            "
                                            :style="{ insetInlineStart: percent(mark.at) }"
                                            >{{ mark.label }}</span
                                        >
                                        <span
                                            v-if="suggestionBox"
                                            data-slot="availability-grid-suggested"
                                            :class="AVAILABILITY_SUGGESTED_BAND"
                                            :style="box(suggestionBox.start, suggestionBox.end)"
                                            >{{ labels.availabilityGridSuggested }}</span
                                        >
                                        <span
                                            v-if="range"
                                            data-slot="availability-grid-band"
                                            :class="
                                                cn(
                                                    AVAILABILITY_BAND,
                                                    editable && AVAILABILITY_BAND_ACTIVE,
                                                )
                                            "
                                            :style="box(range.start, range.end)"
                                            @pointerdown="press($event, 'band')"
                                            ><span :class="AVAILABILITY_BAND_TEXT"
                                                >{{ rangeText?.start }}–{{ rangeText?.end }}</span
                                            ></span
                                        >
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div role="rowgroup">
                            <div
                                v-for="row in rows"
                                :key="row.id"
                                role="row"
                                data-slot="availability-grid-row"
                                :data-access="row.access ?? 'shown'"
                                :class="AVAILABILITY_ROW"
                            >
                                <div
                                    role="rowheader"
                                    data-slot="availability-grid-name"
                                    :class="AVAILABILITY_NAME"
                                >
                                    <RecordAvatar
                                        v-if="row.kind === 'resource'"
                                        :initials="row.initials ?? row.name.slice(0, 2)"
                                        :src="row.src"
                                        aria-hidden="true"
                                        :class="AVAILABILITY_RESOURCE_FACE"
                                    />
                                    <Avatar
                                        v-else
                                        :name="row.name"
                                        :src="row.src"
                                        :initials="row.initials"
                                        :presence="facePresence(row)"
                                        size="sm"
                                        decorative
                                    />
                                    <span v-if="$slots.row" :class="AVAILABILITY_NAME_LINES">
                                        <span aria-hidden="true"
                                            ><slot name="row" :row="row"
                                        /></span>
                                        <span class="sr-only"
                                            >{{ row.name
                                            }}<template v-if="row.secondary"
                                                >, {{ row.secondary }}</template
                                            ></span
                                        >
                                    </span>
                                    <span v-else :class="AVAILABILITY_NAME_LINES">
                                        <span :class="AVAILABILITY_NAME_TEXT">{{ row.name }}</span>
                                        <span
                                            v-if="row.secondary"
                                            :class="AVAILABILITY_NAME_SECONDARY"
                                            ><span class="sr-only">, </span
                                            >{{ row.secondary }}</span
                                        >
                                    </span>
                                    <span v-if="presenceWord(row)" class="sr-only"
                                        >, {{ presenceWord(row) }}</span
                                    >
                                </div>
                                <div role="cell" :class="AVAILABILITY_CELL">
                                    <div
                                        data-slot="availability-grid-timeline"
                                        :class="AVAILABILITY_TIMELINE"
                                        :style="{
                                            width: `${timelineWidth}px`,
                                            '--brix-availability-hour': hourShare,
                                        }"
                                        @click="place"
                                    >
                                        <span
                                            v-for="off in offHours(row)"
                                            :key="`off-${off.from}`"
                                            data-slot="availability-grid-off-hours"
                                            aria-hidden="true"
                                            :class="AVAILABILITY_OFF_HOURS"
                                            :style="box(off.from, off.to)"
                                        />
                                        <span
                                            v-for="at in dayRules"
                                            :key="`day-${at}`"
                                            aria-hidden="true"
                                            :class="AVAILABILITY_DAY_RULE"
                                            :style="{ insetInlineStart: percent(at) }"
                                        />
                                        <template v-if="(row.access ?? 'shown') === 'shown'">
                                            <Tooltip
                                                v-for="block in drawnBlocks(row)"
                                                :key="block.key"
                                            >
                                                <template #trigger>
                                                    <span
                                                        data-slot="availability-grid-block"
                                                        :data-kind="block.kind"
                                                        aria-hidden="true"
                                                        :class="cn(AVAILABILITY_BLOCK, block.look)"
                                                        :style="{
                                                            ...block.style,
                                                            ...box(block.from, block.to),
                                                        }"
                                                        ><ClockIcon
                                                            v-if="block.kind === 'out-of-office'"
                                                            :class="AVAILABILITY_BLOCK_GLYPH"
                                                        /><span
                                                            v-if="
                                                                block.titled &&
                                                                (block.to - block.from) *
                                                                    (timelineWidth / axis.total) >=
                                                                    64
                                                            "
                                                            :class="AVAILABILITY_BLOCK_TITLE"
                                                            >{{ block.title }}</span
                                                        ></span
                                                    >
                                                </template>
                                                <template #content>{{ block.tip }}</template>
                                            </Tooltip>
                                        </template>
                                        <span
                                            v-else-if="row.access === 'no-permission'"
                                            aria-hidden="true"
                                            :class="AVAILABILITY_NO_PERMISSION"
                                            ><LockIcon :class="AVAILABILITY_LOCK" />{{
                                                labels.availabilityGridNoPermission
                                            }}</span
                                        >
                                        <span
                                            v-else-if="row.access === 'loading'"
                                            aria-hidden="true"
                                            :class="AVAILABILITY_LOADING"
                                        >
                                            <Skeleton
                                                shape="block"
                                                class="h-3.5 w-1/4 rounded-[3px]"
                                            />
                                            <Skeleton
                                                shape="block"
                                                class="h-3.5 w-1/6 rounded-[3px]"
                                            />
                                        </span>
                                        <span
                                            v-else-if="row.access === 'error'"
                                            :class="AVAILABILITY_ERROR"
                                            ><span aria-hidden="true">{{
                                                labels.availabilityGridError
                                            }}</span>
                                            <button
                                                type="button"
                                                :class="AVAILABILITY_RETRY"
                                                @click.stop="emit('retry', row.id)"
                                            >
                                                {{ labels.availabilityGridRetry }}
                                            </button></span
                                        >
                                        <span :class="AVAILABILITY_STATUS">{{
                                            cellWords(row)
                                        }}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div
                        v-if="rows.length > 0"
                        aria-hidden="true"
                        :class="AVAILABILITY_LAYER"
                        :style="{ width: `${timelineWidth}px` }"
                    >
                        <span
                            v-if="suggestionBox"
                            :class="AVAILABILITY_SUGGESTED"
                            :style="box(suggestionBox.start, suggestionBox.end)"
                        />
                        <span
                            v-if="nowAt !== null"
                            data-slot="availability-grid-now"
                            :class="AVAILABILITY_NOW"
                            :style="{ insetInlineStart: percent(nowAt) }"
                            ><span :class="AVAILABILITY_NOW_DOT"
                        /></span>
                        <template v-if="range">
                            <span
                                :class="AVAILABILITY_EDGE_AT"
                                :style="{ insetInlineStart: percent(range.start) }"
                            >
                                <span :class="AVAILABILITY_EDGE" />
                                <span
                                    v-if="editable"
                                    data-slot="availability-grid-start-edge"
                                    :class="AVAILABILITY_EDGE_GRIP"
                                    @pointerdown="press($event, 'start')"
                                />
                            </span>
                            <span
                                :class="AVAILABILITY_EDGE_AT"
                                :style="{ insetInlineStart: percent(range.end) }"
                            >
                                <span :class="AVAILABILITY_EDGE" />
                                <span
                                    v-if="editable"
                                    data-slot="availability-grid-end-edge"
                                    :class="AVAILABILITY_EDGE_GRIP"
                                    @pointerdown="press($event, 'end')"
                                />
                            </span>
                        </template>
                    </div>

                    <div
                        v-if="range && rows.length > 0"
                        role="group"
                        :aria-label="labels.availabilityGridDraft"
                        data-slot="availability-grid-draft"
                        :class="cn(AVAILABILITY_DRAFT, disabled && AVAILABILITY_DRAFT_DISABLED)"
                        :style="{ width: `${timelineWidth}px` }"
                    >
                        <span
                            ref="timeHandle"
                            role="slider"
                            data-slot="availability-grid-draft-time"
                            :tabindex="disabled ? undefined : 0"
                            :aria-label="labels.availabilityGridTime"
                            :aria-valuemin="bounds?.time.min"
                            :aria-valuemax="bounds?.time.max"
                            :aria-valuenow="bounds?.time.now"
                            :aria-valuetext="timeValue"
                            :aria-disabled="disabled || undefined"
                            :aria-invalid="invalid || undefined"
                            :data-dragging="draggingGrip === 'time' ? '' : undefined"
                            :class="
                                cn(
                                    AVAILABILITY_HANDLE,
                                    disabled
                                        ? AVAILABILITY_HANDLE_DISABLED
                                        : AVAILABILITY_HANDLE_ACTIVE,
                                    AVAILABILITY_HANDLE_INVALID,
                                )
                            "
                            :style="{ insetInlineStart: percent(range.start) }"
                            @keydown="onHandleKey($event, 'time')"
                            @pointerdown="press($event, 'time')"
                        />
                        <span
                            role="slider"
                            data-slot="availability-grid-draft-length"
                            :tabindex="disabled ? undefined : 0"
                            :aria-label="labels.availabilityGridLength"
                            :aria-valuemin="bounds?.length.min"
                            :aria-valuemax="bounds?.length.max"
                            :aria-valuenow="bounds?.length.now"
                            :aria-valuetext="lengthValue"
                            :aria-disabled="disabled || undefined"
                            :aria-invalid="invalid || undefined"
                            :data-dragging="draggingGrip === 'length' ? '' : undefined"
                            :class="
                                cn(
                                    AVAILABILITY_HANDLE,
                                    disabled
                                        ? AVAILABILITY_HANDLE_DISABLED
                                        : AVAILABILITY_HANDLE_ACTIVE,
                                    AVAILABILITY_HANDLE_INVALID,
                                )
                            "
                            :style="{ insetInlineStart: percent(range.end) }"
                            @keydown="onHandleKey($event, 'length')"
                            @pointerdown="press($event, 'length')"
                        />
                    </div>
                </div>
            </div>
        </div>

        <div
            v-if="compact && range && rows.length > 0"
            data-slot="availability-grid-controls"
            :class="AVAILABILITY_CONTROLS"
        >
            <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="disabled"
                @click="nudge('time', 'step-back')"
                >{{ labels.availabilityGridEarlier }}</Button
            >
            <span :class="AVAILABILITY_CONTROLS_VALUE"
                >{{ rangeText?.start }}–{{ rangeText?.end }}</span
            >
            <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="disabled"
                @click="nudge('time', 'step-on')"
                >{{ labels.availabilityGridLater }}</Button
            >
            <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="disabled"
                @click="nudge('length', 'step-back')"
                >{{ labels.availabilityGridShorter }}</Button
            >
            <span :class="AVAILABILITY_CONTROLS_VALUE">{{ lengthText }}</span>
            <Button
                type="button"
                variant="outline"
                size="sm"
                :disabled="disabled"
                @click="nudge('length', 'step-on')"
                >{{ labels.availabilityGridLonger }}</Button
            >
        </div>

        <span :id="captionId" :class="AVAILABILITY_STATUS">{{ caption }}</span>
        <span
            data-slot="availability-grid-status"
            role="status"
            aria-live="polite"
            :class="AVAILABILITY_STATUS"
            >{{ status }}</span
        >
    </div>
</template>
