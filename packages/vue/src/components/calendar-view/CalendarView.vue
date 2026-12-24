<script setup lang="ts">
import {
    CALENDAR_VIEW_LABELS,
    addDays,
    calendarCellGround,
    calendarDate,
    calendarDayPieces,
    calendarEventName,
    calendarEventTime,
    calendarGridKey,
    calendarLocale,
    calendarMonth,
    calendarMoved,
    calendarResized,
    calendarSnap,
    calendarSpanDays,
    calendarPieceState,
    calendarPieceTime,
    calendarRange,
    calendarShownDays,
    calendarStep,
    calendarText,
    calendarWeek,
    carryEscapeGuard,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    isTimeZone,
    isoWeek,
    zonedDay,
    zonedMinutes,
    type BreakpointName,
    type CalendarDayPiece,
    type DragState,
    type WeekStart,
} from '@noix-dev/brix-core';
import {
    computed,
    getCurrentInstance,
    h,
    nextTick,
    onBeforeUnmount,
    onBeforeUpdate,
    onMounted,
    onUpdated,
    ref,
    shallowRef,
    toRaw,
    useId,
    useSlots,
    useTemplateRef,
    watch,
    type FunctionalComponent,
    type VNodeChild,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePointerDrag } from '../../lib/pointerDrag';
