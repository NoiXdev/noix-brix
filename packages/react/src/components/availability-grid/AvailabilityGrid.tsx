import {
    AVAILABILITY_GRID_LABELS,
    PRESENCE_WORD_KEYS,
    addDays,
    addMonths,
    availabilityAxis,
    availabilityCellMove,
    availabilityConflicts,
    availabilityDayAt,
    availabilityDayBlocks,
    availabilityDayPlaces,
    isWeekendDay,
    scrollToInlineStart,
    weekendDays,
    availabilityDayEntryCap,
    availabilityDayLabelFits,
    availabilityDayMarks,
    availabilityDayMarkTone,
    availabilityDayWidth,
    availabilityDayColumns,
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
    type AvailabilityAxis,
    type AvailabilityAxisRange,
    type AvailabilityCellKey,
    type AvailabilityDayBlocks,
    type AvailabilityDayMarkTone,
    type AvailabilityConflict,
    type AvailabilityDayState,
    type AvailabilityEntry,
    type AvailabilityKey,
    type AvailabilitySlot,
    type BreakpointName,
    type DragState,
    type TimelineFocusBlock,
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
    AvailabilityBlockPress,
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
    /**
     * A press on a row's empty time, or on a day: the row, the instant (on the snap grid, or the
     * day's first free working instant) and its day. Giving it turns a press from placing the range into this.
     */
    onSlotPress?: (slot: AvailabilitySlot) => void;
    /**
     * A press on a block: its row and the block as given. Giving it draws every block of the hours
     * and of a phone's bars as a button, the blocks one tab stop, and in the day columns each day's
     * blocks as entries.
     */
    onBlockPress?: (press: AvailabilityBlockPress) => void;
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
    /**
     * What the compact layout draws: `bars`, one bar per row over `compactHours` of one day, or
     * `stacked`, the full layout's hours or day columns with each name on a line above its row,
     * which stays in view while they scroll.
     */
    compactLayout?: 'bars' | 'stacked';
    /** The language days and times are written in; the provided one, else the document's. */
    locale?: string;
    /**
     * Draws the toolbar: Today, Previous, Next, the title and the zone. `false` draws none, and the
     * caller moves the grid through `date` and draws its own heading; the table's caption still
     * names the days and the zone.
     */
    toolbar?: boolean;
    /** The toolbar title's element; nothing without the toolbar. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /**
     * Px an hour of the full layout's hours, the same for one day and for several, at least 24;
     * unset, 56 for one day and 40 for several. The phone's bars and the day columns keep theirs.
     */
    hourWidth?: number;
    /** `hours` draws the hours of `days` days; `days` one column per day (full layout only). */
    scale?: 'hours' | 'days';
    /** With `scale="days"`: the month `date` falls in, or this many days from `date` (1 to 62). */
    dayColumns?: 'month' | number;
    /**
     * With `scale="days"`: what a day's entries print. `start` is the block's start time as the
     * grid writes it (a block that began on an earlier day prints "cont."), `title` its title or
     * its kind's word, and a function the string it returns, which also leads the entry's name. A
     * label draws the entries whether or not `onBlockPress` is given, and is printed only where
     * the column is 42px or wider. Unset, entries print nothing.
     */
    dayLabel?: 'start' | 'title' | ((block: AvailabilityBlock) => string);
    /**
     * With `scale="days"`: px a day column at the 16px root size, at least 36; unset, 36, and while
     * `dayLabel` is set 56 where the grid's time is written on a 24-hour clock and 72 where it is a
     * 12-hour one. The grid writes it in rem, so it grows with a reader's larger default text, and
     * without a language given (`locale`, or a provided one) a server renders 56 and the 12-hour
     * width follows once mounted.
     */
    dayWidth?: number;
    /**
     * With `scale="days"`: the places a day has for entries and "+n", 2 to 6 (2 by default),
     * rounded down; a value that is not finite gives 2. A row is 16px and 16px a place, so every
     * row grows alike; a day with more blocks than places draws one less and "+n" in the last.
     */
    dayEntries?: number;
    /**
     * With `scale="days"`: makes a row only as tall as its fullest shown day needs, from two places
     * to `dayEntries`, so a quiet row stays low; a row's height then changes with its days. Off,
     * every row has `dayEntries` places.
     */
    fitDayRows?: boolean;
    /**
     * With `scale="days"`: lets a day its bookings cover call `onSlotPress` too, with the first
     * instant of its working window outside its closures, for a caller that warns about an overlap
     * instead of refusing it. A closed day and one with no working hours still take no press.
     */
    pressCoveredDays?: boolean;
    /**
     * What the full and the stacked layout open at, next to the names, where the range is wider than
     * the box: `'now'`, a day ('YYYY-MM-DD') or an instant. The day columns open on its day; the
     * hours on that day's start, or on the hour before the instant where it would be out of view.
     * Applied once the days shown are drawn, which takes a row: on mount, or when the first rows
     * arrive. Applied again when the days shown, the scale or the layout change, and when rows come
     * back after there were none; never while the reader scrolls the same days, for other rows, or
     * when this value alone changes. A target the grid does not show moves nothing. Only the grid's
     * own scroller moves.
     */
    initialScroll?: 'now' | (string & {}) | number;
    /**
     * Replaces the name cell's two lines, on a phone too (not the avatar). Its content is read as
     * written and may hold a control; the row header keeps the row's name, secondary line and
     * presence word as its name.
     */
    row?: ReactNode | ((scope: { row: AvailabilityRow }) => ReactNode);
    /** Replaces the empty state's title and text. */
    empty?: ReactNode | (() => ReactNode);
}

type Grip = 'time' | 'length' | 'band' | 'start' | 'end';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

const BLOCK_SLOT = '[data-slot="availability-grid-block"]';
const BLOCK_KINDS = new Set<string>(['busy', 'tentative', 'out-of-office']);
const CLOSURE_SLOT = '[data-slot="availability-grid-closure"]';
/** A day cell's own controls: its entries, "+n", and the list's panel where it is drawn in place. */
const ENTRY_SLOT =
    '[data-slot="availability-grid-day-entry"], [data-slot="availability-grid-day-more"], [data-slot="popover-panel"]';

/**
 * A size of the day columns in rem: their px at the 16px root, as the rest of the grid is written,
 * so a reader's larger default text grows the columns, rows and places alike.
 */
function rem(px: number): string {
    return `${px / 16}rem`;
}

/** Whether a drag ended under 300ms ago: the click that ends it is no press. */
function justDropped(at: number): boolean {
    return Date.now() - at < 300;
}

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

