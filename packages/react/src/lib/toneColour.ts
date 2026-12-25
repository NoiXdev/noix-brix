/**
 * A tone from any colour, made drawable: the one place a badge, a chip, a calendar event and a
 * status dot turn a `{ colour }` tone, or a tone derived ahead, into the five inline custom
 * properties `colourToneClasses` read, and the one place a tone a part cannot use is said, once
 * per family and value, in development.
 *
 * A colour is derived by `@noix-dev/brix-tokens/tone` over the shipped themes' grounds
 * (`toneGrounds()`), and the result kept in a small cache by colour: the same on a server and in a
 * browser, because nothing here reads a document. Rendering never throws: a colour the maths
 * refuses comes back as `null` and the part draws as it does with no usable tone.
 *
 * Private to this package: neither the barrel nor a door exports it.
 */

import {
    ToneColourError,
    toneFromColour,
    toneGrounds,
    type DerivedTone,
} from '@noix-dev/brix-tokens/tone';
import type { ColourTone, DerivedToneShape } from '../components/badge';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** The families that take a colour tone, as a development message names them. */
export type ToneFamily =
    | 'Badge'
    | 'Chip'
    | 'CalendarView'
    | 'AvailabilityGrid'
    | 'StatusDot'
    | 'TimelineRows'
    | 'PointMap';

/** What each family draws in place of a tone it cannot use, the end of every refusal it says. */
const INSTEAD: Record<ToneFamily, string> = {
    Badge: 'The badge is drawn with no tone.',
    Chip: 'The chip is drawn in the neutral tone.',
    CalendarView: 'The event is drawn in the neutral tone.',
    AvailabilityGrid: 'The block is drawn in the neutral tone.',
    StatusDot: "The dot is drawn as the unknown state's hollow ring.",
    TimelineRows: 'The block is drawn in the neutral tone.',
    PointMap: 'The marker is drawn with no tone.',
};

/**
 * Why a colour was refused: the maths's two reasons, in the approved page's words, and
 * `failed`, anything else the derivation threw, which is said apart from an unreadable colour.
 */
type Refusal = ToneColourError['reason'] | 'failed';
const REFUSED: Record<Refusal, string> = {
    unreadable: 'the colour maths reads hex, rgb(), oklch() and oklab().',
    translucent: 'it is translucent, and a tone is derived from an opaque colour.',
    failed: 'the tone could not be derived from it.',
};

/** Why a pair, a name or any other value was not used. */
const NOT_A_PAIR = 'a consumer pair names two custom properties starting with "--".';
const NO_TONE = 'it names no tone.';
const NOT_HEX = 'a derived tone draws a #rrggbb value for its wash and for each ink and mark.';

/**
 * How many colours the cache keeps, and how many warnings are remembered as said: the colour used
 * least recently goes first, and so does the warning said longest ago.
 */
export const TONE_CACHE_LIMIT = 256;

const cache = new Map<string, DerivedTone | Refusal>();
const warned = new Set<string>();

const HEX = /^#[0-9a-f]{6}$/i;

/** True for an object with `light` and `dark` objects (checked before the pair, decision 2). */
export function isDerivedTone(tone: unknown): tone is DerivedToneShape {
    if (typeof tone !== 'object' || tone === null) return false;
    const { light, dark } = tone as { light?: unknown; dark?: unknown };
    return typeof light === 'object' && light !== null && typeof dark === 'object' && dark !== null;
}

/** True for an object that carries a `colour`. */
export function isColourTone(tone: unknown): tone is { colour: string } {
    return typeof tone === 'object' && tone !== null && 'colour' in tone;
}

/** True for an object that carries an `ink`, which makes it a consumer pair, valid or not. */
export function isPairShaped(tone: unknown): tone is { wash?: unknown; ink?: unknown } {
    return typeof tone === 'object' && tone !== null && 'ink' in tone;
}

/**
 * A colour tone or a derived tone made drawable: the derived values, or `null` when it was
 * refused, which is said once per family and value in development. A colour outside sRGB is
 * drawn mapped and said once too.
 */
export function resolveColourTone(tone: ColourTone, family: ToneFamily): DerivedToneShape | null {
    if (isDerivedTone(tone)) {
        const { wash, light, dark } = tone;
        const values = [wash, light.ink, light.mark, dark.ink, dark.mark];
        if (values.every((value) => typeof value === 'string' && HEX.test(value))) {
            return tone;
        }
        warnRejectedTone(family, `derived from ${printed(tone.colour)}`, NOT_HEX);
        return null;
    }
    const colour = (tone as { colour?: unknown }).colour;
    if (typeof colour !== 'string') {
        warnRejectedTone(family, `colour ${printed(colour)}`, REFUSED.unreadable);
        return null;
    }
    const derived = derive(colour);
    if (typeof derived === 'string') {
        warnRejectedTone(family, `colour ${printed(colour)}`, REFUSED[derived]);
        return null;
    }
    const mapping = mappedNote(derived);
    if (mapping !== null) {
        warnOnce(
            `mapped\u0000${colour}`,
            `[brix] The tone colour ${printed(colour)} is outside sRGB; it is drawn as ` +
                `${derived.wash} (${mapping}).`,
        );
    }
    return derived;
}

