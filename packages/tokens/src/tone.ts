/**
 * A tone from any colour: the wash, the ink and the mark a badge, a chip or a calendar event
 * draws for a colour an application is given (a category a person picked, stored as a hex value),
 * derived at run time, with the readings that prove each of them.
 *
 * The colour is read (hex, `rgb()`, `oklch()`, `oklab()`), and a colour outside sRGB is brought
 * into it by reducing its chroma, lightness and hue kept. The wash is that colour, drawn at 10% and
 * never moved. Then, separately for light and for dark, over every ground of that mode:
 *
 * - the ink is the colour moved in OKLCH lightness only, hue kept, until it reads 4.5:1 on the
 *   colour's 10% wash over each ground (WCAG 1.4.3);
 * - the mark (a dot, the calendar's start edge) is the same search for 3:1 against each ground and
 *   against the 10% wash over it (WCAG 1.4.11), because the calendar draws its edge on the wash.
 *
 * The first lightness that clears is taken, so a colour that already reads is not moved at all;
 * chroma is given up only where a moved colour would leave sRGB. This is the rule the runtime
 * accent follows for `--primary-on-wash` (ADR 0033), and it lives in this package for the accent's
 * reason: the colour maths is here, core does not depend on this package, and a component package
 * would tie it to one framework.
 *
 * The grounds are, unless given, the page, a card, a popover, `--muted` and `--sidebar` of all
 * four shipped themes at once, so one result serves every shipped theme and no document is
 * needed. A consumer's colour is in no theme, so no `contract.json` entry can hold a pairing drawn
 * with it: the derivation is the measurement. Its `readings` run the theme gate's own maths, and a
 * consumer holds them in their own test; a theme of one's own passes its grounds.
 *
 * Pure: no document, no stylesheet, no state. It imports `./contrast`, the private lightness
 * search and the shipped grounds, and never the contract or the accent, so a component package's
 * barrel that reaches it carries neither.
 */

import { accentGrounds } from './accentGrounds';
import { contrastRatio, formatHex, parseColor, wash } from './contrast';
import { inGamut, lchOf, readPolar, searchLightness } from './lightness';

export type ToneMode = 'light' | 'dark';

/** The grounds a tone is derived for, per mode: opaque colours the maths reads, at least one. */
export interface ToneGrounds {
    light: string[];
    dark: string[];
}

/** One figure the derivation took: a part of the tone in a mode, against one ground. */
export interface ToneReading {
    mode: ToneMode;
    part: 'ink' | 'mark';
    /** The ground as given, or `10% <wash> over <ground>` for the tone's own wash over it. */
    against: string;
    ratio: number;
    min: number;
}

/** A tone derived from a colour: every drawn value is `#rrggbb`. */
export interface DerivedTone {
    /** The colour as given. */
    colour: string;
    /** The colour, brought into sRGB if it was outside: drawn at 10%, never moved. */
    wash: string;
    /**
     * True when the colour was brought into sRGB: its chroma reduced, its lightness clamped to
     * 0..1, or both.
     */
    mapped: boolean;
    /** The chroma given and the chroma drawn, present when the chroma was reduced. */
    chroma?: { given: number; drawn: number };
    /** The lightness given and the lightness drawn, present when it lay outside 0..1. */
    lightness?: { given: number; drawn: number };
    light: { ink: string; mark: string };
    dark: { ink: string; mark: string };
    /** Every reading taken, each at or above its `min`: hold them in your own test. */
    readings: ToneReading[];
}

/** A colour a tone cannot be derived from: one the colour maths cannot read, or a translucent one. */
export class ToneColourError extends Error {
    readonly reason: 'unreadable' | 'translucent';
    readonly colour: string;

    constructor(reason: 'unreadable' | 'translucent', colour: string) {
        super(
            reason === 'translucent'
                ? `the tone colour "${colour}" is translucent, and a tone is derived from an opaque colour`
                : `the tone colour "${colour}" cannot be read: the colour maths reads hex, rgb(), ` +
                      'oklch() and oklab()',
        );
        this.name = 'ToneColourError';
        this.reason = reason;
        this.colour = colour;
    }
}

