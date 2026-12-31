/**
 * The calendar view's class strings, as the approved page draws them (`stage-3a-data-views.html`,
 * "CalendarView", month B). The React package restates every string unchanged.
 */
import {
    colourToneClasses,
    customToneClasses,
    stateToneClasses,
    stateToneDotClasses,
    type ColourTone,
    type CustomTone,
    type StateTone,
} from '../badge';
import {
    colourToneStyle,
    isColourTone,
    isDerivedTone,
    isPairShaped,
    resolveColourTone,
    warnRejectedPair,
    warnUnknownTone,
} from '../../lib/toneColour';
import { cn } from '../../lib/cn';

/** The root: the toolbar above the view. */
export const CALENDAR_ROOT = 'flex flex-col gap-3';

export const CALENDAR_TOOLBAR = 'flex flex-wrap items-center gap-2';

/** The range title, a heading. */
export const CALENDAR_TITLE = 'mx-1.5 text-base font-bold tracking-[-0.01em]';

/** "Week 50" beside a week's title. */
export const CALENDAR_TITLE_WEEK = 'text-xs text-muted-foreground tabular-nums';

/** The view switch, pushed to the end of the toolbar. */
export const CALENDAR_SWITCH = 'ms-auto';

/** The box every view draws in: the card's ground and the panel edge. */
export const CALENDAR_BOX =
    'overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 text-xs';

/** The month's columns, without and with the week-number column. */
export const CALENDAR_COLUMNS = 'grid grid-cols-7';
export const CALENDAR_COLUMNS_WEEKS = 'grid grid-cols-[30px_repeat(7,minmax(0,1fr))]';

/** The row of weekday names. */
export const CALENDAR_HEAD = 'border-b border-border';
export const CALENDAR_HEAD_CELL = 'px-2 py-[7px] text-[11.5px] font-semibold text-muted-foreground';

/**
 * One week of the month. The row carries the tracks its seven cells share as a subgrid
 * (`CALENDAR_DAY`): the head, at least 28px (the cell's 4px above a 24px row) and as tall as the
 * tallest day header of the week, the three 20px lanes, and a filler of at least 4px (the cell's
 * foot) that keeps the cells' borders to the row's 108px foot. A subgrid takes no padding of its
 * cells, so the 4px the cell kept above and below are the edge tracks' own. So a header that wraps
 * moves every lane of the week down with it, and a bar's pieces stay in line.
 */
export const CALENDAR_WEEK =
    'grid-rows-[minmax(28px,auto)_repeat(3,20px)_minmax(4px,1fr)] min-h-[108px] border-b border-border last:border-b-0';

/**
 * The ISO week number at the start of a week. It spans the row's tracks like a cell, so the cells,
 * which are placed on their rows first, leave it its first column.
 */
export const CALENDAR_WEEK_NUMBER =
    'row-span-full px-1.5 pt-[7px] text-[10.5px] text-muted-foreground tabular-nums';

/**
 * A day cell of the month, a subgrid of its week's tracks (`CALENDAR_WEEK`). The cells touch, so
 * focus is the inset ring: an outset ring would land on the neighbours.
 */
export const CALENDAR_DAY =
    'grid min-w-0 row-span-full grid-rows-subgrid content-start border-s border-border px-1 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/**
 * The number and the day header side by side in the cell's first row, the head track; drawn only
 * when the `day-header` slot is given, so a cell without it keeps today's markup.
 */
export const CALENDAR_DAY_HEAD = 'flex min-w-0 items-start gap-1';

/**
 * The day header's box beside the number: the default look, the caller's content inside. It wraps
 * with no cap on its lines, its first line on the number's middle (4px down as the number is, then
 * 3px, a 16px line and 3px are the number's 22px), and the week's head track grows to the tallest
 * of the seven.
 */
export const CALENDAR_DAY_HEADER =
    'min-w-0 flex-1 mt-1 py-[3px] text-[10.5px] leading-4 font-semibold text-muted-foreground wrap-anywhere';

/** A month week of `eventLines` 2: six 20px lanes under the head, after CALENDAR_WEEK. */
export const CALENDAR_WEEK_SIX = 'grid-rows-[minmax(28px,auto)_repeat(6,20px)_minmax(4px,1fr)]';

/** The first day of a week when no week number stands before it. */
export const CALENDAR_DAY_FIRST = 'border-s-0';

/**
 * The tracks of a month week with `showAllEvents` or `eventLines` 3, written on the row as its
 * `grid-template-rows`: the head, one lane per lane of the week's fullest day (never under three)
 * and the filler. A subgrid has no implicit rows, so every lane is an explicit track, and every lane
 * is the 20px of the three, never an `auto` that would collapse where a day leaves a lane empty that
 * a bar holds in a neighbour. The lanes are written through `--brix-calendar-lane`, which the touch
 * size sets on the month (`control-size.css`), because an inline style outranks its rule.
 */
export function monthWeekTracks(lanes: number): string {
    return `minmax(28px, auto) repeat(${Math.max(3, lanes)}, ${CALENDAR_LANE}) minmax(4px, 1fr)`;
}

