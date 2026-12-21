/**
 * What a status dot draws for its `tone`: a semantic tone, or a colour tone (`{ colour }` or a
 * `DerivedTone`) taken the way the badge, the chip and the calendar view take one. The other
 * package holds the same file.
 *
 * Private to the family: neither the barrel nor a door exports it.
 */

import { colourToneClasses, stateToneDotClasses, type ColourTone, type StateTone } from '../badge';
import {
    colourToneStyle,
    isColourTone,
    isDerivedTone,
    isPairShaped,
    resolveColourTone,
    warnUnknownTone,
} from '../../lib/toneColour';
import { STATUS_DOT_HOLLOW } from './statusDotClasses';

/** What a status dot's `tone` takes: a semantic tone, a colour or a tone derived from one. */
export type StatusDotToneValue = StateTone | ColourTone;

/** What a status dot draws for its tone. */
export interface StatusDotToneParts {
    /** The root's `data-tone`: a semantic tone, or `colour` for a colour tone that is drawn. */
    name: string;
    /**
     * The semantic tone whose word the item says, or `null` for a colour tone, which says no state
     * word and is named by its label. A colour the maths refuses is still `null`: the caller meant
     * a colour, so only the dot's look falls back, never its words.
     */
    state: StateTone | null;
    /** The dot's fill: the tone's role, the unknown state's hollow ring, or the colour's mark. */
    fill: string;
    /** The dot's inline style: the five properties `colourToneClasses` reads, for a colour. */
    style: Record<string, string> | undefined;
}

function stateParts(tone: StateTone): StatusDotToneParts {
    return {
        name: tone,
        state: tone,
        fill: tone === 'neutral' ? STATUS_DOT_HOLLOW : stateToneDotClasses[tone],
        style: undefined,
    };
}

/** True for a tone of a colour tone's shape, whether or not the maths can use its colour. */
export function isStatusDotColourTone(tone: unknown): tone is ColourTone {
    return isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone));
}

/**
 * The parts of a status dot's tone. A string that names no semantic tone draws the unknown state,
 * as it always has, in silence. A colour tone draws the derived mark at full strength, always
 * filled; a colour the maths refuses draws the unknown state's hollow ring with the colour tone's
 * words, and is said once in development. Any other object (a `{ wash, ink }` pair included,
 * which the status dot does not take) draws the unknown state and is said once. Never throws.
 */
export function statusDotTone(tone: StatusDotToneValue | null | undefined): StatusDotToneParts {
    if (typeof tone === 'string') {
        return stateParts(Object.hasOwn(stateToneDotClasses, tone) ? tone : 'neutral');
    }
    if (tone === null || tone === undefined) return stateParts('neutral');
    if (isStatusDotColourTone(tone)) {
        const derived = resolveColourTone(tone, 'StatusDot');
        if (derived === null) return { ...stateParts('neutral'), state: null };
        return {
            name: 'colour',
            state: null,
            fill: colourToneClasses.dot,
            style: colourToneStyle(derived),
        };
    }
    warnUnknownTone('StatusDot', tone);
    return stateParts('neutral');
}
