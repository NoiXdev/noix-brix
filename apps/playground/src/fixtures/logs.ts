import type { LogLine } from '@noix-dev/brix-core';

/** The workshop's stock count import, as the log viewer pages draw it. */
const start = Date.UTC(2026, 3, 2, 7, 30, 0);
const at = (seconds: number) => start + seconds * 1000;

export const importLog: LogLine[] = [
    { kind: 'heading', text: 'Stock count import', timestamp: at(0) },
    { text: 'info  Read 412 rows from the shelf scan', timestamp: at(1) },
    { text: 'info  Matched 398 parts by their number', timestamp: at(2) },
    { text: 'warn  Chain, 11-speed: counted twice on shelf A2', tone: 'warning', timestamp: at(3) },
    { text: 'info  Brake pads, front: 24 on hand, 6 reserved', timestamp: at(4) },
    { text: 'error Shelf B4 is locked; 12 rows skipped', tone: 'danger', timestamp: at(5) },
    { text: 'debug Wrote the counts to the stock list', tone: 'muted', timestamp: at(6) },
    { kind: 'heading', text: 'Reorder check', timestamp: at(7) },
    { text: 'info  Inner tubes, 28": under the reorder point', timestamp: at(8) },
    { text: 'ok    Import finished: 400 parts counted', tone: 'success', timestamp: at(9) },
];

const parts = ['Chain, 11-speed', 'Brake pads, front', 'Inner tube, 28"', 'Saddle', 'Bar tape'];

/** The `index`-th line of a running import, for a page that appends while it runs. */
export function liveLine(index: number): LogLine {
    const part = parts[index % parts.length]!;
    const timestamp = at(10 + index);
    if (index % 9 === 4)
        return { text: `warn  ${part}: count differs from the list`, tone: 'warning', timestamp };
    if (index % 13 === 7)
        return { text: `error ${part}: no shelf for this part`, tone: 'danger', timestamp };
    return {
        text: `info  Counted ${part}: ${(index * 7) % 40} on shelf C${(index % 6) + 1}`,
        timestamp,
    };
}

/** The ANSI mapping of the mockup, one line per code. */
export const ansiLog: LogLine[] = [
    '\u001b[31m31 red\u001b[0m and \u001b[91m91 bright red\u001b[0m: --syntax-invalid',
    '\u001b[32m32 green\u001b[0m and \u001b[92m92 bright green\u001b[0m: --syntax-string',
    '\u001b[33m33 yellow\u001b[0m and \u001b[93m93 bright yellow\u001b[0m: --syntax-attribute',
    '\u001b[34m34 blue\u001b[0m and \u001b[94m94 bright blue\u001b[0m: --syntax-tag',
    '\u001b[35m35 magenta\u001b[0m and \u001b[95m95 bright magenta\u001b[0m: --syntax-keyword',
    '\u001b[36m36 cyan\u001b[0m and \u001b[96m96 bright cyan\u001b[0m: --syntax-meta',
    '\u001b[90m90 grey\u001b[0m: --syntax-comment',
    '\u001b[30m30\u001b[0m, \u001b[37m37\u001b[0m, \u001b[97m97\u001b[0m and 39: the code ink',
    '\u001b[1m1 bold\u001b[22m and \u001b[4m4 underline\u001b[24m, cleared by 22, 24 and 0',
    '\u001b[41m41 background\u001b[0m, \u001b[7m7 inverse\u001b[0m and \u001b[38;5;208m38;5 colour\u001b[0m: dropped',
];

/** A long log of `count` generated lines, with a heading every 1 000. */
export function longLog(count = 20_000): LogLine[] {
    const lines: LogLine[] = [];
    for (let i = 0; i < count; i++) {
        if (i % 1000 === 0) lines.push({ kind: 'heading', text: `Shelf block ${i / 1000 + 1}` });
        else lines.push(`Row ${i}: ${parts[i % parts.length]} counted, ${(i * 3) % 50} on hand`);
    }
    return lines;
}

/** A price list sync: what it changed is information, not a success or a warning. */
export const changeLog: LogLine[] = [
    { kind: 'heading', text: 'Price list sync' },
    { text: 'ok: 38 parts, nothing to do', tone: 'success' },
    { text: 'changed: brake cable 4.90 to 5.20', tone: 'info' },
    { text: 'changed: chain 9-speed 18.50 to 17.90', tone: 'info' },
    { text: 'warn: rear hub 32h has no supplier price', tone: 'warning' },
    { text: 'done: 2 changed, 1 to check' },
];