import { usePageLanguage } from '../../lib/pageLanguage';
import { cn } from '../../lib/cn';
import { useAnchorDoor } from '../../lib/routerLink';
import { useBreakpoint } from '../../lib/useBreakpoint';
import type { ElementPassThrough } from '../../lib/passThrough';
import { Badge } from '../badge';
import { Button } from '../button';
import { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
import { useDateDefaults } from '../date-picker/dateDefaults';
import { EmptyState } from '../empty-state';
import { ChevronLeftIcon, ChevronRightIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import { SegmentedChoice } from '../segmented-choice';
import CalendarDayList from './CalendarDayList.vue';
import CalendarEventButton from './CalendarEventButton.vue';
import CalendarHint from './CalendarHint.vue';
import CalendarMark from './CalendarMark.vue';
import CalendarStrip from './CalendarStrip.vue';
import type {
    CalendarDayKind,
    CalendarDayListRow,
    CalendarDayScope,
    CalendarEvent,
    CalendarEventChange,
    CalendarRangeSelect,
    CalendarEventScope,
    CalendarLayout,
    CalendarRange,
    CalendarStripDay,
    CalendarViewName,
} from './calendarEvent';
import {
    CALENDAR_AGENDA,
    CALENDAR_AGENDA_DETAIL,
    CALENDAR_AGENDA_DOT,
    CALENDAR_AGENDA_LIST,
    CALENDAR_AGENDA_ROW,
    CALENDAR_AGENDA_TIME,
    CALENDAR_ALL_DAY,
    CALENDAR_BLOCK,
    CALENDAR_BLOCK_TIME,
    CALENDAR_BOX,
    CALENDAR_CANCELLED,
    CALENDAR_COLUMN,
    CALENDAR_COLUMNS,
    CALENDAR_COLUMNS_WEEKS,
    CALENDAR_COLUMN_DAY,
    CALENDAR_COLUMN_DAY_TWO,
    CALENDAR_COLUMN_HEAD,
    CALENDAR_COLUMN_HEADER,
    CALENDAR_COLUMN_NUMBER,
    CALENDAR_COPY,
    CALENDAR_COPY_BLOCK,
    agendaDayClass,
    CALENDAR_DAY,
    CALENDAR_DAY_FIRST,
    CALENDAR_DAY_HEAD,
    CALENDAR_DAY_HEADER,
    CALENDAR_DAY_NUMBER,
    CALENDAR_DAY_NUMBER_OUTSIDE,
    CALENDAR_DOT,
    CALENDAR_DOT_TENTATIVE,
    CALENDAR_EDGE,
    CALENDAR_HEAD,
    CALENDAR_HEADING_HEADER,
    CALENDAR_HEAD_CELL,
    CALENDAR_HEAD_FLOOR,
    CALENDAR_HOUR,
    CALENDAR_HOURS,
    CALENDAR_HOURS_BODY,
    CALENDAR_HOURS_HEAD,
    CALENDAR_HOUR_FIRST,
    CALENDAR_LABEL,
    CALENDAR_LIFTED,
    CALENDAR_MORE,
    CALENDAR_MORE_HEADING,
    CALENDAR_MORE_HEADER,
    CALENDAR_MORE_LIST,
    CALENDAR_MORE_PANEL,
    CALENDAR_NOW,
    CALENDAR_NOW_DOT,
    CALENDAR_ROOT,
    CALENDAR_ROW,
    CALENDAR_ROW_DETAIL,
    CALENDAR_ROW_TWO,
    CALENDAR_RUN_ON_LAYER,
    CALENDAR_RUN_ON_TITLE,
    CALENDAR_STATUS,
    CALENDAR_SWITCH,
    CALENDAR_TENTATIVE,
    CALENDAR_TIME,
    CALENDAR_TITLE,
    CALENDAR_TITLE_WEEK,
    CALENDAR_TODAY_RING,
    CALENDAR_TOOLBAR,
    CALENDAR_WEEK,
    CALENDAR_WEEK_GRID,
    CALENDAR_WEEK_NUMBER,
    CALENDAR_WEEK_SCROLL,
    CALENDAR_WEEK_SIX,
    CALENDAR_WALL,
    CALENDAR_WALL_DATE,
    CALENDAR_WALL_DAY,
    CALENDAR_WALL_DAYS,
    calendarWallStack,
    CALENDAR_WALL_DETAIL,
    CALENDAR_WALL_EMPTY,
    CALENDAR_WALL_ENDED,
    CALENDAR_WALL_HEAD,
    CALENDAR_WALL_HEADER,
    CALENDAR_WALL_HEADING,
    CALENDAR_WALL_HEADING_TODAY,
    CALENDAR_WALL_ITEM,
    CALENDAR_WALL_LIST,
    CALENDAR_WALL_NAME,
    CALENDAR_WALL_NOW_BADGE,
    CALENDAR_WALL_TENTATIVE,
    CALENDAR_WALL_TIME,
    CALENDAR_WALL_TITLE,
    CALENDAR_WALL_TITLE_ROW,
    CALENDAR_WALL_TODAY,
    CALENDAR_WALL_TODAY_BADGE,
    CALENDAR_WALL_WEEK,
    allDayRowHeight,
    allDayRowTracks,
    hoursHeadHeight,
    monthWeekTracks,
    ownsStyle,
    runOnBox,
    tentativeDotInk,
    toneInk,
    toneParts,
} from './calendarClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A read-only display of the caller's events: a month grid, a week of hours, or an agenda of the
 * week's days. The range is the caller's: `date` (any day in it) and `view` are models, Today,
 * Previous, Next and the view switch ask for a new one, and `range-change` reports the first and
 * last day on mount and whenever either changes. Creating or moving events is not offered.
 *
 * ONE zone decides every day: `timeZone`, else the date defaults' zone, else the runtime's own
 * (a zone `Intl` refuses is the runtime's own, said once in development). An event's instants are
 * read in it and today is the day `now` falls on in it. An end is exclusive, all-day or not, so an
 * event that ends at midnight stays on its day; a plain-day end is the last day, inclusive. Pass
 * all-day events as date-only strings ('YYYY-MM-DD'): given as UTC midnights, a one-day event
 * covers two days in every zone but UTC (the 8th and 9th in Los Angeles, the 9th and 10th in Berlin).
 * An event with no end lasts 30 minutes for layout and prints its start alone, and so does one
 * whose end is not after its start. A timed event shorter than 24 hours that crosses midnight is
 * one item on its first day in the month, two blocks in the week, split at midnight, and a part on
 * each of its days in the agenda, until 24:00 and from 00:00; one that began before the range
 * shows its part in range in all three. One of 24 hours or more is a bar. ONE language writes every heading, weekday, date, day number and time:
 * `locale`, else the date defaults', else the provided language (`createUiLanguage`), else the
 * document's `lang` once the calendar has mounted, else the runtime's default, in
 * the Gregorian calendar the grid is drawn in and in that language's digits. The week starts where
 * the date fields start it (`weekStart`, else the date defaults', else Monday; `'locale'` is the
 * language's week). Words come from the label contract. A `date` that is not a day ('YYYY-MM-DD',
 * or a date-time, read as its day) draws today, said once in development.
 *
 * `events` is read when a new array is given: an array changed in place, or an event in it changed
 * in place, is not drawn again, in any view, until a new array replaces it. `event-open` hands back
 * the caller's own event object, the one in `events`.
 *
 * Today and the now line follow the clock: without `now`, the clock is read again every minute
 * while the view is mounted, and with `now` there is no clock. Nothing is read before the view is
 * mounted on a server, and nothing is promised there.
 *
 * Month and week are one `grid` with a single tab stop, the active day: the day last focused (a
 * day, or one of its events), else today when it is in the range, else the month's first day (the
 * week's first day). The arrow keys move a day, Up and Down a week (in the month; in the week they
 * are left to the browser, which scrolls the hours), Home and End to the week's ends, Ctrl+Home and
 * Ctrl+End to the range's ends, PageUp and PageDown a range back or on (asking for `date`), and
 * Enter calls `day-open` when it has a listener. So does a press on a month cell's empty area (its
 * ground, its number or its day header; a press on an event opens the event and one on "+n more"
 * opens its panel), and with no listener a press does nothing but focus the day. An arrow with
 * Alt, Ctrl or Meta, and Home or End with Alt or Meta, Ctrl or not, is left to the
 * browser. In the work week Home and End go to its first and last shown day, and the day view
 * takes none of Home, End, Ctrl+Home and Ctrl+End, which stay the browser's. Left and right
 * follow the reading direction. Tab from
 * the active day walks its events, all-day first, then "+n more", then leaves; only the active
 * day's events are in the sequence. Escape on an event returns to its day. A month cell draws
 * three rows (every row with `showAllEvents`); a crowded day draws two and "+n more", which
 * opens the day's whole list in a panel and takes the focus back when it closes. A bar's title is drawn across its pieces in a week
 * row; each day's piece is a button of its own, named with the event's days, and a piece after
 * the event's first day is named as continued. A title is written as text, never as markup. In
 * the week an event before the first hour of `hours` sits at the top of the box and one after the
 * last at its foot, at least 14px high either way.
 *
 * The agenda is no grid: a heading per day that has events (one level below `titleAs`) and a list
 * of buttons, over the week of `date`, or over its month with `agendaRange="month"` (titled by the
 * month, Previous and Next a month back or on; the compact presentation keeps its week), with the `event-status` slot at the end of each row, or the empty state. A day lists
 * its part of every event that touches it: the first day of a timed event over several days
 * prints its start until 24:00, the last day from 00:00 until its end, and a day in the middle of
 * a longer event reads as all day; an end at the next midnight is written 24:00. A timed event
 * over several days is placed among the day's timed rows by the minute its part starts (00:00 on
 * a later day), not first with the all-day events, where the week's all-day lane draws it. The
 * slot is drawn INSIDE the row's button, whose name is the event's time, title and `status`: what the
 * slot draws is not read, so give the event a `status` for the words, and put nothing interactive
 * in it.
 *
 * The wall (`layout="wall"`) is for a screen read from across a room, which nobody touches: no
 * toolbar, no status line and nothing to press or focus, whatever listens. The range's title is
 * the `titleAs` heading (with the week's number under `weekNumbers`), and the view's days are
 * columns: the week's seven, the work week's `workDays`, the `days` view's count from `date`, the
 * day's one, and for a month or an agenda the week of `date`. Each day is a section named by its
 * heading (the weekday, the date, and "Today"), the `day-header` slot (kind `'heading'`) a line
 * of its own beneath it, then a list of every event in the agenda's order and parts of the day:
 * the time over the title (two lines at most), the `detail` on one line, the tone a 4px start
 * edge (dashed when tentative, the title struck when cancelled), and the state and `status` as
 * hidden words. Today's day takes a `--primary` bar and its heading the primary ink; an event of
 * today that has ended draws its title muted, and the one under way a "Now" badge. Every size is
 * an em of the inherited font size, so a class around the calendar scales the wall, and under
 * 9em of its own width a day (63em for seven) the days stack; a long word in a heading, a header or
 * a title breaks rather than run past its column. Without `date` the wall follows today, across midnight
 * and into the next week, and `range-change` says so with `layout: 'wall'`; `update:view` and
 * `update:date` are never emitted. `event-open`, `day-open`, `eventHref`, `editable` and
 * `selectable` are not used in it, said once in development. A server and the first frame mark
 * no day as today (nor the `day-header` scope's `today`) unless `now` is given.
 *
 * The compact presentation is for a phone: the toolbar without the view switch, titled by the
 * chosen day's month, then a strip of the chosen day's week over that day's list. `layout="auto"`
 * draws it below `compactBelow` (narrower than 640px by default), `"compact"` always and `"full"`
 * never. `date` is the chosen day; Previous and Next move it a week, onto the same weekday, and the
 * status line says the week. The strip is seven buttons in one tab stop: the arrows move in the
 * reading direction and stop at the week's ends, Home and End go to them, Enter or Space (or a
 * press) chooses the day, and PageUp and PageDown turn the week. A day shows a dot for each of its
 * first three events and its name counts them all. The list prints each event's part of the day as
 * the agenda does, in two-line rows with the `event-status` slot at the end; Escape on a row
 * returns to the chosen day. `update:view` and `day-open` are never emitted in it, and
 * `range-change` reports the strip's week with `layout: 'compact'`. With `layout="compact"` a
 * server renders it; with `auto` the server and the first client frame draw full and the view
 * turns compact on mount, so a phone hears `range-change` twice (a caller who knows the device
 * passes `layout="compact"` and hears it once). Crossing between the two keeps the reader's place:
 * focus inside the view goes to the same event if it is drawn, else to the chosen day.
 *
 * `event-content` takes the place of an event's title wherever it is drawn, inside the title's own
 * box: one line, cut with an ellipsis. The event's name is still built from the event (time, title,
 * `status`), so what the slot draws is not read: give `eventLabel` the words it adds, and put
 * nothing interactive in it (it is inside the event's button or link). Every event keeps the slot as
 * one function, so a change to one event draws no other again: an event's content is drawn again when
 * the event changes, when reactive state the slot reads changes, or when the slot's function is
 * replaced (a `v-if` between two templates, a render function's new closure). A plain value the
 * slot reads that is changed in place, without any of those, shows only where an event is drawn
 * again. A slot that renders nothing draws an empty title, not the event's title; the React
 * package's `eventContent` falls back to the title for `null` or `undefined`.
 *
 * `eventLines` 3 draws a month's timed row and an hour block on three lines: the title at weight
 * 500, "time · detail", and a third line that `event-content` fills (its scope then carries
 * `area: 'note'`, and the title is the event's own), each cut with an ellipsis and none after the
 * third. A row always takes three lanes, its third empty with no slot; the month's cells grow with
 * their rows as with `showAllEvents`, so no "+n more" is drawn. A block shows the lines its height
 * holds, the title first. The agenda, the compact day list, the bars and the week's all-day row are
 * drawn as on one line, and there the slot still takes the title's place. The third line of a block
 * keeps the block's tone ink.
 *
 * `eventHref` makes an event a link: an in-app path (one leading `/`) goes to the application's
 * link door, else its `RouterLink`, anything else is a plain anchor. A linked event emits no
 * `event-open`; Enter follows it, Space does not, and a modified or middle press is the browser's.
 * Its look, its place in the Tab order and Escape are the button's.
 *
 * `views` lists the views the switch offers, in the order Day, Days, Work week, Week, Month, Agenda
 * whatever order they are given in; one view hides the switch, and a `view` outside them is drawn
 * with no option chosen. The day and the work week draw the week's hours over one column and over
 * `workDays` (ISO weekdays, 1 Monday to 7 Sunday; Monday to Friday by default, invalid and repeated
 * ones dropped) in the week's order. In the day view the arrows and PageUp and PageDown move a day;
 * in the work week the arrows cross into the next or the previous range at its ends.
 *
 * The `days` view draws the hours of `days` days (1 to 14, a whole number; 3 when not given) from
 * `date` itself, whatever the week start: it is the week's grid with that many columns. Previous,
 * Next, PageUp and PageDown move it by its count; an arrow past either end moves it by its count
 * too, onto the day it points at, and Home and End go to its first and last day. A view of its own
 * rather than a count on the week, so that the week stays a week (its start, its number, its
 * words) and the switch can offer both. It reads no `from` and `to`: a span that starts on its
 * date covers a range of one to fourteen days, which is what a range would ask for.
 *
 * `editable` lets the reader move a timed block of the day, days, work-week and week views, one that lies
 * whole on its day and is neither cancelled nor `editable: false`. A pointer drags the block to
 * another time or day, and its end by the grip at its foot (a mouse or a pen after 4px, a finger
 * after a 250 ms press held still); the block left behind fades and a copy shows the proposed
 * range, snapped to `step`. On the keyboard, Space picks the focused block up and it is drawn
 * across its whole column; Up and Down move it a step, Left and Right a shown day in the reading
 * direction, Shift with Up or Down changes its end, Space or Enter drops it, Tab drops it and moves
 * on, and Escape puts it back, hidden from a dialog around the calendar. The focus leaving it puts
 * it back too, a held Space acts once, each step is said in the status line, and a hint bar under
 * the grid shows the keys. Enter on a block that is not carried still opens it. A drop somewhere
 * new reports the new start and end, as ISO strings with the zone's offset, once to
 * `event-change`; the caller moves the event. The carry follows the event's id, so a new `events`
 * array keeps it and the event leaving `events` ends it.
 *
 * `selectable` lets the reader mark a range of empty time in a day column of the same views: a
 * press on empty time that travels (4px for a mouse or a pen, a 250 ms hold for a finger) marks
 * from the step under the press to the step under the pointer, in that column only, and the
 * release reports it to `range-select` as ISO strings with the zone's offset and `by: 'drag'`. A press that
 * does not travel reports the one step under it, `by: 'click'`. The mark, the range in bold over
 * "New event", is hidden from assistive technology and stays until a new `events` array or the
 * next press. The keyboard creates through the caller's own button and `day-open`.
 *
 * `day-header` draws read-only content for a day: beside a month cell's number, under a week
 * column's weekday, and as a line of its own beneath the day's heading in the agenda, the "+n
 * more" panel and the compact day list, in the family's default look (10.5px or 11.5px semibold,
 * muted). It wraps, with no cap on its lines: a month week's head grows to the tallest header of
 * its seven days, moving every lane of the week down with it, and the week's column heads grow to
 * the tallest, measured after mount, after every render and on a resize, never under 52px, which a
 * server and the first frame draw. A caller who wants one line draws one (a `truncate` class on
 * its own content). Its box is hidden from assistive technology, and the day, the column or the
 * heading is described by it once it has drawn something, read after mount; put nothing focusable
 * in it.
 *
 * @slot day-header { day: string; view: CalendarViewName; kind: CalendarDayKind; today: boolean; outside: boolean } - Read-only content for a day: beside a month cell's number (`kind` `cell`), under a week column's weekday (`column`) and on a line of its own beneath a heading (`heading`), wrapping. The day is described by it once it has drawn something; nothing in it may take focus.
 * @slot event-status { event: CalendarEvent } - The end of an agenda row, inside its button: a status badge, say, read by its `status`.
 * @slot event-content { event: CalendarEvent; view: CalendarViewName; day: string; kind: CalendarEventKind; area?: 'note' } - In place of an event's title, in every view, in the compact day list (`kind` `day`) and in the "+n more" list, inside the title's box: one line, cut with an ellipsis. With `eventLines` 3 a month row and a block draw their own title and ask it for the third line instead, with `area: 'note'`. Not read: give `eventLabel` its words. Drawn again when its event, the reactive state it reads or the slot's function changes, not for a plain value changed in place. Rendering nothing draws an empty title.
 */
const props = withDefaults(
    defineProps<
        {
            /** The caller's events, in any order; equal starts keep the order given. Give a new array to change them, or one of them. */
            events: CalendarEvent[];
            /** The view, as `v-model:view`; the month when not given. */
            view?: CalendarViewName;
            /** The views the switch offers, drawn in the order Day, Days, Work week, Week, Month, Agenda; one view hides the switch. */
            views?: CalendarViewName[];
            /** How far the agenda reaches: the week of `date`, or with `'month'` its month, day by day, with Previous and Next a month back or on. */
            agendaRange?: 'week' | 'month';
            /** How many days the `days` view shows from `date`, whatever the week start: 1 to 14, a whole number; 3 when not given. */
            days?: number;
            /** The work week's days, ISO weekdays from 1 (Monday) to 7 (Sunday), in the week's order; Monday to Friday when not given or when none is valid. */
            workDays?: number[];
            /** Any day of the range ('YYYY-MM-DD'), as `v-model:date`; today when not given. */
            date?: string;
            /** The zone every day is decided in (an IANA name); the runtime's own when not given. */
            timeZone?: string;
            /** The language of headings, weekdays and times; see above for the order it is read in. */
            locale?: string;
            /** The first column of a week; the date defaults' (Monday) when not given, `'locale'` for the language's. */
            weekStart?: WeekStart;
            /** Draws ISO week numbers in the month and beside a week's title. */
            weekNumbers?: boolean;
            /** The week's first and last hour, 0 to 24. Events outside sit at the box's top or foot. */
            hours?: [number, number];
            /** The instant that is now, for tests and demos; the clock when not given. */
            now?: number | string;
            /** The level of the range title; day headings are one level below. */
            titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            /** Lists every event of a month day in its cell, with no '+n more'; the week row grows to its fullest day. */
            showAllEvents?: boolean;
            /** The lines of a month's timed row: `2` draws the time range and the `detail` under the title, in six lanes of a day (a bar and "+n more" take one); `3` adds a third line `event-content` fills, to rows and hour blocks, and the month's cells grow to every row. */
            eventLines?: 1 | 2 | 3;
            /** The name of an event's button or link. `name` is the one the calendar builds (time, title, `status`, its days, 'continued' on a later piece); return it with the words `event-content` adds, so the name holds what is seen (WCAG 2.5.3). An empty or non-string result keeps the built name. */
            eventLabel?: (scope: { event: CalendarEvent; day: string; name: string }) => string;
            /** How the view is drawn: `auto` turns compact below `compactBelow` and is full above it, `full` is always the month, the week or the agenda, `compact` is always the week strip over the chosen day's list, and `wall` is the view's days as read-only columns for a screen across a room. Under `auto` the server and the first client frame draw full, and the view turns compact on mount where the viewport asks. */
            layout?: CalendarLayout;
            /** Where `auto` turns compact: a breakpoint name, compact when the viewport is narrower than it, or a media query stating the wide side, compact when it does not match (`'(min-width: 500px)'` is compact under 500px). A name that is not a breakpoint throws. */
            compactBelow?: BreakpointName | string;
            /** Lets the reader move a timed block of the hours views and change its end, by pointer (and by keyboard); `event-change` says where. An event's own `editable: false`, and `state: 'cancelled'`, keep it still. */
            editable?: boolean;
            /** The minutes a move, a resize, a mark or a pressed slot snaps to: a divisor of 60 from 5 to 60, else 15. */
            step?: number;
            /** Lets the reader mark a range of empty time in the hours views by dragging, or press one step of it; `range-select` says which. */
            selectable?: boolean;
            /** Makes an event a link: an in-app path (one leading `/`) goes to the application's link door, else its `RouterLink`, anything else is a plain anchor. A linked event emits no `event-open`; Enter follows it, Space does not, and a modified or middle press is the browser's. Its look, its place in the Tab order and Escape are the button's. `''` and `undefined` are no link. */
            eventHref?: (event: CalendarEvent) => string | undefined;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        view: undefined,
        views: () => ['month', 'week', 'agenda'],
        agendaRange: 'week',
        days: 3,
        workDays: undefined,
        date: undefined,
        timeZone: undefined,
        locale: undefined,
        weekStart: undefined,
        weekNumbers: false,
        hours: () => [0, 24],
        now: undefined,
        titleAs: 'h2',
        showAllEvents: false,
        eventLines: 1,
        eventLabel: undefined,
        eventHref: undefined,
        editable: false,
        step: 15,
        selectable: false,
        layout: 'auto',
        compactBelow: 'sm',
    },
);

const emit = defineEmits<{
    /** The view the reader asked for. */
    'update:view': [view: CalendarViewName];
    /** The day the reader asked for, any day of the range to show. */
    'update:date': [date: string];
    /** The view's first and last day and the layout drawn, on mount and whenever any of them changes; the strip's week in the compact presentation. */
    'range-change': [range: CalendarRange];
    /** The reader pressed an event, or Enter or Space on it; the caller's own event object. */
    'event-open': [event: CalendarEvent];
    /** Enter on a day, or a press on a month cell's empty area; only offered when something listens. */
    'day-open': [day: string];
    /** An editable event was dropped somewhere new: the caller moves it by giving new `events`. */
    'event-change': [change: CalendarEventChange];
    /** A range of empty time was marked, or one step of it pressed; the mark stays until a new `events` array or the next press. */
    'range-select': [range: CalendarRangeSelect];
}>();

defineSlots<{
    'event-status'?: (scope: { event: CalendarEvent }) => unknown;
    'event-content'?: (scope: CalendarEventScope) => unknown;
    'day-header'?: (scope: CalendarDayScope) => unknown;
}>();

const slots = useSlots();
/**
 * `event-content`, handed to every event as one function for the calendar's life, so that a change
 * to one event does not draw the others again. A compiled template's slot keeps its function from
 * one render to the next; a slot whose function is replaced (a `v-if` between two templates, a
 * render function's closure) is a new function, and `slotTurn` moves then, so that every event that
 * drew the old one draws the new one.
 */
const slotTurn = shallowRef(0);
let lastSlot = slots['event-content'];
onBeforeUpdate(() => {
    if (slots['event-content'] === lastSlot) return;
    lastSlot = slots['event-content'];
    slotTurn.value += 1;
});
function drawContent(scope: CalendarEventScope): VNodeChild {
    void slotTurn.value;
    return slots['event-content']?.(scope) as VNodeChild;
}

/** Draws the caller's `event-content` for a scope, where the calendar writes a title itself. */
const Content: FunctionalComponent<{ scope: CalendarEventScope }> = (given) =>
    drawContent(given.scope);
Content.props = ['scope'];

// --- the day header -----------------------------------------------------------------------------

const rootId = useId();
/** The id of a day header's box: one per day and kind, so a cell and its panel's heading differ. */
function headId(day: string, kind: CalendarDayKind): string {
    return `${rootId}-head-${day}-${kind}`;
}
/** The day header's scope. */
function headScope(day: string, kind: CalendarDayKind, outside = false): CalendarDayScope {
    return { day, view: view.value, kind, today: day === today.value, outside };
}
/**
 * The ids of the header boxes that drew something: an element, or text. Read after mount and after
 * every render, never while rendering, so a server and a hydrating client draw the same markup; the
 * "+n more" panel is portalled, so the boxes are looked for in the whole document.
 */
const headsDrawn = shallowRef<ReadonlySet<string>>(new Set());
function drewSomething(box: Element): boolean {
    return [...box.childNodes].some(
        (node) =>
            node.nodeType === 1 || (node.nodeType === 3 && (node.textContent ?? '').trim() !== ''),
    );
}
function readHeads(): void {
    if (typeof document === 'undefined') return;
    const found = new Set<string>();
    if (slots['day-header']) {
        for (const box of document.querySelectorAll('[data-slot="calendar-view-day-header"]')) {
            if (box.id.startsWith(`${rootId}-head-`) && drewSomething(box)) found.add(box.id);
        }
    }
    const last = headsDrawn.value;
    if (found.size === last.size && [...found].every((id) => last.has(id))) return;
    headsDrawn.value = found;
}
onMounted(readHeads);
onUpdated(readHeads);

/**
 * The week's day head while the slot is given: the tallest column head, measured from the bottom
 * of its header box (a head can then shrink too, which its own `scrollHeight` would not), never
 * under CALENDAR_HEAD_FLOOR, which a server and the first frame draw. Read after mount, after every
 * render and on a resize of a header box (a font arriving, a narrower box); written only when it
 * changes, so a render it causes measures the same and stops.
 */
const headHeight = ref(CALENDAR_HEAD_FLOOR);
let headObserver: ResizeObserver | undefined;
const headWatched = new Set<Element>();
function measureHead(): void {
    const root = rootRef.value;
    if (!root || !slots['day-header'] || !hoursView.value) {
        // Nothing to measure any more: let go of every box the last measure watched.
        headObserver?.disconnect();
        headObserver = undefined;
        headWatched.clear();
        return;
    }
    const boxes = [
        ...root.querySelectorAll<HTMLElement>(
            '[data-slot="calendar-view-day-header"][data-kind="column"]',
        ),
    ];
    let tallest = CALENDAR_HEAD_FLOOR;
    for (const box of boxes) {
        const head = box.parentElement;
        if (!head) continue;
        const style = getComputedStyle(head);
        const foot =
            (parseFloat(style.paddingBottom) || 0) + (parseFloat(style.borderBottomWidth) || 0);
        const needed = box.getBoundingClientRect().bottom - head.getBoundingClientRect().top + foot;
        tallest = Math.max(tallest, Math.ceil(needed));
    }
    if (tallest !== headHeight.value) headHeight.value = tallest;
    if (typeof ResizeObserver === 'undefined') return;
    headObserver ??= new ResizeObserver(() => measureHead());
    for (const box of headWatched) {
        if (!boxes.includes(box as HTMLElement)) {
            headObserver.unobserve(box);
            headWatched.delete(box);
        }
    }
    for (const box of boxes) {
        if (headWatched.has(box)) continue;
        headObserver.observe(box);
        headWatched.add(box);
    }
}
onMounted(measureHead);
onUpdated(measureHead);
onBeforeUnmount(() => {
    headObserver?.disconnect();
    headObserver = undefined;
    headWatched.clear();
});
/** The `aria-describedby` of a day, a column or a heading: its header's id once it drew something. */
function describedBy(day: string, kind: CalendarDayKind): string | undefined {
    const id = headId(day, kind);
    return headsDrawn.value.has(id) ? id : undefined;
}

/**
 * A month cell's first row: the number alone, or, while the slot is given, the number and the
 * header side by side in CALENDAR_DAY_HEAD.
 */
const DayHead: FunctionalComponent<{ on: boolean }> = (given, { slots: own }) => {
    const kids = own.default?.() ?? [];
    // Without the slot, the number alone: no wrapper and no fragment, the cell's markup of before.
    return given.on ? h('div', { class: CALENDAR_DAY_HEAD }, kids) : kids[0];
};
DayHead.props = ['on'];

/** The views drawn as hour columns. */
const HOURS_VIEWS: ReadonlySet<CalendarViewName> = new Set(['week', 'workweek', 'day', 'days']);
/** The order the view switch draws its options in, whatever order `views` gives them. */
const VIEW_ORDER: readonly CalendarViewName[] = [
    'day',
    'days',
    'workweek',
    'week',
    'month',
    'agenda',
];

const instance = getCurrentInstance();
const labels = useFamilyLabels(CALENDAR_VIEW_LABELS);
const defaults = useDateDefaults();

// --- the clock -------------------------------------------------------------------------------

const clock = ref(Date.now());
let ticking: ReturnType<typeof setInterval> | undefined;
function tick(): void {
    clearInterval(ticking);
    ticking = undefined;
    if (props.now !== undefined) return;
    clock.value = Date.now();
    ticking = setInterval(() => {
        clock.value = Date.now();
    }, 60_000);
}
onMounted(tick);
watch(() => props.now === undefined, tick);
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

// --- language, zone and week start --------------------------------------------------------------

const zone = computed(() => props.timeZone ?? defaults.value.timeZone);
const zoneWarned = new Set<string>();
watch(
    zone,
    (given) => {
        if (process.env.NODE_ENV === 'production' || given === undefined) return;
        if (isTimeZone(given) || zoneWarned.has(given)) return;
        zoneWarned.add(given);
        console.warn(
            `Warning: \`CalendarView\` cannot read the time zone ${JSON.stringify(given)}.\n\n` +
                "It reads every day in the runtime's own zone instead. Give an IANA name such as Europe/Berlin.",
        );
    },
    { immediate: true },
);
// The provided language, else the document's once the calendar has mounted.
const pageLanguage = usePageLanguage();
const locale = computed(() =>
    calendarLocale(props.locale ?? defaults.value.locale ?? pageLanguage.value),
);
// Read as the date fields read it, so that one page has one week start.
const weekStartDay = computed(() =>
    resolveWeekStart(props.weekStart ?? defaults.value.weekStart ?? 'mon', locale.value),
);
const text = computed(() => calendarText(locale.value, zone.value));
const today = computed(() => zonedDay(nowMs.value, zone.value));

// --- the models ------------------------------------------------------------------------------

const ownView = ref<CalendarViewName>(props.view ?? 'month');
const ownDate = ref<string>(props.date ?? today.value);
const view = computed<CalendarViewName>(() => props.view ?? ownView.value);
const dateWarned = new Set<string>();
const date = computed(() => {
    // The wall follows today when no date is given (W-8): it is never asked for another.
    const given = props.date ?? (props.layout === 'wall' ? today.value : ownDate.value);
    const day = calendarDate(given);
    if (day !== null) return day;
    if (process.env.NODE_ENV !== 'production' && !dateWarned.has(String(given))) {
        dateWarned.add(String(given));
        console.warn(
            `Warning: \`CalendarView\` cannot read the date ${JSON.stringify(given)}.\n\n` +
                "It draws today instead. Give a day as 'YYYY-MM-DD'.",
        );
    }
    return today.value;
});

function askView(next: string): void {
    const value = next as CalendarViewName;
    ownView.value = value;
    emit('update:view', value);
    announceSoon(value, date.value);
}

function askDate(next: string): void {
    ownDate.value = next;
    emit('update:date', next);
    announceSoon(view.value, next);
}
/** A day chosen in the strip: the date model and nothing said, since the pressed day says it. */
function chooseDay(next: string): void {
    ownDate.value = next;
    emit('update:date', next);
}

/** What the range functions read beyond the view: how far the agenda reaches, how many days. */
const spanDays = computed(() => calendarSpanDays(props.days));
const rangeOptions = computed(() => ({ agendaRange: props.agendaRange, days: spanDays.value }));
const range = computed(() =>
    calendarRange(view.value, date.value, weekStartDay.value, props.workDays, rangeOptions.value),
);
/** The agenda over a month: titled by the month and moved a month at a time. */
const monthAgenda = computed(() => view.value === 'agenda' && props.agendaRange === 'month');
/** The views drawn as hour columns: the week, the work week and the day. */
const hoursView = computed(() => HOURS_VIEWS.has(view.value));
/** The days an hours view shows, in order. */
const shownDays = computed(() =>
    hoursView.value
        ? calendarShownDays(
              view.value,
              date.value,
              weekStartDay.value,
              props.workDays,
              rangeOptions.value,
          )
        : [],
);
/** `calendarStep` for this calendar: the work week's days and the week start ride along. */
const stepOf = (v: CalendarViewName, day: string, n: number) =>
    calendarStep(v, day, n, props.workDays, weekStartDay.value, rangeOptions.value);

// --- the layout ----------------------------------------------------------------------------------

// Whether the viewport is at `compactBelow` or wider; true on the server and in the first client
// frame, so that a server's markup and the hydrating client agree.
const wide = useBreakpoint(() => props.compactBelow, { initial: true });
/** The wall: the view's days as read-only columns, sized for reading from across a room. */
const wall = computed(() => props.layout === 'wall');
const compact = computed(
    () => !wall.value && (props.layout === 'compact' || (props.layout !== 'full' && !wide.value)),
);
/** The strip's week in the compact presentation. */
const stripRange = computed(() => calendarRange('week', date.value, weekStartDay.value));
/** The view the wall draws its columns from: an hours view's own days, else the week (W-2). */
const wallView = computed<CalendarViewName>(() =>
    HOURS_VIEWS.has(view.value) ? view.value : 'week',
);
const wallRange = computed(() =>
    calendarRange(
        wallView.value,
        date.value,
        weekStartDay.value,
        props.workDays,
        rangeOptions.value,
    ),
);
/** The range drawn: the wall's days, the strip's week in the compact presentation, else the view's. */
const shownRange = computed(() =>
    wall.value ? wallRange.value : compact.value ? stripRange.value : range.value,
);
const layoutName = computed(() => (wall.value ? 'wall' : compact.value ? 'compact' : 'full'));

watch(
    () => [view.value, layoutName.value, shownRange.value.start, shownRange.value.end] as const,
    ([v, layout, start, end]) => emit('range-change', { view: v, start, end, layout }),
    { immediate: true },
);

// --- the status line ---------------------------------------------------------------------------

const title = computed(() =>
    text.value.title(
        compact.value ? 'month' : wall.value ? wallView.value : view.value,
        date.value,
        weekStartDay.value,
        props.workDays,
        rangeOptions.value,
    ),
);
/** What the status line says of a range: the week in the compact presentation, else the title. */
function announcedFor(nextView: CalendarViewName, nextDate: string): string {
    return compact.value
        ? text.value.title('week', nextDate, weekStartDay.value)
        : text.value.title(
              nextView,
              nextDate,
              weekStartDay.value,
              props.workDays,
              rangeOptions.value,
          );
}
const announced = computed(() => announcedFor(view.value, date.value));
const status = ref('');
/** The title the reader's last request will draw, until it is drawn and said. */
let awaited: string | null = null;

/** Says `words`; a message equal to the last takes or loses a zero-width mark, so it is said again. */
function say(words: string): void {
    status.value = status.value === words ? `${words}\u200B` : words;
}

/**
 * Announces the title the request asks for once it is drawn: at once when it is drawn already,
 * else when the title changes to it, however late the parent answers.
 */
function announceSoon(nextView: CalendarViewName, nextDate: string): void {
    awaited = announcedFor(nextView, nextDate);
    void nextTick(() => {
        if (awaited !== null && announced.value === awaited) {
            awaited = null;
            say(announced.value);
        }
    });
}

// A crossing between the presentations changes what is said of the range (the week or the view's
// title) without the reader asking for anything, so it says nothing.
watch([announced, compact], ([next, isCompact], [, wasCompact]) => {
    if (isCompact !== wasCompact) return;
    awaited = null;
    say(next);
});

// --- the active day ------------------------------------------------------------------------------

/** The days the grid's tab stop may rest on: the whole grid in the month, the week otherwise. */
function inRange(day: string): boolean {
    if (hoursView.value) return shownDays.value.includes(day);
    return day >= range.value.start && day <= range.value.end;
}

function startDay(): string {
    if (inRange(today.value)) return today.value;
    return view.value === 'month' ? `${date.value.slice(0, 7)}-01` : range.value.start;
}

// The day last asked for, kept only while it is in the range: a parent that does not move a
// controlled date leaves the tab stop on a day the grid draws.
const ownActive = ref(startDay());
const activeDay = computed(() => (inRange(ownActive.value) ? ownActive.value : startDay()));

const gridRef = useTemplateRef<HTMLElement>('grid');
/** The day the keyboard moved to, to be focused once the grid draws it. */
let focusWanted: string | null = null;

/** Focuses the wanted day when it is drawn, and only while the reader's focus is in the grid. */
function focusWantedDay(): void {
    if (focusWanted === null) return;
    const grid = gridRef.value;
    const target = grid?.querySelector<HTMLElement>(
        `[data-slot="calendar-view-day"][data-day="${focusWanted}"]`,
    );
    if (!grid || !target) return;
    const holder = document.activeElement;
    focusWanted = null;
    if (holder && holder !== document.body && !grid.contains(holder)) return;
    target.focus();
}
onUpdated(focusWantedDay);

/**
 * The date that shows `day` in the `days` view: the span's start moved by whole spans, so that an
 * arrow or a page key past an end turns the span rather than sliding it a day.
 */
function spanAnchor(day: string): string {
    const start = range.value.start;
    const apart = Math.round((Date.parse(day) - Date.parse(start)) / 86_400_000);
    return addDays(start, Math.floor(apart / spanDays.value) * spanDays.value);
}

function moveTo(day: string): void {
    ownActive.value = day;
    focusWanted = day;
    if (!inRange(day)) askDate(view.value === 'days' ? spanAnchor(day) : day);
    void nextTick(focusWantedDay);
}

function isRtl(element: HTMLElement): boolean {
    const holder = element.closest('[dir]');
    return holder?.getAttribute('dir') === 'rtl';
}

function listened(name: 'onDayOpen'): boolean {
    const given = instance?.vnode.props;
    return given?.[name] !== undefined || given?.[`${name}Once`] !== undefined;
}

function onGridKeydown(event: KeyboardEvent): void {
    if (carryKeydown(event)) return;
    const target = event.target as HTMLElement;
    if (target.getAttribute('data-slot') !== 'calendar-view-day') return;
    const day = target.getAttribute('data-day')!;
    let next: string | null = null;
    switch (event.key) {
        case 'ArrowUp':
        case 'ArrowDown':
            // In the week the browser keeps Up and Down, which scroll the hours.
            if (view.value !== 'month') return;
            break;
        case 'Home':
        case 'End':
            // The day view shows one day, so Home and End are the browser's.
            if (view.value === 'day' || (view.value === 'days' && spanDays.value === 1)) return;
            if (event.ctrlKey && !event.altKey && !event.metaKey) {
                next = event.key === 'Home' ? range.value.start : range.value.end;
            } else if (
                (view.value === 'workweek' || view.value === 'days') &&
                !event.altKey &&
                !event.metaKey
            ) {
                // The work week's ends are its first and last shown day, never another range's.
                const days = shownDays.value;
                next = event.key === 'Home' ? days[0]! : days[days.length - 1]!;
            }
            break;
        case 'PageUp':
            next = stepOf(view.value, day, -1);
            break;
        case 'PageDown':
            next = stepOf(view.value, day, 1);
            break;
        case 'Enter':
            if (!event.repeat && listened('onDayOpen')) {
                event.preventDefault();
                emit('day-open', day);
            }
            return;
    }
    if (next === null) {
        // The arrows and Home and End are core's, one rule for both calendar grids; a modified
        // arrow is the browser's (Alt+Left is back) or the reader's own shortcut.
        const spot = calendarGridKey(
            event,
            { kind: 'day', day },
            { weekStart: weekStartDay.value, rtl: isRtl(target) },
        );
        if (spot?.kind === 'day') next = shownDayFor(day, spot.day);
    }
    if (next === null) return;
    event.preventDefault();
    moveTo(next);
}

/**
 * Space already lifted or dropped an editable block on keydown; the click a button makes on its
 * keyup is not a press that opens it.
 */
function onGridKeyup(event: KeyboardEvent): void {
    if (event.key !== ' ' || !(event.target instanceof HTMLElement)) return;
    if (event.target.closest('[data-editable]') !== null) event.preventDefault();
}

/**
 * Where an arrow lands in an hours view that shows part of a week: the shown day it
 * points past, or across the range's end, the next or the previous range's first or last day.
 */
function shownDayFor(from: string, to: string): string {
    if (view.value !== 'workweek' || to === from) return to;
    const days = shownDays.value;
    if (days.includes(to)) return to;
    if (to > from) {
        return (
            days.find((day) => day > to) ??
            calendarShownDays(
                'workweek',
                stepOf('workweek', from, 1),
                weekStartDay.value,
                props.workDays,
            )[0]!
        );
    }
    const before = days.filter((day) => day < to);
    if (before.length > 0) return before[before.length - 1]!;
    const previous = calendarShownDays(
        'workweek',
        stepOf('workweek', from, -1),
        weekStartDay.value,
        props.workDays,
    );
    return previous[previous.length - 1]!;
}

/** A press on a month cell: `day-open` when it landed on the cell's empty area and is listened to. */
function onCellClick(day: string, event: MouseEvent): void {
    if (!listened('onDayOpen')) return;
    if (!calendarCellGround(event.currentTarget as Element, event.target)) return;
    emit('day-open', day);
}

/** A day, or one of its events, took the focus: that day is the tab stop now. */
function onDayFocus(day: string): void {
    ownActive.value = day;
}

// --- the toolbar ------------------------------------------------------------------------------

function goToday(): void {
    focusWanted = null;
    ownActive.value = today.value;
    if (date.value === today.value) {
        // Nothing to move: the range is drawn already, and the reader still hears where it is.
        say(announced.value);
        return;
    }
    askDate(today.value);
}

function goBy(n: number): void {
    focusWanted = null;
    askDate(stepOf(compact.value ? 'week' : view.value, date.value, n));
}

const previousLabel = computed(() =>
    compact.value
        ? labels.value.calendarViewPreviousWeek
        : view.value === 'month' || monthAgenda.value
          ? labels.value.calendarViewPreviousMonth
          : view.value === 'day' || (view.value === 'days' && spanDays.value === 1)
            ? labels.value.calendarViewPreviousDay
            : view.value === 'days'
              ? labels.value.calendarViewPreviousDays
              : labels.value.calendarViewPreviousWeek,
);
const nextLabel = computed(() =>
    compact.value
        ? labels.value.calendarViewNextWeek
        : view.value === 'month' || monthAgenda.value
          ? labels.value.calendarViewNextMonth
          : view.value === 'day' || (view.value === 'days' && spanDays.value === 1)
            ? labels.value.calendarViewNextDay
            : view.value === 'days'
              ? labels.value.calendarViewNextDays
              : labels.value.calendarViewNextWeek,
);
/** The switch's options: the given views, in the fixed order Day, Work week, Week, Month, Agenda. */
const viewOptions = computed(() => {
    const words: Record<CalendarViewName, string> = {
        day: labels.value.calendarViewDay,
        days: labels.value.calendarViewDays,
        workweek: labels.value.calendarViewWorkWeek,
        week: labels.value.calendarViewWeek,
        month: labels.value.calendarViewMonth,
        agenda: labels.value.calendarViewAgenda,
    };
    const given = new Set(props.views);
    return VIEW_ORDER.filter((name) => given.has(name)).map((name) => ({
        value: name,
        label: words[name],
    }));
});
const weekNumberLabel = computed(() =>
    formatLabel(labels.value.calendarViewWeekNumber, {
        // A span of days is numbered by its first day's week; a week by its middle day's.
        n: text.value.number(
            isoWeek(
                addDays(
                    shownRange.value.start,
                    (wall.value ? wallView.value : view.value) === 'days' && !compact.value ? 0 : 3,
                ),
            ),
        ),
    }),
);
const weekNumberOf = (day: string) => text.value.number(isoWeek(addDays(day, 3)));

// --- names ------------------------------------------------------------------------------------

/**
 * An event's name on `day`, the day its piece is drawn on, as `eventLabel` extends it; with a
 * day's `piece`, the name says that part's time.
 */
function eventName(
    event: CalendarEvent,
    day?: string,
    piece?: CalendarDayPiece<CalendarEvent>,
): string {
    const name = calendarEventName(event, text.value, labels.value.calendarViewAllDay, {
        span: labels.value.calendarViewSpan,
        continued: labels.value.calendarViewContinued,
        day,
        piece,
        state: stateWord(event),
    });
    const given = props.eventLabel?.({ event, day: day ?? '', name });
    return typeof given === 'string' && given !== '' ? given : name;
}

/** An event's state as its name reads it, or nothing. */
function stateWord(event: CalendarEvent): string | undefined {
    if (event.state === 'tentative') return labels.value.calendarViewTentative;
    if (event.state === 'cancelled') return labels.value.calendarViewCancelled;
    return undefined;
}

function rowTime(event: CalendarEvent): string {
    return text.value.time(event.start);
}

function dayName(day: string, count: number): string {
    const parts = [text.value.dayName(day)];
    if (day === today.value) parts.push(labels.value.calendarViewToday);
    if (count === 1) parts.push(labels.value.calendarViewEvent);
    else if (count > 1) parts.push(formatLabel(labels.value.calendarViewEvents, { count }));
    return parts.join(', ');
}

const weekdays = computed(() =>
    Array.from({ length: 7 }, (_, i) => text.value.weekday(addDays(range.value.start, i))),
);

// --- the views -----------------------------------------------------------------------------------

// The events are read raw, so every view follows a new array and none follows one changed in
// place: one rule for all three, and the React package's.
const eventList = computed(() => toRaw(props.events));
/** The month draws its timed rows on two lines, or with blocks on three. */
const twoLines = computed(() => props.eventLines === 2);
const threeLines = computed(() => props.eventLines === 3);
const month = computed(() =>
    view.value === 'month'
        ? calendarMonth(
              date.value,
              weekStartDay.value,
              eventList.value,
              zone.value,
              props.showAllEvents || threeLines.value
                  ? Number.POSITIVE_INFINITY
                  : twoLines.value
                    ? 6
                    : 3,
              threeLines.value ? 3 : twoLines.value ? 2 : 1,
          )
        : [],
);
/**
 * The lanes a month week's fullest day takes, for its tracks (`monthWeekTracks`): every row's last
 * lane, and the lane "+n more" stands in.
 */
function weekLanes(row: {
    days: readonly { rows: readonly { row: number; lanes: number }[]; moreRow: number | null }[];
}): number {
    let lanes = 0;
    for (const day of row.days) {
        for (const item of day.rows) lanes = Math.max(lanes, item.row + item.lanes);
        if (day.moreRow !== null) lanes = Math.max(lanes, day.moreRow + 1);
    }
    return lanes;
}
const week = computed(() =>
    hoursView.value
        ? calendarWeek(
              date.value,
              weekStartDay.value,
              eventList.value,
              zone.value,
              view.value === 'week' ? undefined : shownDays.value,
          )
        : null,
);
/** The hours grid's style: its column count, written only when it is not the week's seven. */
const daysStyle = computed(() =>
    week.value && week.value.days.length !== 7
        ? { '--brix-calendar-days': String(week.value.days.length) }
        : undefined,
);
/** The week's all-day titles that run on over more than one piece, drawn above the column heads. */
const runOnTitles = computed(() =>
    (week.value?.cells ?? []).flatMap((cell, col) =>
        cell.rows
            .filter((row) => row.kind === 'bar' && row.lead && row.reach > 1)
            .map((row) => {
                const tone = toneParts(row.event.tone);
                return {
                    key: `${String(row.event.id)} ${col}`,
                    text: row.event.title,
                    event: row.event,
                    day: week.value!.days[col]!,
                    ink: toneInk(tone.wash),
                    style: { ...tone.style, ...runOnBox(col, row.reach, row.row) },
                };
            }),
    ),
);
/** The agenda's days that have events, each with its part of every event that touches it. */
const agenda = computed(() => {
    if (view.value !== 'agenda') return [];
    const { start, end } = range.value;
    const days: string[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) days.push(day);
    return days
        .map((day) => ({ day, pieces: calendarDayPieces(day, eventList.value, zone.value) }))
        .filter((entry) => entry.pieces.length > 0);
});

// --- the wall ------------------------------------------------------------------------------------

/** The wall's columns: each of its days, with its part of every event that touches it (W-9). */
const wallDays = computed(() => {
    if (!wall.value) return [];
    return calendarShownDays(
        wallView.value,
        date.value,
        weekStartDay.value,
        props.workDays,
        rangeOptions.value,
    ).map((day) => ({ day, pieces: calendarDayPieces(day, eventList.value, zone.value) }));
});
/**
 * Today as the wall marks it: the clock is read only once mounted, so a server and the first frame
 * mark nothing unless `now` is given.
 */
const wallMounted = ref(false);
onMounted(() => {
    wallMounted.value = true;
});
const wallToday = computed(() =>
    props.now !== undefined || wallMounted.value ? today.value : null,
);
/** Where a part of today stands on the wall: ended, under way, or neither. */
function wallState(piece: CalendarDayPiece<CalendarEvent>): 'ended' | 'now' | null {
    return piece.day === wallToday.value ? calendarPieceState(piece, nowMs.value) : null;
}
/** The instant or day a wall entry's `<time>` names: its start, or its day for a whole day. */
function wallDateTime(piece: CalendarDayPiece<CalendarEvent>): string {
    if (piece.allDay || piece.startsBefore) return piece.day;
    const ms =
        typeof piece.event.start === 'number'
            ? piece.event.start
            : new Date(piece.event.start).getTime();
    return Number.isFinite(ms) ? new Date(ms).toISOString() : piece.day;
}
/** The words a wall entry says without showing them: its state and the caller's `status`. */
function wallHidden(event: CalendarEvent): string {
    return [stateWord(event), event.status].filter((word) => word).join(', ');
}
/** A wall day's header scope: today is the wall's own, so a server's markup marks none. */
function wallHeadScope(day: string): CalendarDayScope {
    return { ...headScope(day, 'heading'), today: day === wallToday.value };
}
/** The id of a wall day's heading, which names its section. */
function wallHeadingId(day: string): string {
    return `${rootId}-wall-${day}`;
}
/** What the wall does not draw, said once each in development when it is given (W-4). */
const wallWarned = new Set<string>();
function warnWall(): void {
    if (process.env.NODE_ENV === 'production' || !wall.value) return;
    const given = instance?.vnode.props ?? {};
    const heard = (name: string) => given[name] !== undefined || given[`${name}Once`] !== undefined;
    const unused: [string, boolean][] = [
        ['event-open', heard('onEventOpen')],
        ['day-open', heard('onDayOpen')],
        ['eventHref', props.eventHref !== undefined],
        ['editable', props.editable],
        ['selectable', props.selectable],
    ];
    for (const [name, on] of unused) {
        if (!on || wallWarned.has(name)) continue;
        wallWarned.add(name);
        console.warn(
            `[brix] CalendarView: the wall draws nothing to press, so \`${name}\` is not used there.`,
        );
    }
}
onMounted(warnWall);
onUpdated(warnWall);

const firstHour = computed(() => Math.max(0, Math.min(23, Math.floor(props.hours[0]))));
const lastHour = computed(() =>
    Math.max(firstHour.value + 1, Math.min(24, Math.ceil(props.hours[1]))),
);
const hourList = computed(() =>
    Array.from({ length: lastHour.value - firstHour.value }, (_, i) =>
        text.value.hour(firstHour.value + i),
    ),
);
const hourPx = (minutes: number) => {
    const from = firstHour.value * 60;
    const to = lastHour.value * 60;
    return Math.round(((Math.max(from, Math.min(to, minutes)) - from) * 40) / 60);
};
/** A block's place in the hour box, at least 14px high and never past its foot. */
function blockBox(top: number, height: number): { top: number; height: number } {
    const box = (lastHour.value - firstHour.value) * 40;
    const at = Math.min(hourPx(top), box - 14);
    return {
        top: at,
        height: Math.max(Math.min(hourPx(top + height) - hourPx(top) - 2, box - at), 14),
    };
}
const lanes = computed(() => week.value?.lanes ?? 0);
const nowTop = computed(() => {
    if (!week.value || !week.value.days.includes(today.value)) return null;
    const minutes = zonedMinutes(nowMs.value, zone.value);
    if (minutes < firstHour.value * 60 || minutes > lastHour.value * 60) return null;
    return hourPx(minutes);
});

// --- editing -----------------------------------------------------------------------------------

let stepWarned = false;
/** The snap step: a divisor of 60 from 5 to 60, else 15, said once in development. */
const editStep = computed(() => {
    const given = props.step;
    if (Number.isInteger(given) && given >= 5 && given <= 60 && 60 % given === 0) return given;
    if (process.env.NODE_ENV !== 'production' && !stepWarned) {
        stepWarned = true;
        console.warn(
            `[brix] CalendarView: step ${String(given)} is not a divisor of 60 from 5 to 60; 15 is used.`,
        );
    }
    return 15;
});

/** A timed block that can be moved: under `editable`, whole on its day, not cancelled, not kept still. */
function editableBlock(block: { event: CalendarEvent; startsBefore: boolean; endsAfter: boolean }) {
    return (
        props.editable &&
        block.event.editable !== false &&
        block.event.state !== 'cancelled' &&
        !block.startsBefore &&
        !block.endsAfter
    );
}

/** The hours body of each shown day, the drag's containers; filled by the template's refs. */
const bodies = new Map<string, HTMLElement>();
function setBody(day: string, element: unknown): void {
    if (element instanceof HTMLElement) bodies.set(day, element);
    else bodies.delete(day);
}

/** The editable block pressed or focused last: it shows its grip. */
const activeEvent = ref<string | null>(null);

/** Where a pointer drag would put its event: the day and the start and end minutes. */
interface Proposal {
    id: string;
    kind: 'move' | 'resize';
    day: string;
    start: number;
    end: number;
}
const proposal = shallowRef<Proposal | null>(null);
let pressKind: 'move' | 'resize' = 'move';
/** The minutes under the pointer when a block was pressed, read from the hours as they lay then. */
let pressMinutes: number | null = null;

/** The editable block an id names, with its day. */
function blockOf(id: string) {
    const shown = week.value;
    if (!shown) return null;
    const block = shown.timed.find((t) => String(t.event.id) === id && editableBlock(t));
    return block ? { block, day: shown.days[block.day]! } : null;
}

/** Minutes after midnight at `y`, a viewport coordinate, in the hours body of `day`. */
function minutesAt(day: string, y: number): number | null {
    const body = bodies.get(day);
    if (!body) return null;
    return firstHour.value * 60 + ((y - body.getBoundingClientRect().top) * 60) / 40;
}

function propose(state: DragState): void {
    const id = state.id === null ? null : eventIdOf(state.id);
    if (id === null || state.origin === null) return;
    const found = blockOf(id);
    if (!found) return;
    const { block, day } = found;
    const step = editStep.value;
    // From the event's own minutes, not its drawn box, which has a floor and a gap; and from the
    // hours as they lie now, so a scroll while dragging is counted.
    const target = state.target?.container ?? proposal.value?.day ?? day;
    const now = state.point === null ? null : minutesAt(target, state.point.y);
    if (now === null || pressMinutes === null) return;
    const moved = now - pressMinutes;
    if (pressKind === 'resize') {
        const raw = block.top + block.height + moved;
        const end = Math.min(24 * 60, Math.max(block.top + step, calendarSnap(raw, step)));
        proposal.value = { id, kind: 'resize', day, start: block.top, end };
        return;
    }
    const low = firstHour.value * 60;
    const high = Math.max(low, Math.min(24 * 60, lastHour.value * 60) - block.height);
    const start = clampedStart(block.top, calendarSnap(block.top + moved, step), low, high);
    proposal.value = { id, kind: 'move', day: target, start, end: start + block.height };
}

/**
 * A start clamped to the shown hours, never on the far side of `from` from where it was asked to
 * go: an event already outside the hours stays where it is rather than moving against its key or
 * the pointer.
 */
function clampedStart(from: number, wanted: number, low: number, high: number): number {
    const start = Math.min(high, Math.max(low, wanted));
    return (start - from) * (wanted - from) <= 0 ? from : start;
}

function dropAt(id: string): void {
    const wanted = proposal.value;
    proposal.value = null;
    const found = blockOf(id);
    if (!wanted || wanted.id !== id || !found) return;
    const { block, day } = found;
    if (
        wanted.day === day &&
        wanted.start === block.top &&
        wanted.end === block.top + block.height
    ) {
        return;
    }
    const placed =
        wanted.kind === 'move'
            ? calendarMoved(block.event, { day: wanted.day, minutes: wanted.start }, zone.value)
            : calendarResized(block.event, wanted.end, zone.value);
    emit('event-change', {
        event: given(block.event),
        start: placed.start,
        end: placed.end,
        kind: wanted.kind,
        by: 'pointer',
    });
}

const drag = usePointerDrag(gridRef, {
    containers: () => {
        const shown = week.value;
        if (!(props.editable || props.selectable) || !shown) return [];
        return shown.days.flatMap((day) => {
            const body = bodies.get(day);
            if (!body) return [];
            const items = [
                ...body.querySelectorAll<HTMLElement>(
                    ':scope > [data-slot="calendar-view-event"][data-editable]',
                ),
            ].map((element) => ({ id: dragId(element.dataset.event ?? ''), element }));
            return [{ id: day, element: body, items }];
        });
    },
    axis: 'both',
    cursor: 'grabbing',
    onChange: (state) => {
        if (state.phase !== 'dragging') return;
        if (state.id === MARK) markTo(state);
        else propose(state);
    },
    onDrop: ({ id }) => {
        if (id === MARK) return selectMark('drag');
        const event = eventIdOf(id);
        if (event !== null) dropAt(event);
        pressKind = 'move';
    },
    onCancel: ({ id, reason }) => {
        if (id === MARK) {
            // Released outside every column: the range drawn is the one marked.
            if (reason === 'outside') selectMark('drag');
            else mark.value = null;
            return;
        }
        proposal.value = null;
        pressKind = 'move';
    },
});

/** A press on an editable block: a move, or a resize from its grip. */
function pressBlock(event: PointerEvent, id: string, resize: boolean): void {
    if (carry.value !== null) cancelCarry(false);
    if (drag.state.value.phase === 'idle') {
        pressKind = resize ? 'resize' : 'move';
        const found = blockOf(id);
        pressMinutes = found ? minutesAt(found.day, event.clientY) : null;
    }
    drag.press(event, dragId(id));
}

/** The copy's place in its column: the proposed start and length, snapped. */
const copyBox = computed(() => {
    const wanted = proposal.value;
    if (!wanted) return undefined;
    const box = blockBox(wanted.start, wanted.end - wanted.start);
    return { top: `${box.top}px`, height: `${box.height}px` };
});
/** The dragged block's look inside the copy: its wash, its edge and its tone. */
const copyLook = computed(() => {
    const wanted = proposal.value;
    const found = wanted ? blockOf(wanted.id) : null;
    if (!found) return null;
    const tone = toneParts(found.block.event.tone);
    return {
        look: cn(
            CALENDAR_BLOCK,
            tone.wash,
            found.block.event.state === 'tentative' && CALENDAR_TENTATIVE,
            CALENDAR_EDGE,
            CALENDAR_COPY_BLOCK,
        ),
        style: tone.style,
    };
});
/** The proposed time, as the copy's time line prints it. */
const copyTime = computed(() => {
    const wanted = proposal.value;
    const found = wanted ? blockOf(wanted.id) : null;
    if (!wanted || !found) return '';
    const placed =
        wanted.kind === 'move'
            ? calendarMoved(
                  found.block.event,
                  { day: wanted.day, minutes: wanted.start },
                  zone.value,
              )
            : calendarResized(found.block.event, wanted.end, zone.value);
    return calendarEventTime(
        { ...found.block.event, ...placed },
        text.value,
        labels.value.calendarViewAllDay,
    );
});

/**
 * Fills the copy with a picture of the dragged block (core's `dragCopyOf`, never the slot drawn a
 * second time), without its grip, and writes the proposed range on its time line.
 */
function fillCopy(element: unknown): void {
    if (!(element instanceof HTMLElement)) return;
    const wanted = proposal.value;
    const found = wanted ? blockOf(wanted.id) : null;
    const body = found ? bodies.get(found.day) : undefined;
    const block = body
        ? [...body.children].find(
              (child) =>
                  child instanceof HTMLElement &&
                  child.dataset.slot === 'calendar-view-event' &&
                  child.dataset.event === wanted!.id,
          )
        : undefined;
    if (!block) return;
    const picture = dragCopyOf(block);
    picture.querySelector('[data-slot="calendar-view-grip"]')?.remove();
    element.replaceChildren(...picture.childNodes);
    writeCopyTime(element);
}
function writeCopyTime(element: HTMLElement): void {
    let time = [...element.children].find((child) =>
        child.classList.contains(CALENDAR_BLOCK_TIME.split(' ')[1]!),
    );
    if (!time) {
        time = document.createElement('span');
        time.className = CALENDAR_BLOCK_TIME;
        element.firstElementChild?.after(time);
    }
    time.textContent = copyTime.value;
}
watch(
    copyTime,
    () => {
        const copy = gridRef.value?.querySelector<HTMLElement>(
            '[data-slot="calendar-view-copy"] > div',
        );
        if (copy) writeCopyTime(copy);
    },
    { flush: 'post' },
);

// --- marking empty time ----------------------------------------------------------------------

/** The id a press on empty time takes in the drag engine, which no event has. */
const MARK = 'mark';
/**
 * An event's id in the drag engine: prefixed, so that no event id, whatever the caller names it,
 * is the mark's.
 */
const dragId = (id: string) => `event:${id}`;
/** The event id a drag id names, or `null` for the mark. */
const eventIdOf = (id: string) => (id.startsWith('event:') ? id.slice(6) : null);
/** A range of empty time being marked, or marked last: its day and its start and end minutes. */
const mark = shallowRef<{ day: string; start: number; end: number } | null>(null);
/** The step a mark started on. */
let markFrom = 0;
// A new events array is the caller's answer: the mark it was asked about goes.
watch(
    () => props.events,
    () => {
        mark.value = null;
    },
);

/** The step of empty time under `y`, clamped to the shown hours. */
function stepAt(day: string, y: number): number | null {
    const raw = minutesAt(day, y);
    if (raw === null) return null;
    const step = editStep.value;
    const low = firstHour.value * 60;
    const high = Math.max(low, Math.min(24 * 60, lastHour.value * 60) - step);
    return Math.min(high, Math.max(low, Math.floor(raw / step) * step));
}
const onEmpty = (event: Event) =>
    !(event.target instanceof Element) ||
    event.target.closest('[data-slot="calendar-view-event"]') === null;

/** A press in a day's hours: the mark goes, and on empty time a new one may start. */
function pressHours(event: PointerEvent, day: string): void {
    mark.value = null;
    if (!props.selectable || !onEmpty(event)) return;
    const body = bodies.get(day);
    const from = stepAt(day, event.clientY);
    if (!body || from === null) return;
    markFrom = from;
    const box = body.getBoundingClientRect();
    const top = box.top + ((from - firstHour.value * 60) * 40) / 60;
    const height = (editStep.value * 40) / 60;
    drag.press(event, MARK, {
        origin: {
            container: day,
            rect: {
                left: box.left,
                right: box.right,
                top,
                bottom: top + height,
                width: box.width,
                height,
            },
        },
    });
}

/** The range from the step a mark started on to the step under the pointer, in its own column. */
function markTo(state: DragState): void {
    const day = state.from?.container;
    if (!day || !state.point) return;
    const raw = minutesAt(day, state.point.y);
    if (raw === null) return;
    const step = editStep.value;
    const low = firstHour.value * 60;
    const high = Math.min(24 * 60, lastHour.value * 60);
    let start = markFrom;
    let end = markFrom + step;
    if (raw >= end) end = Math.min(high, Math.ceil(raw / step) * step);
    else if (raw < start) start = Math.max(low, Math.floor(raw / step) * step);
    mark.value = { day, start, end };
}

/** The ISO start and end of a range of minutes on a day, in the zone. */
function rangeOf(range: { day: string; start: number; end: number }) {
    const start = calendarMoved(
        { id: MARK, start: `${range.day}T00:00:00Z` },
        { day: range.day, minutes: range.start },
        zone.value,
    ).start;
    return calendarResized({ id: MARK, start }, range.end, zone.value);
}

function selectMark(by: CalendarRangeSelect['by']): void {
    const range = mark.value;
    if (!range) return;
    emit('range-select', { ...rangeOf(range), day: range.day, by });
}

/** A press on empty time that did not travel: the one step under it. */
function clickHours(event: MouseEvent, day: string): void {
    if (!props.selectable || !onEmpty(event)) return;
    const start = stepAt(day, event.clientY);
    if (start === null) return;
    mark.value = { day, start, end: start + editStep.value };
    selectMark('click');
}

/** The mark's range, as a block prints its time. */
const markTime = computed(() => {
    const range = mark.value;
    if (!range) return '';
    return calendarEventTime(
        { id: MARK, ...rangeOf(range) },
        text.value,
        labels.value.calendarViewAllDay,
    );
});

// --- the keyboard carry ----------------------------------------------------------------------

/** Where the keyboard carries an event, and where it was picked up. */
interface Carry {
    id: string;
    day: string;
    start: number;
    end: number;
    home: { day: string; start: number; end: number };
    /** The event as it was picked up, for the words said when it leaves the events. */
    event: CalendarEvent;
}
/** The keyboard's carry, drawn from the carried event's id rather than from the events array. */
const carry = shallowRef<Carry | null>(null);
const carried = computed(() => (carry.value ? blockOf(carry.value.id) : null));
const instructionsId = `${rootId}-instructions`;

/** The ISO start and end a carry's place gives its event; `kind` is `resize` when only the end moved. */
function carryPlaced(
    event: CalendarEvent,
    to: Pick<Carry, 'day' | 'start' | 'end'>,
    home: Carry['home'],
) {
    const moved = calendarMoved(event, { day: to.day, minutes: to.start }, zone.value);
    const resized = to.end - to.start !== home.end - home.start;
    const placed = resized ? calendarResized({ ...event, ...moved }, to.end, zone.value) : moved;
    const kind: CalendarEventChange['kind'] =
        resized && to.day === home.day && to.start === home.start ? 'resize' : 'move';
    return { ...placed, kind };
}
/** The words of a place: its day and its time. */
function carryWords(
    event: CalendarEvent,
    to: Pick<Carry, 'day' | 'start' | 'end'>,
    home: Carry['home'],
) {
    const placed = carryPlaced(event, to, home);
    return {
        event: event.title,
        day: text.value.dayName(to.day),
        time: calendarEventTime(
            { ...event, start: placed.start, end: placed.end },
            text.value,
            labels.value.calendarViewAllDay,
        ),
    };
}
/** The carried block's time line: the range it would take. */
const carryTime = computed(() => {
    const current = carry.value;
    const found = carried.value;
    return current && found ? carryWords(found.block.event, current, current.home).time : '';
});

/** A column's blocks, the carried one drawn where the carry has it, across its whole column. */
function hourBlocks(col: number) {
    const shown = week.value;
    if (!shown) return [];
    const current = carry.value;
    const day = shown.days[col];
    const list: (typeof shown.timed)[number][] = [];
    for (const block of shown.timed) {
        if (current !== null && carried.value !== null && String(block.event.id) === current.id) {
            if (current.day === day) {
                list.push({
                    ...block,
                    day: col,
                    top: current.start,
                    height: current.end - current.start,
                    column: 0,
                    columns: 1,
                });
            }
            continue;
        }
        if (block.day === col) list.push(block);
    }
    return list;
}

const blockElement = (id: string) =>
    [
        ...(gridRef.value?.querySelectorAll<HTMLElement>(
            '[data-slot="calendar-view-event"][data-kind="block"]',
        ) ?? []),
    ].find((element) => element.dataset.event === id) ?? null;

/** Puts the focus back on the carried block after it was drawn in another place. */
function refocusBlock(id: string): void {
    void nextTick(() => {
        const element = blockElement(id);
        if (element !== null && document.activeElement !== element) element.focus();
    });
}

function lift(id: string): void {
    const found = blockOf(id);
    if (!found) return;
    const { block, day } = found;
    const home = { day, start: block.top, end: block.top + block.height };
    carry.value = { id, ...home, home, event: block.event };
    activeEvent.value = id;
    say(formatLabel(labels.value.calendarViewPickedUp, carryWords(block.event, home, home)));
}

/** Ends a carry where it is; the drop is emitted by key when the event moved. */
function dropCarry(focus: boolean): void {
    const current = carry.value;
    const found = carried.value;
    carry.value = null;
    if (!current || !found) return;
    const { home } = current;
    const event = found.block.event;
    say(formatLabel(labels.value.calendarViewDropped, carryWords(event, current, home)));
    if (current.day !== home.day || current.start !== home.start || current.end !== home.end) {
        const placed = carryPlaced(event, current, home);
        emit('event-change', {
            event: given(event),
            start: placed.start,
            end: placed.end,
            kind: placed.kind,
            by: 'key',
        });
    }
    if (focus) refocusBlock(current.id);
}

/** Puts a carried event back where it was picked up. */
function cancelCarry(focus: boolean): void {
    const current = carry.value;
    const found = carried.value;
    carry.value = null;
    if (!current || !found) return;
    const { home } = current;
    say(
        formatLabel(
            labels.value.calendarViewCarryCancelled,
            carryWords(found.block.event, home, home),
        ),
    );
    if (focus) refocusBlock(current.id);
}

/** Moves the carry by a key, clamped to the shown hours and days, and says where it is. */
function moveCarry(key: string, shift: boolean, rtl: boolean): void {
    const current = carry.value;
    const found = carried.value;
    const shown = week.value;
    if (!current || !found || !shown) return;
    const step = editStep.value;
    const next = { ...current };
    const down = key === 'ArrowDown';
    if ((key === 'ArrowUp' || down) && shift) {
        const end = down
            ? Math.floor(current.end / step) * step + step
            : Math.ceil(current.end / step) * step - step;
        next.end = Math.min(24 * 60, Math.max(current.start + step, end));
    } else if (key === 'ArrowUp' || down) {
        const length = current.end - current.start;
        const low = firstHour.value * 60;
        const high = Math.max(low, Math.min(24 * 60, lastHour.value * 60) - length);
        const start = down
            ? Math.floor(current.start / step) * step + step
            : Math.ceil(current.start / step) * step - step;
        next.start = clampedStart(current.start, start, low, high);
        next.end = next.start + length;
    } else {
        const forward = (key === 'ArrowRight') !== rtl;
        const at = shown.days.indexOf(current.day);
        const to = Math.max(0, Math.min(shown.days.length - 1, at + (forward ? 1 : -1)));
        next.day = shown.days[to]!;
    }
    if (next.day === current.day && next.start === current.start && next.end === current.end) {
        return;
    }
    carry.value = next;
    say(
        formatLabel(
            labels.value.calendarViewMoved,
            carryWords(found.block.event, next, current.home),
        ),
    );
    if (next.day !== current.day) refocusBlock(current.id);
}

/**
 * The carry's keys on an editable block: Space lifts it; while it is carried the arrows move it,
 * Shift with Up or Down changes its end, Space or Enter drops it, Tab drops it and lets the
 * browser move on, and Home, End and the page keys do nothing. Escape is the guard's.
 */
function carryKeydown(event: KeyboardEvent): boolean {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return false;
    if (target.dataset.slot !== 'calendar-view-event' || !target.hasAttribute('data-editable')) {
        return false;
    }
    const id = target.dataset.event ?? '';
    const current = carry.value;
    if (isHeldCarryKey(event) && (event.key === ' ' || current !== null)) {
        event.preventDefault();
        return true;
    }
    if (current === null || current.id !== id) {
        if (event.key !== ' ' || event.altKey || event.ctrlKey || event.metaKey) return false;
        if (drag.state.value.phase !== 'idle') return false;
        event.preventDefault();
        if (current !== null) cancelCarry(false);
        lift(id);
        return true;
    }
    switch (event.key) {
        case ' ':
        case 'Enter':
            event.preventDefault();
            dropCarry(true);
            return true;
        case 'Tab':
            dropCarry(false);
            return true;
        case 'Home':
        case 'End':
        case 'PageUp':
        case 'PageDown':
            event.preventDefault();
            return true;
        case 'ArrowUp':
        case 'ArrowDown':
        case 'ArrowLeft':
        case 'ArrowRight':
            if (event.altKey || event.ctrlKey || event.metaKey) return true;
            if (event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
                return true;
            }
            event.preventDefault();
            moveCarry(event.key, event.shiftKey, isRtl(target));
            return true;
    }
    return true;
}

/** The focus leaving the carried block, by anything but Tab, puts the event back. */
/** The focus-out check that is waiting, cleared by the next one and on unmount. */
let carryFocusCheck: ReturnType<typeof setTimeout> | undefined;
function onCarryFocusout(): void {
    const current = carry.value;
    if (current === null) return;
    clearTimeout(carryFocusCheck);
    // Later than the refocus after a move to another day, which happens in a microtask.
    carryFocusCheck = setTimeout(() => {
        carryFocusCheck = undefined;
        if (carry.value === current && document.activeElement !== blockElement(current.id)) {
            cancelCarry(false);
        }
    }, 0);
}

// The carried event leaving the events ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        say(
            formatLabel(
                labels.value.calendarViewCarryCancelled,
                carryWords(current.event, current.home, current.home),
            ),
        );
    },
);