/**
 * The day number, 4px below the cell's top (`mt-1`: a padding would move its figure off the
 * circle's middle), so the head track's 28px are the 4px and a 24px row.
 */
export const CALENDAR_DAY_NUMBER =
    'ms-0.5 mt-1 inline-grid h-[22px] min-w-[22px] place-items-center justify-self-start rounded-full px-1 text-xs font-semibold tabular-nums';

/** A day of another month. */
export const CALENDAR_DAY_NUMBER_OUTSIDE = 'font-medium text-muted-foreground';

/** Today: the date picker's ring, exactly its string. */
export const CALENDAR_TODAY_RING =
    'shadow-[inset_0_0_0_1.5px_var(--brand-alt)] dark:shadow-[inset_0_0_0_1.5px_var(--brand-alt-light)]';

/** A timed event's row in a month cell and in a crowded day's list. */
export const CALENDAR_ROW =
    'relative my-px flex min-w-0 items-center gap-[5px] rounded px-1.5 text-start text-[11.5px] leading-[18px] whitespace-nowrap text-foreground hover:bg-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/**
 * A month row on two lines, over CALENDAR_ROW (tailwind-merge drops its `flex`): the dot and the
 * title, then the time range and the detail under the title.
 */
export const CALENDAR_ROW_TWO =
    'row-span-2 grid grid-cols-[7px_minmax(0,1fr)] content-center gap-x-[5px]';

/** The second line of a two-line row: the time range and the detail, joined with " · ". */
export const CALENDAR_ROW_DETAIL = 'col-start-2 truncate text-muted-foreground';

/**
 * A month row on three lines (`eventLines` 3), after CALENDAR_ROW_TWO: it spans three lanes, and
 * its third line, which `event-content` fills, takes CALENDAR_ROW_DETAIL as the second does.
 */
export const CALENDAR_ROW_THREE = 'row-span-3';

/**
 * The title of a three-line row or block, after its title's own class: weight 500, where a block's
 * title is bold on one or two lines.
 */
export const CALENDAR_TITLE_MEDIUM = 'font-medium';

/** The 7px dot of a row; the tone's dot class follows it. */
export const CALENDAR_DOT = 'size-[7px] shrink-0 rounded-full';

/** The time of a row. */
export const CALENDAR_TIME = 'shrink-0 text-muted-foreground tabular-nums';

/** The title of a row or a bar. */
export const CALENDAR_LABEL = 'min-w-0 flex-1 truncate';

/** One day's piece of an all-day or multi-day bar; the tone's wash and ink follow it. */
export const CALENDAR_BAR =
    'relative my-px flex min-h-[18px] min-w-0 items-center rounded px-1.5 text-start text-[11.5px] leading-[18px] font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/**
 * The 3px start edge, in the tone's role, on the day the event begins, with a value of its own in
 * dark: a colour tone's edge is its derived mark, which differs by mode. A border takes room, so
 * the padding gives the 3px back and the text stands where the page's inset edge leaves it.
 */
export const CALENDAR_EDGE =
    'border-s-3 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[3px]';

/**
 * A tentative block: no wash, a 1px dashed edge in the tone's edge role all round, its start side
 * solid. Merged after the wash and before CALENDAR_EDGE, so `bg-transparent` drops the wash and the
 * edge's 3px start width wins over the bare `border`; the padding gives back the 1px the edge takes.
 */
export const CALENDAR_TENTATIVE =
    'bg-transparent border border-dashed border-(color:--brix-tone-edge) dark:border-(color:--brix-tone-edge-dark) [border-inline-start-style:solid] py-[2px] pe-[5px]';

/**
 * A tentative bar: no wash, a 1px inset outline in the tone's edge role, which takes no room, and
 * the 3px start edge kept. Merged in CALENDAR_TENTATIVE's place. The outline is Tailwind's inset
 * ring, whose variables are not the focus ring's, so a focused bar keeps it.
 */
export const CALENDAR_BAR_TENTATIVE =
    'bg-transparent bg-clip-padding inset-ring inset-ring-(color:--brix-tone-edge) dark:inset-ring-(color:--brix-tone-edge-dark)';

/** A tentative month row's dot: hollow, a 1.5px ring in the dot's own colour (`tentativeDotInk`). */
export const CALENDAR_DOT_TENTATIVE = 'bg-transparent ring-[1.5px] ring-inset ring-current';

/** A cancelled event's title, and a block's time: struck through. A month row's time is not. */
export const CALENDAR_CANCELLED = 'line-through';

/**
 * The colour a tentative dot's ring takes: the tone's dot role as an ink, so `ring-current` draws
 * it. A colour tone's mark differs by mode and says so.
 */
export function tentativeDotInk(name: string): string {
    switch (name) {
        case 'info':
            return 'text-info';
        case 'success':
            return 'text-success';
        case 'warning':
            return 'text-warning';
        case 'danger':
            return 'text-destructive';
        case 'custom':
            return 'text-(color:--brix-tone-wash)';
        case 'colour':
            return 'text-(color:--brix-tone-mark) dark:text-(color:--brix-tone-mark-dark)';
        default:
            return 'text-muted-foreground';
    }
}

