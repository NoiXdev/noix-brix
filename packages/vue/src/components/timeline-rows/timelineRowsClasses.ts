/**
 * The timeline rows' class strings, as the owner's approved sketch draws them (2026-12-22,
 * `docs/design/README.md`, "TimelineRows"). The React package restates every string unchanged.
 * The block, its start edge, the lifted look, the copy and the hint bar are the calendar view's
 * hours blocks, and the box, the label column and the hour labels the availability grid's,
 * restated here because a family in the barrel takes nothing from a door's directory.
 */
import {
    colourToneClasses,
    customToneClasses,
    stateToneClasses,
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

/** A lane's height in px: a 36px block and the 4px under it. */
export const TIMELINE_ROWS_LANE = 40;

/** The room above the first lane, in px. */
export const TIMELINE_ROWS_PAD = 4;

/** The root: the box, then the hint bar while a block is carried. */
export const TIMELINE_ROWS_ROOT = 'flex flex-col';

/** The availability grid's box: a card with the panel's hairline. */
export const TIMELINE_ROWS_BOX =
    'overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 text-xs';

/** Sideways when the box is narrower than the axis needs; the blocks' rings are inset. */
export const TIMELINE_ROWS_SCROLL = 'overflow-x-auto';

/** What the scroller holds: the head and the rows, never narrower than 640px. */
export const TIMELINE_ROWS_CONTENT = 'min-w-[640px]';

/** The head row and a row. */
export const TIMELINE_ROWS_HEAD = 'flex h-7 border-b border-border';
export const TIMELINE_ROWS_ROW = 'flex border-b border-border last:border-b-0';

/** The label column at the start: the head's empty corner and a row's label. */
export const TIMELINE_ROWS_HEAD_LABEL = 'w-40 shrink-0 border-e border-border';
export const TIMELINE_ROWS_LABEL =
    'grid w-40 shrink-0 content-center border-e border-border px-3 py-2';
export const TIMELINE_ROWS_LABEL_TEXT = 'truncate text-[13px] font-semibold text-foreground';
export const TIMELINE_ROWS_LABEL_SECONDARY =
    'truncate text-[11.5px] text-muted-foreground tabular-nums';

/**
 * Below `compactBelow` (#258, `issues-256-258.html`, B-1 C): the label as a full-width line above
 * its row's axis, so the axis takes the box's whole width. The row turns into a column; the label
 * wraps rather than being cut (B-4 A), with its second line after it on the same line where it
 * fits. The inks are the column's: `--foreground` and `--muted-foreground` on the card.
 */
export const TIMELINE_ROWS_ROW_COMPACT = 'flex-col';
export const TIMELINE_ROWS_LABEL_ABOVE = 'flex flex-wrap items-baseline gap-x-2 px-3 pt-2 pb-0.5';
export const TIMELINE_ROWS_LABEL_TEXT_ABOVE =
    'min-w-0 text-[13px] font-semibold break-words text-foreground';
export const TIMELINE_ROWS_LABEL_SECONDARY_ABOVE =
    'text-[11.5px] text-muted-foreground tabular-nums';

/**
 * Over several days, below `compactBelow` (B-6 A): the line above sticks at the scroller's start
 * and is as wide as the box (`--brix-timeline-box`, measured), so it wraps at the width a reader
 * sees while the hours scroll under it.
 */
export const TIMELINE_ROWS_NAME_ABOVE = 'sticky start-0 w-[var(--brix-timeline-box,100%)]';

/**
 * Below `compactBelow`, one day's content is at least 40px an hour or the box's width, whichever is
 * wider (B-5 A): `--brix-timeline-axis-min` is the hours times `TIMELINE_ROWS_HOUR_COMPACT`.
 */
export const TIMELINE_ROWS_CONTENT_COMPACT = 'min-w-[max(100%,var(--brix-timeline-axis-min,0px))]';
export const TIMELINE_ROWS_HOUR_COMPACT = 40;

/** Over several days, below `compactBelow`: the scroller with no name column to clear. */
export const TIMELINE_ROWS_DAYS_SCROLL_COMPACT =
    'overflow-x-auto py-1 [scroll-padding-inline:18px]';

/** The head's axis, which holds the hour labels, and a row's axis, which holds its blocks. */
export const TIMELINE_ROWS_HEAD_AXIS = 'relative flex-1';
export const TIMELINE_ROWS_AXIS = 'relative flex-1';

/**
 * A row's axis under its label (`TIMELINE_ROWS_ROW_COMPACT`), without `flex-1`: in a column its
 * `flex-basis: 0%` replaces the height written on the axis, and its blocks are absolute, so nothing
 * else would hold the row open.
 */
export const TIMELINE_ROWS_AXIS_UNDER = 'relative';

/** An hour's label in the head, `aria-hidden`: the availability grid's. */
export const TIMELINE_ROWS_HOUR_LABEL =
    'pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums';

/** An hour's line across a row. */
export const TIMELINE_ROWS_HOUR_LINE = 'pointer-events-none absolute inset-y-0 w-px bg-border';

/**
 * Time outside a row's window: the muted ground, with a 1px `--muted-foreground` edge at the
 * window's bound, on the side that meets the window. A block never stands on it.
 */
export const TIMELINE_ROWS_CLOSED = 'pointer-events-none absolute inset-y-0 bg-muted';
export const TIMELINE_ROWS_CLOSED_BEFORE = 'border-e border-muted-foreground';
export const TIMELINE_ROWS_CLOSED_AFTER = 'border-s border-muted-foreground';

/**
 * A block: the calendar's hours block, laid along the axis. The tone's wash and ink and the start
 * edge follow it; the inset focus ring is its own, because the blocks sit edge to edge in lanes.
 */
export const TIMELINE_ROWS_BLOCK =
    'absolute grid content-start gap-px overflow-hidden rounded-[5px] px-1.5 py-[3px] text-start text-[11.5px] leading-[15px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
/**
 * A block's hit area: transparent and drawn under every block of its row, so a drawn block always
 * takes a press first. It is at least `--brix-timeline-hit` wide (44px, WCAG 2.5.5's target size;
 * 48px under the touch control size), centred on its block, and never wider than its stretch
 * (`--brix-timeline-hit-from` to `--brix-timeline-hit-to`: the window, cut halfway to the nearest
 * neighbour in the lane), inside which it is clamped, so a block at the window's end is never
 * pushed and its hit area never leaves the row. The block's own start and width come in as
 * `--brix-timeline-hit-start` and `--brix-timeline-hit-width`; a wide block's hit area is itself.
 */
export const TIMELINE_ROWS_BLOCK_HIT =
    'absolute [--brix-timeline-hit-size:min(max(var(--brix-timeline-hit,44px),var(--brix-timeline-hit-width,0px)),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-from,0px)))] w-(--brix-timeline-hit-size) start-[clamp(var(--brix-timeline-hit-from,0px),calc(var(--brix-timeline-hit-start,0px)_+_var(--brix-timeline-hit-width,0px)/2_-_var(--brix-timeline-hit-size,0px)/2),calc(var(--brix-timeline-hit-to,0px)_-_var(--brix-timeline-hit-size,0px)))]';
export const TIMELINE_ROWS_BLOCK_TITLE = 'truncate font-bold';
export const TIMELINE_ROWS_BLOCK_TIME = 'truncate tabular-nums';

/**
 * The calendar's 3px start edge in the tone's role, with a value of its own in dark; the padding
 * gives the 3px back.
 */
export const TIMELINE_ROWS_EDGE =
    'border-s-3 border-s-(color:--brix-tone-edge) dark:border-s-(color:--brix-tone-edge-dark) ps-[3px]';

/**
 * The selected movable block's overflow: open, so its edge handles, 24px under a coarse pointer and
 * reaching 12px past the block, keep their pointer events, as the calendar's active block does
 * (`CALENDAR_BLOCK_OPEN`). The title and the time truncate on their own.
 */
export const TIMELINE_ROWS_BLOCK_OPEN = 'overflow-visible';

/** A block that moves: a grab cursor, no text selection and no touch callout. */
export const TIMELINE_ROWS_BLOCK_MOVABLE =
    'cursor-grab touch-manipulation select-none [-webkit-touch-callout:none]';

/** The block a pointer drag left behind, while its copy shows where it would land. */
export const TIMELINE_ROWS_BLOCK_GHOST = 'opacity-40';

/** A carried block, the calendar's lifted look: above its neighbours, a primary ring, a shadow. */
export const TIMELINE_ROWS_LIFTED =
    'z-10 ring-2 ring-primary shadow-[0_8px_20px_color-mix(in_oklab,var(--foreground)_18%,transparent)]';

/**
 * The pointer drag's copy, snapped to the place it would land: the row's whole height less 4px on
 * each side, over an opaque card so nothing it passes over shows through its wash. The block's
 * picture is drawn inside it (`TIMELINE_ROWS_COPY_BLOCK`).
 */
export const TIMELINE_ROWS_COPY = 'pointer-events-none absolute inset-y-1 rounded-[5px] bg-card';

/** The block inside the copy: the block's own look, filling the copy. */
export const TIMELINE_ROWS_COPY_BLOCK = 'static size-full';

/**
 * A selected block's edge handle: an 8px zone at its start or its end holding a 3x16 bar in the
 * block's ink, which a pointer drags to move that edge alone; 24px for a coarse pointer, reaching
 * past the block.
 */
export const TIMELINE_ROWS_HANDLE =
    'absolute inset-y-0 grid w-2 cursor-ew-resize touch-none place-items-center pointer-coarse:w-6';
export const TIMELINE_ROWS_HANDLE_START = 'start-0 pointer-coarse:-start-3';
export const TIMELINE_ROWS_HANDLE_END = 'end-0 pointer-coarse:-end-3';
export const TIMELINE_ROWS_HANDLE_BAR = 'h-4 w-[3px] rounded-[2px] bg-current';

// --- over several days: the availability grid's box, restated --------------------------------------

/** Over several days, a lane's top room and the room under the last lane, in px: the first is 48px. */
export const TIMELINE_ROWS_DAYS_PAD = 6;

/**
 * Over several days, the least px an hour takes: 40 with several days, 56 with one, as in the grid,
 * unless the caller sets `hourWidth`, which is held to at least 24. A box wider than that is filled.
 */
export const TIMELINE_ROWS_HOUR_DAYS = 40;
export const TIMELINE_ROWS_HOUR_DAY = 56;
export const TIMELINE_ROWS_HOUR_MIN = 24;

/** The least px an hour takes: the caller's `hourWidth`, or `unset` when none is given. */
export function timelineHourWidth(hourWidth: number | undefined, unset: number): number {
    return hourWidth === undefined || !Number.isFinite(hourWidth)
        ? unset
        : Math.max(TIMELINE_ROWS_HOUR_MIN, hourWidth);
}

/** The grid's zone line, above the box: "Times in {zone}". */
export const TIMELINE_ROWS_ZONE = 'mb-3 text-xs text-muted-foreground';

/**
 * The grid's scroller: sideways under the sticky names, with 4px above and below for a focus ring,
 * and a scroll padding that brings a focused block to rest clear of the 160px names.
 */
export const TIMELINE_ROWS_DAYS_SCROLL =
    'overflow-x-auto py-1 [scroll-padding-inline:calc(160px+18px)_18px]';

/** What the scroller holds over several days: the head and the rows, as wide as the hours. */
export const TIMELINE_ROWS_DAYS_CONTENT = 'relative w-max min-w-full';

/** The grid's head: 44px, and 56px with several days, a day's name on a line above its hours. */
export const TIMELINE_ROWS_DAYS_HEAD =
    'flex h-(--brix-availability-head) border-b border-border [--brix-availability-head:44px] data-[days=several]:[--brix-availability-head:56px]';

/** The grid's name column at 160px, sticky at the start over the timeline that passes under it. */
export const TIMELINE_ROWS_HEAD_NAME =
    'sticky start-0 z-10 flex w-40 shrink-0 items-end border-e border-border bg-card px-3 pb-1.5 text-[11.5px] font-semibold text-muted-foreground';
export const TIMELINE_ROWS_NAME =
    'sticky start-0 z-10 grid w-40 shrink-0 content-center border-e border-border bg-card px-3';

/**
 * The grid's cell, which keeps 18px at each end, and the head's timeline inside it. It grows, so a
 * short run fills the box, and never shrinks, so a long one scrolls.
 */
export const TIMELINE_ROWS_CELL = 'relative isolate shrink-0 grow px-[18px]';
export const TIMELINE_ROWS_HEAD_TIMELINE = 'relative h-full';

/** The grid's timeline: an hour line every hour (`--brix-availability-hour` is one hour's share). */
export const TIMELINE_ROWS_TIMELINE =
    'relative h-full bg-[repeating-linear-gradient(to_right,var(--border)_0_1px,transparent_1px_var(--brix-availability-hour,56px))]';

/** The grid's day rule: a day's first hour, the stronger rule between days. */
export const TIMELINE_ROWS_DAY_RULE =
    'pointer-events-none absolute inset-y-0 -ms-px w-0.5 bg-border';

/**
 * The grid's day name, on a line of its own at the top of the head, and the hours under it. It is as
 * wide as its day and cut there, so it never runs into the next one: the whole name where 184px of
 * text fit, which is the longest one in the shipped languages, and its short form below that.
 */
export const TIMELINE_ROWS_DAY_LABEL =
    '@container/timeline-day pointer-events-none absolute top-0 truncate px-1.5 pt-[3px] text-[11.5px] leading-[14px] font-bold text-foreground';
export const TIMELINE_ROWS_DAY_LONG = 'hidden @min-[184px]/timeline-day:inline';
export const TIMELINE_ROWS_DAY_SHORT = '@min-[184px]/timeline-day:hidden';
export const TIMELINE_ROWS_HOUR_LABEL_UNDER_DAY = 'top-[18px]';

/**
 * The opaque plate under a block over several days: the grid's hour lines and day rule would
 * otherwise run through its translucent wash and its ink.
 */
export const TIMELINE_ROWS_PLATE = 'pointer-events-none absolute h-9 rounded-[5px] bg-card';

/** The keys a keyboard carry takes, under the box while a block is carried: the calendar's. */
export const TIMELINE_ROWS_HINT =
    'mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[12.5px] text-muted-foreground';
export const TIMELINE_ROWS_HINT_GROUP = 'inline-flex items-center gap-1.5';

/** The instructions, the polite line and the alert line. */
export const TIMELINE_ROWS_STATUS = 'sr-only';

/** The role a tone's start edge is drawn in. */
const EDGE_ROLE: Record<StateTone, string> = {
    neutral: 'var(--muted-foreground)',
    info: 'var(--info, var(--primary))',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--destructive)',
};

