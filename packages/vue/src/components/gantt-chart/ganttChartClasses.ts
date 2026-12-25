// The Gantt chart's class strings (stage 23, `docs/design/stage-23-gantt-tree-diagram.html`). A
// string another family already draws is taken from it by name: the availability grid's scroller
// ends, today's line, the closure hatch and the conflict ring; the timeline's box, plate, start
// edge, handles and lifted ring; the sortable tree's toggle, indent, handle and drop mark; the
// frames' separator.

import {
    AVAILABILITY_CELL,
    AVAILABILITY_CLOSURE,
    AVAILABILITY_NOW,
    AVAILABILITY_NOW_DOT,
} from '../availability-grid/availabilityGridClasses';
import { SEPARATOR, SEPARATOR_GRIP } from '../frames/listDetailClasses';
import { AVATAR_FACE } from '../presence/presenceClasses';
import {
    SORTABLE_TREE_HANDLE,
    SORTABLE_TREE_HINT,
    SORTABLE_TREE_HINT_GROUP,
    SORTABLE_TREE_ROW_DROP,
    SORTABLE_TREE_TOGGLE,
    SORTABLE_TREE_TOGGLE_GLYPH,
    SORTABLE_TREE_TOGGLE_OPEN,
    SORTABLE_TREE_TOGGLE_SHUT,
    SORTABLE_TREE_TOGGLE_SPACER,
} from '../sortable-tree/sortableTreeClasses';
import {
    TIMELINE_ROWS_BOX,
    TIMELINE_ROWS_COPY,
    TIMELINE_ROWS_EDGE,
    TIMELINE_ROWS_HANDLE,
    TIMELINE_ROWS_HANDLE_BAR,
    TIMELINE_ROWS_HANDLE_END,
    TIMELINE_ROWS_HANDLE_START,
    TIMELINE_ROWS_LIFTED,
    TIMELINE_ROWS_PLATE,
} from '../timeline-rows/timelineRowsClasses';
import { TREE_NAV_ROW_LIFTED } from '../tree-nav/treeNavClasses';

/** The chart: its head, its box and its hint bar, one under the other. */
export const GANTT_CHART_ROOT =
    'flex flex-col gap-2 [--brix-gantt-bar:1.5rem] [--brix-gantt-row:2.25rem]';
/** With `surface="page"`: the box on the page, its plates and gaps the page's ground. */
export const GANTT_CHART_ON_PAGE = '[--card:var(--background)]';

/** The built-in head over the box: the label, the scale, Today and the toggles. */
export const GANTT_CHART_TOOLBAR = 'flex flex-wrap items-center gap-2 print:hidden';
export const GANTT_CHART_TITLE = 'me-auto text-sm font-semibold text-foreground';

/** The box: the timeline's card with the panel's hairline. */
export const GANTT_CHART_BOX = TIMELINE_ROWS_BOX;

/**
 * The scroller: sideways, with the availability grid's 4px of focus room. Its scroll padding, past
 * the sticky column, is set where the column's width is known.
 */
export const GANTT_CHART_SCROLL =
    'relative touch-pan-x touch-pan-y overflow-x-auto py-1 print:overflow-visible';

/** What the scroller holds: the head and the body, as wide as the time. */
export const GANTT_CHART_CONTENT = 'relative w-max min-w-full';

/** The head: the column's head and the time's two lines of marks. */
export const GANTT_CHART_HEAD =
    'relative flex h-12 border-b border-border print:table-header-group';
export const GANTT_CHART_HEAD_NAME =
    'sticky start-0 z-10 flex w-(--brix-gantt-col) shrink-0 items-end gap-1 border-e border-border bg-card ps-2 pe-2.5 pb-1.5 text-[11px] font-semibold text-muted-foreground max-sm:w-33 print:static';
export const GANTT_CHART_HEAD_MARK =
    'absolute whitespace-nowrap ps-1 text-[11px] text-muted-foreground tabular-nums';