/** A piece that goes on from the day before or into the day after. */
export const CALENDAR_BAR_FROM = 'rounded-s-none';
export const CALENDAR_BAR_ON = 'rounded-e-none';

/** A piece that joins its neighbour's, across the cell's padding and the border between. */
export const CALENDAR_BAR_JOIN_BEFORE = '-ms-[5px]';
export const CALENDAR_BAR_JOIN_AFTER = '-me-1';

/**
 * A piece after the lead one in a row: not positioned, so the lead piece's title, drawn across it,
 * paints over its wash rather than under it.
 */
export const CALENDAR_BAR_FOLLOW = 'static';

/**
 * A bar's title box takes no pointer events: it runs on over the later pieces, and a press there
 * belongs to the piece beneath it, which makes its own day active.
 */
export const CALENDAR_BAR_TITLE = 'pointer-events-none';

/**
 * The week's all-day titles that run on over more than one piece. Each column head is a sticky
 * layer with the card's ground, so a title drawn inside one would be covered by the next; this
 * layer is the heads' own rung, later than every column and so painted above them, and as tall as
 * nothing, so it covers only where a title stands.
 */
export const CALENDAR_RUN_ON_LAYER = 'pointer-events-none sticky top-0 z-10 h-0 self-start';
export const CALENDAR_RUN_ON_TITLE =
    'absolute truncate text-[11.5px] leading-[18px] font-semibold whitespace-nowrap';

/**
 * The week's all-day lane: 20px, the bar's 18px and its 1px margins, unless the touch size sets
 * `--brix-calendar-lane` on the week (`control-size.css`). Every length the lanes decide is written
 * through it, so the bars, the row, the hour column's head and the run-on titles move together.
 */
export const CALENDAR_LANE = 'var(--brix-calendar-lane, 20px)';

/**
 * The week's day head: 36px, unless the `day-header` slot is given, which sets
 * `--brix-calendar-head` on the root to the tallest column head, measured after mount, after every
 * render and on a resize of the header boxes, and never under 52px (`CALENDAR_HEAD_FLOOR`), which a
 * server and the first frame draw. The column heads, the hour column's head and the run-on titles
 * read it.
 */
export const CALENDAR_HEAD_HEIGHT = 'var(--brix-calendar-head, 36px)';

/** The least the week's day head is while the `day-header` slot is given: one line of header. */
export const CALENDAR_HEAD_FLOOR = 52;

/**
 * Where a run-on title of the week stands, in the layer over the seven columns: from its first
 * column's start, past the column's 1px border, the cell's 4px padding and the piece's 6px, to its
 * last column's end, less the cell's 4px and the piece's 6px; the day head and 4px down (the
 * row's 3px padding and the piece's 1px margin) and one lane per lane.
 */
export function runOnBox(
    col: number,
    reach: number,
    lane: number,
): { insetInlineStart: string; width: string; top: string } {
    return {
        insetInlineStart: `calc(${col} * 100% / ${CALENDAR_DAYS} + 11px)`,
        width: `calc(${reach} * 100% / ${CALENDAR_DAYS} - 21px)`,
        top: `calc(${CALENDAR_HEAD_HEIGHT} + 4px + ${lane} * ${CALENDAR_LANE})`,
    };
}

/** The all-day row's height: its lanes and 6px of padding, never under 26px. */
export function allDayRowHeight(lanes: number): string {
    return `max(26px, calc(${lanes} * ${CALENDAR_LANE} + 6px))`;
}

/** The all-day row's tracks: one lane per lane, and one when it has none. */
export function allDayRowTracks(lanes: number): string {
    return `repeat(${Math.max(1, lanes)}, ${CALENDAR_LANE})`;
}

/** The hour column's head: the day head and the all-day row beside it. */
export function hoursHeadHeight(lanes: number): string {
    return `calc(${CALENDAR_HEAD_HEIGHT} + ${allDayRowHeight(lanes)})`;
}

/** The ink of a tone alone, for a title drawn apart from its wash. */
export function toneInk(wash: string): string {
    return wash
        .split(' ')
        .filter((token) => /(^|:)text-/.test(token))
        .join(' ');
}

/**
 * The inline size of a lead piece's title that runs on over `reach` pieces: its own box and, per
 * piece after it, a day cell (the piece's content box and the 17px a cell adds round it: the
 * cell's 4px padding either side, its 1px border, the piece's 6px padding either side less the
 * 5px join), less the last piece's 4px. `undefined` for a title that stays on its own piece.
 */
export function leadWidth(reach: number): { flex: string; width: string } | undefined {
    if (!(reach > 1)) return undefined;
    return { flex: 'none', width: `calc(${reach} * 100% + ${17 * (reach - 1) - 4}px)` };
}

/** "+2 more". */
export const CALENDAR_MORE =
    'relative my-px justify-self-start rounded px-1.5 text-start text-[11.5px] leading-[18px] font-semibold text-primary-on-wash underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** A crowded day's list in its panel. */