/** What bringing the colour into sRGB changed, or `null` when it was not brought in. */
function mappedNote(tone: DerivedTone): string | null {
    if (!tone.mapped) return null;
    const { chroma, lightness } = tone;
    const reduced =
        chroma === undefined
            ? null
            : `chroma ${chroma.given.toFixed(3)} reduced to ${chroma.drawn.toFixed(3)}`;
    if (lightness === undefined) {
        return reduced === null ? null : `${reduced}, lightness and hue kept`;
    }
    const clamped =
        `lightness clamped from ${lightness.given.toFixed(3)} to ` +
        `${lightness.drawn.toFixed(3)}`;
    return reduced === null ? clamped : `${clamped}, ${reduced}`;
}

/** The colour's derived tone from the cache, or derived now; a refusal's reason otherwise. */
function derive(colour: string): DerivedTone | Refusal {
    const kept = cache.get(colour);
    if (kept !== undefined) {
        // A hit moves to the end, so the colour used least recently is the one dropped.
        cache.delete(colour);
        cache.set(colour, kept);
        return kept;
    }
    let result: DerivedTone | Refusal;
    try {
        result = toneFromColour(colour, { grounds: toneGrounds() });
    } catch (error) {
        // Rendering never throws; anything but the maths's own refusal is said as a failure.
        result = error instanceof ToneColourError ? error.reason : 'failed';
    }
    remember(cache, colour, result);
    return result;
}

/** Puts a key at the end of a bounded map or set, dropping the first while it is full. */
function remember<T>(kept: Map<string, T> | Set<string>, key: string, value?: T): void {
    if (kept.size >= TONE_CACHE_LIMIT) {
        kept.delete(kept.keys().next().value!);
    }
    if (kept instanceof Map) kept.set(key, value as T);
    else kept.add(key);
}

/** The five inline properties `colourToneClasses` reads. */
export function colourToneStyle(tone: DerivedToneShape): Record<string, string> {
    return {
        '--brix-tone-wash': tone.wash,
        '--brix-tone-ink': tone.light.ink,
        '--brix-tone-ink-dark': tone.dark.ink,
        '--brix-tone-mark': tone.light.mark,
        '--brix-tone-mark-dark': tone.dark.mark,
    };
}

/**
 * Says once per family and value, never in production, that a tone was not used, and why:
 * `[brix] <family>: the tone <printed> was not used: <why> <what is drawn instead>`.
 */
export function warnRejectedTone(family: ToneFamily, printed: string, why: string): void {
    warnOnce(
        `${family}\u0000${printed}`,
        `[brix] ${family}: the tone ${printed} was not used: ${why} ${INSTEAD[family]}`,
    );
}

/** Says that a consumer pair that is not two custom property names was not used. */
export function warnRejectedPair(
    family: ToneFamily,
    tone: { wash?: unknown; ink?: unknown },
): void {
    warnRejectedTone(
        family,
        `{ wash: ${printed(tone.wash)}, ink: ${printed(tone.ink)} }`,
        NOT_A_PAIR,
    );
}

/**
 * Says that a tone that is no tone at all (a string that names none, an object of no tone's
 * shape) was not used. `null` and `undefined` are no tone and are never said.
 */
export function warnUnknownTone(family: ToneFamily, tone: unknown): void {
    if (tone === null || tone === undefined) return;
    warnRejectedTone(family, printed(tone), NO_TONE);
}

/** A value as a message prints it: a string quoted, anything else as JSON where it can be. */
function printed(value: unknown): string {
    if (typeof value === 'string') return JSON.stringify(value);
    if (value === undefined) return 'undefined';
    try {
        return JSON.stringify(value) ?? String(value);
    } catch {
        return String(value);
    }
}

function warnOnce(key: string, message: string): void {
    // Read at the call, so that a suite can stub the mode.
    if (process.env.NODE_ENV === 'production' || warned.has(key)) return;
    remember(warned, key);
    console.warn(message);
}

/** Suites only: forgets every warning said and every cached colour, so each case starts clean. */
export function resetToneColourForTests(): void {
    warned.clear();
    cache.clear();
}
