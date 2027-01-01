import { createNumberFormat } from '../fields/numberFormat';
import { formatShare, segmentShares } from './segmentShares';

/** A value as a meter counts it: 0 when it is negative or not a finite number. */
function counted(value: number): number {
    return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * The shares of a meter or of a meter list's options, in tenths of a percent. Without `outOf`, the
 * shares of the sum (`segmentShares`: they add up to exactly 1 000). With `outOf`, each value over
 * `outOf` on its own, rounded to a tenth, a value above 0 never under 1; `null` for every value when
 * `outOf` is not a finite number above 0. A negative or non-finite value counts as 0.
 */
export function meterShares(values: readonly number[], outOf?: number): (number | null)[] {
    if (outOf === undefined) return segmentShares(values);
    if (!Number.isFinite(outOf) || outOf <= 0) return values.map(() => null);
    return values.map((raw) => {
        const value = counted(raw);
        const share = Math.round((value / outOf) * 1000);
        return value > 0 && share < 1 ? 1 : share;
    });
}

/** The indexes of every value equal to the highest, when that is above 0; else none. */
export function leadingIndexes(values: readonly number[]): number[] {
    const read = values.map(counted);
    const highest = read.reduce((best, value) => Math.max(best, value), 0);
    if (highest <= 0) return [];
    return read.flatMap((value, index) => (value === highest ? [index] : []));
}

/** What `readMeter` reads one bar from. */
export interface MeterReadingInput {
    /** The value; negative or not finite is 0. */
    value: number;
    /** The maximum `aria-valuemax` carries; 0 or below (or not finite) is 0. */
    max: number;
    /** The share in tenths (`meterShares`), or `null` when none is written. */
    share: number | null;
    /** Written after the value, after a no-break space. */
    unit?: string;
    /** Turns the value into text; the number in `locale` when not given. `unit` still follows. */
    format?: (value: number) => string;
    /** The locale the value and the share are written in; the runtime's own when not given. */
    locale?: string;
}

/** One bar's numbers and words, as `readMeter` gives them. */
export interface MeterReading {
    /** The value as read: 0 when negative or not finite. */
    value: number;
    /** The maximum as read: 0 when not above 0. */
    max: number;
    /** `aria-valuenow`: the value clamped to 0..max. */
    now: number;
    /**
     * `aria-valuemax`: the maximum, or 1 when it is 0, so the range a reader is given is never
     * empty (`now` is then 0).
     */
    rangeMax: number;
    /** The fill's width in percent, 0 to 100: the share, capped. */
    width: number;
    /** Whether a fill is drawn: a value above 0 with a width above 0. */
    drawn: boolean;
    /** The value as written: `format` or the number in `locale`, `unit` after a no-break space. */
    valueText: string;
    /** The share as written (`formatShare`), or `null`. */
    shareText: string | null;
}

const valueFormats = new Map<string, Intl.NumberFormat>();

/** The value's number format in `locale`, made once per locale as `formatShare` makes its own. */
function valueFormat(locale?: string): Intl.NumberFormat {
    const key = locale ?? '';
    let format = valueFormats.get(key);
    if (format === undefined) {
        format = createNumberFormat(locale);
        valueFormats.set(key, format);
    }
    return format;
}

/** One bar's numbers and words, so both packages draw and name it alike. */
export function readMeter(input: MeterReadingInput): MeterReading {
    const value = counted(input.value);
    const max = counted(input.max);
    const share = input.share;
    const width = share === null ? 0 : Math.min(Math.max(share, 0), 1000) / 10;
    const written = input.format ? input.format(value) : valueFormat(input.locale).format(value);
    return {
        value,
        max,
        now: Math.min(value, max),
        rangeMax: max > 0 ? max : 1,
        width,
        drawn: value > 0 && width > 0,
        valueText: input.unit ? `${written}\u00a0${input.unit}` : written,
        shareText: share === null ? null : formatShare(share, input.locale),
    };
}