export const CALENDAR_MORE_PANEL = 'w-64 p-2';
export const CALENDAR_MORE_HEADING = 'px-1.5 pb-1 text-xs font-semibold';
export const CALENDAR_MORE_LIST = 'grid grid-cols-[minmax(0,1fr)] gap-0.5';

/** The week: the hour column beside the seven day columns, scrolling inside the box. */
export const CALENDAR_WEEK_SCROLL = 'flex max-h-[30rem] overflow-y-auto';
export const CALENDAR_HOURS = 'w-[52px] shrink-0';
export const CALENDAR_HOURS_HEAD =
    'sticky top-0 z-10 flex items-end justify-end border-b border-border bg-card px-1.5 pb-1.5 text-[10.5px] text-muted-foreground';
export const CALENDAR_HOUR =
    'h-10 -translate-y-1.5 px-1.5 text-end text-[10.5px] text-muted-foreground tabular-nums';
/** The first hour stays below the head rather than rising into it. */
export const CALENDAR_HOUR_FIRST = 'translate-y-0';
/** An hour label while `hourHeight` is over 40: as tall as the hour (`hourHeightStyle`). */
export const CALENDAR_HOUR_TALL = 'h-(--brix-calendar-hour)';

/** The px an hour of the hours views when the caller sets none, and the least `hourHeight` is held to. */
export const CALENDAR_HOUR_HEIGHT = 40;

/** The px an hour for a caller's `hourHeight`: never under 40, which NaN and Infinity count as too. */
export function calendarHourHeight(hourHeight: number | undefined): number {
    if (hourHeight === undefined || !Number.isFinite(hourHeight)) return CALENDAR_HOUR_HEIGHT;
    return Math.max(CALENDAR_HOUR_HEIGHT, hourHeight);
}

/** The px `minutes` take at `hourHeight` px an hour: with its inverse, the only place the two meet. */
export function minutesToPx(minutes: number, hourHeight: number): number {
    return (minutes * hourHeight) / 60;
}

/** The minutes `px` stand for at `hourHeight` px an hour. */
export function pxToMinutes(px: number, hourHeight: number): number {
    return (px * 60) / hourHeight;
}

/**
 * The hour's height as `--brix-calendar-hour`, which the hour labels and the hour lines read; written
 * on the scroller that holds both, and only when it is not the 40px their own classes draw.
 */
export function hourHeightStyle(hourHeight: number): Record<string, string> | undefined {
    if (hourHeight === CALENDAR_HOUR_HEIGHT) return undefined;
    return { '--brix-calendar-hour': `${hourHeight}px` };
}
export const CALENDAR_WEEK_GRID =
    'grid min-w-0 flex-1 grid-cols-[repeat(var(--brix-calendar-days,7),minmax(0,1fr))]';

/**
 * The hours views' column count, written on the grid as `--brix-calendar-days` when it is not 7
 * (a work week, a day): the grid's tracks and the run-on titles' boxes read it.
 */
export const CALENDAR_DAYS = 'var(--brix-calendar-days, 7)';

/** A day column of the week, focused as a whole with the inset ring. */
export const CALENDAR_COLUMN =
    'relative min-w-0 border-s border-border outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** The weekday, the day number and the all-day row, which stay while the hours scroll. */
export const CALENDAR_COLUMN_HEAD = 'sticky top-0 z-10 bg-card';
export const CALENDAR_COLUMN_DAY =
    'h-9 border-b border-border px-2 py-[7px] text-[11.5px] font-semibold text-muted-foreground truncate';
/**
 * Every column head while the `day-header` slot is given: the measured head height, the header
 * under the weekday (`CALENDAR_HEAD_HEIGHT`).
 */
export const CALENDAR_COLUMN_DAY_TWO = 'h-(--brix-calendar-head)';

/**
 * The day header under a column's weekday, wrapping with no cap on its lines. The head keeps its
 * `truncate` for the weekday's line, so the header takes its wrapping back (`whitespace-normal`).
 */
export const CALENDAR_COLUMN_HEADER =
    'block whitespace-normal text-[10.5px] leading-4 font-semibold text-muted-foreground wrap-anywhere';

export const CALENDAR_COLUMN_NUMBER =
    'ms-1 inline-grid h-[22px] min-w-[22px] place-items-center rounded-full text-xs text-foreground tabular-nums';
export const CALENDAR_ALL_DAY = 'grid content-start border-b border-border px-1 py-[3px]';

/** The hours of a day column, a line every hour. */
export const CALENDAR_HOURS_BODY =
    'relative bg-[repeating-linear-gradient(to_bottom,transparent_0_39px,var(--border)_39px_40px)]';
/** The hour lines while `hourHeight` is over 40, one every `--brix-calendar-hour`. */
export const CALENDAR_HOURS_BODY_TALL =
    'bg-[repeating-linear-gradient(to_bottom,transparent_0_calc(var(--brix-calendar-hour,40px)-1px),var(--border)_calc(var(--brix-calendar-hour,40px)-1px)_var(--brix-calendar-hour,40px))]';

