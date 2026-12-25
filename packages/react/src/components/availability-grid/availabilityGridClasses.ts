/**
 * The availability grid's class strings, as the approved page draws them
 * (`stage-13-availability-grid.html`). The React package restates every string unchanged. The
 * toolbar, the box, the hour lines and the now line are the calendar view's, restated here
 * because a family in the barrel takes nothing from a door's directory.
 */
import {
    colourToneClasses,
    customToneClasses,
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

/** The width of the name column and the room at each end of the timeline, in px. */
export const NAME_WIDTH = 220;
export const TIMELINE_PAD = 18;

/**
 * The root: the toolbar, the summary and the box. The handles' size, the head row's height and how
 * far the head's bands stand off its foot are custom properties, which the touch size sets
 * (`control-size.css`). With several days (`data-days="several"`) the head is taller, because each
 * day's name has a line of its own above the hours.
 */
export const AVAILABILITY_ROOT =
    'flex flex-col gap-3 [--brix-slider-thumb:1rem] [--brix-availability-head:44px] [--brix-availability-band-bottom:4px] data-[days=several]:[--brix-availability-head:56px]';

/** The calendar view's toolbar, title and zone line. */
export const AVAILABILITY_TOOLBAR = 'flex flex-wrap items-center gap-2';
export const AVAILABILITY_TITLE = 'mx-1.5 text-base font-bold tracking-[-0.01em]';
export const AVAILABILITY_ZONE = 'text-xs text-muted-foreground';

/** The summary of the range, and the suggestion with its button. */
export const AVAILABILITY_SUMMARY =
    'flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-muted-foreground';
export const AVAILABILITY_SUMMARY_RANGE = 'font-semibold text-foreground tabular-nums';
export const AVAILABILITY_SUGGESTION_LINE = 'font-semibold text-success-on-wash tabular-nums';

/** The calendar view's box. */
export const AVAILABILITY_BOX =
    'overflow-hidden rounded-xl bg-card text-card-foreground ring-1 ring-foreground/10 text-xs';

/**
 * The scroller: sideways under the sticky names, with 4px above and below for a focus ring, and a
 * scroll padding that brings a focused handle to rest clear of the names with its ring whole.
 */
export const AVAILABILITY_SCROLL =
    'overflow-x-auto py-1 [scroll-padding-inline:calc(220px+18px)_18px]';

/** What the scroller holds: the table, the range's layer and the group of its handles. */
export const AVAILABILITY_CONTENT = 'relative w-max min-w-full';

/** The head row and a row. */
export const AVAILABILITY_HEAD = 'flex h-(--brix-availability-head) border-b border-border';
export const AVAILABILITY_ROW = 'flex h-12 border-b border-border last:border-b-0';

/** The name column, sticky at the start, over the timeline that passes under it. */
export const AVAILABILITY_HEAD_NAME =
    'sticky start-0 z-10 flex w-[220px] shrink-0 items-end border-e border-border bg-card px-3 pb-1.5 text-[11.5px] font-semibold text-muted-foreground';
export const AVAILABILITY_NAME =
    'sticky start-0 z-10 flex w-[220px] shrink-0 items-center gap-2.5 border-e border-border bg-card px-3';
export const AVAILABILITY_NAME_LINES = 'grid min-w-0';
export const AVAILABILITY_NAME_TEXT = 'truncate text-[13px] font-semibold text-foreground';
export const AVAILABILITY_NAME_SECONDARY = 'truncate text-[11.5px] text-muted-foreground';

/** A resource's face: the record avatar's square, at the person's 28px. */
export const AVAILABILITY_RESOURCE_FACE = 'size-7 rounded-md text-[11px]';

/** The head's timeline: the hour labels and the two bands, which the pointer's maths reads. */
export const AVAILABILITY_HEAD_TIMELINE = 'relative h-full';

/**
 * The cell that holds a row's timeline, with the room at each end. It is `isolate`, so a focused
 * block lifted to layer 10 stays inside it, under the sticky name column at the same layer.
 */
export const AVAILABILITY_CELL = 'relative isolate shrink-0 px-[18px]';

/** The timeline: an hour line every hour (`--brix-availability-hour` is one hour's share). */
export const AVAILABILITY_TIMELINE =
    'relative h-full bg-[repeating-linear-gradient(to_right,var(--border)_0_1px,transparent_1px_var(--brix-availability-hour,56px))]';

/** A day's first hour, the stronger rule between days. */
export const AVAILABILITY_DAY_RULE =
    'pointer-events-none absolute inset-y-0 -ms-px w-0.5 bg-border';

/** Time outside a row's working hours. */
export const AVAILABILITY_OFF_HOURS = 'pointer-events-none absolute inset-y-0 bg-muted';

/** A block: the busy time itself, its fill and ink follow it. */
export const AVAILABILITY_BLOCK =
    'absolute inset-y-2 flex min-w-0 items-center gap-[5px] overflow-hidden rounded-[5px] px-1.5 text-[11.5px] leading-[15px] font-semibold whitespace-nowrap';

/**
 * A block the caller listens for (`onBlockPress`): a button, with the focus recipe's outset ring
 * and its gap. It is not inset: on the block's own fill `--ring` is `--primary` over the info fill
 * (its primary while unbound), 1.00 in five theme and mode pairs of six, and over the other fills a
 * ground no contract entry holds. Outset, it is read beyond its `--background` gap against the
 * card or the off-hours `--muted` (4.09 and 3.76 at worst, noix light). The block sits 8px inside
 * its row and the cell keeps 18px at each end, so the ring is whole; while it is drawn it covers an
 * overlapped block's `AVAILABILITY_CONFLICT` ring, whose words the block's name and the summary
 * still say. A focused block is lifted to layer 10 (ADR 0018, as the split button's focused part
 * is), so a neighbouring block does not paint over its ring; the cell is `isolate`, so the lifted
 * block stays under the sticky name column. A disabled grid does not fade a block: fading halves
 * its title's ink, and `--card` on the neutral fill reads 5.51 at worst (kingfisher light).
 */
export const AVAILABILITY_BLOCK_BUTTON =
    'outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A block button that takes a press: the grid is not disabled. No hover fill, as on a day. */
export const AVAILABILITY_BLOCK_PRESSABLE = 'cursor-pointer';

/** A block's title, where it fits. */
export const AVAILABILITY_BLOCK_TITLE = 'min-w-0 truncate';

/** The out-of-office glyph, at every width. */
export const AVAILABILITY_BLOCK_GLYPH = 'size-3 shrink-0';

/**
 * A tentative block: no fill, a 1.5px dashed edge in the tone's role at full strength over a 35%
 * hatch of it, the title in `--foreground`. Merged after the fill, which `bg-[…]` replaces. The
 * role is `--brix-block-role`, and `--brix-block-role-dark` in dark where the tone has one of its
 * own (a colour tone's dark mark).
 */
export const AVAILABILITY_BLOCK_TENTATIVE =
    '[--brix-block-ink:var(--brix-block-role,var(--muted-foreground))] dark:[--brix-block-ink:var(--brix-block-role-dark,var(--brix-block-role,var(--muted-foreground)))] border-[1.5px] border-dashed border-(color:--brix-block-ink) bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--brix-block-ink,var(--muted-foreground))_35%,transparent)_0_3px,transparent_3px_7px)] text-foreground';

/**
 * A closure: a band in the row's background, under its blocks and the range, the row's full
 * height, in the tentative block's hatch with no edge (35% `--muted-foreground` stripes over the
 * card, the recorded hatch entry). It carries no words: its label is in its tooltip and the row's
 * cell. It takes the pointer for its tooltip.
 */
export const AVAILABILITY_CLOSURE =
    'absolute inset-y-0 bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_3px,transparent_3px_7px)]';

/**
 * A block or the range's band that overlaps the other: a 2px `--destructive` ring outside a 1px
 * `--card` gap, the range's edges' shape, so the ring is read against the card (or `--muted`
 * outside working hours) and never against the fill it rings, which in the danger tone is
 * `--destructive` itself.
 */
export const AVAILABILITY_CONFLICT = 'shadow-[0_0_0_1px_var(--card),0_0_0_3px_var(--destructive)]';

/** The summary's words that name an overlap, in the danger ink on the page. */
export const AVAILABILITY_SUMMARY_CONFLICT = 'font-semibold text-destructive';

/** A row that shows no blocks: the 40% `--muted` band with the lock and the words. */
export const AVAILABILITY_NO_PERMISSION =
    'absolute inset-x-0 inset-y-[9px] flex items-center gap-1.5 rounded-[4px] bg-muted/40 px-2 text-[11.5px] text-muted-foreground';
export const AVAILABILITY_LOCK = 'size-3.5 shrink-0';

/** A loading row's bars: the skeleton, inside the timeline. */
export const AVAILABILITY_LOADING = 'absolute inset-y-[17px] flex w-full items-center gap-6';

/** An error row: the destructive line and its "Try again". */
export const AVAILABILITY_ERROR =
    'absolute inset-y-0 start-0 flex items-center gap-2 text-[11.5px] text-destructive';
export const AVAILABILITY_RETRY =
    'rounded-[3px] font-semibold text-primary-on-wash underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/**
 * The head's hour labels and a day's name, `aria-hidden`. With several days each day's name has a
 * line of its own at the top, and the hours stand under it (`AVAILABILITY_HOUR_LABEL_UNDER_DAY`).
 */
export const AVAILABILITY_HOUR_LABEL =
    'pointer-events-none absolute top-1 ps-1 text-[10.5px] leading-3 text-muted-foreground tabular-nums';
export const AVAILABILITY_HOUR_LABEL_UNDER_DAY = 'top-[18px]';
export const AVAILABILITY_DAY_LABEL =
    'pointer-events-none absolute top-0 px-1.5 pt-[3px] text-[11.5px] leading-[14px] font-bold whitespace-nowrap text-foreground';

/**
 * The range's band in the head: the 10% wash and its times, 20px tall, off the head's foot. Its
 * line wraps after a zero-width first item, so times wider than the band less its two handles
 * (`AVAILABILITY_BAND_TEXT`) go to a second line, which the band's height clips: a short range
 * draws its wash and no times, and the toolbar line and the handles still say them.
 */
export const AVAILABILITY_BAND =
    'absolute bottom-(--brix-availability-band-bottom) flex h-5 flex-wrap items-center justify-center overflow-hidden rounded-[4px] bg-primary/10 px-1 text-[11px] font-bold whitespace-nowrap text-primary-on-wash tabular-nums before:h-full before:w-0';

/** The band's times, kept clear of the handles: half a thumb either side. */
export const AVAILABILITY_BAND_TEXT = 'px-[calc(var(--brix-slider-thumb,1rem)/2)]';

/** The band takes the pointer: it moves the whole range. */
export const AVAILABILITY_BAND_ACTIVE = 'cursor-grab touch-none select-none';

/** The suggestion's band in the head, with the outline's dashed edge. */
export const AVAILABILITY_SUGGESTED_BAND =
    'pointer-events-none absolute bottom-(--brix-availability-band-bottom) flex h-5 items-center overflow-hidden rounded-[4px] bg-success/10 px-1 text-[11px] font-bold whitespace-nowrap text-success-on-wash outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-success';

/** The layer over the rows that holds the range's edges, the suggestion and the now line. */
export const AVAILABILITY_LAYER =
    'pointer-events-none absolute start-[238px] top-(--brix-availability-head) bottom-0';

/** A range's edge: a 2px `--primary` line with a 1px `--card` gap either side, over the blocks. */
export const AVAILABILITY_EDGE =
    'absolute inset-y-0 -ms-px w-0.5 bg-primary shadow-[0_0_0_1px_var(--card)]';

/** Where an edge stands: a zero-width box at its time, the line and its grip drawn from it. */
export const AVAILABILITY_EDGE_AT = 'absolute inset-y-0 w-0';

/** The 10px zone round an edge that a pointer drags to move that edge alone. */
export const AVAILABILITY_EDGE_GRIP =
    'pointer-events-auto absolute inset-y-0 -ms-[5px] w-2.5 cursor-ew-resize touch-none';

/** The suggestion across the rows: a 1.5px dashed `--success` outline. */
export const AVAILABILITY_SUGGESTED =
    'absolute inset-y-0 rounded-[3px] outline-[1.5px] -outline-offset-[1.5px] outline-dashed outline-success';

/** The calendar's now line on its side, with the edges' gap, and its dot at the top of the rows. */
export const AVAILABILITY_NOW =
    'absolute inset-y-0 -ms-px w-0.5 bg-primary shadow-[0_0_0_1px_var(--card)]';
export const AVAILABILITY_NOW_DOT = 'absolute -top-1 -start-[3px] size-2 rounded-full bg-primary';

/**
 * The group of the two handles, laid over the head row beside the table. It lets the pointer
 * through to the band under it; only the handles take it.
 */
export const AVAILABILITY_DRAFT =
    'pointer-events-none absolute start-[238px] top-0 h-(--brix-availability-head)';
export const AVAILABILITY_DRAFT_DISABLED = 'opacity-50';

/**
 * A handle: the slider's thumb (its face, its edge, its focus ring), centred on the band (10px
 * above the band's foot), and taking the pointer through the group that lets it pass.
 */
export const AVAILABILITY_HANDLE =
    'pointer-events-auto absolute bottom-[calc(var(--brix-availability-band-bottom,4px)+10px)] block size-(--brix-slider-thumb) -ms-[calc(var(--brix-slider-thumb,1rem)/2)] translate-y-1/2 rounded-full bg-background inset-ring-2 inset-ring-primary outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

/** A handle that takes the pointer: the slider's washes. */
export const AVAILABILITY_HANDLE_ACTIVE =
    'cursor-pointer touch-none hover:ring-4 hover:ring-primary/15 data-dragging:cursor-grabbing data-dragging:ring-6 data-dragging:ring-primary/20';

/** A handle of a disabled grid. */
export const AVAILABILITY_HANDLE_DISABLED = 'cursor-not-allowed';

/** An invalid handle: the slider's invalid edge and halo, its focus ring restated deeper. */
export const AVAILABILITY_HANDLE_INVALID =
    'aria-invalid:inset-ring-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:focus-visible:ring-2 aria-invalid:focus-visible:ring-ring aria-invalid:focus-visible:ring-offset-2 aria-invalid:focus-visible:ring-offset-background dark:aria-invalid:focus-visible:ring-ring aria-invalid:data-dragging:ring-destructive/20 dark:aria-invalid:data-dragging:ring-destructive/40';

/** A day column's head in the day columns: the short weekday over the day's number. */
export const AVAILABILITY_DAY_HEAD =
    'flex w-9 shrink-0 flex-col items-center justify-end gap-0.5 border-e border-border pb-1.5 last:border-e-0';
export const AVAILABILITY_DAY_HEAD_WEEKDAY = 'text-[10.5px] leading-3 text-muted-foreground';
export const AVAILABILITY_DAY_HEAD_NUMBER =
    'text-[11.5px] leading-[14px] font-bold text-foreground tabular-nums';

/**
 * A row's day in the day columns: a grid cell edge to edge with the next, so its focus ring is
 * inset (an outset ring and its gap would land on the next day), and it lands on the card, because
 * the fill and the hatch stand clear of the cell's edges.
 */
export const AVAILABILITY_DAY_CELL =
    'relative h-full w-9 shrink-0 border-e border-border outline-none last:border-e-0 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';

/** A day cell that takes a press: the caller listens for one. */
export const AVAILABILITY_DAY_CELL_PRESSABLE = 'cursor-pointer';

/** A day with no working hours: the off-hours ground. */
export const AVAILABILITY_DAY_CELL_OFF = 'bg-muted';

/**
 * The part of a day its closures take, where they do not take all of it: the closure's hatch,
 * stacked on the busy share's bar (its foot is the bar's top), so a closed morning reads as closed
 * beside the busy time rather than as more of it. On a day with no working hours it stands on the
 * cell's foot.
 */
export const AVAILABILITY_DAY_CLOSED_PART =
    'pointer-events-none absolute inset-x-1.5 rounded-[3px] bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_3px,transparent_3px_7px)]';

/**
 * The days of a row that shows its calendar to no one: no edges between them, so the row's words,
 * laid from its first day across all of them, read as they do over the hours.
 */
export const AVAILABILITY_DAY_CELL_HIDDEN = 'border-e-0';

/**
 * How much of a day is taken: a bar of the neutral fill at full strength, as tall as the share of
 * the working window, standing on the cell's foot 8px in.
 */
export const AVAILABILITY_DAY_FILL =
    'pointer-events-none absolute inset-x-1.5 bottom-2 rounded-[3px] bg-muted-foreground';

/** A closed day: the closure's hatch, 4px in from the cell's edges. */
export const AVAILABILITY_DAY_CLOSED =
    'pointer-events-none absolute inset-1 rounded-[3px] bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--muted-foreground)_35%,transparent)_0_3px,transparent_3px_7px)]';

/** The phone: a row is its name line over a bar. */
export const AVAILABILITY_COMPACT_ROW =
    'grid gap-1 border-b border-border px-3 py-2 last:border-b-0';
export const AVAILABILITY_COMPACT_NAME = 'flex min-w-0 items-center gap-2 text-[12.5px]';
export const AVAILABILITY_COMPACT_NAME_TEXT = 'truncate font-semibold text-foreground';
export const AVAILABILITY_COMPACT_SECONDARY = 'truncate text-muted-foreground';

/** The phone's bar: the row's timeline fitted to the width. */
export const AVAILABILITY_BAR =
    'relative h-[22px] overflow-hidden rounded-[4px] bg-[repeating-linear-gradient(to_right,var(--border)_0_1px,transparent_1px_var(--brix-availability-hour,56px))]';

/** A block in a bar: the full height, no title. */
export const AVAILABILITY_BAR_BLOCK = 'absolute inset-y-0 rounded-[3px]';

/** A no-permission bar's words. */
export const AVAILABILITY_BAR_WORDS =
    'absolute inset-0 flex items-center gap-1.5 bg-muted/40 px-2 text-[11px] text-muted-foreground';

/** The phone's axis: the hours and the range's band. */
export const AVAILABILITY_AXIS = 'relative mx-3 mt-2 h-9 border-b border-border';

/** The range's band on the phone's axis: 16px at the axis's foot, under the hour labels. */
export const AVAILABILITY_AXIS_BAND = 'bottom-0 h-4 text-[10.5px]';

/** The controls under the box on a phone. */
export const AVAILABILITY_CONTROLS = 'flex flex-wrap items-center gap-2';
export const AVAILABILITY_CONTROLS_VALUE =
    'min-w-[6.5rem] text-center text-[13px] font-semibold text-foreground tabular-nums';

/** The empty state, restated small inside the box. */
export const AVAILABILITY_EMPTY = 'px-4 py-8';

/** The polite line, and the table's name. */
export const AVAILABILITY_STATUS = 'sr-only';

/** The role a tone's tentative edge and hatch are drawn in. */
const ROLE: Record<StateTone, string> = {
    neutral: 'var(--muted-foreground)',
    info: 'var(--info, var(--primary))',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--destructive)',
};

