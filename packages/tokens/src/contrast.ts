/**
 * The colour maths behind the contrast gate and the playground's own measuring: enough of
 * CSS Color to turn the values a theme writes, and the values a browser answers with, into a
 * WCAG contrast ratio, and nothing more. It is shipped source (`@noix-dev/brix-tokens/contrast`)
 * so that the gate in `tests/` and the playground read colour with one instrument rather than
 * two that can drift apart.
 *
 * It is written out here rather than taken from a library because the gate's job is to be
 * trustworthy: a short stretch of conversion, pinned by tests against values that can be
 * checked by hand, says more about whether the gate means anything than a dependency would.
 * Everything it cannot measure it refuses, loudly — a gate that guesses at a value is worse
 * than no gate, because it reports headroom a theme does not have.
 */

/** An sRGB colour: three gamma-encoded channels and an alpha, each in 0..1. */
export interface Srgb {
    r: number;
    g: number;
    b: number;
    alpha: number;
}

const HEX = /^#([0-9a-f]{3,8})$/i;
const OKLCH = /^oklch\(([^)]*)\)$/i;
const OKLAB = /^oklab\(([^)]*)\)$/i;
const RGB = /^rgba?\(([^)]*)\)$/i;

/**
 * How far outside 0..1 a converted channel may land before the colour is refused rather
 * than clamped. A colour sRGB cannot show is refused, because the clipped colour is not the
 * one the theme asked for and the gate would be measuring something else.
 *
 * Half an 8-bit step, which is what the rounding in a written value costs. The sRGB
 * primaries sit exactly on the gamut surface, so a five-decimal oklch coordinate for one of
 * them lands a hair outside: the three in the test file miss by at most 0.00127. Anything
 * genuinely outside the gamut misses by far more — a vivid oklch green by 4.2 of a channel,
 * and Tailwind's oklch red by 0.12, which this refuses and the test file pins.
 *
 * The check is on the encoded channel, where the transfer function's slope does the talking:
 * 0.002 of encoded overshoot is about 0.0046 of linear light at the bright end and 0.00015 at
 * the dark end. It is loosest exactly where a channel moves luminance fastest, which is the
 * argument for keeping it this tight.
 */
const GAMUT_TOLERANCE = 0.002;

/**
 * A colour as written in a stylesheet or answered by a browser: hex, `oklch()`, `oklab()`, and
 * the `rgb()` / `rgba()` that `getComputedStyle` reports. A browser answers `oklab()` for every
 * translucent wash (`bg-primary/10`), so a reading of a wash goes through that branch.
 */
export function parseColor(value: string): Srgb {
    const text = value.trim();
    const hex = HEX.exec(text);
    if (hex) {
        return fromHex(hex[1]!, text);
    }
    const oklch = OKLCH.exec(text);
    if (oklch) {
        return fromOklch(oklch[1]!, text);
    }
    const oklab = OKLAB.exec(text);
    if (oklab) {
        return fromOklab(oklab[1]!, text);
    }
    const rgb = RGB.exec(text);
    if (rgb) {
        return fromRgb(rgb[1]!, text);
    }
    throw new Error(
        `cannot measure "${text}": the gate reads hex, oklch(), oklab() and rgb() colours. A role in a ` +
            `contrast pair has to be written as a plain colour, so that what the gate ` +
            `measures is what the screen shows.`,
    );
}