/** A timed block of the week; the tone's wash and ink and the start edge follow it. */
export const CALENDAR_BLOCK =
    'absolute grid content-start gap-px overflow-hidden rounded-[5px] px-1.5 py-[3px] text-start text-[11.5px] leading-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
/**
 * The opaque plate under a block while `hourHeight` is over 40. A block's wash lets the hour lines
 * through, and at 56 the line under a block that starts at half past runs through its time, which
 * reads as the strike of a cancelled event. The plates are drawn before the blocks (`blockPlace`).
 */
export const CALENDAR_PLATE = 'pointer-events-none absolute rounded-[5px] bg-card';

/** A block's place in its day's hours: its top and height in px, and its overlap column. */
export function blockPlace(
    top: number,
    height: number,
    column: number,
    columns: number,
): { top: string; height: string; insetInlineStart: string; width: string } {
    const share = `(100% - 6px) / ${columns}`;
    return {
        top: `${top}px`,
        height: `${height}px`,
        insetInlineStart: `calc(3px + ${share} * ${column})`,
        width: `calc(${share})`,
    };
}
export const CALENDAR_BLOCK_TITLE = 'truncate font-bold';
export const CALENDAR_BLOCK_TIME = 'truncate tabular-nums';
/**
 * The third line of a block with `eventLines` 3, which `event-content` fills: one line, cut with an
 * ellipsis, in the tone's ink the block draws in, never the muted ink.
 */
export const CALENDAR_BLOCK_NOTE = 'truncate';

/**
 * An editable block (`editable`): a grab cursor, no text selection and no touch callout, and the
 * group its resize grip's bar reads its hover and its active state from.
 */
export const CALENDAR_BLOCK_EDITABLE =
    'group/event cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]';

/** The block a pointer drag left behind, while its copy shows where it would land. */
export const CALENDAR_BLOCK_GHOST = 'opacity-40';

/**
 * The active editable block's overflow, and the lifted one's: open, so the resize grip's zone can
 * reach below the block and keep its pointer events. The title and the time truncate on their own.
 */
export const CALENDAR_BLOCK_OPEN = 'overflow-visible';

/** A lifted event, the sortable list's lifted row: above its neighbours, a primary ring and a shadow. */
export const CALENDAR_LIFTED =
    'z-10 ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/**
 * The pointer drag's copy, snapped to the slot it would land in: the whole day column less 3px on
 * each side, whatever the overlap columns, over an opaque card so nothing it passes over shows
 * through its wash. The block's picture is drawn inside it (`CALENDAR_COPY_BLOCK`).
 */
export const CALENDAR_COPY = 'pointer-events-none absolute inset-x-[3px] rounded-[5px] bg-card';

/** The block inside the copy: the block's own look, filling the copy. */
export const CALENDAR_COPY_BLOCK = 'static size-full';

/**
 * The resize grip of an editable block: a 6px zone at its lower edge holding a 16x3 bar, shown
 * under the pointer and on the active block. A coarse pointer draws it on the active block only, as
 * a 24px zone half below the block with a 20x4 bar; the touch size does the same in
 * `control-size.css`.
 */
export const CALENDAR_GRIP =
    'absolute inset-x-0 bottom-0 grid h-1.5 cursor-ns-resize items-end justify-items-center pb-0.5 pointer-coarse:hidden pointer-coarse:group-data-active/event:grid pointer-coarse:-bottom-3 pointer-coarse:h-6 pointer-coarse:items-start pointer-coarse:pt-1.5';

/** The grip's bar, in the block's ink. */
export const CALENDAR_GRIP_BAR =
    'h-[3px] w-4 rounded-[2px] bg-current opacity-0 group-hover/event:opacity-100 group-data-active/event:opacity-100 pointer-coarse:h-1 pointer-coarse:w-5';

/**
 * The keys a keyboard carry takes, under the grid while an event is carried: the sortable list's
 * hint bar, restated (`SORTABLE_HINT`).
 */
export const CALENDAR_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';

/** One group of keys and its word in the hint bar. */
export const CALENDAR_HINT_GROUP = 'inline-flex items-center gap-1.5';

/**
 * A range of empty time being marked: the drop mark's look (a 10% `--primary` wash inside a 2px
 * dashed `--primary` edge, `TREE_NAV_ROW_DROP`), in `--foreground`, over a block's inset and with
 * a block's text; the pointer passes through it.
 */
export const CALENDAR_MARK =
    'pointer-events-none absolute inset-x-[3px] overflow-hidden rounded-[5px] bg-primary/10 px-1.5 py-[3px] text-[11.5px] leading-[15px] text-foreground outline-2 -outline-offset-2 outline-dashed outline-primary';

/** The marked range's time, in bold over the words. */
export const CALENDAR_MARK_TIME = 'block truncate font-semibold tabular-nums';

/**
 * A block's detail, under its time, in the block's own tone ink at weight 400: as many whole lines
 * as fit, the count written as `--brix-block-lines` (`blockLines`, less the title and the time).
 */
export const CALENDAR_BLOCK_DETAIL = 'line-clamp-(--brix-block-lines) break-words font-normal';