// While an event is carried, an Escape from anywhere in the calendar puts it back and is hidden
// from a dialog or a panel around it (core's `carryEscapeGuard`); the next Escape is theirs.
const carryGuard = carryEscapeGuard(
    () => rootRef.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancelCarry(event.target === blockElement(current.id));
    },
);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? carryGuard.arm() : carryGuard.disarm()),
);
onBeforeUnmount(() => {
    carryGuard.dispose();
    clearTimeout(carryFocusCheck);
    carryFocusCheck = undefined;
});

const subHeading = computed(
    () => `h${Math.min(6, Number(props.titleAs.slice(1)) + 1)}` as 'h2' | 'h3' | 'h4' | 'h5' | 'h6',
);

// --- the "+n more" panels ---------------------------------------------------------------------------

const openMore = ref<string | null>(null);
/** The panel draws its heading's header in a portal, after the calendar's own render. */
function readHeadsSoon(): void {
    void nextTick(readHeads);
}

function setMore(day: string, open: boolean): void {
    if (open) openMore.value = day;
    else if (openMore.value === day) openMore.value = null;
}

/**
 * The caller's own item for an event the layout read raw: the same object the caller holds, a
 * reactive one included, so `event-open` hands back what was given. Read on a press, never by the
 * layout, which therefore still follows only a new array.
 */