/** A state tone's ink on its own fill: each a gated pair. */
const INK: Record<StateTone, string> = {
    neutral: 'text-card',
    info: 'text-info-foreground',
    success: 'text-success-foreground',
    warning: 'text-warning-foreground',
    danger: 'text-destructive-foreground',
};

/** A caller's tone as a block takes it: a state tone, the badge's consumer pair or a colour. */
export type AvailabilityTone = StateTone | CustomTone | ColourTone;

const ROLE_NAME = /^--[\w-]+$/;

/**
 * The fill and ink of a block's tone, and the inline properties it reads. A state tone's fill is
 * its dot class and its ink the gated foreground; a consumer pair or a colour is filled with its
 * dot and carries no title (`titled: false`), because no ink is promised readable on it. A tone
 * that cannot be used is said once in development and drawn neutral.
 */
export function blockTone(tone: AvailabilityTone | null | undefined): {
    fill: string;
    ink: string;
    titled: boolean;
    style: Record<string, string>;
} {
    if (tone === undefined || tone === null) return stateTone('neutral');
    if (typeof tone === 'string') {
        if (Object.hasOwn(stateToneDotClasses, tone)) return stateTone(tone);
        warnUnknownTone('AvailabilityGrid', tone);
        return stateTone('neutral');
    }
    if (typeof tone !== 'object') {
        warnUnknownTone('AvailabilityGrid', tone);
        return stateTone('neutral');
    }
    if (isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone))) {
        const derived = resolveColourTone(tone, 'AvailabilityGrid');
        if (derived === null) return stateTone('neutral');
        return {
            fill: colourToneClasses.dot,
            ink: '',
            titled: false,
            style: {
                ...colourToneStyle(derived),
                '--brix-block-role': derived.light.mark,
                '--brix-block-role-dark': derived.dark.mark,
            },
        };
    }
    const { wash, ink } = tone as { wash?: unknown; ink?: unknown };
    if (
        !isPairShaped(tone) ||
        typeof wash !== 'string' ||
        typeof ink !== 'string' ||
        !ROLE_NAME.test(wash) ||
        !ROLE_NAME.test(ink)
    ) {
        if (isPairShaped(tone)) warnRejectedPair('AvailabilityGrid', tone);
        else warnUnknownTone('AvailabilityGrid', tone);
        return stateTone('neutral');
    }
    return {
        fill: customToneClasses.dot,
        ink: '',
        titled: false,
        style: {
            '--brix-tone-wash': `var(${wash})`,
            '--brix-tone-ink': `var(${ink})`,
            '--brix-block-role': `var(${wash})`,
        },
    };
}

function stateTone(name: StateTone): {
    fill: string;
    ink: string;
    titled: boolean;
    style: Record<string, string>;
} {
    return {
        fill: stateToneDotClasses[name],
        ink: INK[name],
        titled: true,
        style: { '--brix-block-role': ROLE[name] },
    };
}

/** Out of office: the presence family's away tone, `--warning`, and its gated ink. */
export const AVAILABILITY_OUT_OF_OFFICE = 'bg-warning text-warning-foreground';