/** The text floor, WCAG 1.4.3, and the non-text floor, WCAG 1.4.11. */
const TEXT_FLOOR = 4.5;
const MARK_FLOOR = 3;

/** The share of the colour in the wash every tone draws. */
const WASH_SHARE = 0.1;

/** The shipped themes, in the registry's order. */
const THEMES = ['kingfisher', 'graphite', 'noix', 'klubkern'] as const;

/** The roles of a theme a tone is derived over, besides its three surfaces. */
const ROLES = ['--muted', '--sidebar'] as const;

/**
 * The page, a card, a popover, `--muted` and `--sidebar` of the four shipped themes, per mode,
 * deduplicated by value as written. A fresh copy on every call, so a caller's edit cannot change
 * the next caller's.
 */
export function toneGrounds(): ToneGrounds {
    return groundsFrom(THEMES);
}

/** The grounds of the named themes; a theme or a role that is not there throws and names it. */
function groundsFrom(themes: readonly string[]): ToneGrounds {
    const light: string[] = [];
    const dark: string[] = [];
    for (const theme of themes) {
        const grounds = accentGrounds(theme);
        if (grounds === undefined) {
            throw new Error(`toneGrounds: the theme "${theme}" is not one this package ships`);
        }
        for (const [mode, into] of [
            ['light', light],
            ['dark', dark],
        ] as const) {
            const given = grounds[mode];
            const values: (string | undefined)[] = [
                given.background,
                given.card,
                given.popover,
                ...ROLES.map((role) => given.roles?.[role]),
            ];
            values.forEach((value, index) => {
                if (typeof value !== 'string') {
                    const name =
                        ['--background', '--card', '--popover', ...ROLES][index] ?? 'a ground';
                    throw new Error(
                        `toneGrounds: the theme "${theme}" gives no ${name} in ${mode}`,
                    );
                }
                if (!into.includes(value)) {
                    into.push(value);
                }
            });
        }
    }
    return { light, dark };
}

/**
 * The tone `colour` draws: its wash, and per mode an ink that reads 4.5:1 on the 10% wash over
 * every ground and a mark that reads 3:1 against every ground and against that wash, with every
 * reading taken. The grounds are `toneGrounds()` unless given.
 *
 * Throws a `ToneColourError` for a colour the maths cannot read (a named colour, `hsl()`,
 * `color()`, `var()`, `color-mix()`, an empty string, anything not a string) and for a translucent
 * one; throws an `Error` naming the ground for grounds that are empty, unreadable or translucent.
 */
export function toneFromColour(
    colour: string,
    options: { grounds?: ToneGrounds } = {},
): DerivedTone {
    const { hex, mapped, chroma, lightness } = readColour(colour);
    const grounds = checkGrounds(options.grounds ?? toneGrounds());
    const lch = lchOf(hex);
    const readings: ToneReading[] = [];
    const derive = (mode: ToneMode): { ink: string; mark: string } => {
        const plain = grounds[mode];
        const washes = plain.map((ground) => ({
            label: `${WASH_SHARE * 100}% ${hex} over ${ground}`,
            value: wash(hex, ground, WASH_SHARE),
        }));
        const ink = found(
            searchLightness(hex, lch, mode, (value) =>
                washes.every((each) => contrastRatio(value, each.value) >= TEXT_FLOOR),
            ),
            colour,
            mode,
            'ink',
        );
        const mark = found(
            searchLightness(
                hex,
                lch,
                mode,
                (value) =>
                    plain.every((ground) => contrastRatio(value, ground) >= MARK_FLOOR) &&
                    washes.every((each) => contrastRatio(value, each.value) >= MARK_FLOOR),
            ),
            colour,
            mode,
            'mark',
        );
        for (const each of washes) {
            readings.push(reading(mode, 'ink', each.label, ink, each.value, TEXT_FLOOR));
        }
        for (const ground of plain) {
            readings.push(reading(mode, 'mark', ground, mark, ground, MARK_FLOOR));
        }
        for (const each of washes) {
            readings.push(reading(mode, 'mark', each.label, mark, each.value, MARK_FLOOR));
        }
        return { ink, mark };
    };
    const light = derive('light');
    const dark = derive('dark');
    return {
        colour,
        wash: hex,
        mapped,
        ...(chroma === undefined ? {} : { chroma }),
        ...(lightness === undefined ? {} : { lightness }),
        light,
        dark,
        readings,
    };
}

