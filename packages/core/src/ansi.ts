/**
 * ANSI select-graphic-rendition codes, read onto the code surface's syntax roles. Framework-free,
 * for the log viewer of both component packages.
 */

/** One of the eight syntax roles every theme binds and gates against the code surface. */
export type SyntaxRole =
    | '--syntax-tag'
    | '--syntax-attribute'
    | '--syntax-string'
    | '--syntax-keyword'
    | '--syntax-number'
    | '--syntax-comment'
    | '--syntax-meta'
    | '--syntax-invalid';

/** A run of text with the look its codes gave it. No `role` is the code ink. */
export interface AnsiSegment {
    text: string;
    role?: SyntaxRole;
    bold?: boolean;
    underline?: boolean;
}

/** The foreground colours, normal and bright, by their last digit. `null` is the code ink. */
const COLOURS: Record<number, SyntaxRole | null> = {
    0: null,
    1: '--syntax-invalid',
    2: '--syntax-string',
    3: '--syntax-attribute',
    4: '--syntax-tag',
    5: '--syntax-keyword',
    6: '--syntax-meta',
    7: null,
};

// Every escape sequence: a CSI (ESC [ … final byte), an OSC (ESC ] … BEL or ESC \), or a
// two-character escape.
const ESCAPE = new RegExp(
    [
        '\\u001b\\[[0-?]*[ -/]*[@-~]',
        '\\u001b\\][^\\u0007\\u001b]*(?:\\u0007|\\u001b\\\\)',
        '\\u001b[@-Z\\\\-_]',
    ].join('|'),
    'g',
);

/**
 * Reads the SGR codes of a line into segments: 31/91 `--syntax-invalid`, 32/92 `--syntax-string`,
 * 33/93 `--syntax-attribute`, 34/94 `--syntax-tag`, 35/95 `--syntax-keyword`, 36/96
 * `--syntax-meta`, 90 `--syntax-comment`, and 30, 37, 97 and 39 the code ink; 1 bold, 4 underline;
 * 0 resets all, 22 bold, 24 underline. Every background (40-47, 100-107, 49), inverse (7) and
 * 256-colour or true-colour code (38;5, 38;2, 48;…) is dropped, because no ground under them is
 * measured; any other escape sequence is removed from the text. Empty segments are not returned,
 * and a segment carries only the keys that are set.
 */
export function parseAnsi(text: string): AnsiSegment[] {
    const segments: AnsiSegment[] = [];
    let role: SyntaxRole | null = null;
    let bold = false;
    let underline = false;
    let last = 0;
    const push = (part: string) => {
        if (part === '') return;
        const segment: AnsiSegment = { text: part };
        if (role) segment.role = role;
        if (bold) segment.bold = true;
        if (underline) segment.underline = true;
        const previous = segments[segments.length - 1];
        if (
            previous &&
            previous.role === segment.role &&
            previous.bold === segment.bold &&
            previous.underline === segment.underline
        ) {
            previous.text += part;
        } else segments.push(segment);
    };
    for (const match of text.matchAll(ESCAPE)) {
        push(text.slice(last, match.index));
        last = match.index + match[0].length;
        const sequence = match[0];
        if (!sequence.startsWith('\u001b[') || !sequence.endsWith('m')) continue;
        const codes = sequence
            .slice(2, -1)
            .split(';')
            .map((code) => (code === '' ? 0 : Number(code)));
        for (let i = 0; i < codes.length; i++) {
            const code = codes[i]!;
            if (code === 0) {
                role = null;
                bold = false;
                underline = false;
            } else if (code === 1) bold = true;
            else if (code === 4) underline = true;
            else if (code === 22) bold = false;
            else if (code === 24) underline = false;
            else if (code === 39) role = null;
            else if (code === 90) role = '--syntax-comment';
            else if ((code >= 30 && code <= 37) || (code >= 91 && code <= 97)) {
                role = COLOURS[code % 10] ?? null;
            } else if (code === 38 || code === 48) {
                // An extended colour: skip its arguments, keep the colour as it was.
                i += codes[i + 1] === 5 ? 2 : codes[i + 1] === 2 ? 4 : 1;
            }
        }
    }
    push(text.slice(last));
    return segments;
}

/** The text with every escape sequence removed: what a reader copies or downloads. */
export function stripAnsi(text: string): string {
    return text.replace(ESCAPE, '');
}
