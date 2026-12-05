/**
 * The colour maths behind the chart-series gate: how far apart two colours look, and how far
 * apart they still look to someone whose vision lacks one cone type. WCAG contrast is a
 * luminance measure and says nothing about hue (a teal and a violet can sit at 1.05 and be
 * plainly different), so a gate on whether two series stay tellable apart needs a distance in
 * a perceptual space instead. That space is OKLab, and the distance is Euclidean in it.
 *
 * It is shipped source (`@noix-dev/brix-tokens/perceptual`) and sits beside `./contrast`, which
 * reads the colour values; like it, it is written out rather than taken from a library, and the
 * test file pins it on values that can be checked by hand.
 *
 * The dichromacy simulation uses the matrices of Machado, Oliveira and Fernandes, "A
 * Physiologically-based Model for Simulation of Color Vision Deficiency", IEEE Transactions on
 * Visualization and Computer Graphics 15(6), 2009, at severity 1.0, applied to linear RGB. It
 * is an approximation used to find collapses, a pair of colours that stops being tellable
 * apart, and not a claim about any individual's vision.
 */

import { clampChannel, parseColor, toLinear } from './contrast';

/** A colour in OKLab: lightness, and the green-red and blue-yellow axes. */
export interface Oklab {
    L: number;
    a: number;
    b: number;
}

export type Vision = 'normal' | 'deuteranopia' | 'protanopia' | 'tritanopia';

type Matrix = readonly [number, number, number, number, number, number, number, number, number];

/** Machado et al. (2009), severity 1.0, row-major, for linear RGB. */
const VISION_MATRICES: Record<Exclude<Vision, 'normal'>, Matrix> = {
    deuteranopia: [
        0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
    ],
    protanopia: [
        0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
    ],
    tritanopia: [
        1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
    ],
};

/** A colour, as written, in OKLab. A translucent colour is refused, as in `./contrast`. */
export function oklabOf(value: string): Oklab {
    const { r, g, b, alpha } = parseColor(value);
    if (alpha !== 1) {
        throw new Error(
            `"${value}" is translucent, and a translucent colour has no perceptual position of its ` +
                `own: composite it over its surface with wash() first`,
        );
    }
    return linearToOklab(toLinear(r), toLinear(g), toLinear(b));
}

/**
 * The colour as someone with the given vision would see it, in OKLab. `'normal'` is the
 * identity, so every distance can be taken the same way whichever vision it is for.
 *
 * The matrix is applied to linear RGB and the result clamped to 0..1, which is what
 * re-encoding to sRGB with a clamp and linearising again comes to; the encode is skipped
 * because it would only be undone.
 */
export function simulate(value: string, vision: Vision): Oklab {
    if (vision === 'normal') {
        return oklabOf(value);
    }
    const { r, g, b, alpha } = parseColor(value);
    if (alpha !== 1) {
        throw new Error(
            `"${value}" is translucent: composite it over its surface with wash() first`,
        );
    }
    const m = VISION_MATRICES[vision];
    const lin = [toLinear(r), toLinear(g), toLinear(b)] as const;
    const row = (i: number): number =>
        clampChannel(m[i]! * lin[0] + m[i + 1]! * lin[1] + m[i + 2]! * lin[2]);
    return linearToOklab(row(0), row(3), row(6));
}

/** Euclidean distance in OKLab, the two colours seen with the given vision. */
export function perceptualDistance(a: string, b: string, vision: Vision = 'normal'): number {
    const first = simulate(a, vision);
    const second = simulate(b, vision);
    return Math.hypot(first.L - second.L, first.a - second.a, first.b - second.b);
}

/** Linear sRGB to OKLab: Ottosson's two matrices, with a cube root between them. */
function linearToOklab(r: number, g: number, b: number): Oklab {
    const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return {
        L: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
        a: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
        b: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
    };
}
