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
    /** The moment it happened, drawn as a relative time with the exact time in its tooltip. */
    at: Date | number | string;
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
