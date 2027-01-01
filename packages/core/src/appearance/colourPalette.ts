/*
 * The colours a colour picker offers, and the one reading of a hex string the picker and its
 * consumers share. A colour travels as `#RRGGBB`, upper-case, and an empty string is no colour
 * at all, never black. The swatch values are data, not theme: they are what a consumer picks
 * from, so they do not follow the role tokens.
 */

/** Fifty colours in rows of ten: teal and orange, blues, purples, reds, greens, browns, greys. */
export const PALETTE: readonly string[] = Object.freeze([
    '#0D4F4F',
    '#13706B',
    '#2A9D8F',
    '#57C4B4',
    '#8FD9CD',
    '#E8732A',
    '#F2994A',
    '#F7C59F',
    '#B4451F',
    '#7A2E12',
    '#1D3557',
    '#2B5F8A',
    '#457B9D',
    '#78A9C4',
    '#A8DADC',
    '#5B3A86',
    '#7B52AB',
    '#A78BDA',
    '#C9B6EF',
    '#E4DBF7',
    '#8C2F39',
    '#B23A48',
    '#D36B76',
    '#EDB1B8',
    '#F6DCE0',
    '#2D6A4F',
    '#40916C',
    '#74C69D',
    '#B7E4C7',
    '#D8F3DC',
    '#6C584C',
    '#8A7968',
    '#A89984',
    '#C9BFAE',
    '#E6DED2',
    '#1B263B',
    '#415A77',
    '#778DA9',
    '#A9B8CC',
    '#D7DEE8',
    '#7F5539',
    '#9C6644',
    '#B08968',
    '#DDB892',
    '#EDE0D4',
    '#495057',
    '#6C757D',
    '#ADB5BD',
    '#CED4DA',
    '#F1F3F5',
]);

const SHORT = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i;
const LONG = /^#?([0-9a-f]{6})$/i;

/**
 * Reads a hex colour, with or without the hash and in three or six digits, and returns it as
 * `#RRGGBB` in upper case, or `null` when the text is not one.
 */
export function normaliseHex(text: string): string | null {
    const trimmed = text.trim();
    const short = SHORT.exec(trimmed);
    if (short) {
        return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase();
    }
    const long = LONG.exec(trimmed);
    return long ? `#${long[1]}`.toUpperCase() : null;
}

/** Whether a colour, however written, is one of the palette's swatches. */
export function isPaletteColour(hex: string): boolean {
    const normal = normaliseHex(hex);
    return normal !== null && PALETTE.includes(normal);
}

/** A swatch a consumer offers: its colour as stored, and the name it is announced by. */
export interface ColourSwatch {
    /** A hex colour, in three or six digits, with or without the hash. */
    value: string;
    /** The swatch's accessible name. Without it the swatch is named by its hex. */
    label?: string;
}

/**
 * How a picked colour is spelled. `upper` and `lower` write `#RRGGBB` and `#rrggbb`; `preserve`
 * keeps the letters as written, adding the hash and expanding three digits to six (`spellHex`).
 * A picker's swatch under `preserve` emits its palette `value` untouched, without `spellHex`.
 */
export type HexCase = 'upper' | 'lower' | 'preserve';

/**
 * Reads a hex colour as `normaliseHex` does and spells it in `hexCase`, or returns `null` when the
 * text is not one. `upper` is exactly `normaliseHex`.
 */
export function spellHex(text: string, hexCase: HexCase): string | null {
    const trimmed = text.trim();
    const short = SHORT.exec(trimmed);
    const digits = short
        ? `${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
        : LONG.exec(trimmed)?.[1];
    if (digits === undefined) {
        return null;
    }
    if (hexCase === 'upper') {
        return `#${digits.toUpperCase()}`;
    }
    return hexCase === 'lower' ? `#${digits.toLowerCase()}` : `#${digits}`;
}

/**
 * The swatches a picker draws from a palette, in its order: each one's `value` as the palette
 * spells it, its `normal` form (`#RRGGBB`, what values are compared by) and its `label`. A
 * swatch whose value is not a hex is dropped, and of two that hold the same colour the first is
 * kept. Without a palette, the built-in fifty.
 */
export function resolvePalette(
    palette?: readonly ColourSwatch[],
): { value: string; normal: string; label?: string }[] {
    const source: readonly ColourSwatch[] = palette ?? PALETTE.map((value) => ({ value }));
    const seen = new Set<string>();
    const out: { value: string; normal: string; label?: string }[] = [];
    for (const swatch of source) {
        const normal = normaliseHex(swatch.value);
        if (normal === null || seen.has(normal)) {
            continue;
        }
        seen.add(normal);
        out.push({ value: swatch.value, normal, label: swatch.label });
    }
    return out;
}
