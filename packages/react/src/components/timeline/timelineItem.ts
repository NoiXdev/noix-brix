import { timelineDayKey } from '@noix-dev/brix-core';
import {
    customToneClasses,
    customToneStyle,
    stateToneClasses,
    stateToneDotClasses,
    type CustomTone,
    type StateTone,
} from '../badge';

/** How much of an entry a timeline draws: the full entry, or one line with a dot for a side panel. */
export type TimelineDensity = 'comfortable' | 'compact';

/** One side of a state change: the state's name and the tone of its badge (default `neutral`). */
export interface TimelineState {
    label: string;
    tone?: StateTone | CustomTone;
}

/** A state change an entry carries: drawn as two badges with an arrow and a hidden "to". */
export interface TimelineTransition {
    from: TimelineState;
    to: TimelineState;
}

/** One entry of a timeline. */
export interface TimelineItem {
    /** Unique within the list: the key an entry keeps while older entries arrive. */
    id: string | number;
    /**
     * The moment it happened, drawn as a relative time with the exact time in its tooltip. A group
     * may leave it out: it is then placed by its earliest child and shows its children's span.
     */
    at?: Date | number | string;
    /** Who did it, drawn at weight 600. */
    actor?: string;
    /** What they did, as plain text; the `action` slot replaces it. */
    text?: string;
    /** The marker's tone: a semantic tone or a consumer's `{ wash, ink }`. Default `neutral`. */
    tone?: StateTone | CustomTone;
    /** A round avatar instead of a glyph in the marker. */
    avatar?: { initials: string; src?: string | null };
    /** A state change, drawn after the action. */
    transition?: TimelineTransition;
    /** The detail block under the line; the `body` slot replaces it. Not drawn at compact density. */
    body?: string;
    /**
     * The entries that belong to this one, which makes it a group: drawn under it as compact dot
     * rows while it is open. One level only: a child's own `children` is ignored.
     */
    children?: TimelineItem[];
    /**
     * How many entries the group holds while `children` is not loaded yet, so that a group with
     * none loaded still draws its toggle.
     */
    childCount?: number;
    /** Whether the group starts open, while the timeline is given no open groups. Default closed. */
    defaultOpen?: boolean;
    /** Whether the group's children are on their way: open with none, it draws skeleton rows. */
    childrenLoading?: boolean;
}

/** What a group's toggle reports: the group, and whether it is open now. */
export interface TimelineGroupToggle {
    item: TimelineItem;
    open: boolean;
}

/** What a marker draws for a tone: its classes, its dot's and its style. */
export interface TimelineToneParts {
    classes: string;
    dot: string;
    style: Record<string, string> | undefined;
}

const NAME = /^--[\w-]+$/;

/** Whether `tone` is a consumer's pair of two custom property names. */
function isCustom(tone: StateTone | CustomTone | undefined): tone is CustomTone {
    return (
        tone !== null &&
        typeof tone === 'object' &&
        typeof tone.wash === 'string' &&
        typeof tone.ink === 'string' &&
        NAME.test(tone.wash) &&
        NAME.test(tone.ink)
    );
}

/** Whether `tone` names a semantic tone. */
function isState(tone: StateTone | CustomTone | undefined): tone is StateTone {
    return typeof tone === 'string' && Object.hasOwn(stateToneClasses, tone);
}

/**
 * The parts of a tone. A semantic tone draws the badge's classes; a consumer's pair of two custom
 * property names draws the badge's consumer classes with their inline style; anything else,
 * `undefined` included, is `neutral`.
 */
export function timelineTone(tone: StateTone | CustomTone | undefined): TimelineToneParts {
    if (isCustom(tone)) {
        return {
            classes: customToneClasses.tone,
            dot: customToneClasses.dot,
            style: customToneStyle(tone),
        };
    }
    const name = isState(tone) ? tone : 'neutral';
    return { classes: stateToneClasses[name], dot: stateToneDotClasses[name], style: undefined };
}

