import type { KeyValueRow, RepeatableRowsParse } from './types';

/** A key-value row is empty when both its strings are blank. */
export const keyValueEmpty = (row: KeyValueRow): boolean =>
    row.key.trim() === '' && row.value.trim() === '';

/** One row per line, `key=value`. */
export const formatKeyValue = (rows: KeyValueRow[]): string =>
    rows.map((row) => `${row.key}=${row.value}`).join('\n');

/**
 * Reads the text view: one row per line, split at the first `=`; a blank line is skipped, and a
 * line without `=` is an error named by `lineError(line)`.
 */
export function parseKeyValue(
    text: string,
    lineError: (line: number) => string,
): RepeatableRowsParse<KeyValueRow> {
    const rows: KeyValueRow[] = [];
    const lines = text.split('\n');
    for (let index = 0; index < lines.length; index++) {
        const line = lines[index]!;
        if (line.trim() === '') continue;
        const at = line.indexOf('=');
        if (at < 0) return { error: lineError(index + 1) };
        rows.push({ key: line.slice(0, at), value: line.slice(at + 1) });
    }
    return { rows };
}
