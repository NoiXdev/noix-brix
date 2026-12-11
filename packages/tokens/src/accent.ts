/**
 * An accent from one colour: the primary family, the ring, the brand rungs, the sidebar primary
 * and the accent base and tint, derived at run time from a single colour an application is
 * given, with a report of what each derived role reads against the theme's grounds.
 *
 * The colour itself is `--primary` in both modes and is never moved. The roles that carry text
 * or mark focus on a ground (`--primary-on-wash`, `--ring`) are the colour moved in OKLCH
 * lightness only, hue kept, until they reach their floor; chroma is given up only where the
 * moved colour would leave sRGB, and only as far as the gamut needs. Everything returned is a
 * `#rrggbb` hex value that `./contrast` reads.
 *
 * Pure: no document, no stylesheet, no state. Built on `./contrast` and `./perceptual`, so the
 * figures it reports are the ones the theme gate would compute for the same values.
 */

import { contrastRatio, formatHex, parseColor, wash } from './contrast';
import { oklabOf } from './perceptual';

export type AccentMode = 'light' | 'dark';

export interface AccentGrounds {
    background: string;
    card: string;
    popover: string;
    /** Any other role of the theme, by token name, for the contract entries that name one. */
    roles?: Record<string, string>;
}

export interface AccentRoleReport {
    token: string;
    value: string;
    /** On `--primary-on-wash` and `--ring`: the value differs from the colour (moved in lightness,
     *  and in chroma where the gamut needed it). On a brand rung: its chroma was reduced into sRGB
     *  (a rung is always at a lightness of its own, so moving it is not an adjustment). */
    adjusted: boolean;
    readings: { against: string; ratio: number; min: number; passes: boolean }[];
}

export interface AccentEntryReport {
    kind: 'pair' | 'indicator';
    /** The entry's place in contract.json, from 0. */
    index: number;
    ink: string;
    ground: string;
    site?: string;
    min: number;
    /** `null`: the entry names a role the grounds do not give. */
    ratio: number | null;
    passes: boolean | null;
}

export interface AccentReport {
    mode: AccentMode;
    roles: AccentRoleReport[];
    entries: AccentEntryReport[];
    /** Every reading and every measured entry passes. */
    ok: boolean;
}

/** The text floor, WCAG 1.4.3, and the non-text floor, WCAG 1.4.11. */
const TEXT_FLOOR = 4.5;
const INDICATOR_FLOOR = 3;

/** The share of the colour in the wash the on-wash ink is read on, and in the tint. */
const WASH_SHARE = 0.1;

/** The lightness step of the floor search: no coarser than the brief's 0.005. */
const LIGHTNESS_STEP = 0.005;

/** How finely the gamut search narrows chroma; far below what an 8-bit channel can show. */
const CHROMA_PRECISION = 1e-5;

interface Lch {
    L: number;
    C: number;
    h: number;
}

/** A ground, with the label a reading names it by. */
interface Ground {
    label: string;
    value: string;
}

/**
 * The derived roles for `colour` in one mode, over the theme's grounds in that mode, and a
 * report of every reading taken. Throws on a colour `parseColor` cannot read, on a translucent
 * colour, and on a missing or unreadable ground.
 */
export function accentRoles(
    colour: string,
    options: { mode: AccentMode } & AccentGrounds,
): { roles: Record<string, string>; report: AccentReport } {
    const { mode } = options;
    if (mode !== 'light' && mode !== 'dark') {
        throw new Error(`an accent is derived for "light" or "dark", not "${String(mode)}"`);
    }
    const primary = opaqueHex(colour, 'the accent colour');
    const background = groundHex(options, 'background');
    const card = groundHex(options, 'card');
    const popover = groundHex(options, 'popover');
    const lch = lchOf(primary);

    const reports: AccentRoleReport[] = [];
    const roles: Record<string, string> = {};
    const put = (
        token: string,
        value: string,
        adjusted: boolean,
        readings: AccentRoleReport['readings'] = [],
    ): void => {
        roles[token] = value;
        reports.push({ token, value, adjusted, readings });
    };

    put('--primary', primary, false);

    // Black or white, whichever reads higher on the colour.
    const foreground =
        contrastRatio('#000000', primary) >= contrastRatio('#ffffff', primary)
            ? '#000000'
            : '#ffffff';
    const foregroundReadings = [reading('--primary', foreground, primary, TEXT_FLOOR)];
    put('--primary-foreground', foreground, false, foregroundReadings);

    const washes: Ground[] = [
        {
            label: `--primary ${WASH_SHARE * 100}% over --background`,
            value: wash(primary, background, WASH_SHARE),
        },
        {
            label: `--primary ${WASH_SHARE * 100}% over --card`,
            value: wash(primary, card, WASH_SHARE),
        },
        {
            label: `--primary ${WASH_SHARE * 100}% over --popover`,
            value: wash(primary, popover, WASH_SHARE),
        },
    ];
    const onWash = reach(primary, lch, mode, washes, TEXT_FLOOR, '--primary-on-wash');
    put(
        '--primary-on-wash',
        onWash,
        onWash !== primary,
        washes.map((ground) => reading(ground.label, onWash, ground.value, TEXT_FLOOR)),
    );

    const ringGrounds: Ground[] = [
        { label: '--background', value: background },
        { label: '--card', value: card },
    ];
    const ring = reach(primary, lch, mode, ringGrounds, INDICATOR_FLOOR, '--ring');
    put(
        '--ring',
        ring,
        ring !== primary,
        ringGrounds.map((ground) => reading(ground.label, ring, ground.value, INDICATOR_FLOOR)),
    );

    put('--accent-base', primary, false);
    put('--accent-tint', wash(primary, background, WASH_SHARE), false);
    put('--sidebar-primary', primary, false);
    put('--sidebar-primary-foreground', foreground, false, foregroundReadings);

    // The rungs carry no reading: components put no text on a rung. The factors are graphite's
    // own rungs measured against its brand (0.79 and 0.63; its light rung at 0.70). The light
    // rung never falls below the colour: the 0.9 cap alone would darken a colour lighter than it.
    put('--brand', primary, false);
    for (const [token, lightness] of [
        ['--brand-light', Math.max(lch.L, Math.min(0.9, Math.max(lch.L + 0.2, 0.7)))],
        ['--brand-dark', 0.8 * lch.L],
        ['--brand-deep', 0.63 * lch.L],
    ] as const) {
        const rung = inGamut({ L: lightness, C: lch.C, h: lch.h });
        put(token, rung.hex, rung.reduced);
    }

    const ok = reports.every((role) => role.readings.every((each) => each.passes));
    return { roles, report: { mode, roles: reports, entries: [], ok } };
}