/** The `data-tone` of an entry: the semantic tone, `custom` for a consumer's pair, else `neutral`. */
export function timelineToneName(tone: StateTone | CustomTone | undefined): string {
    if (isCustom(tone)) return 'custom';
    return isState(tone) ? tone : 'neutral';
}

/** The clock time a grouped entry switches to after an hour: the heading already names the day. */
export const GROUPED_TIME = {
    absoluteAfter: 60 * 60 * 1000,
    absoluteFormat: { hour: '2-digit', minute: '2-digit' } as Intl.DateTimeFormatOptions,
} as const;

/** Epoch milliseconds of an instant, or `NaN` for a value that is not one. */
function msOf(value: unknown): number {
    if (value instanceof Date) return value.getTime();
    if (typeof value === 'number') return value;
    if (typeof value === 'string') return new Date(value).getTime();
    return Number.NaN;
}

/**
 * How many entries a group holds: its loaded children, else its `childCount`. `0` for an entry
 * that is not a group.
 */
export function timelineChildCount(item: TimelineItem): number {
    const loaded = Array.isArray(item.children) ? item.children.length : 0;
    if (loaded > 0) return loaded;
    const told = item.childCount ?? 0;
    return Number.isFinite(told) && told > 0 ? Math.floor(told) : 0;
}

/** The earliest and the latest of a group's children, by their instants, or `null` for none. */
export function timelineSpan(
    item: TimelineItem,
): { first: Date | number | string; last: Date | number | string } | null {
    let first: { at: Date | number | string; ms: number } | null = null;
    let last: { at: Date | number | string; ms: number } | null = null;
    for (const child of item.children ?? []) {
        const ms = msOf(child.at);
        if (child.at === undefined || !Number.isFinite(ms)) continue;
        if (!first || ms < first.ms) first = { at: child.at, ms };
        if (!last || ms > last.ms) last = { at: child.at, ms };
    }
    return first && last ? { first: first.at, last: last.at } : null;
}

/** Whether a span's two ends are the same instant, which draws one time. */
export function timelineSpanIsOne(span: {
    first: Date | number | string;
    last: Date | number | string;
}): boolean {
    return msOf(span.first) === msOf(span.last);
}

/**
 * The moment a day heading places an entry by: its own `at`, else (a group) its earliest child's,
 * else `NaN`, which places it under no heading.
 */
export function timelinePlaceAt(item: TimelineItem): Date | number | string {
    if (item.at !== undefined) return item.at;
    return timelineSpan(item)?.first ?? Number.NaN;
}

/** An absolute clock time, whatever the distance: a span's ends and a group's children. */
export const CLOCK_TIME = {
    absoluteAfter: 0,
    absoluteFormat: { hour: '2-digit', minute: '2-digit' } as Intl.DateTimeFormatOptions,
} as const;

/** An absolute date and time, for a moment on another calendar day than the one it is read by. */
export const DATED_TIME = {
    absoluteAfter: 0,
    absoluteFormat: { dateStyle: 'medium', timeStyle: 'short' } as Intl.DateTimeFormatOptions,
} as const;

/** The format of a span's two ends: clock times on one calendar day in `timeZone`, else dated. */
export function timelineSpanTime(
    span: { first: Date | number | string; last: Date | number | string },
    timeZone?: string,
): typeof CLOCK_TIME | typeof DATED_TIME {
    return timelineDayKey(span.first, timeZone) === timelineDayKey(span.last, timeZone)
        ? CLOCK_TIME
        : DATED_TIME;
}

/**
 * The format of a group's child: its clock time, dated when the child falls on another calendar
 * day in `timeZone` than the group's first child.
 */
export function timelineChildTime(
    group: TimelineItem,
    child: TimelineItem,
    timeZone?: string,
): typeof CLOCK_TIME | typeof DATED_TIME {
    const first = group.children?.[0]?.at;
    if (first === undefined || child.at === undefined) return CLOCK_TIME;
    return timelineDayKey(first, timeZone) === timelineDayKey(child.at, timeZone)
        ? CLOCK_TIME
        : DATED_TIME;
}