function cellKeyOf(event: ReactKeyboardEvent, rtl: boolean): AvailabilityCellKey | null {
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

/** A day's marks: each label with its tone, the tone of its one dot, and the labels as said. */
interface DayMarks {
    labels: { label: string; tone: AvailabilityDayMarkTone }[];
    tone: AvailabilityDayMarkTone;
    words: string;
}

/** A day's entry as drawn. */
interface DayEntry {
    index: number;
    kind: string;
    /** Its untitled look, or its titled one while it prints a label. */
    look: string;
    /** Its untitled look, for its dot in the day's list. */
    dot: string;
    style: CSSProperties;
    /** Its `top` in the cell: 4px, and 16px more a place. */
    top: string;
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

interface DayCell {
    day: string;
    /** The day's blocks, while a day draws them as entries. */
    blocks: AvailabilityDayBlocks | null;
    /** The entries it draws, and every block of its list. */
    entries: DayEntry[];
    listed: DayEntry[];
    /** The day's marks and the tone of its one dot; `null` where it has none. */
    marks: DayMarks | null;
    state: AvailabilityDayState | 'hidden';
    busyShare: number;
    closedShare: number;
    words: string;
    /** The instant a press on the day creates at; `null` when there is none. */
    start: string | null;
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
 * THE TOOLBAR is the calendar view's: Today, Previous and Next move `date` (said through
 * `onDateChange`), and carry a range that was on the shown days by as many days, its times kept.
 * The hours step by the days they show: one day ("Previous day"), seven ("Previous week"), or
 * any other count ("Previous days: 3"); a phone shows one day and steps by one. The day columns
 * step by their month or their count. `toolbar` set to `false` draws no toolbar at all: the
 * caller drives `date` (`onDateChange`) and draws its own heading, and the table's caption, the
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
 * short is a tooltip's trigger (`onlyWhenTruncated`, `as="label"`): while it is cut it takes a tab
 * stop and shows the whole name on hover and on keyboard focus. `row` replaces a phone's name and
 * secondary line too, and then no tooltip is drawn. What `row` draws is read as written, in both
 * layouts, so a control in it is a tab stop that is announced (a tap control that shows a long
 * name, say); the row header is still named by the row's name, secondary line and presence word.
 *
 * CREATE ON A PRESS: given `onSlotPress`, a press on a row's empty time (a click, not a drag) calls
 * it with `{ rowId, start, day }`: the row, the instant on the `snap` grid at or before the press
 * (never earlier than the end of a block just before it) and its day. It moves no range; the caller
 * creates what it wants there. Without it a press places the range, as before. A press on a block
 * (of any kind) or a closure, on a row that does not show its calendar, or on a disabled grid calls
 * nothing. The hours have no tab stop per slot, so a keyboard creates through the caller's own
 * control (the day columns have one).
 *
 * OPEN A BLOCK: given `onBlockPress`, every block of the hours on the full layout is a button named
 * by its row and the words the row's cell would say for it (its kind, times and title, its day with
 * several, and the overlap where the range overlaps it), which its tooltip shows; the cell then
 * leaves its blocks out, and the blocks are drawn in time order. A press on it (a click, not the
 * release of a drag, or Enter, once however long it is held) calls it with `{ row, block }`, both
 * as given, so the caller finds its own record by the block's `id`. It moves no range and is no
 * slot press. The blocks are one tab stop with a roving `tabIndex`, as a timeline row's are:
 * ArrowLeft and ArrowRight go to the block before or after in its row in the reading direction,
 * ArrowUp and ArrowDown to the nearest row holding a block, at the block closest in time, Home and
 * End to the row's first and last, and every key clamps; a block that crosses days is one stop per
 * day it is drawn on, and it is remembered by the block's `id` where given, else by its index. The
 * stop sits before the range's handles. A disabled grid's blocks keep their stop and press nothing:
 * they are `aria-disabled` and not faded, because fading halves a title's ink
 * (`AVAILABILITY_BLOCK_BUTTON` gives the figure). While the range can be moved, within about 5px of
 * one of its edges the edge's grip lies over the block and takes the press, moving that edge. The
 * focus ring is the recipe's outset one, read beyond its gap. Without it the blocks are drawn as
 * before.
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
    onSlotPress,
    onBlockPress,
    now,
    disabled = false,
    invalid = false,
    layout = 'auto',
    compactBelow = 'sm',
    compactLayout = 'bars',
    hourWidth,
    locale: localeProp,
    toolbar = true,
    titleAs: TitleTag = 'h2',
    scale = 'hours',
    dayColumns = 'month',
    dayLabel,
    dayWidth,
    dayEntries,
    fitDayRows = false,
    pressCoveredDays = false,
    initialScroll,
    row: rowSlot,
    empty,
    className,
    ...rest
}: AvailabilityGridProps) {
    const labels = useFamilyLabels(AVAILABILITY_GRID_LABELS);
    const uid = useId();
    const captionId = `${uid}-caption`;
    /** The id of the hidden name a row header is labelled by when `row` draws its content. */
    const nameId = (layout: 'c' | 'f', index: number): string => `${uid}-${layout}name-${index}`;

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
    /** Whether the grid has a phone's room: as bars (`compact`), or with its names above (`stacked`). */
    const narrow = layout === 'compact' || (layout !== 'full' && !wide);
    const stacked = narrow && compactLayout === 'stacked';
    const compact = narrow && !stacked;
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
    /** The timeline's width at full width: 56px an hour for one day, 40px for several, or `hourWidth`. */
    const timelineWidth = (axis.total / 60) * availabilityHourWidth(axis.days.length, hourWidth);
    const percent = (minutes: number) => `${(minutes / axis.total) * 100}%`;
    const box = (from: number, to: number): CSSProperties => ({
        insetInlineStart: percent(from),
        width: percent(to - from),
    });

    /** The day columns: on the full and the stacked layout, where a phone's bars keep their hours. */
    const dayScale = scale === 'days' && !compact;
    /** Whether blocks are buttons: a listener is given, on the hours and on a phone's bars. */
    const blocksPressable = onBlockPress !== undefined && !dayScale;
    /** Whether a day's entries are buttons: a listener is given, in the day columns. */
    const entriesPressable = onBlockPress !== undefined && dayScale;
    /**
     * Whether a day draws its blocks as entries, in place of the share bar: a listener is given, or
     * a label is asked for (#264, 4-4 A), which without a listener draws them as lines of the cell.
     */
    const drawsEntries = dayScale && (onBlockPress !== undefined || dayLabel !== undefined);
    const columns = useMemo(() => availabilityDayColumns(date, dayColumns), [date, dayColumns]);
    const byMonth = dayColumns === 'month' || !Number.isFinite(dayColumns);
    /** The places a day has for entries and "+n" (`dayEntries`). */
    const dayCap = availabilityDayEntryCap(dayEntries);
    /**
     * A day column's px: `dayWidth`, else 36, or with a label 56 or 72 by the clock the grid's time
     * is written on. Where no language is given (`locale`, or a provided one), the runtime's clock
     * is read only once mounted, so a server and the first client render agree on 56.
     */
    const dayWidthPx = availabilityDayWidth(
        dayWidth,
        dayLabel !== undefined,
        Boolean(localeProp || provided || mounted) && availabilityTwelveHour(locale),
    );
    /** Whether a day's entries print their label: one is asked for and the column has its room. */
    const dayPrints = dayLabel !== undefined && availabilityDayLabelFits(dayWidthPx);
    /** The day columns' row height and column width, written on the grid. */
    const dayGridStyle = dayScale
        ? ({
              '--brix-availability-day': rem(dayWidthPx),
              '--brix-availability-row': rem(16 + 16 * dayCap),
          } as CSSProperties)
        : undefined;
    /** A row's own height, where it takes only the places its fullest day needs (`fitDayRows`). */
    const rowStyle = (row: AvailabilityRow): CSSProperties | undefined => {
        if (!dayScale || !fitDayRows) return undefined;
        const places = drawsEntries
            ? availabilityDayPlaces(row, columns, [hourFrom, hourTo], zone, dayCap)
            : 2;
        return { '--brix-availability-row': rem(16 + 16 * places) } as CSSProperties;
    };
    /** Today's column: the clock is the reader's, so without `now` it is marked only once mounted. */
    const markedDay = now !== undefined || mounted ? today : null;
    /** The weekend of the language's region; the runtime's language is read only once mounted. */
    const weekend = weekendDays(localeProp || provided || mounted ? locale : undefined);
    const isWeekend = (day: string) => isWeekendDay(day, weekend);
    const shownDays = dayScale ? columns : axis.days;
    const title =
        dayScale && byMonth
            ? text.title('month', date, 1)
            : shownDays.length === 1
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
    /** A time as the grid prints it; one in the hour the clocks go back carries the zone's short name. */
    const time = (instant: string | number) => {
        const printed = text.time(instant);
        if (!printed || !availabilityRepeats(instant, zone)) return printed;
        return `${printed} ${availabilityZoneShortName(locale, zone, instant)}`.trim();
    };

    /** The busy blocks the range overlaps, as the range is drawn (during a drag too). */
    const conflicts = useMemo(
        () =>
            dayScale
                ? []
                : availabilityConflicts(
                      rows,
                      countedStart !== undefined && countedEnd !== undefined
                          ? { start: countedStart, end: countedEnd }
                          : null,
                  ),
        [dayScale, rows, countedStart, countedEnd],
    );
    /** The blocks the range overlaps, which take the ring; a closure does not. */
    const conflicted = new Set(
        conflicts
            .filter((conflict) => conflict.of === 'block')
            .map((conflict) => `${conflict.rowId}#${conflict.index}`),
    );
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
        const day = axis.days[availabilityDayAt(axis, range.start)]!;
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
    const root = useRef<HTMLDivElement>(null);
    const scroller = useRef<HTMLDivElement>(null);
    const headTimeline = useRef<HTMLDivElement>(null);
    const pressed = useRef<{ at: number | null; range: AvailabilityAxisRange; grip: Grip } | null>(
        null,
    );
    /** A drag that just ended swallows the click its release makes on a row. */
    const dropped = useRef(0);
    // `initialScroll`: applied once the days are drawn, which takes a row, and again when other days,
    // another scale or another layout are, or the first row after there were none, and never for
    // anything else, so a reader's own scrolling is left alone.
    const scrolls = !compact && rows.length > 0;
    const shownRange = `${dayScale ? 'days' : 'hours'} ${stacked ? 'stacked' : 'full'} ${
        dayScale ? `${columns[0]} ${columns.length}` : `${axis.days[0]} ${axis.days.length}`
    }`;
    const opening = () => {
        const box = scroller.current;
        const target = availabilityScrollTarget(initialScroll, nowMs, zone);
        if (!box || !target) return;
        const names = stacked
            ? 0
            : (box.querySelector('[role="columnheader"]')?.getBoundingClientRect().width ?? 0);
        if (dayScale) {
            const head = box.querySelectorAll('[data-slot="availability-grid-day-head"]')[
                columns.indexOf(target.day)
            ];
            if (head) scrollToInlineStart(box, head, 0, names);
            return;
        }
        const line = headTimeline.current;
        if (!line) return;
        const inset = names + AVAILABILITY_CELL_INSET;
        const width = line.getBoundingClientRect().width;
        const room = width > 0 ? ((box.clientWidth - inset) / width) * axis.total : axis.total;
        const minute = availabilityScrollMinute(axis, target, room);
        if (minute !== null) scrollToInlineStart(box, line, minute / axis.total, inset);
    };
    const latestOpening = useRef(opening);
    useLayoutEffect(() => {
        latestOpening.current = opening;
    });
    useLayoutEffect(() => {
        if (scrolls) latestOpening.current();
    }, [scrolls, shownRange]);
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

    /**
     * A press on a row's free time: with `onSlotPress` it says the slot pressed, else it places the
     * range there, its length kept. A press on a block or a closure is neither.
     */
    const pressRow = (event: ReactMouseEvent<HTMLElement>, row: AvailabilityRow) => {
        if (event.button !== 0 || justDropped(dropped.current)) return;
        if (event.target instanceof Element && event.target.closest(BLOCK_SLOT)) return;
        // On a phone a tap beside a block, within its slop, takes the block, over a closure too: a
        // closure is no bookable time, so the slop reaches across it as across free time.
        if (compact && blocksPressable) {
            const near = tapBlock(event, row);
            if (near) {
                pressBlock(row, near.index);
                return;
            }
        }
        if (event.target instanceof Element && event.target.closest(CLOSURE_SLOT)) return;
        if (row.pressable === false) return;
        if (onSlotPress !== undefined) {
            if (disabled) return;
            const at = minutesAt(axis, event.currentTarget, event.clientX);
            const slot = at === null ? null : availabilitySlot(axis, row, at, snap);
            if (slot) onSlotPress(slot);
            return;
        }
        place(event);
    };

    /** A press on a row's free time places the range there, its length kept. */
    const place = (event: ReactMouseEvent<HTMLElement>) => {
        if (!editable) return;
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
        // The day columns draw no range, so moving them leaves it where it is.
        if (draft && draftRange && !disabled && !dayScale) {
            setDraft(availabilityShift(draft, by, zone) as AvailabilityDraft);
        }
    };

    /** Where Previous (`-1`) and Next (`1`) go: the shown days, or the day columns' month or count. */
    const stepped = (by: -1 | 1): string => {
        if (!dayScale) return addDays(date, by * axis.days.length);
        if (byMonth) return `${addMonths(date.slice(0, 7), by)}-01`;
        return addDays(date, by * columns.length);
    };
    /** The hours' step names: a day, a week, or a count of days. */
    const hoursStepLabel = (one: string, week: string, count: string): string => {
        const shown = axis.days.length;
        if (shown === 1) return one;
        if (shown === 7) return week;
        return formatLabel(count, { count: shown });
    };
    const previousLabel = !dayScale
        ? hoursStepLabel(
              labels.calendarViewPreviousDay,
              labels.calendarViewPreviousWeek,
              labels.availabilityGridPreviousDays,
          )
        : byMonth
          ? labels.calendarViewPreviousMonth
          : labels.availabilityGridEarlierDays;
    const nextLabel = !dayScale
        ? hoursStepLabel(
              labels.calendarViewNextDay,
              labels.calendarViewNextWeek,
              labels.availabilityGridNextDays,
          )
        : byMonth
          ? labels.calendarViewNextMonth
          : labels.availabilityGridLaterDays;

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
    /**
     * Each hour's label at the real minute its wall hour starts; an hour that comes twice is labelled
     * at both of its starts, each with the zone's short name on a second line.
     */
    const hourMarks = availabilityHourMarks(axis).map((mark) => ({
        key: `${mark.day}-${mark.hour}-${mark.repeat ?? 0}`,
        at: mark.at,
        label: text.hour(mark.hour),
        zone:
            mark.repeat === undefined
                ? ''
                : availabilityZoneShortName(
                      locale,
                      zone,
                      availabilityInstant(axis, mark.at, 'start'),
                  ),
    }));
    const several = axis.days.length > 1;
    /** With several days, each day's name on its own line above its hours. */
    const dayMarks = several
        ? axis.days.map((day, index) => ({
              key: day,
              at: axis.starts[index]!,
              end: axis.starts[index + 1] ?? axis.total,
              label: text.dayName(day),
          }))
        : [];
    const dayRules = axis.starts.slice(1);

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
        if (kind === 'closure') return labels.availabilityGridClosed;
        return labels.availabilityGridBusy;
    };
    /** A block's second line, or nothing where it is blank. */
    const detailOf = (block: AvailabilityBlock) => (block.detail?.trim() ? block.detail : '');
    const blockText = (block: AvailabilityBlock) =>
        block.title?.trim() ? block.title : kindWord(block.kind);

    /** What the overlap words call a block or a closure: its title, busy time, or the closure. */
    const conflictTitle = (row: AvailabilityRow, conflict: AvailabilityConflict): string | null => {
        if (conflict.of === 'closure') {
            const closure = row.closures?.[conflict.index];
            if (!closure) return null;
            return closure.label?.trim()
                ? formatLabel(labels.availabilityGridConflictClosed, { label: closure.label })
                : labels.availabilityGridConflictClosure;
        }
        const block = row.blocks?.[conflict.index];
        if (!block) return null;
        if (block.title?.trim()) return block.title;
        return block.kind === 'out-of-office'
            ? labels.availabilityGridOutOfOffice
            : labels.availabilityGridConflictBusy;
    };

    /** The summary's words for the overlaps: the first one, its row, and how many more. */
    let conflictWords = '';
    const [firstConflict] = conflicts;
    const conflictRow = firstConflict
        ? rows.find((each) => each.id === firstConflict.rowId)
        : undefined;
    const conflictName =
        firstConflict && conflictRow ? conflictTitle(conflictRow, firstConflict) : null;
    if (conflictRow && conflictName !== null) {
        const words = { title: conflictName, name: conflictRow.name };
        conflictWords =
            conflicts.length === 1
                ? formatLabel(labels.availabilityGridConflict, words)
                : formatLabel(labels.availabilityGridConflictMore, {
                      ...words,
                      count: text.number(conflicts.length - 1),
                  });
    }

    /** A line of a row's cell, and a block button's name: kind, times, title, and day with several. */
    const entryWords = (entry: AvailabilityEntry, named = several): string => {
        const span = formatLabel(labels.availabilityGridSpan, {
            what: kindWord(entry.kind),
            start: time(entry.start),
            end: time(entry.end),
        });
        const words = [span, entry.title, entry.detail].filter(Boolean).join(', ');
        return named && entry.day
            ? formatLabel(labels.availabilityGridOnDay, {
                  day: text.dayName(entry.day),
                  span: words,
              })
            : words;
    };

    /**
     * A block button's words, which its tooltip shows and its name ends with: the entry the row's
     * cell would say for it (its kind, times, title and day), and the overlap where the range
     * overlaps it.
     */
    const blockWords = (
        row: AvailabilityRow,
        block: AvailabilityBlock,
        index: number,
        day: string,
        conflict: boolean,
        named = several,
    ): string => {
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
            : `${words}. ${formatLabel(labels.availabilityGridConflict, { title, name: row.name })}`;
    };

    /** The day of the axis a minute on it falls in. */
    const axisDay = (from: number) => axis.days[availabilityDayAt(axis, from)]!;

    /** A block's look where nothing is written on it (a bar, a day's entry), and its tone's style. */
    const untitledLook = (block: AvailabilityBlock) => {
        const tone = blockTone(block.tone);
        const kind = block.kind ?? 'busy';
        return {
            look:
                kind === 'out-of-office'
                    ? AVAILABILITY_OUT_OF_OFFICE
                    : kind === 'tentative'
                      ? AVAILABILITY_BLOCK_TENTATIVE
                      : tone.fill,
            style: tone.style as CSSProperties,
        };
    };

    /** A block's look where its title or label is written on it, and its tone's style. */
    const titledLook = (block: AvailabilityBlock) => {
        const tone = blockTone(block.tone);
        const kind = block.kind ?? 'busy';
        return {
            look:
                kind === 'out-of-office'
                    ? AVAILABILITY_OUT_OF_OFFICE
                    : kind === 'tentative'
                      ? AVAILABILITY_BLOCK_TENTATIVE
                      : tone.plate,
            style: tone.style as CSSProperties,
        };
    };

    const drawnBlocks = (row: AvailabilityRow) => {
        const drawn = (row.blocks ?? []).flatMap((block, index) => {
            const tone = blockTone(block.tone);
            const kind = block.kind ?? 'busy';
            const look = titledLook(block).look;
            const tip = formatLabel(labels.availabilityGridSpan, {
                what: blockText(block),
                start: time(block.start),
                end: time(block.end),
            });
            const conflict = conflicted.has(`${row.id}#${index}`);
            // The stop is remembered by the caller's id where it gives one, else by the index.
            const own = block.id !== undefined ? `id:${block.id}` : `at:${index}`;
            return availabilityPieces(axis, block.start, block.end).map((piece, part) => ({
                key: `${index}-${part}`,
                /** The block's place in the roving set: its row, its id or index, and its piece. */
                id: `${row.id}#${own}-${part}`,
                index,
                from: piece.from,
                to: piece.to,
                kind,
                title: blockText(block),
                detail: detailOf(block),
                tip: blocksPressable
                    ? blockWords(row, block, index, axisDay(piece.from), conflict)
                    : [tip, detailOf(block)].filter(Boolean).join(', '),
                look,
                /** The look where nothing is written on it: a phone's bar. */
                mark: untitledLook(block).look,
                style: tone.style as CSSProperties,
                conflict,
            }));
        });
        // A button is read in the order drawn, so the blocks a reader can press go in time order.
        return blocksPressable ? drawn.sort((a, b) => a.from - b.from) : drawn;
    };

    /** A row's closures as drawn: their pieces on the axis and their tooltip's words. */
    const drawnClosures = (row: AvailabilityRow) =>
        (row.closures ?? []).flatMap((closure, index) => {
            const span = formatLabel(labels.availabilityGridSpan, {
                what: labels.availabilityGridClosed,
                start: time(closure.start),
                end: time(closure.end),
            });
            const tip = closure.label?.trim() ? `${span}, ${closure.label}` : span;
            return availabilityPieces(axis, closure.start, closure.end).map((piece, part) => ({
                key: `closure-${index}-${part}`,
                from: piece.from,
                to: piece.to,
                tip,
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
        // A block button names its own block, so the cell does not say the blocks a second time.
        const lines = availabilityRowEntries(row, axis)
            .filter((entry) => !blocksPressable || !BLOCK_KINDS.has(entry.kind))
            .map((entry) => `${entryWords(entry)}.`);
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

    /**
     * A row header's name when `row` draws its content: the name, the secondary line and the
     * presence word, as the header says them without it.
     */
    const spokenName = (row: AvailabilityRow): string =>
        [row.name, row.secondary, presenceWord(row)].filter(Boolean).join(', ');

    /** A row's avatar is the presence family's, without a badge when the viewer may not see it. */
    const facePresence = (row: AvailabilityRow) =>
        (row.access ?? 'shown') === 'no-permission' ? undefined : row.presence;

    const rowLines = (row: AvailabilityRow): ReactNode =>
        typeof rowSlot === 'function' ? rowSlot({ row }) : rowSlot;

    // --- the day columns -------------------------------------------------------------------------------
    /** Hours for a day's words, spelled out for the ear: "1 hour", "12 hours", "1.5 hours". */
    const hoursText = new Intl.NumberFormat(locale, {
        style: 'unit',
        unit: 'hour',
        unitDisplay: 'long',
        maximumFractionDigits: 1,
    });
    /** What a day says after its name: free, how much is taken, busy, closed or off. */
    const dayWords = (
        state: AvailabilityDayState,
        taken: number,
        window: number,
        closures: string[],
        pressable: boolean,
    ) => {
        const closed = closures.length
            ? `${labels.availabilityGridClosed}, ${closures.join(', ')}`
            : labels.availabilityGridClosed;
        if (state === 'closed') return closed;
        if (state === 'off') {
            return closures.length
                ? `${labels.availabilityGridDayOff}. ${closed}`
                : labels.availabilityGridDayOff;
        }
        const words =
            state === 'busy'
                ? labels.availabilityGridDayBusy
                : state === 'partial'
                  ? formatLabel(labels.availabilityGridDayPartial, {
                        taken: hoursText.format(taken / 60),
                        window: hoursText.format(window / 60),
                    })
                  : labels.availabilityGridDayFree;
        if (!pressable && state === 'free') return closed;
        return closures.length ? `${words}. ${closed}` : words;
    };

    /** A row's day cells: one per shown day, each with its state, its share and its words. */
    const dayCells = (row: AvailabilityRow): DayCell[] => {
        const access = row.access ?? 'shown';
        const read = availabilityDays(row, columns, [hourFrom, hourTo], zone);
        const blocks = drawsEntries
            ? availabilityDayBlocks(row, columns, [hourFrom, hourTo], zone, dayCap)
            : [];
        return columns.map((day, index) => {
            const one = read[index];
            const name = text.dayName(day);
            if (access !== 'shown' || !one) {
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
                pressable || one.state !== 'free' || one.closures.length > 0
                    ? dayWords(one.state, one.taken, one.window, one.closures, pressable)
                    : '';
            const marked =
                span && marks
                    ? formatLabel(labels.availabilityGridDayMarked, {
                          words: span,
                          marks: marks.words,
                      })
                    : span || (marks?.words ?? '');
            const words = marked
                ? formatLabel(labels.availabilityGridOnDay, { day: name, span: marked })
                : name;
            return {
                day,
                blocks: on,
                entries,
                listed: on ? on.all.map((block) => dayEntry(row, block, day, 0)) : [],
                marks,
                state: one.state,
                busyShare: one.busyShare,
                closedShare: one.closedShare,
                // Entries that are not buttons are lines of the cell: their words join its own.
                words:
                    entriesPressable || entries.length === 0
                        ? words
                        : [words, ...entries.map((entry) => entry.line)].join('. ') + '.',
                start: pressable
                    ? (one.firstFree ?? (pressCoveredDays ? one.firstOpen : null))
                    : null,
            };
        });
    };

    // --- pressing a block --------------------------------------------------------------------------

    /** Every drawn block's piece, in the rows' order, as the focus moves through them. */
    const focusBlocks: TimelineFocusBlock[] = blocksPressable
        ? rows
              .filter((row) => (row.access ?? 'shown') === 'shown')
              .flatMap((row) =>
                  drawnBlocks(row).map((block) => ({
                      id: block.id,
                      rowId: row.id,
                      start: block.from,
                  })),
              )
        : [];
    /** The block focused last; the stop stays there while it is drawn. */
    const [blockFocus, setBlockFocus] = useState<string | null>(null);
    /** The block that holds the one tab stop: the one focused last, else the first row's earliest. */
    let blockStop: string | null = null;
    if (blockFocus !== null && focusBlocks.some((block) => block.id === blockFocus)) {
        blockStop = blockFocus;
    } else if (focusBlocks[0]) {
        const firstRow = focusBlocks[0].rowId;
        blockStop = focusBlocks
            .filter((block) => block.rowId === firstRow)
            .reduce((best, block) => (block.start < best.start ? block : best)).id;
    }

    type DrawnBlock = ReturnType<typeof drawnBlocks>[number];
    // A span carries no `type`, and is given none: the cast keeps one element type for both.
    const BlockTag = (blocksPressable ? 'button' : 'span') as 'button';

    /** The id of the words a block button's name starts with; the tooltip's id follows it. */
    const blockNameId = (rowIndex: number, block: DrawnBlock) =>
        `${uid}-block-${rowIndex}-${block.key}`;

    /** What a block button's name starts with: its row. Its entry's words follow, from the tooltip. */
    const blockPrefix = (row: AvailabilityRow) => `${row.name},`;

    /** A block's press: `onBlockPress` with its row and the block, unless the grid is disabled. */
    const pressBlock = (row: AvailabilityRow, index: number) => {
        if (disabled) return;
        const given = row.blocks?.[index];
        if (given) onBlockPress?.({ row, block: given });
    };

    /**
     * The block a pointer on a phone's bar takes: the one under it, else the one its slop reaches
     * (`availabilityTapBlock`), measured in the bar's own reading direction.
     */
    const tapBlock = (
        event: ReactMouseEvent<HTMLElement> | ReactPointerEvent<HTMLElement>,
        row: AvailabilityRow,
    ): DrawnBlock | null => {
        if ((row.access ?? 'shown') !== 'shown') return null;
        const bar = event.currentTarget;
        const drawn = drawnBlocks(row);
        const under = event.target instanceof Element ? event.target.closest(BLOCK_SLOT) : null;
        if (under instanceof HTMLElement) {
            return drawn.find((block) => block.id === under.dataset.block) ?? null;
        }
        const rect = bar.getBoundingClientRect();
        if (!(rect.width > 0)) return null;
        const rtl = getComputedStyle(bar).direction === 'rtl';
        const px = (minutes: number) => (minutes / axis.total) * rect.width;
        const hit = availabilityTapBlock(
            rtl ? rect.right - event.clientX : event.clientX - rect.left,
            drawn.map((block) => ({ from: px(block.from), to: px(block.to) })),
            rect.width,
        );
        return hit === null ? null : drawn[hit]!;
    };

    /** The block a finger on a phone's bar holds, ringed until it lifts. */
    const [pressedBlock, setPressedBlock] = useState<string | null>(null);
    const onBarDown = (event: ReactPointerEvent<HTMLElement>, row: AvailabilityRow) => {
        if (!blocksPressable || disabled || event.button !== 0) return;
        if ((row.access ?? 'shown') !== 'shown') return;
        setPressedBlock(tapBlock(event, row)?.id ?? null);
    };
    const onBarUp = () => setPressedBlock(null);

    const onBlockKey = (
        event: ReactKeyboardEvent<HTMLElement>,
        row: AvailabilityRow,
        block: DrawnBlock,
    ) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === 'Enter') {
            event.preventDefault();
            // A held key presses once.
            if (!event.repeat) pressBlock(row, block.index);
            return;
        }
        const key = timelineFocusKey(
            event,
            getComputedStyle(event.currentTarget).direction === 'rtl',
        );
        if (key === null) return;
        event.preventDefault();
        const next = timelineFocusMove(
            rows.map((each) => each.id),
            focusBlocks,
            block.id,
            key,
        );
        if (next === null || next === block.id) return;
        setBlockFocus(next);
        const found = [...(root.current?.querySelectorAll<HTMLElement>(BLOCK_SLOT) ?? [])].find(
            (element) => element.dataset.block === next,
        );
        found?.focus();
    };

    /** The cell that holds the grid's one tab stop. */
    const [cellFocus, setCellFocus] = useState({ row: -1, column: -1 });
    const todayColumn = columns.indexOf(today);
    const focusColumn =
        cellFocus.column >= 0
            ? Math.min(columns.length - 1, cellFocus.column)
            : todayColumn >= 0
              ? todayColumn
              : 0;
    // Until a cell was focused the stop is in the first row that takes a press, else in the first.
    const focusRow =
        cellFocus.row >= 0
            ? Math.min(rows.length - 1, cellFocus.row)
            : Math.max(
                  0,
                  rows.findIndex((row) => row.pressable !== false),
              );
    const dayGrid = useRef<HTMLDivElement>(null);
    /** The cell a key moved the tab stop to, focused once it is drawn. */
    const moved = useRef<{ row: number; column: number } | null>(null);
    useEffect(() => {
        const next = moved.current;
        if (next === null) return;
        moved.current = null;
        dayGrid.current
            ?.querySelector<HTMLElement>(`[data-row="${next.row}"][data-column="${next.column}"]`)
            ?.focus();
    }, [cellFocus]);

    /**
     * A day's press: `onSlotPress` with the day's first free working instant, where given. A press
     * on one of its entries, its "+n" or its list (drawn in place under a portal target of `null`)
     * is theirs.
     */
    const pressDay = (row: AvailabilityRow, cell: DayCell, event?: ReactMouseEvent) => {
        const own = event?.target instanceof Element ? event.target.closest(ENTRY_SLOT) : null;
        if (own && event?.currentTarget.contains(own)) return;
        if (disabled || cell.start === null) return;
        onSlotPress?.({ rowId: row.id, start: cell.start, day: cell.day });
    };

    const onDayKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const cell = event.target instanceof HTMLElement ? event.target : null;
        // A key on a control inside a cell (an error row's "Try again") is the control's.
        if (!cell || cell.dataset.slot !== 'availability-grid-day') return;
        const at = { row: Number(cell.dataset.row), column: Number(cell.dataset.column) };
        if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            // A held key creates once.
            if (event.repeat) return;
            const row = rows[at.row];
            if (row) pressDay(row, dayCells(row)[at.column]!);
            return;
        }
        const key = cellKeyOf(event, getComputedStyle(cell).direction === 'rtl');
        if (key === null) return;
        event.preventDefault();
        const next = availabilityCellMove(at, key, rows.length, columns.length);
        moved.current = next;
        setCellFocus(next);
        // A move that keeps the cell (at an edge) renders nothing new: focus it here.
        if (next.row === at.row && next.column === at.column) cell.focus();
    };

    /**
     * What a day's entry prints (`dayLabel`): its start, where it began on this day, else "cont.";
     * its title or its kind's word; or the caller's string.
     */
    const dayLabelText = (block: AvailabilityBlock, day: string): string => {
        if (typeof dayLabel === 'function') return String(dayLabel(block) ?? '');
        if (dayLabel === 'title') return blockText(block);
        return zonedDay(block.start, zone) === day
            ? time(block.start)
            : labels.availabilityGridDayContinued;
    };

    /** A day's entry as drawn: its look, its label, its words and its place in the cell. */
    function dayEntry(row: AvailabilityRow, index: number, day: string, place: number): DayEntry {
        const block = row.blocks![index]!;
        const label = dayPrints ? dayLabelText(block, day) : null;
        const { look, style } = label !== null ? titledLook(block) : untitledLook(block);
        // A caller's own label, and "cont.", are not in the words, so they lead the name (the
        // start printed on its own day is, as the time the words say).
        const continued =
            dayLabel === 'start' && label !== null && zonedDay(block.start, zone) !== day;
        const own = (typeof dayLabel === 'function' || continued) && label ? label : null;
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
    function dayMarksOf(row: AvailabilityRow, day: string): DayMarks | null {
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
    const compactMarks = (row: AvailabilityRow): DayMarks | null => dayMarksOf(row, date);

    /** The crowded day whose list is open, as `row id|day`. */
    const [openMore, setOpenMore] = useState<string | null>(null);

    /** Whether a cell is the one holding the grid's stop, whose controls are inner stops. */
    const holdsStop = (rowIndex: number, column: number) =>
        rowIndex === focusRow && column === focusColumn;

    /**
     * A day's entries: buttons while `onBlockPress` is given, each named by its row and its words
     * and showing them in its tooltip; else lines of the cell, hidden, whose words the cell says.
     */
    const dayEntryNodes = (
        row: AvailabilityRow,
        rowIndex: number,
        cell: DayCell,
        column: number,
    ): ReactNode =>
        entriesPressable
            ? cell.entries.map((entry) => {
                  const nameId = `${uid}-entry-${rowIndex}-${column}-${entry.index}`;
                  return (
                      <Tooltip
                          key={entry.index}
                          content={entry.words}
                          as="label"
                          trigger={
                              <button
                                  type="button"
                                  data-slot="availability-grid-day-entry"
                                  data-kind={entry.kind}
                                  aria-labelledby={nameId}
                                  aria-disabled={disabled ? 'true' : undefined}
                                  tabIndex={holdsStop(rowIndex, column) ? 0 : -1}
                                  className={cn(
                                      AVAILABILITY_DAY_ENTRY,
                                      entry.look,
                                      entry.label !== null && AVAILABILITY_DAY_ENTRY_LABELLED,
                                      AVAILABILITY_BLOCK_BUTTON,
                                      !disabled && AVAILABILITY_BLOCK_PRESSABLE,
                                  )}
                                  style={{ ...entry.style, top: entry.top }}
                                  onClick={() => pressBlock(row, entry.index)}
                                  onKeyDown={(event) => onEntryKey(event, row, entry.index)}
                              >
                                  <span id={nameId} hidden>
                                      {entry.prefix}
                                  </span>
                                  {entry.label !== null ? (
                                      <span
                                          aria-hidden="true"
                                          className={AVAILABILITY_DAY_ENTRY_LABEL}
                                      >
                                          {entry.label}
                                      </span>
                                  ) : null}
                              </button>
                          }
                      />
                  );
              })
            : cell.entries.map((entry) => (
                  <span
                      key={entry.index}
                      data-slot="availability-grid-day-line"
                      data-kind={entry.kind}
                      aria-hidden="true"
                      className={cn(
                          AVAILABILITY_DAY_ENTRY,
                          entry.look,
                          entry.label !== null && AVAILABILITY_DAY_ENTRY_LABELLED,
                      )}
                      style={{ ...entry.style, top: entry.top }}
                  >
                      {entry.label !== null ? (
                          <span className={AVAILABILITY_DAY_ENTRY_LABEL}>{entry.label}</span>
                      ) : null}
                  </span>
              ));

    /**
     * A crowded day's "+n" in its last place and its list: the day's marks under the heading,
     * then every block, as buttons while `onBlockPress` is given and as lines otherwise.
     */
    const dayMoreNode = (
        row: AvailabilityRow,
        rowIndex: number,
        cell: DayCell,
        column: number,
        more: number,
    ): ReactNode => (
        <PopoverPanel
            className={AVAILABILITY_MORE_PANEL}
            open={openMore === `${row.id}|${cell.day}`}
            onOpenChange={(open) => setOpenMore(open ? `${row.id}|${cell.day}` : null)}
            trigger={
                <button
                    type="button"
                    data-slot="availability-grid-day-more"
                    aria-label={formatLabel(labels.availabilityGridMoreName, {
                        count: text.number(more),
                        day: text.dayName(cell.day),
                    })}
                    tabIndex={holdsStop(rowIndex, column) ? 0 : -1}
                    className={AVAILABILITY_DAY_MORE}
                    style={{ top: rem(4 + 16 * (dayCap - 1)) }}
                    onKeyDown={(event) => onEntryKey(event, row, null)}
                >
                    {formatLabel(labels.availabilityGridMore, { count: text.number(more) })}
                </button>
            }
            panel={
                <>
                    <p className={AVAILABILITY_MORE_HEADING}>
                        {formatLabel(labels.availabilityGridDayList, {
                            name: row.name,
                            day: text.dayName(cell.day),
                        })}
                    </p>
                    {cell.marks
                        ? cell.marks.labels.map((mark, at) => (
                              <p
                                  key={at}
                                  data-slot="availability-grid-day-mark-line"
                                  className={AVAILABILITY_MORE_MARK}
                              >
                                  <span
                                      aria-hidden="true"
                                      className={cn(
                                          AVAILABILITY_MARK_DOT,
                                          stateToneDotClasses[mark.tone],
                                      )}
                                  />
                                  {mark.label}
                              </p>
                          ))
                        : null}
                    <ul className={AVAILABILITY_MORE_LIST} onKeyDown={onListKey}>
                        {cell.listed.map((entry) => (
                            <li key={entry.index}>
                                <Tooltip
                                    as="label"
                                    onlyWhenTruncated
                                    content={`${blockPrefix(row)} ${entry.words}`}
                                    trigger={
                                        entriesPressable ? (
                                            <button
                                                type="button"
                                                data-slot="availability-grid-day-row"
                                                data-kind={entry.kind}
                                                aria-label={`${blockPrefix(row)} ${entry.words}`}
                                                aria-disabled={disabled ? 'true' : undefined}
                                                className={cn(
                                                    AVAILABILITY_MORE_ROW,
                                                    AVAILABILITY_MORE_ROW_PRESSABLE,
                                                )}
                                                onClick={() => pressListed(row, entry.index)}
                                                onKeyDown={(event) =>
                                                    onEntryKey(event, row, entry.index, true)
                                                }
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(AVAILABILITY_MORE_DOT, entry.dot)}
                                                    style={entry.style}
                                                />
                                                <span className={AVAILABILITY_MORE_TIME}>
                                                    {entry.time}
                                                </span>
                                                {entry.title}
                                            </button>
                                        ) : (
                                            <span
                                                data-slot="availability-grid-day-row"
                                                data-kind={entry.kind}
                                                className={AVAILABILITY_MORE_ROW}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={cn(AVAILABILITY_MORE_DOT, entry.dot)}
                                                    style={entry.style}
                                                />
                                                <span className={AVAILABILITY_MORE_TIME}>
                                                    {entry.time}
                                                </span>
                                                {entry.title}
                                            </span>
                                        )
                                    }
                                />
                            </li>
                        ))}
                    </ul>
                </>
            }
        />
    );

    /** A press on a row of a day's list: it closes the list, as `CalendarView`'s rows do. */
    const pressListed = (row: AvailabilityRow, index: number) => {
        if (disabled) return;
        setOpenMore(null);
        pressBlock(row, index);
    };

    /** Enter on an entry or a row of a day's list presses once; Escape on an entry goes to its day. */
    const onEntryKey = (
        event: ReactKeyboardEvent<HTMLElement>,
        row: AvailabilityRow,
        index: number | null,
        listed = false,
    ) => {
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
        // "+n" with its list open leaves Escape to the panel too, which closes it and keeps the
        // focus there: a list of lines, drawn without `onBlockPress`, takes no focus of its own.
        if (event.key === 'Escape' && index === null && openMore !== null) return;
        if (event.key === 'Escape' && !event.repeat && !listed) {
            const day = event.currentTarget.closest<HTMLElement>(
                '[data-slot="availability-grid-day"]',
            );
            if (day) {
                event.preventDefault();
                day.focus();
            }
        }
    };

    /** The arrows walk a day's list, wrapping. */
    const onListKey = (event: ReactKeyboardEvent<HTMLElement>) => {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        movePanelFocus(event.currentTarget, event.key === 'ArrowDown' ? 1 : -1);
    };

    /** A day focused by the pointer takes the tab stop with it. */
    const onDayFocus = (row: number, column: number) => {
        setCellFocus((was) => (was.row === row && was.column === column ? was : { row, column }));
    };

    // --- the status line -----------------------------------------------------------------------------
    const [status, setStatus] = useState('');
    const say = (words: string) => setStatus((was) => (was === words ? `${words}\u200B` : words));
    const rested =
        draft && rangeText && dragged === null && !dayScale
            ? formatLabel(labels.availabilityGridStatus, {
                  ...rangeText,
                  summary: conflictWords ? `${summaryWords}. ${conflictWords}` : summaryWords,
              })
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
            ref={root}
            data-slot="availability-grid"
            data-layout={compact ? 'compact' : stacked ? 'stacked' : 'full'}
            data-days={several ? 'several' : undefined}
            className={cn(AVAILABILITY_ROOT, className)}
        >
            {toolbar ? (
                <div data-slot="availability-grid-toolbar" className={AVAILABILITY_TOOLBAR}>
                    <Button type="button" variant="outline" size="sm" onClick={() => goTo(today)}>
                        {labels.calendarViewTodayLabel}
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={previousLabel}
                        onClick={() => goTo(stepped(-1))}
                    >
                        <ChevronLeftIcon className="rtl:-scale-x-100" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={nextLabel}
                        onClick={() => goTo(stepped(1))}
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
            ) : null}

            {!dayScale && ((draft && rangeText) || suggestion) ? (
                <div data-slot="availability-grid-summary" className={AVAILABILITY_SUMMARY}>
                    {draft && rangeText ? (
                        <span>
                            <span className={AVAILABILITY_SUMMARY_RANGE}>
                                {rangeText.start}–{rangeText.end}
                            </span>{' '}
                            · {summaryWords}
                            {conflictWords ? (
                                <>
                                    {' '}
                                    ·{' '}
                                    <span
                                        data-slot="availability-grid-conflict"
                                        className={AVAILABILITY_SUMMARY_CONFLICT}
                                    >
                                        {conflictWords}
                                    </span>
                                </>
                            ) : null}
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

            <div className={cn(AVAILABILITY_BOX, stacked && AVAILABILITY_BOX_STACKED)}>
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
                                        {mark.zone ? (
                                            <>
                                                <br />
                                                {mark.zone}
                                            </>
                                        ) : null}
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
                                {rows.map((row, rowIndex) => (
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
                                            aria-labelledby={
                                                rowSlot !== undefined
                                                    ? nameId('c', rowIndex)
                                                    : undefined
                                            }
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
                                            {rowSlot !== undefined ? (
                                                <span className={AVAILABILITY_NAME_LINES}>
                                                    {rowLines(row)}
                                                    <span id={nameId('c', rowIndex)} hidden>
                                                        {[spokenName(row), compactMarks(row)?.words]
                                                            .filter(Boolean)
                                                            .join(', ')}
                                                    </span>
                                                </span>
                                            ) : (
                                                <Tooltip
                                                    onlyWhenTruncated
                                                    as="label"
                                                    trigger={
                                                        <span
                                                            className={
                                                                AVAILABILITY_COMPACT_NAME_TEXT
                                                            }
                                                        >
                                                            {row.name}
                                                        </span>
                                                    }
                                                    content={row.name}
                                                />
                                            )}
                                            {compactMarks(row) ? (
                                                <span
                                                    data-slot="availability-grid-compact-mark"
                                                    data-tone={compactMarks(row)!.tone}
                                                    aria-hidden="true"
                                                    className={cn(
                                                        AVAILABILITY_COMPACT_MARK,
                                                        stateToneDotClasses[
                                                            compactMarks(row)!.tone
                                                        ],
                                                    )}
                                                />
                                            ) : null}
                                            {rowSlot === undefined && row.secondary ? (
                                                <span className={AVAILABILITY_COMPACT_SECONDARY}>
                                                    {row.secondary}
                                                </span>
                                            ) : null}
                                            {presenceWord(row) ? (
                                                <span className="sr-only">
                                                    , {presenceWord(row)}
                                                </span>
                                            ) : null}
                                            {rowSlot === undefined && compactMarks(row) ? (
                                                <span className="sr-only">
                                                    , {compactMarks(row)!.words}
                                                </span>
                                            ) : null}
                                        </div>
                                        <div role="cell" data-slot="availability-grid-timeline">
                                            <div
                                                data-slot="availability-grid-bar"
                                                className={cn(
                                                    AVAILABILITY_BAR,
                                                    blocksPressable && AVAILABILITY_BAR_OPEN,
                                                )}
                                                style={
                                                    {
                                                        '--brix-availability-hour': hourShare,
                                                    } as CSSProperties
                                                }
                                                aria-hidden={blocksPressable ? undefined : 'true'}
                                                onClick={(event) => pressRow(event, row)}
                                                onPointerDown={(event) => onBarDown(event, row)}
                                                onPointerUp={onBarUp}
                                                onPointerCancel={onBarUp}
                                                onPointerLeave={onBarUp}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className={AVAILABILITY_BAR_CLIP}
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
                                                    {(row.access ?? 'shown') === 'shown'
                                                        ? drawnClosures(row).map((closure) => (
                                                              <span
                                                                  key={closure.key}
                                                                  data-slot="availability-grid-closure"
                                                                  aria-hidden="true"
                                                                  className={AVAILABILITY_CLOSURE}
                                                                  style={box(
                                                                      closure.from,
                                                                      closure.to,
                                                                  )}
                                                              />
                                                          ))
                                                        : null}
                                                </span>
                                                {(row.access ?? 'shown') === 'shown' ? (
                                                    blocksPressable ? (
                                                        drawnBlocks(row).map((block) => (
                                                            <Tooltip
                                                                key={block.id}
                                                                content={block.tip}
                                                                as="label"
                                                                trigger={
                                                                    <button
                                                                        type="button"
                                                                        data-slot="availability-grid-block"
                                                                        data-block={block.id}
                                                                        data-kind={block.kind}
                                                                        data-pressed={
                                                                            pressedBlock ===
                                                                            block.id
                                                                                ? ''
                                                                                : undefined
                                                                        }
                                                                        aria-labelledby={blockNameId(
                                                                            rowIndex,
                                                                            block,
                                                                        )}
                                                                        aria-disabled={
                                                                            disabled
                                                                                ? 'true'
                                                                                : undefined
                                                                        }
                                                                        tabIndex={
                                                                            block.id === blockStop
                                                                                ? 0
                                                                                : -1
                                                                        }
                                                                        className={cn(
                                                                            AVAILABILITY_BAR_BLOCK,
                                                                            block.mark,
                                                                            AVAILABILITY_BLOCK_BUTTON,
                                                                            !disabled &&
                                                                                AVAILABILITY_BLOCK_PRESSABLE,
                                                                            pressedBlock ===
                                                                                block.id &&
                                                                                AVAILABILITY_BAR_PRESSED,
                                                                        )}
                                                                        style={{
                                                                            ...block.style,
                                                                            ...box(
                                                                                block.from,
                                                                                block.to,
                                                                            ),
                                                                        }}
                                                                        onClick={() => {
                                                                            if (
                                                                                !justDropped(
                                                                                    dropped.current,
                                                                                )
                                                                            ) {
                                                                                pressBlock(
                                                                                    row,
                                                                                    block.index,
                                                                                );
                                                                            }
                                                                        }}
                                                                        onKeyDown={(event) =>
                                                                            onBlockKey(
                                                                                event,
                                                                                row,
                                                                                block,
                                                                            )
                                                                        }
                                                                        onFocus={() =>
                                                                            setBlockFocus(block.id)
                                                                        }
                                                                    >
                                                                        <span
                                                                            id={blockNameId(
                                                                                rowIndex,
                                                                                block,
                                                                            )}
                                                                            hidden
                                                                        >
                                                                            {blockPrefix(row)}
                                                                        </span>
                                                                    </button>
                                                                }
                                                            />
                                                        ))
                                                    ) : (
                                                        drawnBlocks(row).map((block) => (
                                                            <span
                                                                key={block.key}
                                                                data-slot="availability-grid-block"
                                                                data-kind={block.kind}
                                                                className={cn(
                                                                    AVAILABILITY_BAR_BLOCK,
                                                                    block.mark,
                                                                )}
                                                                style={{
                                                                    ...block.style,
                                                                    ...box(block.from, block.to),
                                                                }}
                                                            />
                                                        ))
                                                    )
                                                ) : row.access === 'no-permission' ? (
                                                    <span
                                                        aria-hidden="true"
                                                        className={AVAILABILITY_BAR_WORDS}
                                                    >
                                                        <LockIcon className={AVAILABILITY_LOCK} />
                                                        {labels.availabilityGridNoPermission}
                                                    </span>
                                                ) : row.access === 'loading' ? (
                                                    <Skeleton
                                                        aria-hidden="true"
                                                        shape="block"
                                                        className="h-full w-2/5 rounded-[3px]"
                                                    />
                                                ) : null}
                                                {suggestionBox ? (
                                                    <span
                                                        aria-hidden="true"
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
                                                            aria-hidden="true"
                                                            className={AVAILABILITY_EDGE}
                                                            style={{
                                                                insetInlineStart: percent(
                                                                    range.start,
                                                                ),
                                                            }}
                                                        />
                                                        <span
                                                            aria-hidden="true"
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
                                                        aria-hidden="true"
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
                        className={cn(AVAILABILITY_SCROLL, stacked && AVAILABILITY_SCROLL_STACKED)}
                    >
                        <div className={AVAILABILITY_CONTENT}>
                            <div
                                ref={dayGrid}
                                role={dayScale ? 'grid' : 'table'}
                                aria-labelledby={captionId}
                                data-slot="availability-grid-table"
                                style={dayGridStyle}
                                onKeyDown={dayScale ? onDayKey : undefined}
                            >
                                <div role="rowgroup">
                                    <div role="row" className={AVAILABILITY_HEAD}>
                                        <div
                                            role="columnheader"
                                            className={
                                                stacked
                                                    ? AVAILABILITY_STATUS
                                                    : AVAILABILITY_HEAD_NAME
                                            }
                                        >
                                            {labels.availabilityGridPeople}
                                        </div>
                                        {dayScale ? (
                                            columns.map((day) => (
                                                <div
                                                    key={day}
                                                    role="columnheader"
                                                    data-slot="availability-grid-day-head"
                                                    data-today={day === markedDay ? '' : undefined}
                                                    data-weekend={isWeekend(day) ? '' : undefined}
                                                    aria-current={
                                                        day === markedDay ? 'date' : undefined
                                                    }
                                                    className={cn(
                                                        AVAILABILITY_DAY_HEAD,
                                                        isWeekend(day) &&
                                                            AVAILABILITY_DAY_HEAD_WEEKEND,
                                                        day === markedDay &&
                                                            AVAILABILITY_DAY_HEAD_TODAY,
                                                    )}
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className={cn(
                                                            AVAILABILITY_DAY_HEAD_WEEKDAY,
                                                            day === markedDay &&
                                                                AVAILABILITY_DAY_HEAD_INK_TODAY,
                                                        )}
                                                    >
                                                        {text.weekday(day)}
                                                    </span>
                                                    <span
                                                        aria-hidden="true"
                                                        className={cn(
                                                            AVAILABILITY_DAY_HEAD_NUMBER,
                                                            day === markedDay &&
                                                                AVAILABILITY_DAY_HEAD_INK_TODAY,
                                                        )}
                                                    >
                                                        {text.dayNumber(day)}
                                                    </span>
                                                    <span className="sr-only">
                                                        {text.dayName(day)}
                                                    </span>
                                                </div>
                                            ))
                                        ) : (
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
                                                            className={AVAILABILITY_DAY_SPAN}
                                                            style={box(mark.at, mark.end)}
                                                        >
                                                            <span
                                                                className={cn(
                                                                    AVAILABILITY_DAY_LABEL,
                                                                    stacked &&
                                                                        AVAILABILITY_DAY_LABEL_STACKED,
                                                                )}
                                                            >
                                                                {mark.label}
                                                            </span>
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
                                                            {mark.zone ? (
                                                                <>
                                                                    <br />
                                                                    {mark.zone}
                                                                </>
                                                            ) : null}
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
                                                            data-conflict={
                                                                conflicts.length > 0
                                                                    ? ''
                                                                    : undefined
                                                            }
                                                            className={cn(
                                                                AVAILABILITY_BAND,
                                                                editable &&
                                                                    AVAILABILITY_BAND_ACTIVE,
                                                                conflicts.length > 0 &&
                                                                    AVAILABILITY_CONFLICT,
                                                            )}
                                                            style={box(range.start, range.end)}
                                                            onPointerDown={(event) =>
                                                                press(event, 'band')
                                                            }
                                                        >
                                                            <span
                                                                className={AVAILABILITY_BAND_TEXT}
                                                            >
                                                                {rangeText?.start}–{rangeText?.end}
                                                            </span>
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </div>
                                <div role="rowgroup">
                                    {rows.map((row, rowIndex) => (
                                        <div
                                            key={row.id}
                                            role="row"
                                            data-slot="availability-grid-row"
                                            data-access={row.access ?? 'shown'}
                                            className={cn(
                                                AVAILABILITY_ROW,
                                                dayScale && AVAILABILITY_DAY_ROW,
                                                stacked && AVAILABILITY_ROW_STACKED,
                                            )}
                                            style={rowStyle(row)}
                                        >
                                            <div
                                                role="rowheader"
                                                data-slot="availability-grid-name"
                                                aria-labelledby={
                                                    rowSlot !== undefined
                                                        ? nameId('f', rowIndex)
                                                        : undefined
                                                }
                                                className={
                                                    stacked
                                                        ? AVAILABILITY_NAME_STACKED
                                                        : AVAILABILITY_NAME
                                                }
                                            >
                                                {row.kind === 'resource' ? (
                                                    <RecordAvatar
                                                        initials={
                                                            row.initials ?? row.name.slice(0, 2)
                                                        }
                                                        src={row.src ?? undefined}
                                                        aria-hidden="true"
                                                        className={cn(
                                                            AVAILABILITY_RESOURCE_FACE,
                                                            stacked && 'size-[22px] text-[9px]',
                                                        )}
                                                    />
                                                ) : (
                                                    <Avatar
                                                        name={row.name}
                                                        src={row.src}
                                                        initials={row.initials}
                                                        presence={facePresence(row)}
                                                        size={stacked ? 'xs' : 'sm'}
                                                        decorative
                                                    />
                                                )}
                                                {rowSlot !== undefined ? (
                                                    <span className={AVAILABILITY_NAME_LINES}>
                                                        {rowLines(row)}
                                                        <span id={nameId('f', rowIndex)} hidden>
                                                            {spokenName(row)}
                                                        </span>
                                                    </span>
                                                ) : (
                                                    <span
                                                        className={
                                                            stacked
                                                                ? AVAILABILITY_NAME_LINES_STACKED
                                                                : AVAILABILITY_NAME_LINES
                                                        }
                                                    >
                                                        {stacked ? (
                                                            <Tooltip
                                                                onlyWhenTruncated
                                                                as="label"
                                                                trigger={
                                                                    <span
                                                                        className={
                                                                            AVAILABILITY_COMPACT_NAME_TEXT
                                                                        }
                                                                    >
                                                                        {row.name}
                                                                    </span>
                                                                }
                                                                content={row.name}
                                                            />
                                                        ) : (
                                                            <span
                                                                className={AVAILABILITY_NAME_TEXT}
                                                            >
                                                                {row.name}
                                                            </span>
                                                        )}
                                                        {row.secondary ? (
                                                            <span
                                                                className={
                                                                    stacked
                                                                        ? AVAILABILITY_COMPACT_SECONDARY
                                                                        : AVAILABILITY_NAME_SECONDARY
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
                                            {dayScale ? (
                                                dayCells(row).map((cell, column) => (
                                                    <div
                                                        key={cell.day}
                                                        role="gridcell"
                                                        data-slot="availability-grid-day"
                                                        data-row={rowIndex}
                                                        data-column={column}
                                                        data-state={cell.state}
                                                        aria-disabled={
                                                            onSlotPress !== undefined &&
                                                            row.pressable !== false &&
                                                            cell.start === null
                                                                ? 'true'
                                                                : undefined
                                                        }
                                                        tabIndex={
                                                            rowIndex === focusRow &&
                                                            column === focusColumn
                                                                ? 0
                                                                : -1
                                                        }
                                                        className={cn(
                                                            AVAILABILITY_DAY_CELL,
                                                            stacked && AVAILABILITY_CELL_STACKED,
                                                            cell.state !== 'hidden' &&
                                                                isWeekend(cell.day) &&
                                                                AVAILABILITY_DAY_CELL_WEEKEND,
                                                            cell.state !== 'hidden' &&
                                                                cell.day === markedDay &&
                                                                AVAILABILITY_DAY_CELL_TODAY,
                                                            cell.state === 'off' &&
                                                                AVAILABILITY_DAY_CELL_OFF,
                                                            cell.state === 'hidden' &&
                                                                AVAILABILITY_DAY_CELL_HIDDEN,
                                                            cell.start !== null &&
                                                                !disabled &&
                                                                onSlotPress !== undefined &&
                                                                AVAILABILITY_DAY_CELL_PRESSABLE,
                                                            drawsEntries &&
                                                                AVAILABILITY_DAY_CELL_ENTRIES,
                                                        )}
                                                        onClick={(event) =>
                                                            pressDay(row, cell, event)
                                                        }
                                                        onFocus={() => onDayFocus(rowIndex, column)}
                                                    >
                                                        {cell.state === 'closed' ? (
                                                            <span
                                                                aria-hidden="true"
                                                                className={AVAILABILITY_DAY_CLOSED}
                                                            />
                                                        ) : null}
                                                        {cell.blocks &&
                                                        (cell.state !== 'closed' ||
                                                            cell.blocks.all.length > 0) ? (
                                                            <>
                                                                {cell.state !== 'closed' &&
                                                                cell.closedShare > 0 ? (
                                                                    <span
                                                                        data-slot="availability-grid-day-closed"
                                                                        aria-hidden="true"
                                                                        className={
                                                                            AVAILABILITY_DAY_CLOSED_PART
                                                                        }
                                                                        style={{
                                                                            bottom: '0.5rem',
                                                                            height: `calc((100% - 1rem) * ${cell.closedShare})`,
                                                                        }}
                                                                    />
                                                                ) : null}
                                                                {dayEntryNodes(
                                                                    row,
                                                                    rowIndex,
                                                                    cell,
                                                                    column,
                                                                )}
                                                                {cell.blocks.more > 0
                                                                    ? dayMoreNode(
                                                                          row,
                                                                          rowIndex,
                                                                          cell,
                                                                          column,
                                                                          cell.blocks.more,
                                                                      )
                                                                    : null}
                                                            </>
                                                        ) : cell.state === 'closed' ? null : (
                                                            <>
                                                                {cell.busyShare > 0 ? (
                                                                    <span
                                                                        data-slot="availability-grid-day-fill"
                                                                        aria-hidden="true"
                                                                        className={
                                                                            AVAILABILITY_DAY_FILL
                                                                        }
                                                                        style={{
                                                                            height: `calc((100% - 1rem) * ${cell.busyShare})`,
                                                                        }}
                                                                    />
                                                                ) : null}
                                                                {cell.closedShare > 0 ? (
                                                                    <span
                                                                        data-slot="availability-grid-day-closed"
                                                                        aria-hidden="true"
                                                                        className={
                                                                            AVAILABILITY_DAY_CLOSED_PART
                                                                        }
                                                                        style={{
                                                                            bottom: `calc(0.5rem + (100% - 1rem) * ${cell.busyShare})`,
                                                                            height: `calc((100% - 1rem) * ${cell.closedShare})`,
                                                                        }}
                                                                    />
                                                                ) : null}
                                                            </>
                                                        )}
                                                        {cell.marks ? (
                                                            <Tooltip
                                                                content={cell.marks.words}
                                                                trigger={
                                                                    <span
                                                                        data-slot="availability-grid-day-mark"
                                                                        data-tone={cell.marks.tone}
                                                                        aria-hidden="true"
                                                                        className={cn(
                                                                            AVAILABILITY_DAY_MARK,
                                                                            stateToneDotClasses[
                                                                                cell.marks.tone
                                                                            ],
                                                                        )}
                                                                    />
                                                                }
                                                            />
                                                        ) : null}
                                                        {column === 0 &&
                                                        row.access === 'no-permission' ? (
                                                            <span
                                                                aria-hidden="true"
                                                                className={
                                                                    AVAILABILITY_NO_PERMISSION
                                                                }
                                                                style={{
                                                                    width: rem(
                                                                        columns.length * dayWidthPx,
                                                                    ),
                                                                }}
                                                            >
                                                                <LockIcon
                                                                    className={AVAILABILITY_LOCK}
                                                                />
                                                                {
                                                                    labels.availabilityGridNoPermission
                                                                }
                                                            </span>
                                                        ) : column === 0 &&
                                                          row.access === 'loading' ? (
                                                            <span
                                                                aria-hidden="true"
                                                                className={AVAILABILITY_LOADING}
                                                                style={{
                                                                    width: rem(
                                                                        columns.length * dayWidthPx,
                                                                    ),
                                                                }}
                                                            >
                                                                <Skeleton
                                                                    shape="block"
                                                                    className="h-3.5 w-1/4 rounded-[3px]"
                                                                />
                                                            </span>
                                                        ) : column === 0 &&
                                                          row.access === 'error' ? (
                                                            <span
                                                                className={cn(
                                                                    AVAILABILITY_ERROR,
                                                                    'ps-2',
                                                                )}
                                                                style={{
                                                                    width: rem(
                                                                        columns.length * dayWidthPx,
                                                                    ),
                                                                }}
                                                            >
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
                                                            {cell.state === 'hidden' && column === 0
                                                                ? `${cell.words}: ${cellWords(row)}`
                                                                : cell.words}
                                                        </span>
                                                    </div>
                                                ))
                                            ) : (
                                                <div
                                                    role="cell"
                                                    className={cn(
                                                        AVAILABILITY_CELL,
                                                        stacked && AVAILABILITY_CELL_STACKED,
                                                    )}
                                                >
                                                    <div
                                                        data-slot="availability-grid-timeline"
                                                        className={AVAILABILITY_TIMELINE}
                                                        style={
                                                            {
                                                                width: `${timelineWidth}px`,
                                                                '--brix-availability-hour':
                                                                    hourShare,
                                                            } as CSSProperties
                                                        }
                                                        onClick={(event) => pressRow(event, row)}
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
                                                        {(row.access ?? 'shown') === 'shown'
                                                            ? drawnClosures(row).map((closure) => (
                                                                  <Tooltip
                                                                      key={closure.key}
                                                                      content={closure.tip}
                                                                      trigger={
                                                                          <span
                                                                              data-slot="availability-grid-closure"
                                                                              aria-hidden="true"
                                                                              className={
                                                                                  AVAILABILITY_CLOSURE
                                                                              }
                                                                              style={box(
                                                                                  closure.from,
                                                                                  closure.to,
                                                                              )}
                                                                          />
                                                                      }
                                                                  />
                                                              ))
                                                            : null}
                                                        {(row.access ?? 'shown') === 'shown' ? (
                                                            drawnBlocks(row).map((block) => (
                                                                <Tooltip
                                                                    key={block.id}
                                                                    content={block.tip}
                                                                    as={
                                                                        blocksPressable
                                                                            ? 'label'
                                                                            : 'description'
                                                                    }
                                                                    trigger={
                                                                        <BlockTag
                                                                            type={
                                                                                blocksPressable
                                                                                    ? 'button'
                                                                                    : undefined
                                                                            }
                                                                            data-slot="availability-grid-block"
                                                                            data-block={
                                                                                blocksPressable
                                                                                    ? block.id
                                                                                    : undefined
                                                                            }
                                                                            data-kind={block.kind}
                                                                            data-conflict={
                                                                                block.conflict
                                                                                    ? ''
                                                                                    : undefined
                                                                            }
                                                                            aria-hidden={
                                                                                blocksPressable
                                                                                    ? undefined
                                                                                    : 'true'
                                                                            }
                                                                            aria-labelledby={
                                                                                blocksPressable
                                                                                    ? blockNameId(
                                                                                          rowIndex,
                                                                                          block,
                                                                                      )
                                                                                    : undefined
                                                                            }
                                                                            aria-disabled={
                                                                                blocksPressable &&
                                                                                disabled
                                                                                    ? 'true'
                                                                                    : undefined
                                                                            }
                                                                            tabIndex={
                                                                                blocksPressable
                                                                                    ? block.id ===
                                                                                      blockStop
                                                                                        ? 0
                                                                                        : -1
                                                                                    : undefined
                                                                            }
                                                                            onClick={
                                                                                blocksPressable
                                                                                    ? () => {
                                                                                          if (
                                                                                              !justDropped(
                                                                                                  dropped.current,
                                                                                              )
                                                                                          ) {
                                                                                              pressBlock(
                                                                                                  row,
                                                                                                  block.index,
                                                                                              );
                                                                                          }
                                                                                      }
                                                                                    : undefined
                                                                            }
                                                                            onKeyDown={
                                                                                blocksPressable
                                                                                    ? (event) =>
                                                                                          onBlockKey(
                                                                                              event,
                                                                                              row,
                                                                                              block,
                                                                                          )
                                                                                    : undefined
                                                                            }
                                                                            onFocus={
                                                                                blocksPressable
                                                                                    ? () =>
                                                                                          setBlockFocus(
                                                                                              block.id,
                                                                                          )
                                                                                    : undefined
                                                                            }
                                                                            className={cn(
                                                                                AVAILABILITY_BLOCK,
                                                                                block.look,
                                                                                block.conflict &&
                                                                                    AVAILABILITY_CONFLICT,
                                                                                blocksPressable &&
                                                                                    AVAILABILITY_BLOCK_BUTTON,
                                                                                blocksPressable &&
                                                                                    !disabled &&
                                                                                    AVAILABILITY_BLOCK_PRESSABLE,
                                                                            )}
                                                                            style={{
                                                                                ...block.style,
                                                                                ...box(
                                                                                    block.from,
                                                                                    block.to,
                                                                                ),
                                                                            }}
                                                                        >
                                                                            {blocksPressable ? (
                                                                                <span
                                                                                    id={blockNameId(
                                                                                        rowIndex,
                                                                                        block,
                                                                                    )}
                                                                                    hidden
                                                                                >
                                                                                    {blockPrefix(
                                                                                        row,
                                                                                    )}
                                                                                </span>
                                                                            ) : null}
                                                                            {block.kind ===
                                                                            'out-of-office' ? (
                                                                                <ClockIcon
                                                                                    className={
                                                                                        AVAILABILITY_BLOCK_GLYPH
                                                                                    }
                                                                                />
                                                                            ) : null}
                                                                            {availabilityTitleFits(
                                                                                (block.to -
                                                                                    block.from) *
                                                                                    (timelineWidth /
                                                                                        axis.total),
                                                                                block.kind ===
                                                                                    'out-of-office',
                                                                            ) ? (
                                                                                <span
                                                                                    className={
                                                                                        block.detail
                                                                                            ? AVAILABILITY_BLOCK_LINES
                                                                                            : AVAILABILITY_BLOCK_TITLE
                                                                                    }
                                                                                >
                                                                                    {block.detail ? (
                                                                                        <>
                                                                                            <span
                                                                                                className={
                                                                                                    AVAILABILITY_BLOCK_TITLE
                                                                                                }
                                                                                            >
                                                                                                {
                                                                                                    block.title
                                                                                                }
                                                                                            </span>
                                                                                            <span
                                                                                                data-slot="availability-grid-block-detail"
                                                                                                className={
                                                                                                    AVAILABILITY_BLOCK_DETAIL
                                                                                                }
                                                                                            >
                                                                                                {
                                                                                                    block.detail
                                                                                                }
                                                                                            </span>
                                                                                        </>
                                                                                    ) : (
                                                                                        block.title
                                                                                    )}
                                                                                </span>
                                                                            ) : null}
                                                                        </BlockTag>
                                                                    }
                                                                />
                                                            ))
                                                        ) : row.access === 'no-permission' ? (
                                                            <span
                                                                aria-hidden="true"
                                                                className={
                                                                    AVAILABILITY_NO_PERMISSION
                                                                }
                                                            >
                                                                <LockIcon
                                                                    className={AVAILABILITY_LOCK}
                                                                />
                                                                {
                                                                    labels.availabilityGridNoPermission
                                                                }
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
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {dayScale ? null : (
                                <div
                                    aria-hidden="true"
                                    className={cn(
                                        AVAILABILITY_LAYER,
                                        stacked && AVAILABILITY_LAYER_STACKED,
                                    )}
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
                                                        onPointerDown={(event) =>
                                                            press(event, 'start')
                                                        }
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
                                                        onPointerDown={(event) =>
                                                            press(event, 'end')
                                                        }
                                                    />
                                                ) : null}
                                            </span>
                                        </>
                                    ) : null}
                                </div>
                            )}

                            {range && !dayScale ? (
                                <div
                                    role="group"
                                    aria-label={labels.availabilityGridDraft}
                                    data-slot="availability-grid-draft"
                                    className={cn(
                                        AVAILABILITY_DRAFT,
                                        stacked && AVAILABILITY_LAYER_STACKED,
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