export const GANTT_CHART_HEAD_UPPER = 'top-1 font-semibold text-foreground';
export const GANTT_CHART_HEAD_LOWER = 'bottom-1';
export const GANTT_CHART_HEAD_RULE = 'absolute inset-y-0 w-px bg-border';

/** The head's name of the task column. */
export const GANTT_CHART_HEAD_TITLE = 'min-w-0 flex-1 truncate';
/** The time's own box in the head and behind the rows, as wide as the days drawn. */
export const GANTT_CHART_TIME = 'relative h-full';
/** The rows, the tree. */
export const GANTT_CHART_BODY = 'relative';
/** What lies behind every row: the grid, the weekends, the closures, the connectors, today. */
export const GANTT_CHART_BACKDROP =
    'pointer-events-none absolute inset-y-0 start-(--brix-gantt-col) w-max ps-[18px]';
/** A phase's caret. */
export const GANTT_CHART_CARET = 'size-3.5';
/** A bar's title inside it. */
export const GANTT_CHART_BAR_TITLE = 'truncate';

/** A row: one task, edge to edge with the next; its height follows the table density. */
export const GANTT_CHART_ROW =
    'pointer-events-none flex h-(--brix-gantt-row) border-b border-border last:border-b-0 print:break-inside-avoid';

/**
 * A row's cell in the task column: sticky at the inline start, the tree's `treeitem`, and the
 * twenty-first kind of the control-state recipe's inset ring.
 */
export const GANTT_CHART_NAME =
    'pointer-events-auto sticky start-0 z-10 flex w-(--brix-gantt-col) shrink-0 items-center gap-1 border-e border-border bg-card ps-2 pe-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring max-sm:w-33 print:static';
export const GANTT_CHART_NAME_SELECTED = 'bg-muted';
export const GANTT_CHART_NAME_HOVER = 'hover:bg-[color-mix(in_srgb,var(--muted)_50%,var(--card))]';
/** A row under the plan carry's "into" mark: the sortable tree's drop mark over the card. */
export const GANTT_CHART_NAME_INTO = SORTABLE_TREE_ROW_DROP;
/** The row the plan carry holds. */
export const GANTT_CHART_NAME_LIFTED = TREE_NAV_ROW_LIFTED;
/** A disabled row fades whole and stays focusable. */
export const GANTT_CHART_NAME_DISABLED = 'opacity-50';
export const GANTT_CHART_LABEL = 'min-w-0 flex-1 truncate text-[13px] text-foreground';
export const GANTT_CHART_LABEL_PHASE = 'font-semibold';
/** The row's handle a pointer moves it in the plan by: the sortable tree's. */
export const GANTT_CHART_HANDLE = `${SORTABLE_TREE_HANDLE} print:hidden`;
export const GANTT_CHART_HANDLE_GLYPH = 'size-3.5';
/** Where a row the plan drag holds would land: a 2px `--primary` line on the row's edge. */
export const GANTT_CHART_DROP_BEFORE = 'shadow-[inset_0_2px_0_var(--primary)]';
export const GANTT_CHART_DROP_AFTER = 'shadow-[inset_0_-2px_0_var(--primary)]';
export const GANTT_CHART_TOGGLE = SORTABLE_TREE_TOGGLE;
export const GANTT_CHART_TOGGLE_GLYPH = SORTABLE_TREE_TOGGLE_GLYPH;
export const GANTT_CHART_TOGGLE_OPEN = SORTABLE_TREE_TOGGLE_OPEN;
export const GANTT_CHART_TOGGLE_SHUT = SORTABLE_TREE_TOGGLE_SHUT;
export const GANTT_CHART_TOGGLE_SPACER = SORTABLE_TREE_TOGGLE_SPACER;
export const GANTT_CHART_LOCK = 'size-3.5 shrink-0 text-muted-foreground';

/** A column of the column set beside the names. */
export const GANTT_CHART_COLUMN =
    'w-12.5 shrink-0 truncate text-[11px] text-muted-foreground tabular-nums max-sm:hidden';
/** A selected or marked row's dates and columns turn `--foreground`. */
export const GANTT_CHART_COLUMN_STRONG = 'text-foreground';

