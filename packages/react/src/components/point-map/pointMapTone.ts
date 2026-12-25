/**
 * What a point map's marker draws for a point's `tone`: a semantic tone, a colour tone (`{ colour }`
 * or a `DerivedTone`), taken the way the status dot takes one, or none. The other package holds
 * the same file.
 *
 * Private to the family: the door exports only the component.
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
import {
    POINT_MAP_PIN_FILL,
    POINT_MAP_PIN_FILL_COLOUR,
    POINT_MAP_PIN_FILL_NONE,
} from './pointMapClasses';

/** What a point's `tone` takes: a semantic tone, a colour or a tone derived from one. */
export type PointMapTone = StateTone | ColourTone;

/** What the head of a pin draws: a glyph per semantic tone, a colour's plain dot, or none's dot. */
export type PointMapGlyph = StateTone | 'colour' | 'none';

/** What a marker draws for its point's tone. */
export interface PointMapToneParts {
    /** The marker's `data-tone`: a semantic tone, `colour`, or `none`. */
    name: PointMapGlyph;
    /** The body's fill. */
    fill: string;
    /** The status line's dot in the popup, `null` for a point with no tone. */
    dot: string | null;
    /** The inline properties a colour tone's fill reads. */
    style: Record<string, string> | undefined;
}

const NONE: PointMapToneParts = {
    name: 'none',
    fill: POINT_MAP_PIN_FILL_NONE,
    dot: null,
    style: undefined,
};

function stateParts(tone: StateTone): PointMapToneParts {
    return {
        name: tone,
        fill: POINT_MAP_PIN_FILL[tone],
        dot: stateToneDotClasses[tone],
        style: undefined,
    };
}

/**
 * The parts of a point's tone. A string that names no semantic tone draws the neutral tone, as the
 * status dot does, in silence. A colour tone draws the derived mark; a colour the maths refuses,
 * and any other object, draws the pin with no tone and is said once in development. Never throws.
 */
export function pointMapTone(tone: PointMapTone | null | undefined): PointMapToneParts {
    if (tone === null || tone === undefined) return NONE;
    if (typeof tone === 'string') {
        return stateParts(Object.hasOwn(POINT_MAP_PIN_FILL, tone) ? tone : 'neutral');
    }
    if (isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone))) {
        const derived = resolveColourTone(tone, 'PointMap');
        if (derived === null) return NONE;
        return {
            name: 'colour',
            fill: POINT_MAP_PIN_FILL_COLOUR,
            dot: colourToneClasses.dot,
            style: colourToneStyle(derived),
        };
    }
    warnUnknownTone('PointMap', tone);
    return NONE;
}