/** A caller's tone as a block takes it: a state tone, the badge's consumer pair or a colour. */
export type TimelineRowsTone = StateTone | CustomTone | ColourTone;

const ROLE = /^--[\w-]+$/;

/**
 * The wash and ink and the edge of a block's tone, as the calendar draws its blocks: `neutral` when
 * none is usable. A derived tone (with `light` and `dark`) is read first, then a pair (with `ink`),
 * then a colour (with `colour`); a tone that cannot be used is said once in development.
 */
export function blockTone(tone: TimelineRowsTone | null | undefined): {
    wash: string;
    style: Record<string, string>;
} {
    if (tone === undefined || tone === null) return stateTone('neutral');
    if (typeof tone === 'string') {
        if (Object.hasOwn(stateToneClasses, tone)) return stateTone(tone);
        warnUnknownTone('TimelineRows', tone);
        return stateTone('neutral');
    }
    if (typeof tone !== 'object') {
        warnUnknownTone('TimelineRows', tone);
        return stateTone('neutral');
    }
    if (isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone))) {
        const derived = resolveColourTone(tone, 'TimelineRows');
        if (derived === null) return stateTone('neutral');
        return {
            wash: colourToneClasses.tone,
            style: {
                ...colourToneStyle(derived),
                '--brix-tone-edge': derived.light.mark,
                '--brix-tone-edge-dark': derived.dark.mark,
            },
        };
    }
    if (!isPairShaped(tone)) {
        warnUnknownTone('TimelineRows', tone);
        return stateTone('neutral');
    }
    const { wash, ink } = tone as { wash?: unknown; ink?: unknown };
    if (
        typeof wash !== 'string' ||
        typeof ink !== 'string' ||
        !ROLE.test(wash) ||
        !ROLE.test(ink)
    ) {
        warnRejectedPair('TimelineRows', tone);
        return stateTone('neutral');
    }
    return {
        wash: customToneClasses.tone,
        style: {
            '--brix-tone-wash': `var(${wash})`,
            '--brix-tone-ink': `var(${ink})`,
            '--brix-tone-edge': `var(${wash})`,
            '--brix-tone-edge-dark': `var(${wash})`,
        },
    };
}

function stateTone(name: StateTone): { wash: string; style: Record<string, string> } {
    return {
        wash: stateToneClasses[name],
        style: { '--brix-tone-edge': EDGE_ROLE[name], '--brix-tone-edge-dark': EDGE_ROLE[name] },
    };
}