/** The separator between the column and the time: the frames'. */
export const GANTT_CHART_SEPARATOR = SEPARATOR;
export const GANTT_CHART_SEPARATOR_GRIP = SEPARATOR_GRIP;
/** Where the separator stands: over the column's end edge, the head and the rows' height. */
export const GANTT_CHART_SEPARATOR_PLACE =
    'absolute inset-y-0 start-(--brix-gantt-col) z-20 -ms-px max-sm:hidden print:hidden';

/** A row's time: the availability grid's cell, with its 18px ends. */
/** Passes the pointer through to the connectors behind it, as the lane does. */
export const GANTT_CHART_CELL = `${AVAILABILITY_CELL} pointer-events-none`;
/**
 * The lane a bar is drawn in: the row's whole height, every mark in it centred on the row
 * (`--brix-gantt-row`), so a density or the touch size moves them all together. It passes the
 * pointer through to the connectors behind it; its marks take it back.
 */
export const GANTT_CHART_LANE = 'pointer-events-none relative h-full *:pointer-events-auto';

/**
 * The day grid, once behind every row: a `--border` rule every day, drawn as a gradient whose
 * step the component sets in `style`, because the step is the scale's.
 */
export const GANTT_CHART_GRID = 'pointer-events-none absolute inset-y-0 rtl:-scale-x-100';
/** A weekend day, at the day scale only. */
export const GANTT_CHART_WEEKEND =
    'pointer-events-none absolute inset-y-0 bg-muted print:[print-color-adjust:exact]';
/** A closed day: the closure hatch, at the day and week scales. */
export const GANTT_CHART_CLOSED = `pointer-events-none ${AVAILABILITY_CLOSURE} print:[print-color-adjust:exact]`;

/** A bar's opaque plate, so the day rules and the hatch never run through its wash. */
export const GANTT_CHART_PLATE = `${TIMELINE_ROWS_PLATE} top-1/2 h-(--brix-gantt-bar) -translate-y-1/2`;
/** The plate under a bar shrunk for a baseline. */
export const GANTT_CHART_PLATE_BASELINE = 'top-[calc(50%-13.5px)] h-5 translate-y-0';
/** The plate under an after-bar title and a milestone. */
export const GANTT_CHART_AFTER_PLATE = `${TIMELINE_ROWS_PLATE} top-1/2 h-7 -translate-y-1/2`;

/** A bar: its tone's wash on the plate, its 3px start edge, the title inside when it fits. */
export const GANTT_CHART_BAR =
    'absolute top-1/2 flex h-(--brix-gantt-bar) -translate-y-1/2 items-center overflow-hidden rounded-[5px] pe-1.5 text-[11.5px] font-bold whitespace-nowrap print:[print-color-adjust:exact]';
export const GANTT_CHART_EDGE = TIMELINE_ROWS_EDGE;
/** A bar shrunk to 20px for a baseline under it: the two centred on the row together. */
export const GANTT_CHART_BAR_BASELINE = 'top-[calc(50%-13.5px)] h-5 translate-y-0';
/** A movable bar takes the pointer's grab. */
export const GANTT_CHART_BAR_MOVABLE = 'cursor-grab touch-none';
/** The selected bar's overflow, open for its grips, knob and dots. */
export const GANTT_CHART_BAR_OPEN = 'overflow-visible';
/** A task added inline, before its answer: its bar dashed. */
export const GANTT_CHART_PENDING =
    'absolute top-1/2 h-(--brix-gantt-bar) -translate-y-1/2 rounded-[5px] border-[1.5px] border-dashed border-muted-foreground';