function given(event: CalendarEvent): CalendarEvent {
    const index = toRaw(props.events).indexOf(event);
    return index === -1 ? event : (props.events[index] ?? event);
}

function openEvent(event: CalendarEvent): void {
    emit('event-open', given(event));
}

/** An event's address, or `undefined` for an event that is not a link (`''` included). */
function hrefOf(event: CalendarEvent): string | undefined {
    const href = props.eventHref?.(event);
    return href === undefined || href === '' ? undefined : href;
}

const anchorDoor = useAnchorDoor();
/** What an agenda or "+n more" row is drawn as: its link, or the button that opens it. */
function rowOf(event: CalendarEvent, open: (event: CalendarEvent) => void) {
    const href = hrefOf(event);
    if (href === undefined) {
        return { is: 'button', bind: { type: 'button', onClick: () => open(event) } };
    }
    const link = anchorDoor(href);
    return { is: link.is, bind: { ...link.bind, ...link.on } };
}

/**
 * Closes the "+n more" panel after a press on a linked row that follows it in place: the primary
 * button and no modifier. A press that opens a new tab or window leaves the list open, so a reader
 * can open several rows that way.
 */
function closeMore(press: MouseEvent): void {
    if (press.button !== 0 || press.metaKey || press.ctrlKey || press.shiftKey || press.altKey)
        return;
    openMore.value = null;
}