/**
 * How many whole lines a block of `height` pixels holds: 3px of padding top and bottom, and each
 * line 15px with a 1px gap. Never under 1, the title.
 */
export function blockLines(height: number): number {
    return Math.max(1, Math.floor((height - 5) / 16));
}

/** The now line, 2px of `--primary` with an 8px dot, only in the week that holds today. */
export const CALENDAR_NOW = 'pointer-events-none absolute inset-x-0 h-0.5 bg-primary';
export const CALENDAR_NOW_DOT = 'absolute -start-1 -top-[3px] size-2 rounded-full bg-primary';

/** The agenda. */
export const CALENDAR_AGENDA =
    'rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 px-4 pt-1.5 pb-3.5';
export const CALENDAR_AGENDA_DAY = 'mt-3 mb-1.5 flex items-center gap-2 text-[12.5px] font-bold';
export const CALENDAR_AGENDA_LIST = 'grid gap-0.5';

/** An agenda row: it does not touch a neighbour, so it takes the recipe's outset ring. */
export const CALENDAR_AGENDA_ROW =
    'grid w-full grid-cols-[96px_10px_minmax(0,1fr)_auto] items-center gap-2.5 rounded-md px-2 py-1.5 text-start text-[13px] text-foreground hover:bg-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
export const CALENDAR_AGENDA_TIME = 'text-xs text-muted-foreground tabular-nums';
export const CALENDAR_AGENDA_DOT = 'size-2 rounded-full';

/** An agenda row's detail, under its title. */
export const CALENDAR_AGENDA_DETAIL = 'col-start-3 truncate text-xs text-muted-foreground';

/**
 * The day header of a heading (the agenda's, the "+n more" panel's and the compact day list's): a
 * line of its own beneath the heading, wrapping with no cap on its lines, still its description.
 */
export const CALENDAR_HEADING_HEADER =
    'mb-1.5 block text-[11.5px] leading-4 font-semibold text-muted-foreground wrap-anywhere';

/** The agenda's and the day list's heading while its header drew something, after CALENDAR_AGENDA_DAY. */
export const CALENDAR_AGENDA_DAY_HEADED = 'mb-0.5';

/** An agenda day's heading, closer to its header once the header drew something. */
export function agendaDayClass(headed: boolean): string {
    return headed ? cn(CALENDAR_AGENDA_DAY, CALENDAR_AGENDA_DAY_HEADED) : CALENDAR_AGENDA_DAY;
}

/** The "+n more" panel's header, after CALENDAR_HEADING_HEADER: in line with the heading's text. */
export const CALENDAR_MORE_HEADER = 'px-1.5';

/** The compact presentation's week strip: seven days over the day list, the rule between them. */
export const CALENDAR_STRIP = 'grid grid-cols-7 border-b border-border p-1';

/**
 * A day of the strip. The days touch, so focus is the inset ring: an outset ring would land on the
 * neighbours.
 */
export const CALENDAR_STRIP_DAY =
    'grid h-16 min-w-0 content-start justify-items-center gap-0.5 rounded-lg pt-1.5 text-foreground hover:bg-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** The weekday of a strip day: the month head's ink. */
export const CALENDAR_STRIP_WEEKDAY =
    'text-[11.5px] leading-[15px] font-semibold text-muted-foreground';

/** The number of a strip day, in a 30px circle. */
export const CALENDAR_STRIP_NUMBER =
    'inline-grid size-[30px] place-items-center rounded-full text-[15px] font-semibold tabular-nums';

/** The chosen day's circle: the month navigator's selected fill. */
export const CALENDAR_STRIP_NUMBER_CHOSEN = 'bg-primary font-bold text-primary-foreground';

/**
 * Today when it is chosen: the today ring inset on the fill, in the fill's ink, which the fill's
 * own pair holds (5.79 at worst, noix light), as the date panel's selected today draws it.
 */
export const CALENDAR_STRIP_NUMBER_CHOSEN_TODAY =
    'shadow-[inset_0_0_0_1.5px_var(--primary-foreground)]';

/** The row of up to three dots under a strip day's number. */
export const CALENDAR_STRIP_DOTS = 'mt-[3px] flex h-1.5 gap-[3px]';

/** One 6px dot; the tone's dot class follows it. */
export const CALENDAR_STRIP_DOT = 'size-1.5 shrink-0 rounded-full';

/** The chosen day's list under the strip. */
export const CALENDAR_DAY_LIST = 'px-2 pt-0.5 pb-2.5';

/** The day list's heading, after CALENDAR_AGENDA_DAY: in line with the rows' text. */
export const CALENDAR_DAY_LIST_HEADING = 'mx-2';

/**
 * A row of the day list: two lines, the title over the time. It does not touch a neighbour, so it
 * takes the recipe's outset ring.
 */
export const CALENDAR_DAY_ROW =
    'grid w-full grid-cols-[8px_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-md px-2 py-1.5 text-start text-[13px] text-foreground hover:bg-muted/50 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** The row's dot (after CALENDAR_AGENDA_DOT), its title, its time (after CALENDAR_AGENDA_TIME) and the status slot. */
