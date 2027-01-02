<script setup lang="ts">
import {
    AVAILABILITY_GRID_LABELS,
    PRESENCE_WORD_KEYS,
    availabilityAxis,
    availabilityCellMove,
    availabilityConflicts,
    availabilityDayAt,
    availabilityDayBlocks,
    availabilityDayPlaces,
    isWeekendDay,
    scrollToInlineStart,
    weekendDays,
    availabilityDayColumns,
    availabilityDayEntryCap,
    availabilityDayLabelFits,
    availabilityDayMarks,
    availabilityDayMarkTone,
    availabilityDayWidth,
    availabilityDays,
    availabilityDrag,
    availabilityHourMarks,
    availabilityInstant,
    availabilityKeyMove,
    availabilityPieces,
    availabilityPlace,
    availabilityRange,
    availabilityRepeats,
    availabilityRowEntries,
    availabilityShift,
    availabilityScrollMinute,
    availabilityScrollTarget,
    availabilitySlot,
    availabilitySnap,
    availabilitySummary,
    availabilityTapBlock,
    availabilityTwelveHour,
    availabilityZoneName,
    availabilityZoneShortName,
    addDays,
    addMonths,
    calendarDate,
    calendarLocale,
    calendarText,
    formatDuration,
    formatLabel,
    isTimeZone,
    movePanelFocus,
    normalizePresence,
    timelineFocusKey,
    timelineFocusMove,
    zonedDay,
    type AvailabilityAxisRange,
    type AvailabilityCellKey,
    type AvailabilityDayBlocks,
    type AvailabilityDayMarkTone,
    type AvailabilityConflict,
    type AvailabilityDayState,
    type AvailabilityEntry,
    type AvailabilityKey,
    type DragState,
    type TimelineFocusBlock,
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
import { PopoverPanel } from '../popover-panel';
import { Avatar } from '../presence';
import { RecordAvatar } from '../record-avatar';
import { Tooltip } from '../tooltip';
import { stateToneDotClasses } from '../badge';
import {
    AVAILABILITY_AXIS,
    AVAILABILITY_AXIS_BAND,
    AVAILABILITY_BAND,
    AVAILABILITY_BAND_TEXT,
    AVAILABILITY_BAND_ACTIVE,
    AVAILABILITY_BAR,
    AVAILABILITY_BAR_BLOCK,
    AVAILABILITY_BAR_OPEN,
    AVAILABILITY_BAR_CLIP,
    AVAILABILITY_BAR_PRESSED,
    AVAILABILITY_BAR_WORDS,
    AVAILABILITY_BLOCK,
    AVAILABILITY_BLOCK_BUTTON,
    AVAILABILITY_BLOCK_GLYPH,
    AVAILABILITY_BLOCK_PRESSABLE,
    AVAILABILITY_BLOCK_TENTATIVE,
    AVAILABILITY_BLOCK_TITLE,
    AVAILABILITY_BOX_STACKED,
    AVAILABILITY_SCROLL_STACKED,
    AVAILABILITY_ROW_STACKED,
    AVAILABILITY_NAME_STACKED,
    AVAILABILITY_NAME_LINES_STACKED,
    AVAILABILITY_CELL_STACKED,
    AVAILABILITY_LAYER_STACKED,
    AVAILABILITY_BLOCK_LINES,
    AVAILABILITY_BLOCK_DETAIL,
    AVAILABILITY_DAY_HEAD_WEEKEND,
    AVAILABILITY_DAY_HEAD_TODAY,
    AVAILABILITY_DAY_HEAD_INK_TODAY,
    AVAILABILITY_DAY_CELL_WEEKEND,
    AVAILABILITY_DAY_CELL_TODAY,
    AVAILABILITY_BOX,
    AVAILABILITY_CELL,
    AVAILABILITY_CELL_INSET,
    AVAILABILITY_CLOSURE,
    AVAILABILITY_COMPACT_MARK,
    AVAILABILITY_COMPACT_NAME,
    AVAILABILITY_COMPACT_NAME_TEXT,
    AVAILABILITY_COMPACT_ROW,
    AVAILABILITY_COMPACT_SECONDARY,
    AVAILABILITY_CONTENT,
    AVAILABILITY_CONTROLS,
    AVAILABILITY_CONFLICT,
    AVAILABILITY_CONTROLS_VALUE,
    AVAILABILITY_DAY_CELL,
    AVAILABILITY_DAY_CELL_HIDDEN,
    AVAILABILITY_DAY_CELL_ENTRIES,
    AVAILABILITY_DAY_CELL_OFF,
    AVAILABILITY_DAY_CELL_PRESSABLE,
    AVAILABILITY_DAY_CLOSED,
    AVAILABILITY_DAY_CLOSED_PART,
    AVAILABILITY_DAY_ENTRY,
    AVAILABILITY_DAY_ENTRY_LABEL,
    AVAILABILITY_DAY_ENTRY_LABELLED,
    AVAILABILITY_DAY_FILL,
    AVAILABILITY_DAY_HEAD,
    AVAILABILITY_DAY_HEAD_NUMBER,
    AVAILABILITY_DAY_HEAD_WEEKDAY,
    AVAILABILITY_DAY_LABEL,
    AVAILABILITY_DAY_LABEL_STACKED,
    AVAILABILITY_DAY_SPAN,
    AVAILABILITY_DAY_MARK,
    AVAILABILITY_DAY_MORE,
    AVAILABILITY_DAY_ROW,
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
    AVAILABILITY_MARK_DOT,
    AVAILABILITY_MORE_DOT,
    AVAILABILITY_MORE_HEADING,
    AVAILABILITY_MORE_LIST,
    AVAILABILITY_MORE_MARK,
    AVAILABILITY_MORE_PANEL,
    AVAILABILITY_MORE_ROW,
    AVAILABILITY_MORE_ROW_PRESSABLE,
    AVAILABILITY_MORE_TIME,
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
    AVAILABILITY_SUMMARY_CONFLICT,
    AVAILABILITY_SUMMARY_RANGE,
    AVAILABILITY_TIMELINE,
    AVAILABILITY_TITLE,
    AVAILABILITY_TOOLBAR,
    AVAILABILITY_ZONE,
    blockTone,
    availabilityHourWidth,
    availabilityTitleFits,
} from './availabilityGridClasses';
import type {
    AvailabilityBlock,
    AvailabilityDraft,
    AvailabilityRow,
    AvailabilitySuggestion,
} from './types';
import type { AvailabilityGridProps } from './props';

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
 * THE TOOLBAR is the calendar view's: Today, Previous and Next move `date` (emitted as
 * `update:date`), and carry a range that was on the shown days by as many days, its times kept.
 * The hours step by the days they show: one day ("Previous day"), seven ("Previous week"), or
 * any other count ("Previous days: 3"); a phone shows one day and steps by one. The day columns
 * step by their month or their count. `toolbar` set to `false` draws no toolbar at all: the
 * caller drives `date` (`v-model:date`) and draws its own heading, and the table's caption, the
 * polite line and every tab stop of the grid are the same with or without it.
 *
 * THE HOURS are 56px an hour for one day and 40px for several on the full layout, or `hourWidth`
 * (at least 24). A block prints its title, cut with an ellipsis, from 28px of text room, which is
 * a 40px block, or 57px with the out-of-office glyph; a narrower block draws its tone alone, and its
 * words are in the row's cell and its tooltip.
 *
 * READ AS A TABLE: its caption names the days and the zone, each row header is the name, the
 * secondary line and the presence word, and each cell says the row's blocks and working hours in
 * time order and how the row stands over the range. Blocks are not tab stops unless the caller
 * listens for a press on one (below); a block's tooltip is then also its name. A polite line says the summary once the range rests for 500ms, and the day
 * when it changes. On a phone (`layout`, `compactBelow`), one bar per row fits `compactHours` of
 * `date` to the width, and Earlier, Later, Shorter and Longer move the range. A phone's name cut
 * short is a tooltip's trigger (`only-when-truncated`, `as="label"`): while it is cut it takes a
 * tab stop and shows the whole name on hover and on keyboard focus. The `row` slot replaces a
 * phone's name and secondary line too, and then no tooltip is drawn. What the slot draws is read
 * as written, in both layouts, so a control in it is a tab stop that is announced (a tap control
 * that shows a long name, say); the row header is still named by the row's name, secondary line
 * and presence word.
 *
 * CREATE ON A PRESS: given `onSlotPress` (written `@slot-press`), a press on a row's empty time (a
 * click, not a drag) calls it with `{ rowId, start, day }`: the row, the instant on the `snap` grid
 * at or before the press (never earlier than the end of a block just before it) and its day. It
 * moves no range; the caller creates what it wants there. Without it a press places the range, as
 * before. A press on a block (of any kind) or a closure, on a row that does not show its calendar,
 * or on a disabled grid calls nothing. It is a function prop, as the board's `onMove` is, so the
 * grid follows a listener that comes or goes; `@slot-press.once` is not read. The hours have no tab
 * stop per slot, so a keyboard creates through the caller's own control (the day columns have one).
 *
 * OPEN A BLOCK: given `onBlockPress` (written `@block-press`), every block of the hours on the full
 * layout is a button named by its row and the words the row's cell would say for it (its kind,
 * times and title, its day with several, and the overlap where the range overlaps it), which its
 * tooltip shows; the cell then leaves its blocks out, and the blocks are drawn in time order. A
 * press on it (a click, not the release of a drag, or Enter, once however long it is held) calls it
 * with `{ row, block }`, both as given, so the caller finds its own record by the block's `id`. It
 * moves no range and is no slot press. The blocks are one tab stop with a roving `tabindex`, as a
 * timeline row's are: ArrowLeft and ArrowRight go to the block before or after in its row in the
 * reading direction, ArrowUp and ArrowDown to the nearest row holding a block, at the block closest
 * in time, Home and End to the row's first and last, and every key clamps; a block that crosses
 * days is one stop per day it is drawn on, and it is remembered by the block's `id` where given,
 * else by its index. The stop sits before the range's handles. A disabled grid's blocks keep their
 * stop and press nothing: they are `aria-disabled` and not faded, because fading halves a title's
 * ink (`AVAILABILITY_BLOCK_BUTTON` gives the figure). While the range can be moved, within about
 * 5px of one of its edges the edge's grip lies over the block and takes the press, moving that
 * edge. The focus ring is the recipe's outset one, read beyond its gap. Without it the blocks are
 * drawn as before. It is a function prop, as `onSlotPress` is; `@block-press.once` is not read.
 *
 * On a phone the blocks in the bars are the same buttons, one tab stop with the same keys, and the
 * bar is no longer hidden or clipped. A tap there takes a block by a slop (`availabilityTapBlock`):
 * the block under the finger, else the nearest edge within 20px, never more than a third of a free
 * gap from either side, so the middle third of every gap still books; a tie goes to the block that
 * starts first. The block a tap took shows a pressed ring while the finger is down. A tap beyond
 * every slop is the tap on empty time.
 *
 * In the day columns a day draws its blocks as untitled 14px entries in their tones, in place of
 * the share bar, stacked from the top in time order with the cell's foot left free to book. A day
 * has `dayEntries` places (2 to 6, 2 by default, 16px each, every row alike); a day with more
 * blocks than places draws one less and "+n" in the last, which opens the day's list in a panel.
 * The day cells stay the one roving stop: Tab from the active day walks its entries and "+n", then
 * leaves, and Escape on one returns to its day. An entry or a row of the list calls `onBlockPress`
 * only; the rest of the cell calls `onSlotPress`.
 *
 * LABELS (`dayLabel`): an entry prints its start, "cont." on a day after the one it began on, its
 * title, or a caller's string, in its titled look, truncated, where the column leaves 28px of room
 * (42px or wider); the whole text stays in its name and its tooltip, and a caller's string, or
 * "cont.", leads the name. A label draws the entries without `onBlockPress` too: they are then hidden lines, the
 * cell says their words after its own, "+n" stays a button, and the list's rows are lines. A
 * column is `dayWidth` px, at least 36; unset, 36, and with a label 56 on a 24-hour clock and 72
 * on a 12-hour one, read from the language as the times are (without a language, from the
 * runtime once mounted). The day columns' sizes are written in rem, the px over 16.
 *
 * MARKS (`row.dayMarks`): a day with marks draws one 6px dot in the foot's end corner, in the most
 * urgent of their tones; its tooltip shows the labels on hover, it is no tab stop, the cell says
 * them after its words, and the day's list puts them under its heading. On a phone the shown
 * day's dot follows the row's name, which says them.
 *
 * CLOSURES (`row.closures`) are hatched bands under a row's blocks: a closed morning, a closed day.
 * They carry no words; the label is in the band's tooltip and the row's cell. A press on a closure
 * creates nothing.
 *
 * OVERLAPS: where the range overlaps a busy or out-of-office block, the block and the range's band
 * in the head take a 2px `--destructive` ring outside a 1px card gap, and the summary and the
 * polite line name the first ("Overlaps {title} ({name})", with how many more). A range over a
 * closure is an overlap too and its row is not free: the band takes the ring, the closure does
 * not, and the words name it ("Overlaps Closed: {label} ({name})"). A tentative block is no
 * overlap: the summary counts it as tentative. The phone's bars draw no ring; the words do.
 *
 * THE DAY COLUMNS (`scale="days"`): one column per day, the month `date` falls in or `dayColumns`
 * days from it, for each row, on the full layout (the phone keeps its hours). A day's cell shows
 * its working window (`hours`, within the row's working hours): the share busy blocks take as a
 * bar of the neutral fill, and the share closures take as the closure's hatch stacked on it; a day
 * its closures cover is hatched whole, and a day with no working hours is drawn as time outside
 * them, with its closures' hatch. The range, the suggestion and the summary are not drawn. The
 * cells are one tab stop: the arrows move a day (in the reading direction) or a row, Home and End
 * go to the row's first and last day, every key clamps at the edges, and Enter or Space (not held)
 * or a press call `onSlotPress` with the day's first working instant no block or closure takes. A
 * day with none is `aria-disabled` while something listens, and its entries stay pressable;
 * `pressCoveredDays` lets a day its bookings cover call it as well.
 * Previous and Next move a month, or `dayColumns` days. Today's column carries a bar over its head
 * and a faint wash down the rows, and its header is `aria-current="date"`; the weekend, the
 * language's region's own, is grey in the head and half as grey in the rows, and the full grey stays
 * a day with no working hours. `fitDayRows` makes a row only as tall as its fullest shown day.
 *
 * WHERE IT OPENS (`initialScroll`): at its start, unless a day, an instant or `'now'` is given, which
 * the grid's own scroller brings next to the names where the range is wider than the box. Where the
 * rows arrive after the days, it opens there as the first of them does.
 *
 * SEVERAL DAYS OF HOURS each have their name over them, which stays beside the names while any of
 * the day's hours are in view, until the next day's pushes it out.
 *
 * A ROW WITHOUT A PRESS (`row.pressable: false`): its empty time and its days take none and a free
 * day does not say so; its blocks are pressed as before.
 *
 * A SECOND LINE (`block.detail`) stands under a block's title in the hours, where the title fits,
 * and follows it in the block's words, its tooltip and a day's list.
 *
 * A PHONE'S OTHER FORM (`compactLayout="stacked"`): below `compactBelow` (or with
 * `layout="compact"`) the grid keeps its hours or its day columns, with everything they do, and
 * draws each name on a line above its row that stays in view while they scroll.
 */

