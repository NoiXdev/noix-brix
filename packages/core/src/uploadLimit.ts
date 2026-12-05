import { formatLabel } from './labels';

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