/** The progress: a 3px `--primary` strip along the bar's foot; the text is never on it. */
export const GANTT_CHART_PROGRESS = 'absolute start-0 bottom-0 h-[3px] bg-primary';
/** The selected task's bar, inside the isolated cell. */
export const GANTT_CHART_ACTIVE = 'z-10 ring-2 ring-primary';
/** The dates carry's and a pointer drag's copy: the timeline's lift ring. */
export const GANTT_CHART_LIFTED = TIMELINE_ROWS_LIFTED;
export const GANTT_CHART_COPY = `${TIMELINE_ROWS_COPY} top-1/2 h-(--brix-gantt-bar) -translate-y-1/2`;
/** The bar a pointer drags, left where it was. */
export const GANTT_CHART_GHOST = 'opacity-40';
/** The selected bar's grips: the timeline's handles. */
export const GANTT_CHART_GRIP = `${TIMELINE_ROWS_HANDLE} print:hidden`;
/** The end dots a pointer draws a link from: a fine pointer only. */
export const GANTT_CHART_LINK_DOT =
    'absolute top-1/2 z-10 size-2.5 -ms-[5px] -translate-y-1/2 rounded-full bg-card shadow-[inset_0_0_0_2px_var(--primary)] cursor-crosshair pointer-coarse:hidden print:hidden';
export const GANTT_CHART_LINK_DOT_START = 'start-0';
export const GANTT_CHART_LINK_DOT_END = 'start-full';
export const GANTT_CHART_GRIP_START = TIMELINE_ROWS_HANDLE_START;
export const GANTT_CHART_GRIP_END = TIMELINE_ROWS_HANDLE_END;
export const GANTT_CHART_GRIP_BAR = TIMELINE_ROWS_HANDLE_BAR;
/** The progress knob, on the selected bar's strip. */
export const GANTT_CHART_KNOB =
    'absolute bottom-[-4px] z-10 size-2.5 -ms-[5px] rounded-full bg-primary shadow-[0_0_0_2px_var(--card)] cursor-ew-resize touch-none pointer-coarse:after:absolute pointer-coarse:after:-inset-2 print:hidden';
/** The critical path's ring: 2px `--foreground` outside a 1px `--card` gap. */
export const GANTT_CHART_CRITICAL = 'shadow-[0_0_0_1px_var(--card),0_0_0_3px_var(--foreground)]';
/** A target the pointer may not link to: the conflict ring's shape, dashed. */
export const GANTT_CHART_REFUSED =
    'shadow-[0_0_0_1px_var(--card)] outline-2 outline-dashed outline-destructive outline-offset-1';
/** The baseline: a 4px bar under the bar. */
export const GANTT_CHART_BASELINE =
    'absolute top-[calc(50%+9.5px)] h-1 rounded-[2px] bg-muted-foreground';
/** The assignee's face, after the bar on its plate. */
export const GANTT_CHART_FACE = `${AVATAR_FACE} absolute top-1/2 size-5! -translate-y-1/2 text-[8px]`;
/** A title that does not fit its bar, after it on a plate. */
export const GANTT_CHART_AFTER =
    'absolute top-1/2 flex h-6 -translate-y-1/2 items-center rounded-[5px] bg-card px-1 text-[11.5px] font-semibold text-foreground whitespace-nowrap';
/** A phase's summary bar, from its first task's start to its last's end. */
export const GANTT_CHART_SUMMARY = 'absolute top-1/2 h-1.5 -translate-y-1/2 bg-muted-foreground';
export const GANTT_CHART_SUMMARY_DONE = 'absolute inset-y-0 start-0 bg-primary';
/** A milestone: a 14px `--foreground` diamond at its date. */
export const GANTT_CHART_MILESTONE =
    'absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-[2px] bg-foreground rtl:translate-x-1/2';

/** The connectors' one svg, under the rows' plates. */
export const GANTT_CHART_LINKS =
    'pointer-events-none absolute top-0 overflow-visible rtl:-scale-x-100';
export const GANTT_CHART_LINK = 'fill-none stroke-muted-foreground stroke-[1.5]';
/** A connector's press target: 10px of stroke along it, drawn in no colour. */
export const GANTT_CHART_LINK_HIT =
    'pointer-events-auto cursor-pointer fill-none stroke-transparent stroke-[10] print:hidden';