const props = withDefaults(
    defineProps<AvailabilityGridProps & /* @vue-ignore */ ElementPassThrough>(),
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
        compactLayout: 'bars',
        hourWidth: undefined,
        locale: undefined,
        toolbar: true,
        titleAs: 'h2',
        scale: 'hours',
        dayColumns: 'month',
        dayLabel: undefined,
        dayWidth: undefined,
        dayEntries: undefined,
        fitDayRows: false,
        pressCoveredDays: false,
        initialScroll: undefined,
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
    /**
     * Replaces the name cell's two lines, on a phone too (not the avatar). Its content is read as
     * written and may hold a control; the row header keeps the row's name, secondary line and
     * presence word as its name.
     */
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
/** Whether the caller listens for a press: only then does a press create rather than place. */
const listensForSlots = computed(() => props.onSlotPress !== undefined);
/** Whether the caller listens for a press on a block: only then is a block a button. */
const listensForBlocks = computed(() => props.onBlockPress !== undefined);
const uid = useId();
const captionId = `${uid}-caption`;
/** The id of the hidden name a row header is labelled by when the `row` slot draws its content. */
const nameId = (layout: 'c' | 'f', index: number): string => `${uid}-${layout}name-${index}`;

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
/** Whether the grid has a phone's room: as bars (`compact`), or with its names above (`stacked`). */
const narrow = computed(
    () => props.layout === 'compact' || (props.layout !== 'full' && !wide.value),
);
const stacked = computed(() => narrow.value && props.compactLayout === 'stacked');
const compact = computed(() => narrow.value && !stacked.value);
const axis = computed(() =>
    compact.value
        ? availabilityAxis(date.value, 1, props.compactHours, zone.value)
        : availabilityAxis(date.value, props.days, props.hours, zone.value),
);
const snap = computed(() => availabilitySnap(props.snap));
/** One hour's share of the timeline, for the hour lines. */
const hourShare = computed(() => `calc(100% * 60 / ${axis.value.total})`);
/** The timeline's width at full width: 56px an hour for one day, 40px for several, or `hourWidth`. */
const timelineWidth = computed(
    () => (axis.value.total / 60) * availabilityHourWidth(axis.value.days.length, props.hourWidth),
);
const percent = (minutes: number) => `${(minutes / axis.value.total) * 100}%`;
const box = (from: number, to: number) => ({
    insetInlineStart: percent(from),
    width: percent(to - from),
});

/** The day columns: on the full and the stacked layout, where a phone's bars keep their hours. */
const dayScale = computed(() => props.scale === 'days' && !compact.value);
const columns = computed(() => availabilityDayColumns(date.value, props.dayColumns));
const byMonth = computed(() => props.dayColumns === 'month' || !Number.isFinite(props.dayColumns));
/** The places a day has for entries and "+n" (`dayEntries`). */
const dayCap = computed(() => availabilityDayEntryCap(props.dayEntries));
/**
 * A day column's px: `dayWidth`, else 36, or with a label 56 or 72 by the clock the grid's time is
 * written on. Where no language is given (`locale`, or a provided one), the runtime's clock is read
 * only once mounted, so a server and the first client render agree on 56.
 */
const dayWidthPx = computed(() =>
    availabilityDayWidth(
        props.dayWidth,
        props.dayLabel !== undefined,
        Boolean(props.locale || pageLanguage.value || mounted.value) &&
            availabilityTwelveHour(locale.value),
    ),
);
/** Whether a day's entries print their label: one is asked for and the column has its room. */
const dayPrints = computed(
    () => props.dayLabel !== undefined && availabilityDayLabelFits(dayWidthPx.value),
);
/**
 * A size of the day columns in rem: their px at the 16px root, as the rest of the grid is written,
 * so a reader's larger default text grows the columns, rows and places alike.
 */
function rem(px: number): string {
    return `${px / 16}rem`;
}
/** The day columns' row height and column width, written on the grid. */
const dayGridStyle = computed(() =>
    dayScale.value
        ? {
              '--brix-availability-day': rem(dayWidthPx.value),
              '--brix-availability-row': rem(16 + 16 * dayCap.value),
          }
        : undefined,
);

/** A row's own height, where it takes only the places its fullest day needs (`fitDayRows`). */
function rowStyle(row: AvailabilityRow): Record<string, string> | undefined {
    if (!dayScale.value || !props.fitDayRows) return undefined;
    const places = drawsEntries.value
        ? availabilityDayPlaces(row, columns.value, props.hours, zone.value, dayCap.value)
        : 2;
    return { '--brix-availability-row': rem(16 + 16 * places) };
}
/** Today's column: the clock is the reader's, so without `now` it is marked only once mounted. */
const markedDay = computed(() => (props.now !== undefined || mounted.value ? today.value : null));
/** The weekend of the language's region; the runtime's language is read only once mounted. */
const weekend = computed(() =>
    weekendDays(props.locale || pageLanguage.value || mounted.value ? locale.value : undefined),
);
const isWeekend = (day: string) => isWeekendDay(day, weekend.value);

const title = computed(() => {
    if (dayScale.value && byMonth.value) return text.value.title('month', date.value, 1);
    const shown = dayScale.value ? columns.value : axis.value.days;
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
/** A time as the grid prints it; one in the hour the clocks go back carries the zone's short name. */
const time = (instant: string | number) => {
    const printed = text.value.time(instant);
    if (!printed || !availabilityRepeats(instant, zone.value)) return printed;
    return `${printed} ${availabilityZoneShortName(locale.value, zone.value, instant)}`.trim();
};

/** The busy blocks the range overlaps, as the range is drawn (during a drag too). */
const conflicts = computed(() =>
    dayScale.value
        ? []
        : availabilityConflicts(props.rows, dragged.value ? instants(dragged.value) : draft.value),
);
/** The blocks the range overlaps, which take the ring; a closure does not. */
const conflicted = computed(
    () =>
        new Set(
            conflicts.value
                .filter((conflict) => conflict.of === 'block')
                .map((conflict) => `${conflict.rowId}#${conflict.index}`),
        ),
);
/** What the overlap words call a block or a closure: its title, busy time, or the closure. */
function conflictTitle(row: AvailabilityRow, conflict: AvailabilityConflict): string | null {
    if (conflict.of === 'closure') {
        const closure = row.closures?.[conflict.index];
        if (!closure) return null;
        return closure.label?.trim()
            ? formatLabel(labels.value.availabilityGridConflictClosed, { label: closure.label })
            : labels.value.availabilityGridConflictClosure;
    }
    const block = row.blocks?.[conflict.index];
    if (!block) return null;
    if (block.title?.trim()) return block.title;
    return block.kind === 'out-of-office'
        ? labels.value.availabilityGridOutOfOffice
        : labels.value.availabilityGridConflictBusy;
}
/** The summary's words for the overlaps: the first one, its row, and how many more. */
const conflictWords = computed(() => {
    const [first] = conflicts.value;
    if (!first) return '';
    const row = props.rows.find((each) => each.id === first.rowId);
    const title = row ? conflictTitle(row, first) : null;
    if (!row || title === null) return '';
    const words = { title, name: row.name };
    return conflicts.value.length === 1
        ? formatLabel(labels.value.availabilityGridConflict, words)
        : formatLabel(labels.value.availabilityGridConflictMore, {
              ...words,
              count: text.value.number(conflicts.value.length - 1),
          });
});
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
    const day = axis.value.days[availabilityDayAt(axis.value, shown.start)]!;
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

const root = useTemplateRef<HTMLElement>('root');
const scroller = useTemplateRef<HTMLElement>('scroller');
const headTimeline = useTemplateRef<HTMLElement>('headTimeline');

// `initialScroll`: applied once the days are drawn, which takes a row, and again when other days,
// another scale or another layout are, or the first row after there were none, and never for anything
// else, so a reader's own scrolling is left alone.
const shownDays = computed(() => {
    const days = dayScale.value ? columns.value : axis.value.days;
    const kind = `${dayScale.value ? 'days' : 'hours'} ${stacked.value ? 'stacked' : 'full'}`;
    return `${kind} ${days[0]} ${days.length}`;
});
watch(
    () => (mounted.value && !compact.value && props.rows.length > 0 ? shownDays.value : null),
    (shown) => {
        if (shown !== null) openAt();
    },
    { flush: 'post' },
);
function openAt(): void {
    const element = scroller.value;
    const target = availabilityScrollTarget(props.initialScroll, nowMs.value, zone.value);
    if (!element || !target) return;
    const names = stacked.value
        ? 0
        : (element.querySelector('[role="columnheader"]')?.getBoundingClientRect().width ?? 0);
    if (dayScale.value) {
        const head = element.querySelectorAll('[data-slot="availability-grid-day-head"]')[
            columns.value.indexOf(target.day)
        ];
        if (head) scrollToInlineStart(element, head, 0, names);
        return;
    }
    const line = headTimeline.value;
    if (!line) return;
    const inset = names + AVAILABILITY_CELL_INSET;
    const width = line.getBoundingClientRect().width;
    const total = axis.value.total;
    const room = width > 0 ? ((element.clientWidth - inset) / width) * total : total;
    const minute = availabilityScrollMinute(axis.value, target, room);
    if (minute !== null) scrollToInlineStart(element, line, minute / total, inset);
}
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

const CLOSURE_SLOT = '[data-slot="availability-grid-closure"]';

/**
 * A press on a row's free time: with a `slot-press` listener it says the slot pressed, else it
 * places the range there, its length kept. A press on a block or a closure is neither.
 */
function pressRow(event: MouseEvent, row: AvailabilityRow): void {
    if (event.button !== 0 || Date.now() - dropped < 300) return;
    if (event.target instanceof Element && event.target.closest(BLOCK_SLOT)) return;
    // On a phone a tap beside a block, within its slop, takes the block, over a closure too: a
    // closure is no bookable time, so the slop reaches across it as across free time.
    if (compact.value && blocksPressable.value) {
        const near = tapBlock(event, row);
        if (near) {
            pressBlock(row, near.index);
            return;
        }
    }
    if (event.target instanceof Element && event.target.closest(CLOSURE_SLOT)) return;
    if (row.pressable === false) return;
    if (listensForSlots.value) {
        if (props.disabled) return;
        const at = minutesAt(event.currentTarget as Element, event.clientX);
        const slot = at === null ? null : availabilitySlot(axis.value, row, at, snap.value);
        if (slot) props.onSlotPress?.(slot);
        return;
    }
    place(event);
}

/** A press on a row's free time places the range there, its length kept. */
function place(event: MouseEvent): void {
    if (!editable.value) return;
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
    // The day columns draw no range, so moving them leaves it where it is.
    if (draft.value && given.value && !props.disabled && !dayScale.value) {
        draft.value = availabilityShift(draft.value, by, zone.value) as AvailabilityDraft;
    }
}

/** Where Previous (`-1`) and Next (`1`) go: the shown days, or the day columns' month or count. */
function stepped(by: -1 | 1): string {
    if (!dayScale.value) return addDays(date.value, by * axis.value.days.length);
    if (byMonth.value) return `${addMonths(date.value.slice(0, 7), by)}-01`;
    return addDays(date.value, by * columns.value.length);
}
/** The hours' step names: a day, a week, or a count of days. */
function hoursStepLabel(one: string, week: string, count: string): string {
    const shown = axis.value.days.length;
    if (shown === 1) return one;
    if (shown === 7) return week;
    return formatLabel(count, { count: shown });
}
const previousLabel = computed(() =>
    !dayScale.value
        ? hoursStepLabel(
              labels.value.calendarViewPreviousDay,
              labels.value.calendarViewPreviousWeek,
              labels.value.availabilityGridPreviousDays,
          )
        : byMonth.value
          ? labels.value.calendarViewPreviousMonth
          : labels.value.availabilityGridEarlierDays,
);
const nextLabel = computed(() =>
    !dayScale.value
        ? hoursStepLabel(
              labels.value.calendarViewNextDay,
              labels.value.calendarViewNextWeek,
              labels.value.availabilityGridNextDays,
          )
        : byMonth.value
          ? labels.value.calendarViewNextMonth
          : labels.value.availabilityGridLaterDays,
);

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

/**
 * Each hour's label at the real minute its wall hour starts; an hour that comes twice is labelled at
 * both of its starts, each with the zone's short name on a second line.
 */
const hourMarks = computed(() =>
    availabilityHourMarks(axis.value).map((mark) => ({
        key: `${mark.day}-${mark.hour}-${mark.repeat ?? 0}`,
        at: mark.at,
        label: text.value.hour(mark.hour),
        zone:
            mark.repeat === undefined
                ? ''
                : availabilityZoneShortName(
                      locale.value,
                      zone.value,
                      availabilityInstant(axis.value, mark.at, 'start'),
                  ),
    })),
);
const several = computed(() => axis.value.days.length > 1);
/** With several days, each day's name on its own line above its hours. */
const dayMarks = computed(() =>
    several.value
        ? axis.value.days.map((day, index) => ({
              key: day,
              at: axis.value.starts[index]!,
              end: axis.value.starts[index + 1] ?? axis.value.total,
              label: text.value.dayName(day),
          }))
        : [],
);
const dayRules = computed(() => axis.value.starts.slice(1));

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
    if (kind === 'closure') return labels.value.availabilityGridClosed;
    return labels.value.availabilityGridBusy;
}

function blockText(block: AvailabilityBlock): string {
    return block.title?.trim() ? block.title : kindWord(block.kind);
}

/** A block's second line, or nothing where it is blank. */
function detailOf(block: AvailabilityBlock): string {
    return block.detail?.trim() ? block.detail : '';
}

interface DrawnBlock {
    key: string;
    /** The block's place in the roving set: its row, its index and its piece. */
    id: string;
    /** Its index in `row.blocks`. */
    index: number;
    from: number;
    to: number;
    kind: string;
    title: string;
    detail: string;
    tip: string;
    /** The look of a block that carries its title, in the hours. */
    look: string;
    /** The look where nothing is written on it: a phone's bar. */
    mark: string;
    style: Record<string, string>;
    conflict: boolean;
}

/** A block's look where nothing is written on it (a bar, a day's entry), and its tone's style. */
function untitledLook(block: AvailabilityBlock): { look: string; style: Record<string, string> } {
    const tone = blockTone(block.tone);
    const kind = block.kind ?? 'busy';
    return {
        look:
            kind === 'out-of-office'
                ? AVAILABILITY_OUT_OF_OFFICE
                : kind === 'tentative'
                  ? AVAILABILITY_BLOCK_TENTATIVE
                  : tone.fill,
        style: tone.style,
    };
}

/** A block's look where its title or label is written on it, and its tone's style. */
function titledLook(block: AvailabilityBlock): { look: string; style: Record<string, string> } {
    const tone = blockTone(block.tone);
    const kind = block.kind ?? 'busy';
    return {
        look:
            kind === 'out-of-office'
                ? AVAILABILITY_OUT_OF_OFFICE
                : kind === 'tentative'
                  ? AVAILABILITY_BLOCK_TENTATIVE
                  : tone.plate,
        style: tone.style,
    };
}

function drawnBlocks(row: AvailabilityRow): DrawnBlock[] {
    const drawn = (row.blocks ?? []).flatMap((block, index) => {
        const tone = blockTone(block.tone);
        const kind = block.kind ?? 'busy';
        const look = titledLook(block).look;
        const tip = formatLabel(labels.value.availabilityGridSpan, {
            what: blockText(block),
            start: time(block.start),
            end: time(block.end),
        });
        const conflict = conflicted.value.has(`${row.id}#${index}`);
        // The stop is remembered by the caller's id where it gives one, else by the index.
        const own = block.id !== undefined ? `id:${block.id}` : `at:${index}`;
        return availabilityPieces(axis.value, block.start, block.end).map((piece, part) => ({
            key: `${index}-${part}`,
            id: `${row.id}#${own}-${part}`,
            index,
            from: piece.from,
            to: piece.to,
            kind,
            title: blockText(block),
            detail: detailOf(block),
            tip: blocksPressable.value
                ? blockWords(row, block, index, axisDay(piece.from), conflict)
                : [tip, detailOf(block)].filter(Boolean).join(', '),
            look,
            mark: untitledLook(block).look,
            style: tone.style,
            conflict,
        }));
    });
    // A button is read in the order drawn, so the blocks a reader can press go in time order.
    return blocksPressable.value ? drawn.sort((a, b) => a.from - b.from) : drawn;
}

/**
 * A block button's words, which its tooltip shows and its name ends with: the entry the row's cell
 * would say for it (its kind, times, title and day), and the overlap where the range overlaps it.
 */
function blockWords(
    row: AvailabilityRow,
    block: AvailabilityBlock,
    index: number,
    day: string,
    conflict: boolean,
    named = several.value,
): string {
    const words = entryWords(
        {
            kind: block.kind ?? 'busy',
            start: block.start,
            end: block.end,
            ...(block.title ? { title: block.title } : {}),
            ...(detailOf(block) ? { detail: detailOf(block) } : {}),
            day,
        },
        named,
    );
    if (!conflict) return words;
    const title = conflictTitle(row, { rowId: row.id, of: 'block', index });
    return title === null
        ? words
        : `${words}. ${formatLabel(labels.value.availabilityGridConflict, { title, name: row.name })}`;
}

/** The day of the axis a minute on it falls in. */
const axisDay = (from: number) => axis.value.days[availabilityDayAt(axis.value, from)]!;

/** A row's closures as drawn: their pieces on the axis and their tooltip's words. */
function drawnClosures(
    row: AvailabilityRow,
): { key: string; from: number; to: number; tip: string }[] {
    return (row.closures ?? []).flatMap((closure, index) => {
        const span = formatLabel(labels.value.availabilityGridSpan, {
            what: labels.value.availabilityGridClosed,
            start: time(closure.start),
            end: time(closure.end),
        });
        const tip = closure.label?.trim() ? `${span}, ${closure.label}` : span;
        return availabilityPieces(axis.value, closure.start, closure.end).map((piece, part) => ({
            key: `closure-${index}-${part}`,
            from: piece.from,
            to: piece.to,
            tip,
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

const BLOCK_KINDS = new Set<string>(['busy', 'tentative', 'out-of-office']);

/** A line of a row's cell, and a block button's name: kind, times, title, and day with several. */
function entryWords(entry: AvailabilityEntry, named = several.value): string {
    const span = formatLabel(labels.value.availabilityGridSpan, {
        what: kindWord(entry.kind),
        start: time(entry.start),
        end: time(entry.end),
    });
    const words = [span, entry.title, entry.detail].filter(Boolean).join(', ');
    return named && entry.day
        ? formatLabel(labels.value.availabilityGridOnDay, {
              day: text.value.dayName(entry.day),
              span: words,
          })
        : words;
}

function cellWords(row: AvailabilityRow): string {
    const access = row.access ?? 'shown';
    if (access === 'no-permission') return labels.value.availabilityGridNoPermission;
    if (access === 'loading') return labels.value.availabilityGridLoading;
    if (access === 'error') return labels.value.availabilityGridError;
    // A block button names its own block, so the cell does not say the blocks a second time.
    const lines = availabilityRowEntries(row, axis.value)
        .filter((entry) => !blocksPressable.value || !BLOCK_KINDS.has(entry.kind))
        .map((entry) => `${entryWords(entry)}.`);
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

/**
 * A row header's name when the `row` slot draws its content: the name, the secondary line and the
 * presence word, as the header says them without the slot.
 */
function spokenName(row: AvailabilityRow): string {
    return [row.name, row.secondary, presenceWord(row)].filter(Boolean).join(', ');
}

/** A row's avatar is the presence family's, without a badge when the viewer may not see it. */
function facePresence(row: AvailabilityRow) {
    return (row.access ?? 'shown') === 'no-permission' ? undefined : row.presence;
}

// --- pressing a block ------------------------------------------------------------------------------

/** Whether blocks are buttons: a listener is given, on the hours and on a phone's bars. */
const blocksPressable = computed(() => listensForBlocks.value && !dayScale.value);
/** Whether a day's entries are buttons: a listener is given, in the day columns. */
const entriesPressable = computed(() => listensForBlocks.value && dayScale.value);
/**
 * Whether a day draws its blocks as entries, in place of the share bar: a listener is given, or a
 * label is asked for (#264, 4-4 A), which without a listener draws them as lines of the cell.
 */
const drawsEntries = computed(
    () => dayScale.value && (listensForBlocks.value || props.dayLabel !== undefined),
);

/** Every drawn block's piece, in the rows' order, as the focus moves through them. */
const focusBlocks = computed<TimelineFocusBlock[]>(() =>
    blocksPressable.value
        ? props.rows
              .filter((row) => (row.access ?? 'shown') === 'shown')
              .flatMap((row) =>
                  drawnBlocks(row).map((block) => ({
                      id: block.id,
                      rowId: row.id,
                      start: block.from,
                  })),
              )
        : [],
);
/** The block focused last; the stop stays there while it is drawn. */
const blockFocus = ref<string | null>(null);
/** The block that holds the one tab stop: the one focused last, else the first row's earliest. */
const blockStop = computed(() => {
    const all = focusBlocks.value;
    if (blockFocus.value !== null && all.some((block) => block.id === blockFocus.value)) {
        return blockFocus.value;
    }
    const first = all[0];
    if (!first) return null;
    return all
        .filter((block) => block.rowId === first.rowId)
        .reduce((best, block) => (block.start < best.start ? block : best)).id;
});

/** The id of the words a block button's name starts with; the tooltip's id follows it. */
const blockNameId = (rowIndex: number, block: DrawnBlock) =>
    `${uid}-block-${rowIndex}-${block.key}`;

/** What a block button's name starts with: its row. Its entry's words follow, from the tooltip. */
const blockPrefix = (row: AvailabilityRow) => `${row.name},`;

/** A block's press: `onBlockPress` with its row and the block, unless the grid is disabled. */
function pressBlock(row: AvailabilityRow, index: number): void {
    if (props.disabled) return;
    const given = row.blocks?.[index];
    if (given) props.onBlockPress?.({ row, block: given });
}

/** A click on a block: a press, unless it is the release that ends a drag. */
function onBlockClick(row: AvailabilityRow, block: DrawnBlock): void {
    if (Date.now() - dropped < 300) return;
    pressBlock(row, block.index);
}

/**
 * The block a pointer on a phone's bar takes: the one under it, else the one its slop reaches
 * (`availabilityTapBlock`), measured in the bar's own reading direction.
 */
function tapBlock(event: MouseEvent, row: AvailabilityRow): DrawnBlock | null {
    if ((row.access ?? 'shown') !== 'shown') return null;
    const bar = event.currentTarget;
    if (!(bar instanceof HTMLElement)) return null;
    const drawn = drawnBlocks(row);
    const under = event.target instanceof Element ? event.target.closest(BLOCK_SLOT) : null;
    if (under instanceof HTMLElement) {
        return drawn.find((block) => block.id === under.dataset.block) ?? null;
    }
    const rect = bar.getBoundingClientRect();
    if (!(rect.width > 0)) return null;
    const rtl = getComputedStyle(bar).direction === 'rtl';
    const px = (minutes: number) => (minutes / axis.value.total) * rect.width;
    const hit = availabilityTapBlock(
        rtl ? rect.right - event.clientX : event.clientX - rect.left,
        drawn.map((block) => ({ from: px(block.from), to: px(block.to) })),
        rect.width,
    );
    return hit === null ? null : drawn[hit]!;
}

/** The block a finger on a phone's bar holds, ringed until it lifts. */
const pressedBlock = ref<string | null>(null);

function onBarDown(event: PointerEvent, row: AvailabilityRow): void {
    if (!blocksPressable.value || props.disabled || event.button !== 0) return;
    if ((row.access ?? 'shown') !== 'shown') return;
    pressedBlock.value = tapBlock(event, row)?.id ?? null;
}

function onBarUp(): void {
    pressedBlock.value = null;
}

function onBlockKey(event: KeyboardEvent, row: AvailabilityRow, block: DrawnBlock): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter') {
        event.preventDefault();
        // A held key presses once.
        if (!event.repeat) pressBlock(row, block.index);
        return;
    }
    const target = event.currentTarget as HTMLElement;
    const key = timelineFocusKey(event, getComputedStyle(target).direction === 'rtl');
    if (key === null) return;
    event.preventDefault();
    const next = timelineFocusMove(
        props.rows.map((each) => each.id),
        focusBlocks.value,
        block.id,
        key,
    );
    if (next === null || next === block.id) return;
    blockFocus.value = next;
    const found = [...(root.value?.querySelectorAll<HTMLElement>(BLOCK_SLOT) ?? [])].find(
        (element) => element.dataset.block === next,
    );
    found?.focus();
}

// --- the day columns -------------------------------------------------------------------------------

interface DayCell {
    day: string;
    /** The day's blocks, while a day draws them as entries. */
    blocks: AvailabilityDayBlocks | null;
    /** The entries it draws, and every block of its list. */
    entries: DayEntry[];
    listed: DayEntry[];
    /** The day's marks and the tone of its one dot; `null` where it has none. */
    marks: {
        labels: { label: string; tone: AvailabilityDayMarkTone }[];
        tone: AvailabilityDayMarkTone;
        words: string;
    } | null;
    state: AvailabilityDayState | 'hidden';
    busyShare: number;
    closedShare: number;
    words: string;
    /** The instant a press on the day creates at; `null` when there is none. */
    start: string | null;
}

/** Hours for a day's words, spelled out for the ear: "1 hour", "12 hours", "1.5 hours". */
const hoursText = computed(
    () =>
        new Intl.NumberFormat(locale.value, {
            style: 'unit',
            unit: 'hour',
            unitDisplay: 'long',
            maximumFractionDigits: 1,
        }),
);

/** What a day says after its name: free, how much is taken, busy, closed or off. */
function dayWords(
    state: AvailabilityDayState,
    taken: number,
    window: number,
    closures: string[],
    pressable: boolean,
) {
    const closed = closures.length
        ? `${labels.value.availabilityGridClosed}, ${closures.join(', ')}`
        : labels.value.availabilityGridClosed;
    if (state === 'closed') return closed;
    if (state === 'off') {
        return closures.length
            ? `${labels.value.availabilityGridDayOff}. ${closed}`
            : labels.value.availabilityGridDayOff;
    }
    const words =
        state === 'busy'
            ? labels.value.availabilityGridDayBusy
            : state === 'partial'
              ? formatLabel(labels.value.availabilityGridDayPartial, {
                    taken: hoursText.value.format(taken / 60),
                    window: hoursText.value.format(window / 60),
                })
              : labels.value.availabilityGridDayFree;
    if (!pressable && state === 'free') return closed;
    return closures.length ? `${words}. ${closed}` : words;
}

/** A row's day cells: one per shown day, each with its state, its share and its words. */
function dayCells(row: AvailabilityRow): DayCell[] {
    const access = row.access ?? 'shown';
    const days = availabilityDays(row, columns.value, props.hours, zone.value);
    const blocks = drawsEntries.value
        ? availabilityDayBlocks(row, columns.value, props.hours, zone.value, dayCap.value)
        : [];
    return columns.value.map((day, index) => {
        const read = days[index];
        const name = text.value.dayName(day);
        if (access !== 'shown' || !read) {
            return {
                day,
                blocks: null,
                entries: [],
                listed: [],
                marks: null,
                state: 'hidden',
                busyShare: 0,
                closedShare: 0,
                words: name,
                start: null,
            };
        }
        const on = blocks[index] ?? null;
        const entries = on
            ? on.entries.map((block, place) => dayEntry(row, block, day, place))
            : [];
        const marks = dayMarksOf(row, day);
        const pressable = row.pressable !== false;
        // A free day of a row that takes no press is not on offer, so it does not say "free".
        const span =
            pressable || read.state !== 'free' || read.closures.length > 0
                ? dayWords(read.state, read.taken, read.window, read.closures, pressable)
                : '';
        const marked =
            span && marks
                ? formatLabel(labels.value.availabilityGridDayMarked, {
                      words: span,
                      marks: marks.words,
                  })
                : span || (marks?.words ?? '');
        const words = marked
            ? formatLabel(labels.value.availabilityGridOnDay, { day: name, span: marked })
            : name;
        return {
            day,
            blocks: on,
            entries,
            listed: on ? on.all.map((block) => dayEntry(row, block, day, 0)) : [],
            marks,
            state: read.state,
            busyShare: read.busyShare,
            closedShare: read.closedShare,
            // Entries that are not buttons are lines of the cell: their words join its own.
            words:
                entriesPressable.value || entries.length === 0
                    ? words
                    : [words, ...entries.map((entry) => entry.line)].join('. ') + '.',
            start: pressable
                ? (read.firstFree ?? (props.pressCoveredDays ? read.firstOpen : null))
                : null,
        };
    });
}

/** The cell that holds the grid's one tab stop. */
const cellFocus = ref({ row: -1, column: -1 });
const focusColumn = computed(() => {
    const count = columns.value.length;
    if (cellFocus.value.column >= 0) return Math.min(count - 1, cellFocus.value.column);
    const today = columns.value.indexOf(zonedDay(nowMs.value, zone.value));
    return today >= 0 ? today : 0;
});
// Until a cell was focused the stop is in the first row that takes a press, else in the first.
const focusRow = computed(() =>
    cellFocus.value.row >= 0
        ? Math.min(props.rows.length - 1, cellFocus.value.row)
        : Math.max(
              0,
              props.rows.findIndex((row) => row.pressable !== false),
          ),
);
const dayGrid = useTemplateRef<HTMLElement>('dayGrid');

/** A day cell's own controls: its entries, "+n", and the list's panel where it is drawn in place. */
const ENTRY_SLOT =
    '[data-slot="availability-grid-day-entry"], [data-slot="availability-grid-day-more"], [data-slot="popover-panel"]';

/**
 * A day's press: `onSlotPress` with the day's first free working instant, where given. A press on
 * one of its entries, its "+n" or its list (drawn in place under a portal target of `null`) is
 * theirs.
 */
function pressDay(row: AvailabilityRow, cell: DayCell, event?: Event): void {
    const own = event?.target instanceof Element ? event.target.closest(ENTRY_SLOT) : null;
    if (own && event?.currentTarget instanceof Element && event.currentTarget.contains(own)) return;
    if (props.disabled || cell.start === null) return;
    props.onSlotPress?.({ rowId: row.id, start: cell.start, day: cell.day });
}

function cellKeyOf(event: KeyboardEvent, rtl: boolean): AvailabilityCellKey | null {
    switch (event.key) {
        case 'ArrowLeft':
            return rtl ? 'on' : 'back';
        case 'ArrowRight':
            return rtl ? 'back' : 'on';
        case 'ArrowUp':
            return 'up';
        case 'ArrowDown':
            return 'down';
        case 'Home':
            return 'first';
        case 'End':
            return 'last';
        default:
            return null;
    }
}

function onDayKey(event: KeyboardEvent): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const cell = event.target instanceof HTMLElement ? event.target : null;
    // A key on a control inside a cell (an error row's "Try again") is the control's.
    if (!cell || cell.dataset.slot !== 'availability-grid-day') return;
    const at = { row: Number(cell.dataset.row), column: Number(cell.dataset.column) };
    if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        // A held key creates once.
        if (event.repeat) return;
        const row = props.rows[at.row];
        if (row) pressDay(row, dayCells(row)[at.column]!);
        return;
    }
    const key = cellKeyOf(event, getComputedStyle(cell).direction === 'rtl');
    if (key === null) return;
    event.preventDefault();
    const next = availabilityCellMove(at, key, props.rows.length, columns.value.length);
    cellFocus.value = next;
    void nextTick(() =>
        dayGrid.value
            ?.querySelector<HTMLElement>(`[data-row="${next.row}"][data-column="${next.column}"]`)
            ?.focus(),
    );
}

/** A day's entry as drawn. */
interface DayEntry {
    index: number;
    kind: string;
    /** Its untitled look, or its titled one while it prints a label. */
    look: string;
    /** Its untitled look, for its dot in the day's list. */
    dot: string;
    style: Record<string, string>;
    /** Its `top` in the cell: 4px, and 16px more a place. */
    top: string;
    /** Its title, and its second line after a middle dot. */
    title: string;
    time: string;
    /** What its tooltip shows and its name ends with. */
    words: string;
    /** What its name starts with: its row, and a caller's own label where it prints one. */
    prefix: string;
    /** The label it prints, or `null`. */
    label: string | null;
    /** Its words as a line of the cell, where it is no button. */
    line: string;
}

/**
 * What a day's entry prints (`dayLabel`): its start, where it began on this day, else "cont.";
 * its title or its kind's word; or the caller's string.
 */
function dayLabelText(block: AvailabilityBlock, day: string): string {
    const given = props.dayLabel;
    if (typeof given === 'function') return String(given(block) ?? '');
    if (given === 'title') return blockText(block);
    return zonedDay(block.start, zone.value) === day
        ? time(block.start)
        : labels.value.availabilityGridDayContinued;
}

/** A day's entry as drawn: its look, its label, its words and its place in the cell. */
function dayEntry(row: AvailabilityRow, index: number, day: string, place: number): DayEntry {
    const block = row.blocks![index]!;
    const label = dayPrints.value ? dayLabelText(block, day) : null;
    const { look, style } = label !== null ? titledLook(block) : untitledLook(block);
    // A caller's own label, and "cont.", are not in the words, so they lead the name (the start
    // printed on its own day is, as the time the words say).
    const continued =
        props.dayLabel === 'start' && label !== null && zonedDay(block.start, zone.value) !== day;
    const own = (typeof props.dayLabel === 'function' || continued) && label ? label : null;
    const words = entryWords(
        {
            kind: block.kind ?? 'busy',
            start: block.start,
            end: block.end,
            ...(block.title ? { title: block.title } : {}),
            ...(detailOf(block) ? { detail: detailOf(block) } : {}),
            day,
        },
        false,
    );
    return {
        index,
        kind: block.kind ?? 'busy',
        look,
        dot: untitledLook(block).look,
        style,
        top: rem(4 + 16 * place),
        title: [blockText(block), detailOf(block)].filter(Boolean).join(' · '),
        time: `${time(block.start)}–${time(block.end)}`,
        words: blockWords(row, block, index, day, false, true),
        prefix: own ? `${row.name}, ${own}:` : blockPrefix(row),
        label,
        line: own ? `${own}: ${words}` : words,
    };
}

/** A day's marks, the tone of its dot, and their labels as the day's words and tooltip say them. */
function dayMarksOf(row: AvailabilityRow, day: string): DayCell['marks'] {
    // A row that does not show its calendar draws no mark, as it draws no blocks.
    if ((row.access ?? 'shown') !== 'shown') return null;
    const on = availabilityDayMarks(row.dayMarks, day);
    if (!on) return null;
    const marks = on.marks.map((mark) => ({
        label: mark.label,
        tone: availabilityDayMarkTone(mark.tone),
    }));
    return { labels: marks, tone: on.tone, words: marks.map((mark) => mark.label).join('. ') };
}

/** The shown day's marks on a phone, as the row's name line draws and says them. */
function compactMarks(row: AvailabilityRow): DayCell['marks'] {
    return dayMarksOf(row, date.value);
}

/** The crowded day whose list is open, as `row id|day`. */
const openMore = ref<string | null>(null);

/** A press on a row of a day's list: it closes the list, as `CalendarView`'s rows do. */
function pressListed(row: AvailabilityRow, index: number): void {
    if (props.disabled) return;
    openMore.value = null;
    pressBlock(row, index);
}

/** Enter on an entry or a row of a day's list presses once; Escape on an entry goes to its day. */
function onEntryKey(
    event: KeyboardEvent,
    row: AvailabilityRow,
    index: number | null,
    listed = false,
): void {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Enter' && index !== null) {
        event.preventDefault();
        if (event.repeat) return;
        if (listed) pressListed(row, index);
        else pressBlock(row, index);
        return;
    }
    // A row of a day's list leaves Escape to its panel, which closes and returns to "+n", also
    // where a portal target of `null` draws the panel inside the day.
    // "+n" with its list open leaves Escape to the panel too, which closes it and keeps the focus
    // there: a list of lines, drawn without `onBlockPress`, takes no focus of its own.
    if (event.key === 'Escape' && index === null && openMore.value !== null) return;
    if (event.key === 'Escape' && !event.repeat && !listed) {
        const day = (event.currentTarget as HTMLElement).closest<HTMLElement>(
            '[data-slot="availability-grid-day"]',
        );
        if (day) {
            event.preventDefault();
            day.focus();
        }
    }
}

/** The arrows walk a day's list, wrapping. */
function onListKey(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    movePanelFocus(event.currentTarget as HTMLElement, event.key === 'ArrowDown' ? 1 : -1);
}

/** A day focused by the pointer takes the tab stop with it. */
function onDayFocus(row: number, column: number): void {
    if (cellFocus.value.row !== row || cellFocus.value.column !== column) {
        cellFocus.value = { row, column };
    }
}

// --- the status line -----------------------------------------------------------------------------

const status = ref('');
function say(words: string): void {
    status.value = status.value === words ? `${words}\u200B` : words;
}
let resting: ReturnType<typeof setTimeout> | undefined;
const rested = computed(() =>
    draft.value && rangeText.value && dragged.value === null && !dayScale.value
        ? formatLabel(labels.value.availabilityGridStatus, {
              ...rangeText.value,
              summary: conflictWords.value
                  ? `${summaryWords.value}. ${conflictWords.value}`
                  : summaryWords.value,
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
        ref="root"
        data-slot="availability-grid"
        :data-layout="compact ? 'compact' : stacked ? 'stacked' : 'full'"
        :data-days="several ? 'several' : undefined"
        :class="AVAILABILITY_ROOT"
    >
        <div v-if="toolbar" data-slot="availability-grid-toolbar" :class="AVAILABILITY_TOOLBAR">
            <Button type="button" variant="outline" size="sm" @click="goTo(today)">
                {{ labels.calendarViewTodayLabel }}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="previousLabel"
                @click="goTo(stepped(-1))"
            >
                <ChevronLeftIcon class="rtl:-scale-x-100" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="nextLabel"
                @click="goTo(stepped(1))"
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
            v-if="!dayScale && ((draft && rangeText) || suggestion)"
            data-slot="availability-grid-summary"
            :class="AVAILABILITY_SUMMARY"
        >
            <span v-if="draft && rangeText"
                ><span :class="AVAILABILITY_SUMMARY_RANGE"
                    >{{ rangeText.start }}–{{ rangeText.end }}</span
                >
                · {{ summaryWords
                }}<template v-if="conflictWords">
                    ·
                    <span
                        data-slot="availability-grid-conflict"
                        :class="AVAILABILITY_SUMMARY_CONFLICT"
                        >{{ conflictWords }}</span
                    ></template
                ></span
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

        <div :class="cn(AVAILABILITY_BOX, stacked && AVAILABILITY_BOX_STACKED)">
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
                        >{{ mark.label
                        }}<template v-if="mark.zone"><br />{{ mark.zone }}</template></span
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
                            v-for="(row, rowIndex) in rows"
                            :key="row.id"
                            role="row"
                            data-slot="availability-grid-row"
                            :data-access="row.access ?? 'shown'"
                            :class="AVAILABILITY_COMPACT_ROW"
                        >
                            <div
                                role="rowheader"
                                data-slot="availability-grid-name"
                                :aria-labelledby="$slots.row ? nameId('c', rowIndex) : undefined"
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
                                <span v-if="$slots.row" :class="AVAILABILITY_NAME_LINES">
                                    <slot name="row" :row="row" />
                                    <span :id="nameId('c', rowIndex)" hidden>{{
                                        [spokenName(row), compactMarks(row)?.words]
                                            .filter(Boolean)
                                            .join(', ')
                                    }}</span>
                                </span>
                                <template v-else>
                                    <Tooltip only-when-truncated as="label">
                                        <template #trigger>
                                            <span :class="AVAILABILITY_COMPACT_NAME_TEXT">{{
                                                row.name
                                            }}</span>
                                        </template>
                                        <template #content>{{ row.name }}</template>
                                    </Tooltip>
                                </template>
                                <span
                                    v-if="compactMarks(row)"
                                    data-slot="availability-grid-compact-mark"
                                    :data-tone="compactMarks(row)!.tone"
                                    aria-hidden="true"
                                    :class="
                                        cn(
                                            AVAILABILITY_COMPACT_MARK,
                                            stateToneDotClasses[compactMarks(row)!.tone],
                                        )
                                    "
                                />
                                <span
                                    v-if="!$slots.row && row.secondary"
                                    :class="AVAILABILITY_COMPACT_SECONDARY"
                                    >{{ row.secondary }}</span
                                >
                                <span v-if="presenceWord(row)" class="sr-only"
                                    >, {{ presenceWord(row) }}</span
                                ><span v-if="!$slots.row && compactMarks(row)" class="sr-only"
                                    >, {{ compactMarks(row)!.words }}</span
                                >
                            </div>
                            <div role="cell" data-slot="availability-grid-timeline">
                                <div
                                    data-slot="availability-grid-bar"
                                    :class="
                                        cn(
                                            AVAILABILITY_BAR,
                                            blocksPressable && AVAILABILITY_BAR_OPEN,
                                        )
                                    "
                                    :style="{ '--brix-availability-hour': hourShare }"
                                    :aria-hidden="blocksPressable ? undefined : 'true'"
                                    @click="pressRow($event, row)"
                                    @pointerdown="onBarDown($event, row)"
                                    @pointerup="onBarUp"
                                    @pointercancel="onBarUp"
                                    @pointerleave="onBarUp"
                                >
                                    <span aria-hidden="true" :class="AVAILABILITY_BAR_CLIP">
                                        <span
                                            v-for="off in offHours(row)"
                                            :key="`off-${off.from}`"
                                            data-slot="availability-grid-off-hours"
                                            aria-hidden="true"
                                            :class="AVAILABILITY_OFF_HOURS"
                                            :style="box(off.from, off.to)"
                                        />
                                        <template v-if="(row.access ?? 'shown') === 'shown'">
                                            <span
                                                v-for="closure in drawnClosures(row)"
                                                :key="closure.key"
                                                data-slot="availability-grid-closure"
                                                aria-hidden="true"
                                                :class="AVAILABILITY_CLOSURE"
                                                :style="box(closure.from, closure.to)"
                                            />
                                        </template>
                                    </span>
                                    <template v-if="(row.access ?? 'shown') === 'shown'">
                                        <template v-if="blocksPressable">
                                            <Tooltip
                                                v-for="block in drawnBlocks(row)"
                                                :key="block.id"
                                                as="label"
                                            >
                                                <template #trigger>
                                                    <button
                                                        type="button"
                                                        data-slot="availability-grid-block"
                                                        :data-block="block.id"
                                                        :data-kind="block.kind"
                                                        :data-pressed="
                                                            pressedBlock === block.id
                                                                ? ''
                                                                : undefined
                                                        "
                                                        :aria-labelledby="
                                                            blockNameId(rowIndex, block)
                                                        "
                                                        :aria-disabled="
                                                            disabled ? 'true' : undefined
                                                        "
                                                        :tabindex="block.id === blockStop ? 0 : -1"
                                                        :class="
                                                            cn(
                                                                AVAILABILITY_BAR_BLOCK,
                                                                block.mark,
                                                                AVAILABILITY_BLOCK_BUTTON,
                                                                !disabled &&
                                                                    AVAILABILITY_BLOCK_PRESSABLE,
                                                                pressedBlock === block.id &&
                                                                    AVAILABILITY_BAR_PRESSED,
                                                            )
                                                        "
                                                        :style="{
                                                            ...block.style,
                                                            ...box(block.from, block.to),
                                                        }"
                                                        @click="onBlockClick(row, block)"
                                                        @keydown="onBlockKey($event, row, block)"
                                                        @focus="blockFocus = block.id"
                                                    >
                                                        <span
                                                            :id="blockNameId(rowIndex, block)"
                                                            hidden
                                                            >{{ blockPrefix(row) }}</span
                                                        >
                                                    </button>
                                                </template>
                                                <template #content>{{ block.tip }}</template>
                                            </Tooltip>
                                        </template>
                                        <template v-else>
                                            <span
                                                v-for="block in drawnBlocks(row)"
                                                :key="block.key"
                                                data-slot="availability-grid-block"
                                                :data-kind="block.kind"
                                                :class="cn(AVAILABILITY_BAR_BLOCK, block.mark)"
                                                :style="{
                                                    ...block.style,
                                                    ...box(block.from, block.to),
                                                }"
                                            />
                                        </template>
                                    </template>
                                    <span
                                        v-else-if="row.access === 'no-permission'"
                                        aria-hidden="true"
                                        :class="AVAILABILITY_BAR_WORDS"
                                        ><LockIcon :class="AVAILABILITY_LOCK" />{{
                                            labels.availabilityGridNoPermission
                                        }}</span
                                    >
                                    <Skeleton
                                        v-else-if="row.access === 'loading'"
                                        aria-hidden="true"
                                        shape="block"
                                        class="h-full w-2/5 rounded-[3px]"
                                    />
                                    <span
                                        v-if="suggestionBox"
                                        aria-hidden="true"
                                        :class="AVAILABILITY_SUGGESTED"
                                        :style="box(suggestionBox.start, suggestionBox.end)"
                                    />
                                    <template v-if="range">
                                        <span
                                            aria-hidden="true"
                                            :class="AVAILABILITY_EDGE"
                                            :style="{ insetInlineStart: percent(range.start) }"
                                        />
                                        <span
                                            aria-hidden="true"
                                            :class="AVAILABILITY_EDGE"
                                            :style="{ insetInlineStart: percent(range.end) }"
                                        />
                                    </template>
                                    <span
                                        v-if="nowAt !== null"
                                        aria-hidden="true"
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
                :class="cn(AVAILABILITY_SCROLL, stacked && AVAILABILITY_SCROLL_STACKED)"
            >
                <div :class="AVAILABILITY_CONTENT">
                    <div
                        ref="dayGrid"
                        :role="dayScale ? 'grid' : 'table'"
                        :aria-labelledby="captionId"
                        data-slot="availability-grid-table"
                        :style="dayGridStyle"
                        @keydown="dayScale ? onDayKey($event) : undefined"
                    >
                        <div role="rowgroup">
                            <div role="row" :class="AVAILABILITY_HEAD">
                                <div
                                    role="columnheader"
                                    :class="stacked ? AVAILABILITY_STATUS : AVAILABILITY_HEAD_NAME"
                                >
                                    {{ labels.availabilityGridPeople }}
                                </div>
                                <template v-if="dayScale">
                                    <div
                                        v-for="day in columns"
                                        :key="day"
                                        role="columnheader"
                                        data-slot="availability-grid-day-head"
                                        :data-today="day === markedDay ? '' : undefined"
                                        :data-weekend="isWeekend(day) ? '' : undefined"
                                        :aria-current="day === markedDay ? 'date' : undefined"
                                        :class="
                                            cn(
                                                AVAILABILITY_DAY_HEAD,
                                                isWeekend(day) && AVAILABILITY_DAY_HEAD_WEEKEND,
                                                day === markedDay && AVAILABILITY_DAY_HEAD_TODAY,
                                            )
                                        "
                                    >
                                        <span
                                            aria-hidden="true"
                                            :class="
                                                cn(
                                                    AVAILABILITY_DAY_HEAD_WEEKDAY,
                                                    day === markedDay &&
                                                        AVAILABILITY_DAY_HEAD_INK_TODAY,
                                                )
                                            "
                                            >{{ text.weekday(day) }}</span
                                        >
                                        <span
                                            aria-hidden="true"
                                            :class="
                                                cn(
                                                    AVAILABILITY_DAY_HEAD_NUMBER,
                                                    day === markedDay &&
                                                        AVAILABILITY_DAY_HEAD_INK_TODAY,
                                                )
                                            "
                                            >{{ text.dayNumber(day) }}</span
                                        >
                                        <span class="sr-only">{{ text.dayName(day) }}</span>
                                    </div>
                                </template>
                                <div v-else role="columnheader" :class="AVAILABILITY_CELL">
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
                                            :class="AVAILABILITY_DAY_SPAN"
                                            :style="box(mark.at, mark.end)"
                                            ><span
                                                :class="
                                                    cn(
                                                        AVAILABILITY_DAY_LABEL,
                                                        stacked && AVAILABILITY_DAY_LABEL_STACKED,
                                                    )
                                                "
                                                >{{ mark.label }}</span
                                            ></span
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
                                            >{{ mark.label
                                            }}<template v-if="mark.zone"
                                                ><br />{{ mark.zone }}</template
                                            ></span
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
                                            :data-conflict="conflicts.length > 0 ? '' : undefined"
                                            :class="
                                                cn(
                                                    AVAILABILITY_BAND,
                                                    editable && AVAILABILITY_BAND_ACTIVE,
                                                    conflicts.length > 0 && AVAILABILITY_CONFLICT,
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
                                v-for="(row, rowIndex) in rows"
                                :key="row.id"
                                role="row"
                                data-slot="availability-grid-row"
                                :data-access="row.access ?? 'shown'"
                                :class="
                                    cn(
                                        AVAILABILITY_ROW,
                                        dayScale && AVAILABILITY_DAY_ROW,
                                        stacked && AVAILABILITY_ROW_STACKED,
                                    )
                                "
                                :style="rowStyle(row)"
                            >
                                <div
                                    role="rowheader"
                                    data-slot="availability-grid-name"
                                    :aria-labelledby="
                                        $slots.row ? nameId('f', rowIndex) : undefined
                                    "
                                    :class="stacked ? AVAILABILITY_NAME_STACKED : AVAILABILITY_NAME"
                                >
                                    <RecordAvatar
                                        v-if="row.kind === 'resource'"
                                        :initials="row.initials ?? row.name.slice(0, 2)"
                                        :src="row.src"
                                        aria-hidden="true"
                                        :class="
                                            cn(
                                                AVAILABILITY_RESOURCE_FACE,
                                                stacked && 'size-[22px] text-[9px]',
                                            )
                                        "
                                    />
                                    <Avatar
                                        v-else
                                        :name="row.name"
                                        :src="row.src"
                                        :initials="row.initials"
                                        :presence="facePresence(row)"
                                        :size="stacked ? 'xs' : 'sm'"
                                        decorative
                                    />
                                    <span v-if="$slots.row" :class="AVAILABILITY_NAME_LINES">
                                        <slot name="row" :row="row" />
                                        <span :id="nameId('f', rowIndex)" hidden>{{
                                            spokenName(row)
                                        }}</span>
                                    </span>
                                    <span
                                        v-else
                                        :class="
                                            stacked
                                                ? AVAILABILITY_NAME_LINES_STACKED
                                                : AVAILABILITY_NAME_LINES
                                        "
                                    >
                                        <Tooltip v-if="stacked" only-when-truncated as="label">
                                            <template #trigger>
                                                <span :class="AVAILABILITY_COMPACT_NAME_TEXT">{{
                                                    row.name
                                                }}</span>
                                            </template>
                                            <template #content>{{ row.name }}</template>
                                        </Tooltip>
                                        <span v-else :class="AVAILABILITY_NAME_TEXT">{{
                                            row.name
                                        }}</span>
                                        <span
                                            v-if="row.secondary"
                                            :class="
                                                stacked
                                                    ? AVAILABILITY_COMPACT_SECONDARY
                                                    : AVAILABILITY_NAME_SECONDARY
                                            "
                                            ><span class="sr-only">, </span
                                            >{{ row.secondary }}</span
                                        >
                                    </span>
                                    <span v-if="presenceWord(row)" class="sr-only"
                                        >, {{ presenceWord(row) }}</span
                                    >
                                </div>
                                <template v-if="dayScale">
                                    <div
                                        v-for="(cell, column) in dayCells(row)"
                                        :key="cell.day"
                                        role="gridcell"
                                        data-slot="availability-grid-day"
                                        :data-row="rowIndex"
                                        :data-column="column"
                                        :data-state="cell.state"
                                        :aria-disabled="
                                            listensForSlots &&
                                            row.pressable !== false &&
                                            cell.start === null
                                                ? 'true'
                                                : undefined
                                        "
                                        :tabindex="
                                            rowIndex === focusRow && column === focusColumn ? 0 : -1
                                        "
                                        :class="
                                            cn(
                                                AVAILABILITY_DAY_CELL,
                                                stacked && AVAILABILITY_CELL_STACKED,
                                                cell.state !== 'hidden' &&
                                                    isWeekend(cell.day) &&
                                                    AVAILABILITY_DAY_CELL_WEEKEND,
                                                cell.state !== 'hidden' &&
                                                    cell.day === markedDay &&
                                                    AVAILABILITY_DAY_CELL_TODAY,
                                                cell.state === 'off' && AVAILABILITY_DAY_CELL_OFF,
                                                cell.state === 'hidden' &&
                                                    AVAILABILITY_DAY_CELL_HIDDEN,
                                                cell.start !== null &&
                                                    !disabled &&
                                                    listensForSlots &&
                                                    AVAILABILITY_DAY_CELL_PRESSABLE,
                                                drawsEntries && AVAILABILITY_DAY_CELL_ENTRIES,
                                            )
                                        "
                                        @click="pressDay(row, cell, $event)"
                                        @focusin="onDayFocus(rowIndex, column)"
                                    >
                                        <span
                                            v-if="cell.state === 'closed'"
                                            aria-hidden="true"
                                            :class="AVAILABILITY_DAY_CLOSED"
                                        />
                                        <template
                                            v-if="
                                                cell.blocks &&
                                                (cell.state !== 'closed' ||
                                                    cell.blocks.all.length > 0)
                                            "
                                        >
                                            <span
                                                v-if="
                                                    cell.state !== 'closed' && cell.closedShare > 0
                                                "
                                                data-slot="availability-grid-day-closed"
                                                aria-hidden="true"
                                                :class="AVAILABILITY_DAY_CLOSED_PART"
                                                :style="{
                                                    bottom: '0.5rem',
                                                    height: `calc((100% - 1rem) * ${cell.closedShare})`,
                                                }"
                                            />
                                            <template v-if="entriesPressable">
                                                <Tooltip
                                                    v-for="entry in cell.entries"
                                                    :key="entry.index"
                                                    as="label"
                                                >
                                                    <template #trigger>
                                                        <button
                                                            type="button"
                                                            data-slot="availability-grid-day-entry"
                                                            :data-kind="entry.kind"
                                                            :aria-labelledby="`${uid}-entry-${rowIndex}-${column}-${entry.index}`"
                                                            :aria-disabled="
                                                                disabled ? 'true' : undefined
                                                            "
                                                            :tabindex="
                                                                rowIndex === focusRow &&
                                                                column === focusColumn
                                                                    ? 0
                                                                    : -1
                                                            "
                                                            :class="
                                                                cn(
                                                                    AVAILABILITY_DAY_ENTRY,
                                                                    entry.look,
                                                                    entry.label !== null &&
                                                                        AVAILABILITY_DAY_ENTRY_LABELLED,
                                                                    AVAILABILITY_BLOCK_BUTTON,
                                                                    !disabled &&
                                                                        AVAILABILITY_BLOCK_PRESSABLE,
                                                                )
                                                            "
                                                            :style="{
                                                                ...entry.style,
                                                                top: entry.top,
                                                            }"
                                                            @click="pressBlock(row, entry.index)"
                                                            @keydown="
                                                                onEntryKey($event, row, entry.index)
                                                            "
                                                        >
                                                            <span
                                                                :id="`${uid}-entry-${rowIndex}-${column}-${entry.index}`"
                                                                hidden
                                                                >{{ entry.prefix }}</span><span
                                                                v-if="entry.label !== null"
                                                                aria-hidden="true"
                                                                :class="
                                                                    AVAILABILITY_DAY_ENTRY_LABEL
                                                                "
                                                                >{{ entry.label }}</span
                                                            >
                                                        </button>
                                                    </template>
                                                    <template #content>{{ entry.words }}</template>
                                                </Tooltip>
                                            </template>
                                            <template v-else>
                                                <span
                                                    v-for="entry in cell.entries"
                                                    :key="entry.index"
                                                    data-slot="availability-grid-day-line"
                                                    :data-kind="entry.kind"
                                                    aria-hidden="true"
                                                    :class="
                                                        cn(
                                                            AVAILABILITY_DAY_ENTRY,
                                                            entry.look,
                                                            entry.label !== null &&
                                                                AVAILABILITY_DAY_ENTRY_LABELLED,
                                                        )
                                                    "
                                                    :style="{ ...entry.style, top: entry.top }"
                                                    ><span
                                                        v-if="entry.label !== null"
                                                        :class="AVAILABILITY_DAY_ENTRY_LABEL"
                                                        >{{ entry.label }}</span
                                                    ></span
                                                >
                                            </template>
                                            <PopoverPanel
                                                v-if="cell.blocks.more > 0"
                                                :class="AVAILABILITY_MORE_PANEL"
                                                :open="openMore === `${row.id}|${cell.day}`"
                                                @update:open="
                                                    (open: boolean) =>
                                                        (openMore = open
                                                            ? `${row.id}|${cell.day}`
                                                            : null)
                                                "
                                            >
                                                <template #trigger>
                                                    <button
                                                        type="button"
                                                        data-slot="availability-grid-day-more"
                                                        :aria-label="
                                                            formatLabel(
                                                                labels.availabilityGridMoreName,
                                                                {
                                                                    count: text.number(
                                                                        cell.blocks.more,
                                                                    ),
                                                                    day: text.dayName(cell.day),
                                                                },
                                                            )
                                                        "
                                                        :tabindex="
                                                            rowIndex === focusRow &&
                                                            column === focusColumn
                                                                ? 0
                                                                : -1
                                                        "
                                                        :class="AVAILABILITY_DAY_MORE"
                                                        :style="{
                                                            top: rem(4 + 16 * (dayCap - 1)),
                                                        }"
                                                        @keydown="onEntryKey($event, row, null)"
                                                    >
                                                        {{
                                                            formatLabel(
                                                                labels.availabilityGridMore,
                                                                {
                                                                    count: text.number(
                                                                        cell.blocks.more,
                                                                    ),
                                                                },
                                                            )
                                                        }}
                                                    </button>
                                                </template>
                                                <template #panel>
                                                    <p :class="AVAILABILITY_MORE_HEADING">
                                                        {{
                                                            formatLabel(
                                                                labels.availabilityGridDayList,
                                                                {
                                                                    name: row.name,
                                                                    day: text.dayName(cell.day),
                                                                },
                                                            )
                                                        }}
                                                    </p>
                                                    <template v-if="cell.marks">
                                                        <p
                                                            v-for="(mark, at) in cell.marks.labels"
                                                            :key="at"
                                                            data-slot="availability-grid-day-mark-line"
                                                            :class="AVAILABILITY_MORE_MARK"
                                                        >
                                                            <span
                                                                aria-hidden="true"
                                                                :class="
                                                                    cn(
                                                                        AVAILABILITY_MARK_DOT,
                                                                        stateToneDotClasses[
                                                                            mark.tone
                                                                        ],
                                                                    )
                                                                "
                                                            />{{ mark.label }}
                                                        </p>
                                                    </template>
                                                    <ul
                                                        :class="AVAILABILITY_MORE_LIST"
                                                        @keydown="onListKey"
                                                    >
                                                        <li
                                                            v-for="entry in cell.listed"
                                                            :key="entry.index"
                                                        >
                                                            <Tooltip as="label" only-when-truncated>
                                                                <template #trigger>
                                                                    <button
                                                                        v-if="entriesPressable"
                                                                        type="button"
                                                                        data-slot="availability-grid-day-row"
                                                                        :data-kind="entry.kind"
                                                                        :aria-label="`${blockPrefix(row)} ${entry.words}`"
                                                                        :aria-disabled="
                                                                            disabled
                                                                                ? 'true'
                                                                                : undefined
                                                                        "
                                                                        :class="
                                                                            cn(
                                                                                AVAILABILITY_MORE_ROW,
                                                                                AVAILABILITY_MORE_ROW_PRESSABLE,
                                                                            )
                                                                        "
                                                                        @click="
                                                                            pressListed(
                                                                                row,
                                                                                entry.index,
                                                                            )
                                                                        "
                                                                        @keydown="
                                                                            onEntryKey(
                                                                                $event,
                                                                                row,
                                                                                entry.index,
                                                                                true,
                                                                            )
                                                                        "
                                                                    >
                                                                        <span
                                                                            aria-hidden="true"
                                                                            :class="
                                                                                cn(
                                                                                    AVAILABILITY_MORE_DOT,
                                                                                    entry.dot,
                                                                                )
                                                                            "
                                                                            :style="entry.style"
                                                                        /><span
                                                                            :class="
                                                                                AVAILABILITY_MORE_TIME
                                                                            "
                                                                            >{{ entry.time }}</span
                                                                        >{{ entry.title }}
                                                                    </button>
                                                                    <span
                                                                        v-else
                                                                        data-slot="availability-grid-day-row"
                                                                        :data-kind="entry.kind"
                                                                        :class="
                                                                            AVAILABILITY_MORE_ROW
                                                                        "
                                                                        ><span
                                                                            aria-hidden="true"
                                                                            :class="
                                                                                cn(
                                                                                    AVAILABILITY_MORE_DOT,
                                                                                    entry.dot,
                                                                                )
                                                                            "
                                                                            :style="entry.style"
                                                                        /><span
                                                                            :class="
                                                                                AVAILABILITY_MORE_TIME
                                                                            "
                                                                            >{{ entry.time }}</span
                                                                        >{{ entry.title }}</span
                                                                    >
                                                                </template>
                                                                <template #content
                                                                    >{{ blockPrefix(row) }}
                                                                    {{ entry.words }}</template
                                                                >
                                                            </Tooltip>
                                                        </li>
                                                    </ul>
                                                </template>
                                            </PopoverPanel>
                                        </template>
                                        <template v-else-if="cell.state !== 'closed'">
                                            <span
                                                v-if="cell.busyShare > 0"
                                                data-slot="availability-grid-day-fill"
                                                aria-hidden="true"
                                                :class="AVAILABILITY_DAY_FILL"
                                                :style="{
                                                    height: `calc((100% - 1rem) * ${cell.busyShare})`,
                                                }"
                                            />
                                            <span
                                                v-if="cell.closedShare > 0"
                                                data-slot="availability-grid-day-closed"
                                                aria-hidden="true"
                                                :class="AVAILABILITY_DAY_CLOSED_PART"
                                                :style="{
                                                    bottom: `calc(0.5rem + (100% - 1rem) * ${cell.busyShare})`,
                                                    height: `calc((100% - 1rem) * ${cell.closedShare})`,
                                                }"
                                            />
                                        </template>
                                        <Tooltip v-if="cell.marks">
                                            <template #trigger>
                                                <span
                                                    data-slot="availability-grid-day-mark"
                                                    :data-tone="cell.marks.tone"
                                                    aria-hidden="true"
                                                    :class="
                                                        cn(
                                                            AVAILABILITY_DAY_MARK,
                                                            stateToneDotClasses[cell.marks.tone],
                                                        )
                                                    "
                                                />
                                            </template>
                                            <template #content>{{ cell.marks.words }}</template>
                                        </Tooltip>
                                        <template v-if="column === 0">
                                            <span
                                                v-if="row.access === 'no-permission'"
                                                aria-hidden="true"
                                                :class="AVAILABILITY_NO_PERMISSION"
                                                :style="{
                                                    width: rem(columns.length * dayWidthPx),
                                                }"
                                                ><LockIcon :class="AVAILABILITY_LOCK" />{{
                                                    labels.availabilityGridNoPermission
                                                }}</span
                                            >
                                            <span
                                                v-else-if="row.access === 'loading'"
                                                aria-hidden="true"
                                                :class="AVAILABILITY_LOADING"
                                                :style="{
                                                    width: rem(columns.length * dayWidthPx),
                                                }"
                                            >
                                                <Skeleton
                                                    shape="block"
                                                    class="h-3.5 w-1/4 rounded-[3px]"
                                                />
                                            </span>
                                            <span
                                                v-else-if="row.access === 'error'"
                                                :class="cn(AVAILABILITY_ERROR, 'ps-2')"
                                                :style="{
                                                    width: rem(columns.length * dayWidthPx),
                                                }"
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
                                        </template>
                                        <span :class="AVAILABILITY_STATUS">{{
                                            cell.state === 'hidden' && column === 0
                                                ? `${cell.words}: ${cellWords(row)}`
                                                : cell.words
                                        }}</span>
                                    </div>
                                </template>
                                <div
                                    v-else
                                    role="cell"
                                    :class="
                                        cn(AVAILABILITY_CELL, stacked && AVAILABILITY_CELL_STACKED)
                                    "
                                >
                                    <div
                                        data-slot="availability-grid-timeline"
                                        :class="AVAILABILITY_TIMELINE"
                                        :style="{
                                            width: `${timelineWidth}px`,
                                            '--brix-availability-hour': hourShare,
                                        }"
                                        @click="pressRow($event, row)"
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
                                                v-for="closure in drawnClosures(row)"
                                                :key="closure.key"
                                            >
                                                <template #trigger>
                                                    <span
                                                        data-slot="availability-grid-closure"
                                                        aria-hidden="true"
                                                        :class="AVAILABILITY_CLOSURE"
                                                        :style="box(closure.from, closure.to)"
                                                    />
                                                </template>
                                                <template #content>{{ closure.tip }}</template>
                                            </Tooltip>
                                            <Tooltip
                                                v-for="block in drawnBlocks(row)"
                                                :key="block.id"
                                                :as="blocksPressable ? 'label' : 'description'"
                                            >
                                                <template #trigger>
                                                    <component
                                                        :is="blocksPressable ? 'button' : 'span'"
                                                        :type="
                                                            blocksPressable ? 'button' : undefined
                                                        "
                                                        data-slot="availability-grid-block"
                                                        :data-block="
                                                            blocksPressable ? block.id : undefined
                                                        "
                                                        :data-kind="block.kind"
                                                        :data-conflict="
                                                            block.conflict ? '' : undefined
                                                        "
                                                        :aria-hidden="
                                                            blocksPressable ? undefined : 'true'
                                                        "
                                                        :aria-labelledby="
                                                            blocksPressable
                                                                ? blockNameId(rowIndex, block)
                                                                : undefined
                                                        "
                                                        :aria-disabled="
                                                            blocksPressable && disabled
                                                                ? 'true'
                                                                : undefined
                                                        "
                                                        :tabindex="
                                                            blocksPressable
                                                                ? block.id === blockStop
                                                                    ? 0
                                                                    : -1
                                                                : undefined
                                                        "
                                                        :class="
                                                            cn(
                                                                AVAILABILITY_BLOCK,
                                                                block.look,
                                                                block.conflict &&
                                                                    AVAILABILITY_CONFLICT,
                                                                blocksPressable &&
                                                                    AVAILABILITY_BLOCK_BUTTON,
                                                                blocksPressable &&
                                                                    !disabled &&
                                                                    AVAILABILITY_BLOCK_PRESSABLE,
                                                            )
                                                        "
                                                        :style="{
                                                            ...block.style,
                                                            ...box(block.from, block.to),
                                                        }"
                                                        @click="
                                                            blocksPressable &&
                                                            onBlockClick(row, block)
                                                        "
                                                        @keydown="
                                                            blocksPressable &&
                                                            onBlockKey($event, row, block)
                                                        "
                                                        @focus="
                                                            blocksPressable &&
                                                            (blockFocus = block.id)
                                                        "
                                                        ><span
                                                            v-if="blocksPressable"
                                                            :id="blockNameId(rowIndex, block)"
                                                            hidden
                                                            >{{ blockPrefix(row) }}</span
                                                        ><ClockIcon
                                                            v-if="block.kind === 'out-of-office'"
                                                            :class="AVAILABILITY_BLOCK_GLYPH"
                                                        /><span
                                                            v-if="
                                                                availabilityTitleFits(
                                                                    (block.to - block.from) *
                                                                        (timelineWidth /
                                                                            axis.total),
                                                                    block.kind === 'out-of-office',
                                                                )
                                                            "
                                                            :class="
                                                                block.detail
                                                                    ? AVAILABILITY_BLOCK_LINES
                                                                    : AVAILABILITY_BLOCK_TITLE
                                                            "
                                                            ><template v-if="block.detail"
                                                                ><span
                                                                    :class="
                                                                        AVAILABILITY_BLOCK_TITLE
                                                                    "
                                                                    >{{ block.title }}</span
                                                                ><span
                                                                    data-slot="availability-grid-block-detail"
                                                                    :class="
                                                                        AVAILABILITY_BLOCK_DETAIL
                                                                    "
                                                                    >{{ block.detail }}</span
                                                                ></template
                                                            ><template v-else>{{
                                                                block.title
                                                            }}</template></span
                                                        ></component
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
                        v-if="rows.length > 0 && !dayScale"
                        aria-hidden="true"
                        :class="cn(AVAILABILITY_LAYER, stacked && AVAILABILITY_LAYER_STACKED)"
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
                        v-if="range && rows.length > 0 && !dayScale"
                        role="group"
                        :aria-label="labels.availabilityGridDraft"
                        data-slot="availability-grid-draft"
                        :class="
                            cn(
                                AVAILABILITY_DRAFT,
                                stacked && AVAILABILITY_LAYER_STACKED,
                                disabled && AVAILABILITY_DRAFT_DISABLED,
                            )
                        "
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