function openFromList(event: CalendarEvent): void {
    openMore.value = null;
    emit('event-open', given(event));
}

// --- the compact presentation ---------------------------------------------------------------------

const stripStart = computed(() => stripRange.value.start);
/** The strip's days, each with its part of every event that touches it; read once per week. */
const stripPieces = computed(() =>
    compact.value
        ? Array.from({ length: 7 }, (_, i) => addDays(stripStart.value, i)).map((day) => ({
              day,
              pieces: calendarDayPieces(day, eventList.value, zone.value),
          }))
        : [],
);
/** A tone's name, its dot class and, for a tone that owns one, its style. */
function dotOf(event: CalendarEvent): {
    name: string;
    dot: string;
    style?: Record<string, string>;
} {
    const tone = toneParts(event.tone);
    return {
        name: tone.name,
        dot: tone.dot,
        style: ownsStyle(tone.name) ? tone.style : undefined,
    };
}
const stripDays = computed<CalendarStripDay[]>(() =>
    stripPieces.value.map(({ day, pieces }) => ({
        day,
        weekday: text.value.weekday(day),
        number: text.value.dayNumber(day),
        name: dayName(day, pieces.length),
        today: day === today.value,
        chosen: day === date.value,
        dots: pieces.slice(0, 3).map((piece) => {
            const { dot, style } = dotOf(piece.event);
            return { key: String(piece.event.id), dot, style };
        }),
    })),
);
const dayRows = computed<CalendarDayListRow[]>(() =>
    (stripPieces.value.find((entry) => entry.day === date.value)?.pieces ?? []).map((piece) => {
        const { name, dot, style } = dotOf(piece.event);
        return {
            key: String(piece.event.id),
            event: piece.event,
            name: eventName(piece.event, date.value, piece),
            time: calendarPieceTime(piece, text.value, labels.value.calendarViewAllDay),
            detail: piece.event.detail,
            href: hrefOf(piece.event),
            tone: name,
            dot,
            style,
        };
    }),
);
const emptyTitleAs = computed(
    () => `h${Math.min(6, Number(subHeading.value.slice(1)) + 1)}` as 'h3' | 'h4' | 'h5' | 'h6',
);