/** The colour as `#rrggbb`, brought into sRGB if it was outside, or a `ToneColourError`. */
function readColour(colour: unknown): {
    hex: string;
    mapped: boolean;
    chroma?: { given: number; drawn: number };
    lightness?: { given: number; drawn: number };
} {
    const given = typeof colour === 'string' ? colour : String(colour);
    if (typeof colour !== 'string') {
        throw new ToneColourError('unreadable', given);
    }
    let polar: ReturnType<typeof readPolar>;
    try {
        polar = readPolar(colour);
    } catch {
        throw new ToneColourError('unreadable', given);
    }
    if (polar !== null) {
        if (!(polar.alpha >= 1)) {
            throw new ToneColourError('translucent', given);
        }
        // CSS clamps a negative chroma to none at parse time.
        const lch = { ...polar.lch, C: Math.max(0, polar.lch.C) };
        const { hex, reduced } = inGamut(lch);
        // `inGamut` clamps a lightness outside 0..1, which leaves little of the hue at either end.
        const drawnL = Math.min(1, Math.max(0, lch.L));
        return {
            hex,
            mapped: reduced || drawnL !== lch.L,
            ...(reduced ? { chroma: { given: lch.C, drawn: lchOf(hex).C } } : {}),
            ...(drawnL !== lch.L ? { lightness: { given: lch.L, drawn: drawnL } } : {}),
        };
    }
    let read: ReturnType<typeof parseColor>;
    try {
        read = parseColor(colour);
    } catch {
        throw new ToneColourError('unreadable', given);
    }
    if (read.alpha !== 1) {
        throw new ToneColourError('translucent', given);
    }
    return { hex: formatHex(read), mapped: false };
}

/** The grounds, once every one is known to be an opaque colour the maths reads. */
function checkGrounds(grounds: ToneGrounds): ToneGrounds {
    for (const mode of ['light', 'dark'] as const) {
        const list: unknown = grounds?.[mode];
        if (!Array.isArray(list) || list.length === 0) {
            throw new Error(`a tone needs at least one ${mode} ground, and none was given`);
        }
        for (const ground of list as unknown[]) {
            let alpha: number;
            try {
                alpha = parseColor(String(ground)).alpha;
            } catch {
                throw new Error(
                    `the ${mode} ground "${String(ground)}" cannot be read: the colour maths reads ` +
                        'hex, rgb(), oklch() and oklab()',
                );
            }
            if (typeof ground !== 'string' || alpha !== 1) {
                throw new Error(
                    `the ${mode} ground "${String(ground)}" is translucent: composite it over what ` +
                        'is behind it first',
                );
            }
        }
    }
    return { light: [...grounds.light], dark: [...grounds.dark] };
}

function found(value: string | null, colour: string, mode: ToneMode, part: string): string {
    if (value === null) {
        // Unreachable for opaque grounds, and kept as a guard: each direction ends at black or
        // white, and the higher of the two reads at least 4.58:1 on any opaque colour.
        throw new Error(
            `the tone's ${part} for "${colour}" in ${mode}: no lightness between black and white ` +
                'reads its floor against the grounds',
        );
    }
    return value;
}

function reading(
    mode: ToneMode,
    part: ToneReading['part'],
    against: string,
    value: string,
    ground: string,
    min: number,
): ToneReading {
    return { mode, part, against, ratio: contrastRatio(value, ground), min };
}
