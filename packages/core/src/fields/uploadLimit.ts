import { formatLabel } from '../labels/format';
import type { FileUploadLabels } from '../labels/file-upload';

/**
 * The largest file any upload field takes: 100 MB. Checked before the upload starts, so a
 * too-large file fails at once instead of after a long transfer. This default mirrors the
 * server's own upload limit: keep the two in step, and pass `maxBytes` where yours differs,
 * or the client accepts files the server rejects.
 */
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

/**
 * What a kilobyte counts: `decimal` is 1000 bytes, as most systems show a file's size, and
 * `binary` is 1024, for a limit that was set in 1024s (`5 * 1024 * 1024` then reads `5 MB`). The
 * unit names are the same in both.
 */
export type ByteUnit = 'decimal' | 'binary';

/** Whole megabytes, rounded up: a file over the limit never reads as the limit itself. */
export function formatMegabytes(bytes: number): string {
    return `${Math.ceil(bytes / (1024 * 1024))} MB`;
}

/**
 * A file's size in decimal units, as a reader sees it beside a file's name: `512 B`, `84 kB`,
 * `1.2 MB`, `3.4 GB`. Whole kilobytes, rounded; one decimal from a megabyte up, dropped when it
 * is zero (`2 MB`). A negative or non-finite size reads `0 B`.
 *
 * With `locale` the same rounded number is written in that language (`1,2 MB` for `de`), without
 * grouping; the units and the space are the same in every language. Without one, or with a tag
 * `Intl` refuses (`de_DE`), the number is written with a point.
 *
 * With `byteUnit` `binary` each unit is 1024 of the one before, under the same names and the same
 * rounding: `1023 kB`, then `1 MB`.
 */
export function formatBytes(
    bytes: number,
    locale?: string,
    byteUnit: ByteUnit = 'decimal',
): string {
    const [value, unit] = roundedBytes(bytes, byteUnit);
    return `${writeNumber(value, locale)} ${unit}`;
}

/**
 * A size over a limit and that limit, both as `formatBytes` writes them, for a refusal that names
 * the two. A size that would round to the limit's own text is written one step above it
 * (`105 MB` over `104.9 MB`), so a file that is refused never reads as one that fits.
 */
export function formatOverLimit(
    bytes: number,
    maxBytes: number,
    locale?: string,
    byteUnit: ByteUnit = 'decimal',
): { size: string; max: string } {
    const max = formatBytes(maxBytes, locale, byteUnit);
    const size = formatBytes(bytes, locale, byteUnit);
    if (bytes <= maxBytes || size !== max) {
        return { size, max };
    }
    const [value, unit] = roundedBytes(bytes, byteUnit);
    const wide = unit !== 'B' && unit !== 'kB';
    const next = wide ? Number((value + 0.1).toFixed(1)) : value + 1;
    const above = UNITS[UNITS.indexOf(unit) + 1];
    return {
        size:
            next >= (byteUnit === 'binary' ? 1024 : 1000) && above !== undefined
                ? `${writeNumber(1, locale)} ${above}`
                : `${writeNumber(next, locale)} ${unit}`,
        max,
    };
}

const UNITS = ['B', 'kB', 'MB', 'GB', 'TB'];

/** The number a size is written as, already rounded, and its unit. */
function roundedBytes(bytes: number, byteUnit: ByteUnit): [value: number, unit: string] {
    if (!Number.isFinite(bytes) || bytes < 0) {
        return [0, 'B'];
    }
    if (byteUnit === 'binary') {
        // A number that rounds up to 1024 is one of the next unit.
        for (let at = 0, value = bytes; ; at += 1, value /= 1024) {
            const rounded = at < 2 ? Math.round(value) : Number(value.toFixed(1));
            if (rounded < 1024 || at === UNITS.length - 1) return [rounded, UNITS[at]!];
        }
    }
    if (bytes < 1000) {
        return [Math.round(bytes), 'B'];
    }
    if (bytes < 999_500) {
        return [Math.round(bytes / 1000), 'kB'];
    }
    const units = UNITS.slice(2);
    let value = bytes / 1_000_000;
    let unit = 0;
    while (value >= 999.95 && unit < units.length - 1) {
        value /= 1000;
        unit += 1;
    }
    return [Number(value.toFixed(1)), units[unit]!];
}

function writeNumber(value: number, locale: string | undefined): string {
    if (locale) {
        try {
            // Adding zero turns a negative zero, which `Intl` writes as `-0`, into zero.
            return new Intl.NumberFormat(locale, {
                maximumFractionDigits: 1,
                useGrouping: false,
            }).format(value + 0);
        } catch (error) {
            if (!(error instanceof RangeError)) throw error;
        }
    }
    return String(value);
}

/**
 * The message for a file over `maxBytes`, or null when it fits. `template` fills in `{name}`,
 * `{size}` and `{max}` (the `uploadTooLarge` label).
 */
export function fileTooLarge(
    file: File,
    template: string,
    maxBytes: number = MAX_UPLOAD_BYTES,
): string | null {
    if (file.size <= maxBytes) {
        return null;
    }
    return formatLabel(template, {
        name: file.name,
        size: formatMegabytes(file.size),
        max: formatMegabytes(maxBytes),
    });
}

/** What a field already holds when a new file is judged: how many files, and their bytes. */
export interface UploadHeld {
    count: number;
    bytes: number;
}

/** The limits `uploadRefusal` judges a file by; one left out does not limit. */
export interface UploadLimits {
    /** The largest one file may be. */
    maxBytes?: number;
    /** How many files the field may hold, the ones it holds already among them. */
    maxFiles?: number;
    /** The largest all the files may be together, the ones held already among them. */
    maxTotalBytes?: number;
}

/**
 * Why a field that holds `held` does not take `file`, in the field's own words, or null when it
 * does. The file's own size is judged first, then the number of files, then their sizes together,
 * and only the first limit it breaks is named. Sizes are written by `formatOverLimit`, in the
 * units `byteUnit` names.
 */
export function uploadRefusal(
    file: File,
    held: UploadHeld,
    limits: UploadLimits,
    labels: Pick<FileUploadLabels, 'uploadTooLarge' | 'fileUploadTooMany' | 'fileUploadOverTotal'>,
    locale?: string,
    byteUnit: ByteUnit = 'decimal',
): string | null {
    const { maxBytes, maxFiles, maxTotalBytes } = limits;
    const name = file.name;
    if (maxBytes !== undefined && file.size > maxBytes) {
        const sizes = formatOverLimit(file.size, maxBytes, locale, byteUnit);
        return formatLabel(labels.uploadTooLarge, { name, ...sizes });
    }
    if (maxFiles !== undefined && held.count + 1 > maxFiles) {
        return formatLabel(labels.fileUploadTooMany, { name, max: maxFiles });
    }
    if (maxTotalBytes !== undefined && held.bytes + file.size > maxTotalBytes) {
        const { size, max } = formatOverLimit(
            held.bytes + file.size,
            maxTotalBytes,
            locale,
            byteUnit,
        );
        return formatLabel(labels.fileUploadOverTotal, { name, total: size, max });
    }
    return null;
}