export const CALENDAR_DAY_ROW_DOT = 'row-span-2';
export const CALENDAR_DAY_ROW_TITLE = 'col-start-2 min-w-0 truncate font-medium';
export const CALENDAR_DAY_ROW_TIME = 'col-start-2 row-start-2';
export const CALENDAR_DAY_ROW_STATUS = 'col-start-3 row-span-2 row-start-1';

// --- the wall (stage 22, W) ------------------------------------------------------------------
// Every size is an em of the inherited font size, so a class around the calendar scales the wall.

/** The wall: its title over the box of days; a container, so a narrow wall stacks its days. */
export const CALENDAR_WALL = '@container grid gap-[0.75em]';

/** The line that holds the wall's title and, with `weekNumbers`, the week's number. */
export const CALENDAR_WALL_TITLE_ROW = 'flex flex-wrap items-baseline gap-x-[0.6em] gap-y-[0.25em]';

/** The range's title, the `titleAs` heading. */
export const CALENDAR_WALL_TITLE = 'text-[1.5em] font-bold tracking-[-0.01em]';

/** The week's number beside the title: CALENDAR_TITLE_WEEK at an em of the wall's size. */
export const CALENDAR_WALL_WEEK = 'text-[0.875em]';

/**
 * The box of days, one column a day (`--brix-calendar-days`); one under another below 9em of the
 * wall's own width a day (CALENDAR_WALL_STACK).
 */
export const CALENDAR_WALL_DAYS =
    'grid grid-cols-[repeat(var(--brix-calendar-days,7),minmax(0,1fr))] overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10';

/**
 * A day: its head over its list, a rule at its start, or above it once the days stack. Its one
 * column is `minmax(0,1fr)`, so a long word in it wraps rather than widening the day.
 */
export const CALENDAR_WALL_DAY =
    'relative grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-[0.6em] border-s border-border px-[0.7em] pt-[0.75em] pb-[1em] first:border-s-0';

/** What a wall of a count of days adds when it stacks: to its box, and to each of its days. */
export interface CalendarWallStack {
    days: string;
    day: string;
}

/**
 * The wall's stacking, by its count of days: under 9em of its own width a day (the query's em is
 * the wall's own font size, so it scales with the wall), the days stand one under another, each
 * rule above its day. One day never stacks. The strings are written whole, for the build to find.
 */
export const CALENDAR_WALL_STACK: Readonly<Record<number, CalendarWallStack>> = {
    2: {
        days: '@max-[18em]:grid-cols-1',
        day: '@max-[18em]:border-s-0 @max-[18em]:border-t @max-[18em]:first:border-t-0',
    },
    3: {
        days: '@max-[27em]:grid-cols-1',
        day: '@max-[27em]:border-s-0 @max-[27em]:border-t @max-[27em]:first:border-t-0',
    },
    4: {
        days: '@max-[36em]:grid-cols-1',
        day: '@max-[36em]:border-s-0 @max-[36em]:border-t @max-[36em]:first:border-t-0',
    },
    5: {
        days: '@max-[45em]:grid-cols-1',
        day: '@max-[45em]:border-s-0 @max-[45em]:border-t @max-[45em]:first:border-t-0',
    },
    6: {
        days: '@max-[54em]:grid-cols-1',
        day: '@max-[54em]:border-s-0 @max-[54em]:border-t @max-[54em]:first:border-t-0',
    },
    7: {
        days: '@max-[63em]:grid-cols-1',
        day: '@max-[63em]:border-s-0 @max-[63em]:border-t @max-[63em]:first:border-t-0',
    },
};

/** The stacking of a wall of `count` days; nothing for one day. */
export function calendarWallStack(count: number): CalendarWallStack {
    return CALENDAR_WALL_STACK[count] ?? { days: '', day: '' };
}

/** Today's day, after CALENDAR_WALL_DAY: a 3px `--primary` bar across its top. */
export const CALENDAR_WALL_TODAY =
    'before:absolute before:inset-x-0 before:top-0 before:h-[3px] before:bg-primary';

/** A day's head: its heading over its header's line. */
export const CALENDAR_WALL_HEAD = 'grid min-w-0 gap-[0.15em]';

/**
 * A day's heading: the weekday, the date and, on today, the Today badge. A weekday longer than the
 * column breaks (`wrap-anywhere`), and the badge wraps under it rather than overlapping it.
 */
export const CALENDAR_WALL_HEADING =
    'flex min-w-0 flex-wrap items-center gap-x-[0.45em] gap-y-[0.2em] text-[1.25em] leading-[1.2] font-bold wrap-anywhere';

/** Today's heading and its date, after CALENDAR_WALL_HEADING or CALENDAR_WALL_DATE. */
export const CALENDAR_WALL_HEADING_TODAY = 'text-primary-on-wash';

/** The date after the weekday. */
export const CALENDAR_WALL_DATE = 'text-[0.7em] font-semibold text-muted-foreground tabular-nums';

/** The Today badge in a heading, after the badge's own size. */
export const CALENDAR_WALL_TODAY_BADGE = 'text-[0.55em]';