const rootRef = useTemplateRef<HTMLElement>('root');
/** The element that holds the active day, or the first event of the agenda, once drawn. */
function activeElementOf(root: HTMLElement): HTMLElement | null {
    if (compact.value) {
        return root.querySelector<HTMLElement>(
            '[data-slot="calendar-view-strip-day"][aria-pressed="true"]',
        );
    }
    if (view.value === 'agenda') {
        return root.querySelector<HTMLElement>('[data-slot="calendar-view-event"]');
    }
    return root.querySelector<HTMLElement>('[data-slot="calendar-view-day"][tabindex="0"]');
}
// Crossing between compact and full keeps the reader's place: focus that was inside the view and
// is no longer on the page goes to the same event, when the new presentation draws it, or to the
// active day. Focus outside the view is never taken.
watch(
    compact,
    (isCompact) => {
        if (!isCompact) ownActive.value = date.value;
        const root = rootRef.value;
        const holder = typeof document === 'undefined' ? null : document.activeElement;
        if (!root || !holder || !root.contains(holder)) return;
        const id = holder.closest('[data-slot="calendar-view-event"]')?.getAttribute('data-event');
        void nextTick(() => {
            const now = rootRef.value;
            if (!now || (holder.isConnected && now.contains(holder))) return;
            const same =
                id === undefined || id === null
                    ? undefined
                    : [
                          ...now.querySelectorAll<HTMLElement>('[data-slot="calendar-view-event"]'),
                      ].find((element) => element.getAttribute('data-event') === id);
            (same ?? activeElementOf(now))?.focus();
        });
    },
    { flush: 'pre' },
);