export const GANTT_CHART_LINK_SELECTED = 'stroke-primary';
export const GANTT_CHART_LINK_CRITICAL = 'stroke-foreground stroke-[2.5]';
export const GANTT_CHART_ARROW = 'fill-muted-foreground';
export const GANTT_CHART_ARROW_SELECTED = 'fill-primary';
export const GANTT_CHART_ARROW_CRITICAL = 'fill-foreground';
/** The dashed preview of a link the carry would make. */
export const GANTT_CHART_PREVIEW = 'fill-none stroke-primary stroke-2 [stroke-dasharray:5_3]';
/** A link's lag, on a card plate where its line runs between the rows. */
export const GANTT_CHART_LAG =
    'pointer-events-none absolute z-10 -translate-y-1/2 rounded-[3px] bg-card px-[3px] text-[10px] font-semibold text-muted-foreground';

/** Today's line across the rows, and its dot in the head. */
export const GANTT_CHART_NOW = `${AVAILABILITY_NOW} pointer-events-none z-10`;
export const GANTT_CHART_NOW_DOT = AVAILABILITY_NOW_DOT;

/** The hint bar under the box while a carry is held: the sortable tree's. */
export const GANTT_CHART_HINT = `${SORTABLE_TREE_HINT} print:hidden`;
export const GANTT_CHART_HINT_GROUP = SORTABLE_TREE_HINT_GROUP;

/** The "+ Add a task" row at the end of each open phase. */
export const GANTT_CHART_ADD =
    'min-w-0 flex-1 truncate text-start text-[12.5px] font-semibold text-primary-on-wash outline-none print:hidden';
/** The field a new task is typed in. */
export const GANTT_CHART_FIELD = 'h-7 min-w-0 flex-1 text-[12.5px]';

/** The line an empty chart draws. */
export const GANTT_CHART_EMPTY = 'px-3 py-6 text-center text-sm text-muted-foreground';

/** A target a pointer may not link to, and its reason beside it: the panel's look, small. */
export const GANTT_CHART_TIP =
    'absolute top-1/2 z-20 -translate-y-1/2 rounded-[var(--radius)] border border-border bg-popover px-1.5 py-0.5 text-[11px] whitespace-nowrap text-destructive';

/** The point the dependencies panel opens at: the row's start, under the row. */
export const GANTT_CHART_ANCHOR = 'pointer-events-none fixed size-0';
/** The dependencies panel: the task's own links, each its words, its kind, its lag and Remove. */
export const GANTT_CHART_DEPS = 'flex w-[26rem] max-w-full flex-col gap-3 p-1';
export const GANTT_CHART_DEPS_TITLE = 'text-sm font-semibold text-popover-foreground';
export const GANTT_CHART_DEPS_ROW = 'flex flex-col gap-1.5 border-t border-border pt-2.5';
export const GANTT_CHART_DEPS_WORDS = 'text-[13px] text-popover-foreground';
export const GANTT_CHART_DEPS_LAG = 'h-8 w-20';
/** The box a family slot sits on round a shared part (a field, a button), drawing nothing. */
export const GANTT_CHART_SLOT_BOX = 'contents';
export const GANTT_CHART_DEPS_EMPTY = 'text-[13px] text-muted-foreground';

/** The live regions. */
export const GANTT_CHART_STATUS = 'sr-only';

/** The px a day takes in the head's marks below which a weekend or a closed day is not drawn. */
export const GANTT_CHART_HATCH_MIN = 12;

/** The task column's default, least and narrowest width, in px. */
export const GANTT_CHART_COLUMN_WIDTH = 220;
export const GANTT_CHART_COLUMN_MIN = 160;
/** One of the column set's columns, in px (`w-12.5`). */
export const GANTT_CHART_COLUMN_SIZE = 50;
/** A separator key's step, in px. */
export const GANTT_CHART_SEPARATOR_STEP = 16;

/** The least width a bar is drawn at, and the width under which it shows no grips or knob. */
export const GANTT_CHART_BAR_MIN = 6;
export const GANTT_CHART_GRIP_MIN = 24;
export const GANTT_CHART_KNOB_MIN = 48;
