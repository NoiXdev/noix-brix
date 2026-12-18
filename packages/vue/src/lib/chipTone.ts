import {
    colourToneClasses,
    customToneClasses,
    customToneStyle,
    stateToneClasses,
    type ColourTone,
    type CustomTone,
    type StateTone,
} from '../components/badge';
import {
    colourToneStyle,
    isColourTone,
    isDerivedTone,
    isPairShaped,
    resolveColourTone,
    warnRejectedPair,
    warnUnknownTone,
} from './toneColour';

/** What a static or removable chip's `tone` takes: a semantic tone, a consumer's pair or a colour. */
export type ChipTone = StateTone | CustomTone | ColourTone;

/** What a static or removable chip draws for its tone: its `data-tone`, its classes, its style. */
export interface ChipToneParts {
    name: string;
    classes: string;
    style: Record<string, string> | undefined;
}

const ROLE = /^--[\w-]+$/;

const NEUTRAL: ChipToneParts = {
    name: 'neutral',
    classes: stateToneClasses.neutral,
    style: undefined,
};

/**
 * The tone a static or removable chip draws. An object is read in this order: a derived tone (with
 * `light` and `dark`), a pair (with `ink`), a colour (with `colour`). A tone the chip cannot use (a
 * name that is no tone, a pair that is not two custom property names, a colour the maths refuses)
 * draws the neutral tone and is said once in development; `null` and `undefined` draw the neutral
 * tone in silence. Never throws.
 */
export function chipTone(tone: ChipTone | null | undefined): ChipToneParts {
    if (tone === null || tone === undefined) return NEUTRAL;
    if (typeof tone === 'string') {
        if (Object.hasOwn(stateToneClasses, tone)) {
            const name = tone as StateTone;
            return { name, classes: stateToneClasses[name], style: undefined };
        }
        warnUnknownTone('Chip', tone);
        return NEUTRAL;
    }
    if (typeof tone !== 'object') {
        warnUnknownTone('Chip', tone);
        return NEUTRAL;
    }
    if (isDerivedTone(tone) || (!isPairShaped(tone) && isColourTone(tone))) {
        const derived = resolveColourTone(tone, 'Chip');
        if (derived === null) return NEUTRAL;
        return { name: 'colour', classes: colourToneClasses.tone, style: colourToneStyle(derived) };
    }
    if (!isPairShaped(tone)) {
        warnUnknownTone('Chip', tone);
        return NEUTRAL;
    }
    const { wash, ink } = tone as { wash?: unknown; ink?: unknown };
    if (
        typeof wash !== 'string' ||
        typeof ink !== 'string' ||
        !ROLE.test(wash) ||
        !ROLE.test(ink)
    ) {
        warnRejectedPair('Chip', tone);
        return NEUTRAL;
    }
    return {
        name: 'custom',
        classes: customToneClasses.tone,
        style: customToneStyle({ wash, ink }),
    };
}
