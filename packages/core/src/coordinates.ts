/**
 * A place on the globe in decimal degrees: `lat` from -90 to 90 and `lng` from -180 to 180. The
 * location field's value is one of these, or `null` while it is empty.
 */
export interface LocationPoint {
    /** The latitude in decimal degrees, from -90 to 90. */
    lat: number;
    /** The longitude in decimal degrees, from -180 to 180. */
    lng: number;
}

/** Which of the two coordinates a box holds. */
export type CoordinateAxis = 'lat' | 'lng';

/** What a box's text reads as: nothing, a decimal number, or text that is no number. */
export type CoordinateReading =
    | { kind: 'empty' }
    | { kind: 'unreadable' }
    | { kind: 'number'; value: number; decimals: number };

/** How the browser's geolocation said it could not find a position. */
export type LocateErrorCode = 'denied' | 'unavailable' | 'timeout';

/** The precision a location field writes when it is given none: six places, about 11 cm. */
export const DEFAULT_COORDINATE_PRECISION = 6;

// A sign (the minus sign U+2212 too), digits, and a fraction after one point or one comma.
const DECIMAL = /^([+\-−]?)(\d*)(?:[.,](\d+))?$/;

/**
 * Reads a box's text as decimal degrees. A point and a lone comma are both a decimal mark
 * (`50,9375`); a sign, the minus sign included, may lead. Empty text is `empty`; anything else
 * that is not one decimal number, a second comma or an exponent included, is `unreadable`. The
 * range is not checked here: `coordinateInRange` does that.
 */
export function parseCoordinate(text: string): CoordinateReading {
    const trimmed = text.trim();
    if (trimmed === '') return { kind: 'empty' };
    const match = DECIMAL.exec(trimmed);
    if (!match) return { kind: 'unreadable' };
    const [, sign, whole, fraction] = match;
    if (whole === '' && fraction === undefined) return { kind: 'unreadable' };
    const value = Number(`${whole === '' ? '0' : whole}.${fraction ?? '0'}`);
    const signed = sign === '-' || sign === '−' ? -value : value;
    return { kind: 'number', value: signed === 0 ? 0 : signed, decimals: fraction?.length ?? 0 };
}

/**
 * Splits pasted text into a latitude and a longitude, or `null` when it is not a pair. The
 * separators, in order: a semicolon, a comma with whitespace (a tab too) on either side of it, a
 * tab, whitespace; failing
 * those, a single comma between two point decimals (`50.937531,6.960279`), or the second of
 * three commas (`50,9375,6,9602`). A pair is exactly two parts that each read as a number; the
 * parts are returned as text, for the boxes to show and read.
 */
export function parseCoordinatePair(text: string): [string, string] | null {
    const trimmed = text.trim();
    if (trimmed === '') return null;
    let parts: string[] | null = null;
    for (const separator of [/\s*;\s*/, /\s+,\s*|\s*,\s+/, /\t+/, /\s+/]) {
        if (separator.test(trimmed)) {
            parts = trimmed.split(separator);
            break;
        }
    }
    if (parts === null) {
        const commas = trimmed.split(',');
        if (commas.length === 2 && commas.every((part) => part.includes('.'))) parts = commas;
        else if (commas.length === 4)
            parts = [commas.slice(0, 2).join(','), commas.slice(2).join(',')];
    }
    if (parts === null || parts.length !== 2) return null;
    const [lat, lng] = parts.map((part) => part.trim()) as [string, string];
    const reads = (part: string) => parseCoordinate(part).kind === 'number';
    return reads(lat) && reads(lng) ? [lat, lng] : null;
}

/**
 * `precision` held to a whole number of decimal places from 0 to 8: `Infinity` gives 8 and
 * `-Infinity` 0, and only a value that is not a number (`NaN`) gives the default, 6.
 */
export function clampPrecision(precision: number): number {
    if (Number.isNaN(precision)) return DEFAULT_COORDINATE_PRECISION;
    return Math.min(8, Math.max(0, Math.floor(precision)));
}

/**
 * The digits of a non-negative number in plain decimal notation, read through its 15 significant
 * digits. That is the decimal a person typed for any text of up to 15 significant digits (a
 * coordinate has at most 11 at eight places), so `1.005`, whose binary form is just under it,
 * reads as `1.005`.
 */