const emptyText = computed(() =>
    formatLabel(labels.value.calendarViewEmptyText, {
        start: text.value.day(range.value.start),
        end: text.value.day(range.value.end),
    }),
);
</script>

<template>
    <div
        ref="root"
        data-slot="calendar-view"
        :data-view="view"
        :data-layout="layoutName"
        :data-lines="threeLines ? '3' : twoLines ? '2' : undefined"
        :class="CALENDAR_ROOT"
        :style="$slots['day-header'] ? { '--brix-calendar-head': `${headHeight}px` } : undefined"
    >
        <div v-if="!wall" data-slot="calendar-view-toolbar" :class="CALENDAR_TOOLBAR">
            <Button type="button" variant="outline" size="sm" @click="goToday">
                {{ labels.calendarViewTodayLabel }}
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="previousLabel"
                @click="goBy(-1)"
            >
                <ChevronLeftIcon class="rtl:-scale-x-100" />
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :aria-label="nextLabel"
                @click="goBy(1)"
            >
                <ChevronRightIcon class="rtl:-scale-x-100" />
            </Button>
            <component :is="titleAs" data-slot="calendar-view-title" :class="CALENDAR_TITLE">{{
                title
            }}</component>
            <span
                v-if="weekNumbers && (compact || (view !== 'month' && !monthAgenda))"
                :class="CALENDAR_TITLE_WEEK"
                >{{ weekNumberLabel }}</span
            >
            <SegmentedChoice
                v-if="!compact && viewOptions.length > 1"
                :class="CALENDAR_SWITCH"
                :model-value="view"
                :options="viewOptions"
                :group-label="labels.calendarViewViews"
                testid-prefix="calendar-view-switch"
                @update:model-value="askView"
            />
        </div>

        <div v-if="wall" data-slot="calendar-view-wall" :class="CALENDAR_WALL">
            <div :class="CALENDAR_WALL_TITLE_ROW">
                <component
                    :is="titleAs"
                    data-slot="calendar-view-title"
                    :class="CALENDAR_WALL_TITLE"
                    >{{ title }}</component
                >
                <span v-if="weekNumbers" :class="cn(CALENDAR_TITLE_WEEK, CALENDAR_WALL_WEEK)">{{
                    weekNumberLabel
                }}</span>
            </div>
            <div
                data-slot="calendar-view-wall-days"
                :class="cn(CALENDAR_WALL_DAYS, calendarWallStack(wallDays.length).days)"
                :style="{ '--brix-calendar-days': String(wallDays.length) }"
            >
                <section
                    v-for="entry in wallDays"
                    :key="entry.day"
                    data-slot="calendar-view-wall-day"
                    :data-day="entry.day"
                    :data-today="entry.day === wallToday ? '' : undefined"
                    :aria-labelledby="wallHeadingId(entry.day)"
                    :class="
                        cn(
                            CALENDAR_WALL_DAY,
                            calendarWallStack(wallDays.length).day,
                            entry.day === wallToday && CALENDAR_WALL_TODAY,
                        )
                    "
                >
                    <div :class="CALENDAR_WALL_HEAD">
                        <component
                            :is="subHeading"
                            :id="wallHeadingId(entry.day)"
                            :class="
                                cn(
                                    CALENDAR_WALL_HEADING,
                                    entry.day === wallToday && CALENDAR_WALL_HEADING_TODAY,
                                )
                            "
                            :aria-describedby="describedBy(entry.day, 'heading')"
                            >{{ text.weekdayName?.(entry.day) ?? text.weekday(entry.day) }}{{ ' '
                            }}<span
                                :class="
                                    cn(
                                        CALENDAR_WALL_DATE,
                                        entry.day === wallToday && CALENDAR_WALL_HEADING_TODAY,
                                    )
                                "
                                >{{ text.shortDay?.(entry.day) ?? text.day(entry.day) }}</span
                            ><template v-if="entry.day === wallToday">{{ ' ' }}</template
                            ><Badge
                                v-if="entry.day === wallToday"
                                tone="neutral"
                                :class="CALENDAR_WALL_TODAY_BADGE"
                                >{{ labels.calendarViewTodayLabel }}</Badge
                            ></component
                        >
                        <div
                            v-if="$slots['day-header']"
                            :id="headId(entry.day, 'heading')"
                            data-slot="calendar-view-day-header"
                            data-kind="heading"
                            aria-hidden="true"
                            :class="CALENDAR_WALL_HEADER"
                            @vue:mounted="readHeadsSoon"
                            @vue:updated="readHeadsSoon"
                        >
                            <slot name="day-header" v-bind="wallHeadScope(entry.day)" />
                        </div>
                    </div>
                    <ol v-if="entry.pieces.length > 0" :class="CALENDAR_WALL_LIST">
                        <li
                            v-for="piece in entry.pieces"
                            :key="String(piece.event.id)"
                            data-slot="calendar-view-event"
                            data-kind="wall"
                            :data-tone="toneParts(piece.event.tone).name"
                            :data-event="String(piece.event.id)"
                            :data-state="piece.event.state"
                            :data-now="wallState(piece) ?? undefined"
                            :class="
                                cn(
                                    CALENDAR_WALL_ITEM,
                                    piece.event.state === 'tentative' && CALENDAR_WALL_TENTATIVE,
                                )
                            "
                            :style="toneParts(piece.event.tone).style"
                        >
                            <span :class="CALENDAR_WALL_TIME"
                                ><time :datetime="wallDateTime(piece)"
                                    ><bdi dir="ltr">{{
                                        calendarPieceTime(piece, text, labels.calendarViewAllDay)
                                    }}</bdi></time
                                ><Badge
                                    v-if="wallState(piece) === 'now'"
                                    tone="neutral"
                                    :class="CALENDAR_WALL_NOW_BADGE"
                                    >{{ labels.calendarViewNow }}</Badge
                                ><slot
                                    v-if="$slots['event-status']"
                                    name="event-status"
                                    :event="piece.event"
                            /></span>
                            <span
                                :class="
                                    cn(
                                        CALENDAR_WALL_NAME,
                                        wallState(piece) === 'ended' && CALENDAR_WALL_ENDED,
                                        piece.event.state === 'cancelled' && CALENDAR_CANCELLED,
                                    )
                                "
                                ><Content
                                    v-if="$slots['event-content']"
                                    :scope="{
                                        event: piece.event,
                                        view,
                                        day: entry.day,
                                        kind: 'wall',
                                    }"
                                /><template v-else>{{ piece.event.title }}</template></span
                            >
                            <span v-if="piece.event.detail" :class="CALENDAR_WALL_DETAIL">{{
                                piece.event.detail
                            }}</span>
                            <span v-if="wallHidden(piece.event)" :class="CALENDAR_STATUS">{{
                                wallHidden(piece.event)
                            }}</span>
                        </li>
                    </ol>
                    <p v-else :class="CALENDAR_WALL_EMPTY">{{ labels.calendarViewEmptyTitle }}</p>
                </section>
            </div>
        </div>

        <div v-else-if="compact" :class="CALENDAR_BOX">
            <CalendarStrip
                :label="text.title('week', date, weekStartDay)"
                :days="stripDays"
                @choose="chooseDay"
                @page="(n: -1 | 1) => askDate(calendarStep('week', date, n))"
            />
            <CalendarDayList
                :day="date"
                :view="view"
                :content="$slots['event-content'] ? drawContent : undefined"
                :heading="text.dayName(date)"
                :today="date === today"
                :today-label="labels.calendarViewTodayLabel"
                :heading-as="subHeading"
                :empty-title-as="emptyTitleAs"
                :rows="dayRows"
                :empty-title="labels.calendarViewEmptyTitle"
                :empty-text="formatLabel(labels.calendarViewEmptyDay, { day: text.dayName(date) })"
                :header-id="$slots['day-header'] ? headId(date, 'heading') : undefined"
                :header-described="describedBy(date, 'heading') !== undefined"
                @open="openEvent"
            >
                <template v-if="$slots['day-header']" #day-header
                    ><slot name="day-header" v-bind="headScope(date, 'heading')"
                /></template>
                <template v-if="$slots['event-status']" #event-status="{ event }"
                    ><slot name="event-status" :event="event"
                /></template>
            </CalendarDayList>
        </div>

        <div
            v-else-if="view === 'month'"
            ref="grid"
            role="grid"
            data-slot="calendar-view-grid"
            :aria-label="title"
            :class="CALENDAR_BOX"
            @keydown="onGridKeydown"
        >
            <div
                role="row"
                :class="cn(weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS, CALENDAR_HEAD)"
            >
                <span v-if="weekNumbers" role="columnheader" :class="CALENDAR_HEAD_CELL">
                    <span class="sr-only">{{ labels.calendarViewWeek }}</span>
                </span>
                <span
                    v-for="name in weekdays"
                    :key="name"
                    role="columnheader"
                    :class="CALENDAR_HEAD_CELL"
                    >{{ name }}</span
                >
            </div>
            <div
                v-for="row in month"
                :key="row.days[0]!.day"
                role="row"
                data-slot="calendar-view-week"
                :class="
                    cn(
                        weekNumbers ? CALENDAR_COLUMNS_WEEKS : CALENDAR_COLUMNS,
                        CALENDAR_WEEK,
                        twoLines && CALENDAR_WEEK_SIX,
                    )
                "
                :style="
                    showAllEvents || threeLines
                        ? { gridTemplateRows: monthWeekTracks(weekLanes(row)) }
                        : undefined
                "
            >
                <span
                    v-if="weekNumbers"
                    role="rowheader"
                    data-slot="calendar-view-week-number"
                    :aria-label="
                        formatLabel(labels.calendarViewWeekNumber, {
                            n: weekNumberOf(row.days[0]!.day),
                        })
                    "
                    :class="CALENDAR_WEEK_NUMBER"
                    >{{ weekNumberOf(row.days[0]!.day) }}</span
                >
                <div
                    v-for="(cell, col) in row.days"
                    :key="cell.day"
                    role="gridcell"
                    data-slot="calendar-view-day"
                    :data-day="cell.day"
                    :data-today="cell.day === today ? '' : undefined"
                    :data-outside="cell.outside ? '' : undefined"
                    :aria-current="cell.day === today ? 'date' : undefined"
                    :aria-label="dayName(cell.day, cell.all.length)"
                    :tabindex="cell.day === activeDay ? 0 : -1"
                    :class="cn(CALENDAR_DAY, col === 0 && !weekNumbers && CALENDAR_DAY_FIRST)"
                    :aria-describedby="describedBy(cell.day, 'cell')"
                    @focusin="onDayFocus(cell.day)"
                    @click="onCellClick(cell.day, $event)"
                >
                    <DayHead :on="!!$slots['day-header']"
                        ><span
                            aria-hidden="true"
                            :class="
                                cn(
                                    CALENDAR_DAY_NUMBER,
                                    cell.outside && CALENDAR_DAY_NUMBER_OUTSIDE,
                                    cell.day === today && CALENDAR_TODAY_RING,
                                )
                            "
                            >{{ text.dayNumber(cell.day) }}</span
                        ><span
                            v-if="$slots['day-header']"
                            :id="headId(cell.day, 'cell')"
                            data-slot="calendar-view-day-header"
                            data-kind="cell"
                            aria-hidden="true"
                            :class="CALENDAR_DAY_HEADER"
                            ><slot
                                name="day-header"
                                v-bind="headScope(cell.day, 'cell', cell.outside)" /></span
                    ></DayHead>
                    <CalendarEventButton
                        v-for="item in cell.rows"
                        :key="String(item.event.id)"
                        :kind="item.kind"
                        :event="item.event"
                        view="month"
                        :day="cell.day"
                        :content="$slots['event-content'] ? drawContent : undefined"
                        :href="hrefOf(item.event)"
                        :name="eventName(item.event, cell.day)"
                        :time="
                            item.kind !== 'timed'
                                ? ''
                                : item.lanes !== 1
                                  ? calendarEventTime(item.event, text, labels.calendarViewAllDay)
                                  : rowTime(item.event)
                        "
                        :lanes="item.lanes"
                        :tabindex="cell.day === activeDay ? 0 : -1"
                        :row="item.row"
                        :starts="item.starts"
                        :ends="item.ends"
                        :joins-before="item.joinsBefore"
                        :joins-after="item.joinsAfter"
                        :lead="item.lead"
                        :reach="item.reach"
                        @open="openEvent"
                    />
                    <PopoverPanel
                        v-if="cell.moreRow !== null"
                        :class="CALENDAR_MORE_PANEL"
                        :open="openMore === cell.day"
                        @update:open="(open: boolean) => setMore(cell.day, open)"
                    >
                        <template #trigger>
                            <button
                                type="button"
                                data-slot="calendar-view-more"
                                :aria-label="
                                    formatLabel(labels.calendarViewMoreName, {
                                        count: cell.hidden,
                                        day: text.dayName(cell.day),
                                    })
                                "
                                :tabindex="cell.day === activeDay ? 0 : -1"
                                :class="CALENDAR_MORE"
                                :style="{ gridRow: String(cell.moreRow + 2) }"
                            >
                                {{ formatLabel(labels.calendarViewMore, { count: cell.hidden }) }}
                            </button>
                        </template>
                        <template #panel>
                            <p
                                :class="CALENDAR_MORE_HEADING"
                                :aria-describedby="describedBy(cell.day, 'heading')"
                            >
                                {{ text.dayName(cell.day) }}
                            </p>
                            <div
                                v-if="$slots['day-header']"
                                :id="headId(cell.day, 'heading')"
                                data-slot="calendar-view-day-header"
                                data-kind="heading"
                                aria-hidden="true"
                                :class="cn(CALENDAR_HEADING_HEADER, CALENDAR_MORE_HEADER)"
                                @vue:mounted="readHeadsSoon"
                                @vue:updated="readHeadsSoon"
                            >
                                <slot
                                    name="day-header"
                                    v-bind="headScope(cell.day, 'heading', cell.outside)"
                                />
                            </div>
                            <ul :class="CALENDAR_MORE_LIST">
                                <li v-for="item in cell.all" :key="String(item.id)">
                                    <component
                                        :is="rowOf(item, openFromList).is"
                                        v-bind="rowOf(item, openFromList).bind"
                                        data-slot="calendar-view-event"
                                        data-kind="timed"
                                        :data-lines="item.detail ? '2' : undefined"
                                        :data-tone="toneParts(item.tone).name"
                                        :data-state="item.state"
                                        :data-event="String(item.id)"
                                        :aria-label="eventName(item, cell.day)"
                                        :class="
                                            cn(
                                                CALENDAR_ROW,
                                                'w-full',
                                                item.detail && CALENDAR_ROW_TWO,
                                            )
                                        "
                                        @click="
                                            hrefOf(item) === undefined
                                                ? undefined
                                                : closeMore($event)
                                        "
                                    >
                                        <span
                                            :class="
                                                cn(
                                                    CALENDAR_DOT,
                                                    toneParts(item.tone).dot,
                                                    item.state === 'tentative' &&
                                                        CALENDAR_DOT_TENTATIVE,
                                                    item.state === 'tentative' &&
                                                        tentativeDotInk(toneParts(item.tone).name),
                                                )
                                            "
                                            :style="
                                                ownsStyle(toneParts(item.tone).name)
                                                    ? toneParts(item.tone).style
                                                    : undefined
                                            "
                                        />
                                        <span v-if="!item.detail" :class="CALENDAR_TIME">{{
                                            calendarEventTime(item, text, labels.calendarViewAllDay)
                                        }}</span>
                                        <span
                                            :class="
                                                cn(
                                                    CALENDAR_LABEL,
                                                    item.state === 'cancelled' &&
                                                        CALENDAR_CANCELLED,
                                                )
                                            "
                                            ><Content
                                                v-if="$slots['event-content']"
                                                :scope="{
                                                    event: item,
                                                    view: 'month',
                                                    day: cell.day,
                                                    kind: 'timed',
                                                }"
                                            /><template v-else>{{ item.title }}</template></span
                                        >
                                        <span v-if="item.detail" :class="CALENDAR_ROW_DETAIL">{{
                                            `${calendarEventTime(item, text, labels.calendarViewAllDay)} · ${item.detail}`
                                        }}</span>
                                    </component>
                                </li>
                            </ul>
                        </template>
                    </PopoverPanel>
                </div>
            </div>
        </div>

        <div v-else-if="hoursView && week" :class="CALENDAR_BOX">
            <div :class="CALENDAR_WEEK_SCROLL">
                <div aria-hidden="true" :class="CALENDAR_HOURS">
                    <div :class="CALENDAR_HOURS_HEAD" :style="{ height: hoursHeadHeight(lanes) }">
                        {{ labels.calendarViewAllDay }}
                    </div>
                    <div
                        v-for="(hour, i) in hourList"
                        :key="hour"
                        :class="cn(CALENDAR_HOUR, i === 0 && CALENDAR_HOUR_FIRST)"
                    >
                        {{ hour }}
                    </div>
                </div>
                <div
                    ref="grid"
                    role="grid"
                    data-slot="calendar-view-grid"
                    :aria-label="title"
                    :class="CALENDAR_WEEK_GRID"
                    :style="daysStyle"
                    @keydown="onGridKeydown"
                    @keyup="onGridKeyup"
                    @focusout="onCarryFocusout"
                >
                    <div role="row" class="contents">
                        <div
                            v-for="(day, col) in week.days"
                            :key="day"
                            role="gridcell"
                            data-slot="calendar-view-day"
                            :data-day="day"
                            :data-today="day === today ? '' : undefined"
                            :aria-current="day === today ? 'date' : undefined"
                            :aria-label="
                                dayName(
                                    day,
                                    week.cells[col]!.all.length +
                                        week.timed.filter((t) => t.day === col).length,
                                )
                            "
                            :tabindex="day === activeDay ? 0 : -1"
                            :class="CALENDAR_COLUMN"
                            :style="{ gridRow: '1', gridColumn: String(col + 1) }"
                            :aria-describedby="describedBy(day, 'column')"
                            @focusin="onDayFocus(day)"
                        >
                            <div :class="CALENDAR_COLUMN_HEAD">
                                <div
                                    aria-hidden="true"
                                    :class="
                                        cn(
                                            CALENDAR_COLUMN_DAY,
                                            $slots['day-header'] && CALENDAR_COLUMN_DAY_TWO,
                                        )
                                    "
                                >
                                    {{ text.weekday(day)
                                    }}<b
                                        :class="
                                            cn(
                                                CALENDAR_COLUMN_NUMBER,
                                                day === today && CALENDAR_TODAY_RING,
                                            )
                                        "
                                        >{{ text.dayNumber(day) }}</b
                                    ><span
                                        v-if="$slots['day-header']"
                                        :id="headId(day, 'column')"
                                        data-slot="calendar-view-day-header"
                                        data-kind="column"
                                        aria-hidden="true"
                                        :class="CALENDAR_COLUMN_HEADER"
                                        ><slot name="day-header" v-bind="headScope(day, 'column')"
                                    /></span>
                                </div>
                                <div
                                    :class="CALENDAR_ALL_DAY"
                                    :style="{
                                        height: allDayRowHeight(lanes),
                                        gridTemplateRows: allDayRowTracks(lanes),
                                    }"
                                >
                                    <CalendarEventButton
                                        v-for="item in week.cells[col]!.rows"
                                        :key="String(item.event.id)"
                                        kind="bar"
                                        :event="item.event"
                                        :view="view"
                                        :day="day"
                                        :content="$slots['event-content'] ? drawContent : undefined"
                                        :href="hrefOf(item.event)"
                                        :name="eventName(item.event, day)"
                                        :tabindex="day === activeDay ? 0 : -1"
                                        :row="item.row"
                                        :row-base="1"
                                        :starts="item.starts"
                                        :ends="item.ends"
                                        :joins-before="item.joinsBefore"
                                        :joins-after="item.joinsAfter"
                                        :lead="item.lead"
                                        :reach="item.reach"
                                        :titled="item.reach === 1"
                                        @open="openEvent"
                                    />
                                </div>
                            </div>
                            <div
                                :ref="(element) => setBody(day, element)"
                                :class="CALENDAR_HOURS_BODY"
                                :style="{ height: `${(lastHour - firstHour) * 40}px` }"
                                @pointerdown="(event: PointerEvent) => pressHours(event, day)"
                                @click="(event: MouseEvent) => clickHours(event, day)"
                            >
                                <CalendarEventButton
                                    v-for="block in hourBlocks(col)"
                                    :key="String(block.event.id)"
                                    kind="block"
                                    :event="block.event"
                                    :block-lines="threeLines ? 3 : 1"
                                    :view="view"
                                    :day="day"
                                    :content="$slots['event-content'] ? drawContent : undefined"
                                    :href="hrefOf(block.event)"
                                    :name="eventName(block.event, day)"
                                    :time="
                                        carry !== null && carry.id === String(block.event.id)
                                            ? carryTime
                                            : calendarEventTime(
                                                  block.event,
                                                  text,
                                                  labels.calendarViewAllDay,
                                              )
                                    "
                                    :tabindex="day === activeDay ? 0 : -1"
                                    :starts="!block.startsBefore"
                                    :ends="!block.endsAfter"
                                    :top="blockBox(block.top, block.height).top"
                                    :height="blockBox(block.top, block.height).height"
                                    :column="block.column"
                                    :columns="block.columns"
                                    :editable="editableBlock(block)"
                                    :ghost="
                                        proposal !== null &&
                                        proposal.id === String(block.event.id) &&
                                        editableBlock(block)
                                    "
                                    :active="activeEvent === String(block.event.id)"
                                    :lifted="carry !== null && carry.id === String(block.event.id)"
                                    :described-by="
                                        editableBlock(block) ? instructionsId : undefined
                                    "
                                    @open="openEvent"
                                    @activate="activeEvent = String(block.event.id)"
                                    @press="
                                        (event: PointerEvent, resize: boolean) =>
                                            pressBlock(event, String(block.event.id), resize)
                                    "
                                />
                                <CalendarMark
                                    v-if="mark !== null && mark.day === day"
                                    :time="markTime"
                                    :label="labels.calendarViewNewEvent"
                                    :top="blockBox(mark.start, mark.end - mark.start).top"
                                    :height="blockBox(mark.start, mark.end - mark.start).height"
                                />
                                <div
                                    v-if="proposal !== null && proposal.day === day && copyLook"
                                    aria-hidden="true"
                                    data-slot="calendar-view-copy"
                                    :class="cn(CALENDAR_COPY, CALENDAR_LIFTED)"
                                    :style="copyBox"
                                >
                                    <div
                                        :ref="fillCopy"
                                        :class="copyLook.look"
                                        :style="copyLook.style"
                                    />
                                </div>
                                <span
                                    v-if="nowTop !== null && day === today"
                                    aria-hidden="true"
                                    data-slot="calendar-view-now"
                                    :class="CALENDAR_NOW"
                                    :style="{ top: `${nowTop}px` }"
                                    ><span :class="CALENDAR_NOW_DOT"
                                /></span>
                            </div>
                        </div>
                    </div>
                    <div
                        aria-hidden="true"
                        :class="CALENDAR_RUN_ON_LAYER"
                        :style="{ gridRow: '1', gridColumn: '1 / -1' }"
                    >
                        <span
                            v-for="runOn in runOnTitles"
                            :key="runOn.key"
                            data-slot="calendar-view-run-on"
                            :class="cn(CALENDAR_RUN_ON_TITLE, runOn.ink)"
                            :style="runOn.style"
                            ><Content
                                v-if="$slots['event-content']"
                                :scope="{
                                    event: runOn.event,
                                    view,
                                    day: runOn.day,
                                    kind: 'bar',
                                }"
                            /><template v-else>{{ runOn.text }}</template></span
                        >
                    </div>
                </div>
            </div>
        </div>

        <div v-else-if="view === 'agenda'" :class="CALENDAR_AGENDA">
            <EmptyState
                v-if="agenda.length === 0"
                :title="labels.calendarViewEmptyTitle"
                :title-as="subHeading"
                :description="emptyText"
            />
            <section
                v-for="entry in agenda"
                :key="entry.day"
                data-slot="calendar-view-agenda-day"
                :data-day="entry.day"
            >
                <component
                    :is="subHeading"
                    :class="agendaDayClass(describedBy(entry.day, 'heading') !== undefined)"
                    :aria-describedby="describedBy(entry.day, 'heading')"
                    >{{ text.dayName(entry.day)
                    }}<Badge v-if="entry.day === today" tone="neutral">{{
                        labels.calendarViewTodayLabel
                    }}</Badge></component
                >
                <div
                    v-if="$slots['day-header']"
                    :id="headId(entry.day, 'heading')"
                    data-slot="calendar-view-day-header"
                    data-kind="heading"
                    aria-hidden="true"
                    :class="CALENDAR_HEADING_HEADER"
                >
                    <slot name="day-header" v-bind="headScope(entry.day, 'heading')" />
                </div>
                <ol :class="CALENDAR_AGENDA_LIST">
                    <li v-for="piece in entry.pieces" :key="String(piece.event.id)">
                        <component
                            :is="rowOf(piece.event, openEvent).is"
                            v-bind="rowOf(piece.event, openEvent).bind"
                            data-slot="calendar-view-event"
                            data-kind="agenda"
                            :data-tone="toneParts(piece.event.tone).name"
                            :data-event="String(piece.event.id)"
                            :aria-label="eventName(piece.event, entry.day, piece)"
                            :class="CALENDAR_AGENDA_ROW"
                        >
                            <span :class="CALENDAR_AGENDA_TIME">{{
                                calendarPieceTime(piece, text, labels.calendarViewAllDay)
                            }}</span>
                            <span
                                :class="cn(CALENDAR_AGENDA_DOT, toneParts(piece.event.tone).dot)"
                                :style="
                                    ownsStyle(toneParts(piece.event.tone).name)
                                        ? toneParts(piece.event.tone).style
                                        : undefined
                                "
                            />
                            <span :class="CALENDAR_LABEL"
                                ><Content
                                    v-if="$slots['event-content']"
                                    :scope="{
                                        event: piece.event,
                                        view: 'agenda',
                                        day: entry.day,
                                        kind: 'agenda',
                                    }"
                                /><template v-else>{{ piece.event.title }}</template></span
                            >
                            <span v-if="$slots['event-status']"
                                ><slot name="event-status" :event="piece.event"
                            /></span>
                            <span v-if="piece.event.detail" :class="CALENDAR_AGENDA_DETAIL">{{
                                piece.event.detail
                            }}</span>
                        </component>
                    </li>
                </ol>
            </section>
        </div>

        <CalendarHint
            v-if="carry !== null"
            :labels="{
                move: labels.sortableListHintMove,
                day: labels.calendarViewHintDay,
                end: labels.calendarViewHintEnd,
                drop: labels.sortableListHintDrop,
                cancel: labels.sortableListHintCancel,
                space: labels.sortableListKeySpace,
            }"
        />
        <span v-if="editable && hoursView && !wall" :id="instructionsId" :class="CALENDAR_STATUS">{{
            labels.calendarViewInstructions
        }}</span>
        <span
            v-if="!wall"
            data-slot="calendar-view-status"
            role="status"
            aria-live="polite"
            :class="CALENDAR_STATUS"
            >{{ status }}</span
        >
    </div>
</template>
