import { formatLabel } from './labels/format';

/**
 * The largest file any upload field takes: 100 MB. Checked before the upload starts, so a
 * too-large file fails at once instead of after a long transfer. This default mirrors the
 * server's own upload limit: keep the two in step, and pass `maxBytes` where yours differs,
 * or the client accepts files the server rejects.
 */
export const MAX_UPLOAD_BYTES = 100 * 1024 * 1024;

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
 */
export function formatBytes(bytes: number, locale?: string): string {
    const [value, unit] = roundedBytes(bytes);
    return `${writeNumber(value, locale)} ${unit}`;
}

/** The number a size is written as, already rounded, and its unit. */
function roundedBytes(bytes: number): [value: number, unit: string] {
    if (!Number.isFinite(bytes) || bytes < 0) {
        return [0, 'B'];
    }
    if (bytes < 1000) {
        return [Math.round(bytes), 'B'];
    }
    if (bytes < 999_500) {
        return [Math.round(bytes / 1000), 'kB'];
    }
    const units = ['MB', 'GB', 'TB'];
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