function reading(
    against: string,
    ink: string,
    ground: string,
    min: number,
): AccentRoleReport['readings'][number] {
    const ratio = contrastRatio(ink, ground);
    return { against, ratio, min, passes: ratio >= min };
}

/**
 * The colour moved in lightness until it reads `floor` against every ground: unmoved if it
 * already does; otherwise darker in light and lighter in dark, then the other way if the first
 * direction reaches its end without the floor. The first lightness that clears is taken.
 */
function reach(
    primary: string,
    lch: Lch,
    mode: AccentMode,
    grounds: Ground[],
    floor: number,
    token: string,
): string {
    const clears = (value: string): boolean =>
        grounds.every((ground) => contrastRatio(value, ground.value) >= floor);
    if (clears(primary)) {
        return primary;
    }
    const first = mode === 'light' ? -1 : 1;
    for (const direction of [first, -first]) {
        const end = direction < 0 ? 0 : 1;
        const steps = Math.ceil(Math.abs(end - lch.L) / LIGHTNESS_STEP);
        for (let step = 1; step <= steps; step++) {
            const lightness = step === steps ? end : lch.L + direction * step * LIGHTNESS_STEP;
            const moved = inGamut({ L: lightness, C: lch.C, h: lch.h }).hex;
            if (clears(moved)) {
                return moved;
            }
        }
    }
    // Unreachable for opaque grounds, and kept as a guard: each direction ends at L 0 or 1, where
    // chroma has collapsed to black or white, and the higher of black and white reads at least
    // 4.58:1 on any opaque colour, above both floors. Only a ground this module refuses could
    // get here.
    throw new Error(
        `${token}: no lightness between black and white reads ${floor}:1 against ` +
            `${grounds.map((ground) => ground.label).join(', ')} for ${primary}`,
    );
}

/**
 * The colour at this lightness and hue, with the smallest chroma reduction that brings it
 * inside sRGB, as hex. `parseColor` refusing an `oklch()` value is the gamut test.
 */
function inGamut(lch: Lch): { hex: string; reduced: boolean } {
    const L = Math.min(1, Math.max(0, lch.L));
    const fits = (chroma: number): string | null => {
        try {
            return formatHex(parseColor(`oklch(${L} ${chroma} ${lch.h})`));
        } catch {
            return null;
        }
    };
    const whole = fits(lch.C);
    if (whole !== null) {
        return { hex: whole, reduced: false };
    }
    let low = 0;
    let high = lch.C;
    while (high - low > CHROMA_PRECISION) {
        const middle = (low + high) / 2;
        if (fits(middle) === null) {
            high = middle;
        } else {
            low = middle;
        }
    }
    return { hex: fits(low)!, reduced: true };
}

function lchOf(value: string): Lch {
    const { L, a, b } = oklabOf(value);
    const C = Math.hypot(a, b);
    const h = C < 1e-9 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return { L, C, h };
}

function opaqueHex(value: string, what: string): string {
    const color = parseColor(value);
    if (color.alpha !== 1) {
        throw new Error(
            `${what} "${value}" is translucent: an accent is derived from an opaque colour`,
        );
    }
    return formatHex(color);
}

function groundHex(options: AccentGrounds, name: 'background' | 'card' | 'popover'): string {
    const value = options[name];
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error(`an accent needs the theme's --${name} as a ground, and none was given`);
    }
    const color = parseColor(value);
    if (color.alpha !== 1) {
        throw new Error(
            `the ground --${name} "${value}" is translucent: composite it over what is behind it first`,
        );
    }
    return formatHex(color);
}