/** `#rrggbb` for an opaque colour. Alpha is refused: it would be silently dropped. */
export function formatHex(color: Srgb): string {
    if (color.alpha !== 1) {
        throw new Error(
            'a translucent colour has no hex form here: composite it with wash() first, so ' +
                'that the alpha is spent on a surface rather than thrown away',
        );
    }
    const channel = (value: number): string =>
        Math.round(clampChannel(value) * 255)
            .toString(16)
            .padStart(2, '0');
    return `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
}

/** The WCAG 2.1 relative luminance of an opaque colour. */
export function relativeLuminance(value: string): number {
    const { r, g, b } = opaque(parseColor(value), value);
    return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

/** The WCAG 2.1 contrast ratio of two opaque colours, between 1 and 21. */
export function contrastRatio(a: string, b: string): number {
    const first = relativeLuminance(a);
    const second = relativeLuminance(b);
    return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

/**
 * `mix` of `on` laid over `over`, as `#rrggbb`.
 *
 * The share is mixed in gamma-encoded sRGB, which is where a browser composites a
 * translucent layer over an opaque backdrop — half black over white renders as the mid grey
 * #808080, not as the much lighter colour a linear-light mix would give. A gate that mixed
 * in linear light would wave through washes that a screen renders darker than it measured.
 *
 * A translucent `on` thins the wash further, the way two stacked layers would; `over` has to
 * be opaque, because what is behind a translucent surface is not knowable from a stylesheet.
 */
export function wash(on: string, over: string, mix: number): string {
    if (!(mix >= 0 && mix <= 1)) {
        throw new Error(`a wash of ${mix} is not a share between 0 and 1`);
    }
    const top = parseColor(on);
    const bottom = opaque(parseColor(over), over);
    const share = mix * top.alpha;
    const blend = (a: number, b: number): number => a * share + b * (1 - share);
    return formatHex({
        r: blend(top.r, bottom.r),
        g: blend(top.g, bottom.g),
        b: blend(top.b, bottom.b),
        alpha: 1,
    });
}

function opaque(color: Srgb, text: string): Srgb {
    if (color.alpha !== 1) {
        throw new Error(
            `"${text}" is translucent, and a translucent colour has no contrast of its own: ` +
                `composite it over its surface with wash() first`,
        );
    }
    return color;
}

function fromHex(digits: string, text: string): Srgb {
    const size = digits.length === 3 || digits.length === 4 ? 1 : 2;
    if (digits.length !== 3 * size && digits.length !== 4 * size) {
        throw new Error(`cannot measure "${text}": a hex colour has 3, 4, 6 or 8 digits`);
    }
    const parts = digits.match(size === 1 ? /./g : /../g) ?? [];
    const channel = (part: string): number => parseInt(size === 1 ? part + part : part, 16) / 255;
    return {
        r: channel(parts[0]!),
        g: channel(parts[1]!),
        b: channel(parts[2]!),
        alpha: parts[3] === undefined ? 1 : channel(parts[3]),
    };
}

/**
 * `rgb()` and `rgba()` in both of their spellings: legacy commas with an optional fourth
 * value for alpha, and modern spaces with alpha after a slash. A channel is 0..255 or a
 * percentage, alpha a number or a percentage. The colour is already sRGB, so unlike oklch()
 * there is no gamut to refuse; a value outside the ranges is refused instead of clamped.
 */
function fromRgb(args: string, text: string): Srgb {
    const [coords, slashAlpha] = splitTwo(args, '/', text);
    let parts: string[];
    let alpha = slashAlpha;
    if (coords.includes(',')) {
        if (slashAlpha !== undefined) {
            throw new Error(`cannot measure "${text}": commas and "/" are two spellings of rgb()`);
        }
        parts = coords.split(',');
        if (parts.length === 4) {
            alpha = parts.pop();
        }
    } else {
        parts = coords.trim().split(/\s+/).filter(Boolean);
    }
    if (parts.length !== 3) {
        throw new Error(`cannot measure "${text}": rgb() takes three channels, red green blue`);
    }
    const channel = (token: string): number => {
        const value = number(token, 255, text) / 255;
        if (value < 0 || value > 1) {
            throw new Error(
                `cannot measure "${text}": the channel "${token.trim()}" is out of range`,
            );
        }
        return value;
    };
    const opacity = alpha === undefined ? 1 : number(alpha, 1, text);
    if (opacity < 0 || opacity > 1) {
        throw new Error(`cannot measure "${text}": the alpha "${alpha!.trim()}" is out of range`);
    }
    return { r: channel(parts[0]!), g: channel(parts[1]!), b: channel(parts[2]!), alpha: opacity };
}

function fromOklch(args: string, text: string): Srgb {
    const [coords, alpha] = splitTwo(args, '/', text);
    const parts = coords.trim().split(/\s+/).filter(Boolean);
    if (parts.length !== 3) {
        throw new Error(
            `cannot measure "${text}": oklch() takes three coordinates, lightness chroma hue`,
        );
    }
    // Percentages are referenced to 1 for lightness and 0.4 for chroma, per CSS Color 4.
    return toSrgb(
        number(parts[0]!, 1, text),
        number(parts[1]!, 0.4, text),
        degrees(parts[2]!, text),
        alpha === undefined ? 1 : number(alpha, 1, text),
        text,
    );
}

function fromOklab(args: string, text: string): Srgb {
    const [coords, alpha] = splitTwo(args, '/', text);
    const parts = coords.trim().split(/\s+/).filter(Boolean);
    if (parts.length !== 3) {
        throw new Error(`cannot measure "${text}": oklab() takes three coordinates, lightness a b`);
    }
    // Percentages are referenced to 1 for lightness and 0.4 for a and b, per CSS Color 4.
    return oklabToSrgb(
        number(parts[0]!, 1, text),
        number(parts[1]!, 0.4, text),
        number(parts[2]!, 0.4, text),
        alpha === undefined ? 1 : number(alpha, 1, text),
        text,
    );
}

/**
 * oklch to sRGB: polar to oklab, oklab to the cone responses, those to linear sRGB, and the
 * gamma transfer function last. The two matrices are Ottosson's, and the test file pins them
 * by converting the sRGB primaries back from their published oklch coordinates.
 */
function toSrgb(lightness: number, chroma: number, hue: number, alpha: number, text: string): Srgb {
    const radians = (hue * Math.PI) / 180;
    return oklabToSrgb(
        lightness,
        chroma * Math.cos(radians),
        chroma * Math.sin(radians),
        alpha,
        text,
    );
}

/** oklab to sRGB, the same path oklch takes after its polar step, with the same gamut check. */
function oklabToSrgb(lightness: number, a: number, b: number, alpha: number, text: string): Srgb {
    const long = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const medium = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const short = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;

    return {
        r: toGamma(4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short, text),
        g: toGamma(-1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short, text),
        b: toGamma(-0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short, text),
        alpha,
    };
}

/** The sRGB transfer function, and the gamut check that goes with it. */
function toGamma(linear: number, text: string): number {
    // The low branch takes every negative value too, so the power is only ever applied to a
    // positive channel.
    const encoded = linear <= 0.0031308 ? linear * 12.92 : 1.055 * linear ** (1 / 2.4) - 0.055;
    if (encoded < -GAMUT_TOLERANCE || encoded > 1 + GAMUT_TOLERANCE) {
        throw new Error(
            `cannot measure "${text}": it is outside the sRGB gamut (a channel comes out at ` +
                `${encoded.toFixed(3)}), so the colour a screen would show is not the colour ` +
                `the value names. Write the role as a hex value, or lower the chroma until it ` +
                `fits sRGB.`,
        );
    }
    return clampChannel(encoded);
}

/** Its inverse, as WCAG 2.1 writes it. */
export function toLinear(channel: number): number {
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
}

/** A channel into the 0..1 an sRGB channel can hold. */
export function clampChannel(value: number): number {
    return Math.min(1, Math.max(0, value));
}

/**
 * One number, with or without a percentage sign. The whole token has to be the number:
 * `parseFloat` would read "0.5abc" as 0.5 and hand back a colour, which is the one way this
 * file could accept a value it cannot actually measure.
 */
function number(token: string, reference: number, text: string): number {
    const trimmed = token.trim();
    const percentage = trimmed.endsWith('%');
    const body = percentage ? trimmed.slice(0, -1) : trimmed;
    if (!/^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(body)) {
        throw new Error(`cannot measure "${text}": "${token.trim()}" is not a number`);
    }
    const parsed = Number.parseFloat(body);
    return percentage ? (parsed / 100) * reference : parsed;
}

function degrees(token: string, text: string): number {
    const bare = token.toLowerCase().endsWith('deg') ? token.slice(0, -3) : token;
    if (/[a-z%]/i.test(bare)) {
        throw new Error(
            `cannot measure "${text}": the hue "${token}" is not in degrees, and only ` +
                `degrees are read here`,
        );
    }
    return number(bare, 1, text);
}

function splitTwo(text: string, separator: string, where: string): [string, string | undefined] {
    const parts = text.split(separator);
    if (parts.length > 2) {
        throw new Error(`cannot measure "${where}": more than one "${separator}"`);
    }
    return [parts[0]!, parts[1]];
}
