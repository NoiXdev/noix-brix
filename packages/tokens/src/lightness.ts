/**
 * The lightness search a derived colour is found by, private to this package: no `exports` entry
 * reaches it, and `./accent` and `./tone` both import it, so an accent's roles and a tone's ink
 * and mark move a colour by one rule. A colour is moved in OKLCH lightness only, hue kept, and
 * gives up chroma only where the moved colour would leave sRGB, and only as far as the gamut
 * needs. Everything returned is a `#rrggbb` hex value that `./contrast` reads.
 *
 * Pure: no document, no state. Built on `./contrast` and `./perceptual` and nothing else.
 */

import { formatHex, parseColor } from './contrast';
import { oklabOf } from './perceptual';

/** A colour's OKLCH coordinates: lightness 0..1, chroma, hue in degrees. */
export interface Lch {
    L: number;
    C: number;
    h: number;
}

/** The lightness step of the floor search: no coarser than the brief's 0.005. */
export const LIGHTNESS_STEP = 0.005;

/** How finely the gamut search narrows chroma; far below what an 8-bit channel can show. */
const CHROMA_PRECISION = 1e-5;

/** The OKLCH coordinates of a colour `parseColor` reads. */
export function lchOf(value: string): Lch {
    const { L, a, b } = oklabOf(value);
    const C = Math.hypot(a, b);
    const h = C < 1e-9 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return { L, C, h };
}

/**
 * The colour at this lightness and hue, with the smallest chroma reduction that brings it
 * inside sRGB, as hex. `parseColor` refusing an `oklch()` value is the gamut test.
 */
export function inGamut(lch: Lch): { hex: string; reduced: boolean } {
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

/**
 * The first lightness at which `clears(value)` holds: the colour unmoved first; then darker in
 * light and lighter in dark, in steps of `LIGHTNESS_STEP`; then the other way, if the first
 * direction reaches its end without it. `null` if no lightness does. Each trial is the colour at
 * that lightness and its own hue, brought into sRGB by `inGamut`.
 */
export function searchLightness(
    colour: string,
    lch: Lch,
    mode: 'light' | 'dark',
    clears: (value: string) => boolean,
): string | null {
    if (clears(colour)) {
        return colour;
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
    return null;
}

const OKLCH = /^oklch\(([^)]*)\)$/i;
const OKLAB = /^oklab\(([^)]*)\)$/i;

/**
 * An `oklch()` or `oklab()` value's own coordinates, read whether or not it is inside sRGB (where
 * `parseColor` refuses one outside it), with its alpha; `null` for any other syntax. Percentages
 * are referenced as CSS Color 4 and `./contrast` reference them: lightness against 1, chroma and
 * `a` and `b` against 0.4, alpha against 1; a hue is in degrees. Throws on a malformed value.
 */
export function readPolar(value: string): { lch: Lch; alpha: number } | null {
    const text = value.trim();
    const polar = OKLCH.exec(text);
    const lab = polar === null ? OKLAB.exec(text) : null;
    if (polar === null && lab === null) {
        return null;
    }
    const args = (polar ?? lab)![1]!;
    const halves = args.split('/');
    if (halves.length > 2) {
        throw new Error(`cannot read "${text}": more than one "/"`);
    }
    const parts = halves[0]!.trim().split(/\s+/).filter(Boolean);
    if (parts.length !== 3) {
        throw new Error(`cannot read "${text}": it takes three coordinates`);
    }
    const alpha = halves[1] === undefined ? 1 : number(halves[1], 1, text);
    const L = number(parts[0]!, 1, text);
    if (polar !== null) {
        return {
            lch: { L, C: number(parts[1]!, 0.4, text), h: hue(parts[2]!, text) },
            alpha,
        };
    }
    const a = number(parts[1]!, 0.4, text);
    const b = number(parts[2]!, 0.4, text);
    const C = Math.hypot(a, b);
    const h = C < 1e-9 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
    return { lch: { L, C, h }, alpha };
}

/** One number, with or without a percentage sign; the whole token has to be the number. */
function number(token: string, reference: number, text: string): number {
    const trimmed = token.trim();
    const percentage = trimmed.endsWith('%');
    const body = percentage ? trimmed.slice(0, -1) : trimmed;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(body)) {
        throw new Error(`cannot read "${text}": "${trimmed}" is not a number`);
    }
    const parsed = Number.parseFloat(body);
    return percentage ? (parsed / 100) * reference : parsed;
}

function hue(token: string, text: string): number {
    const bare = token.toLowerCase().endsWith('deg') ? token.slice(0, -3) : token;
    if (/[a-z%]/i.test(bare)) {
        throw new Error(`cannot read "${text}": the hue "${token}" is not in degrees`);
    }
    return number(bare, 1, text);
}