function plainDecimal(magnitude: number): { whole: string; fraction: string } {
    const [mantissa, exponentText] = magnitude.toPrecision(15).split('e');
    const exponent = Number(exponentText ?? '0');
    const [head, tail = ''] = mantissa!.split('.');
    const digits = `${head}${tail}`;
    // Where the decimal point falls in `digits`, counted from its start.
    const point = head!.length + exponent;
    if (point <= 0) return { whole: '0', fraction: `${'0'.repeat(-point)}${digits}` };
    if (point >= digits.length)
        return { whole: digits + '0'.repeat(point - digits.length), fraction: '' };
    return { whole: digits.slice(0, point), fraction: digits.slice(point) };
}

/**
 * A coordinate rounded to `precision` decimal places, half away from zero, decided on its decimal
 * digits rather than on its binary form, so a typed half (`32.6573065`, `1.005`) rounds away
 * from zero as written. Never `-0`.
 */
export function roundCoordinate(value: number, precision: number): number {
    if (!Number.isFinite(value)) return value;
    const { whole, fraction } = plainDecimal(Math.abs(value));
    return roundDigits(value < 0, whole, fraction, clampPrecision(precision));
}

/**
 * A typed coordinate rounded to `precision` decimal places, half away from zero, on the digits as
 * typed, however many there are (`50.1234564999999999` at 6 is `50.123456`); `undefined` when
 * the text does not read as a number (`parseCoordinate`). Never `-0`. Exponent text such as `1e3`
 * is not a typed coordinate and gives `undefined`.
 */
export function roundTypedCoordinate(text: string, precision: number): number | undefined {
    const match = DECIMAL.exec(text.trim());
    if (!match || parseCoordinate(text).kind !== 'number') return undefined;
    const [, sign, whole, fraction] = match;
    const negative = sign === '-' || sign === '−';
    return roundDigits(
        negative,
        whole === '' ? '0' : whole!,
        fraction ?? '',
        clampPrecision(precision),
    );
}

/** Rounds a magnitude written as whole and fraction digits to `places`, half away from zero. */
function roundDigits(negative: boolean, whole: string, fraction: string, places: number): number {
    const padded = fraction.padEnd(places + 1, '0');
    let kept = BigInt(`${whole}${padded.slice(0, places)}`);
    if (padded.charCodeAt(places) >= 53) kept += 1n; // '5' or more: away from zero
    const text = kept.toString().padStart(places + 1, '0');
    const cut = text.length - places;
    const magnitude = Number(places === 0 ? text : `${text.slice(0, cut)}.${text.slice(cut)}`);
    const rounded = negative ? -magnitude : magnitude;
    return rounded === 0 ? 0 : rounded;
}

/**
 * A coordinate as a box writes it: rounded to `precision`, with a point, in its shortest form
 * (`51.2`, not `51.200000`), never with an exponent and never as `-0`.
 */
export function formatCoordinate(value: number, precision: number): string {
    const places = clampPrecision(precision);
    const rounded = roundCoordinate(value, places);
    const fixed = rounded.toFixed(places);
    const short = places === 0 ? fixed : fixed.replace(/0+$/, '').replace(/\.$/, '');
    return short === '-0' ? '0' : short;
}

/** Whether `value` is a finite coordinate inside its axis's range, the ends included. */
export function coordinateInRange(axis: CoordinateAxis, value: number): boolean {
    const limit = axis === 'lat' ? 90 : 180;
    return Number.isFinite(value) && value >= -limit && value <= limit;
}

/** Whether `value` is a location a field can hold: two finite numbers, each in its range. */
export function holdableLocation(value: unknown): value is LocationPoint {
    if (typeof value !== 'object' || value === null) return false;
    const { lat, lng } = value as Record<string, unknown>;
    return (
        typeof lat === 'number' &&
        typeof lng === 'number' &&
        coordinateInRange('lat', lat) &&
        coordinateInRange('lng', lng)
    );
}

/**
 * The name of a geolocation error's numeric code: 1 is `denied`, 3 is `timeout`, and every other
 * code, 2 included, is `unavailable`.
 */
export function locateErrorCode(code: number): LocateErrorCode {
    if (code === 1) return 'denied';
    if (code === 3) return 'timeout';
    return 'unavailable';
}