/** The day header's line beneath the heading. */
export const CALENDAR_WALL_HEADER =
    'text-[0.8em] leading-[1.3] font-semibold text-muted-foreground wrap-anywhere';

/** A day's list of events. */
export const CALENDAR_WALL_LIST = 'grid gap-[0.7em]';

/** An entry: its time over its title and detail, its tone a 4px start edge. */
export const CALENDAR_WALL_ITEM =
    'grid min-w-0 gap-[0.1em] border-s-4 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[0.5em]';

/** A tentative entry, after CALENDAR_WALL_ITEM: the edge dashed. */
export const CALENDAR_WALL_TENTATIVE = '[border-inline-start-style:dashed]';

/** An entry's time, and the Now badge after it. */
export const CALENDAR_WALL_TIME =
    'flex flex-wrap items-center gap-[0.4em] text-[0.8em] font-semibold text-muted-foreground tabular-nums';

/** The Now badge after a time, after the badge's own size. */
export const CALENDAR_WALL_NOW_BADGE = 'text-[0.8em]';

/** An entry's title, on two lines at most. */
export const CALENDAR_WALL_NAME =
    'line-clamp-2 text-[1.05em] leading-[1.25] font-semibold wrap-anywhere';

/** The title of an event of today that has ended, after CALENDAR_WALL_NAME. */
export const CALENDAR_WALL_ENDED = 'text-muted-foreground';

/** An entry's detail, on one line. */
export const CALENDAR_WALL_DETAIL = 'truncate text-[0.8em] text-muted-foreground';

/** The line a day with no events draws. */
export const CALENDAR_WALL_EMPTY = 'text-[0.8em] text-muted-foreground';

/** The polite line that repeats the title when the range changes. */
export const CALENDAR_STATUS = 'sr-only';

/** The role a tone's start edge and now dot are drawn in. */
const EDGE_ROLE: Record<StateTone, string> = {
    neutral: 'var(--muted-foreground)',
    info: 'var(--info, var(--primary))',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--destructive)',
};

/** A caller's tone as the calendar draws it: a state tone, the badge's consumer pair or a colour. */
export type CalendarTone = StateTone | CustomTone | ColourTone;

const ROLE = /^--[\w-]+$/;

/** Whether a part of this tone carries an inline style of its own (a dot, besides the box). */
export function ownsStyle(name: string): boolean {
    return name === 'custom' || name === 'colour';
}

/**
 * The wash and ink, the dot and the edge of an event's tone; `neutral` when none is usable. Every
 * path writes the edge for both modes: a state tone its role twice, a pair its wash twice, a colour
 * its light and its dark mark. An object is read in this order: a derived tone (with `light` and
 * `dark`), a pair (with `ink`), a colour (with `colour`). A tone that cannot be used is said once
 * in development; `undefined` and `null` are no tone and are not.
 */
export function toneParts(tone: CalendarTone | null | undefined): {
    name: string;
    wash: string;
    dot: string;
    style: Record<string, string>;
} {
    if (tone === undefined || tone === null) return stateParts('neutral');
    if (typeof tone === 'string') {
        if (Object.hasOwn(stateToneClasses, tone)) return stateParts(tone);
        warnUnknownTone('CalendarView', tone);
        return stateParts('neutral');
    }
    if (typeof tone !== 'object') {
        warnUnknownTone('CalendarView', tone);
        return stateParts('neutral');
    }
    if (isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone))) {
        const derived = resolveColourTone(tone, 'CalendarView');
        if (derived === null) return stateParts('neutral');
        return {
            name: 'colour',
            wash: colourToneClasses.tone,
            dot: colourToneClasses.dot,
            style: {
                ...colourToneStyle(derived),
                '--brix-tone-edge': derived.light.mark,
                '--brix-tone-edge-dark': derived.dark.mark,
            },
        };
    }
    if (!isPairShaped(tone)) {
        warnUnknownTone('CalendarView', tone);
        return stateParts('neutral');
    }
    const { wash, ink } = tone as { wash?: unknown; ink?: unknown };
    if (
        typeof wash !== 'string' ||
        typeof ink !== 'string' ||
        !ROLE.test(wash) ||
        !ROLE.test(ink)
    ) {
        warnRejectedPair('CalendarView', tone);
        return stateParts('neutral');
    }
    return {
        name: 'custom',
        wash: customToneClasses.tone,
        dot: customToneClasses.dot,
        style: {
            '--brix-tone-wash': `var(${wash})`,
            '--brix-tone-ink': `var(${ink})`,
            '--brix-tone-edge': `var(${wash})`,
            '--brix-tone-edge-dark': `var(${wash})`,
        },
    };
}

function stateParts(name: StateTone): {
    name: string;
    wash: string;
    dot: string;
    style: Record<string, string>;
} {
    return {
        name,
        wash: stateToneClasses[name],
        dot: stateToneDotClasses[name],
        style: { '--brix-tone-edge': EDGE_ROLE[name], '--brix-tone-edge-dark': EDGE_ROLE[name] },
    };
}
