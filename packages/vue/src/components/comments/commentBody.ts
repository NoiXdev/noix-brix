/** Elements that are content without carrying any text of their own. */
const EMBEDDED_TAGS = new Set([
    'img',
    'video',
    'audio',
    'iframe',
    'picture',
    'svg',
    'canvas',
    'object',
    'embed',
]);

/** Elements whose children are not markup and are not shown to a reader. */
const RAW_TEXT_TAGS = new Set(['script', 'style']);

/** The start of a tag: `<name`, `</name`. A hyphen is part of the name, so `<img-x>` is not an img. */
const TAG_NAME = /^<\/?([a-zA-Z][a-zA-Z0-9-]*)/;

/**
 * Named references that render as a space. Case-sensitive on purpose: HTML's named references
 * are, and `&NBSP;` is not one of them — a reader sees those six letters.
 */
const NAMED_SPACE: Readonly<Record<string, string>> = {
    Tab: '\t',
    NewLine: '\n',
    nbsp: '\u00a0',
    NonBreakingSpace: '\u00a0',
    ensp: '\u2002',
    emsp: '\u2003',
    numsp: '\u2007',
    puncsp: '\u2008',
    thinsp: '\u2009',
    hairsp: '\u200a',
    ZeroWidthSpace: '\u200b',
};

/**
 * Everything that occupies no visible width.
 *
 * `\s` already covers ASCII whitespace, every space separator, the line and paragraph
 * separators and the byte-order mark. What it leaves are the zero-width characters, which are
 * the format category: `trim()` does not strip one, so a body of a single zero-width space
 * would otherwise read as content.
 */
const BLANK_CHARS = /[\s\p{Cf}]/gu;

/** What a scan of the markup found: the text in the element flow, and whether anything is embedded. */
interface Scan {
    text: string;
    embedded: boolean;
}

/**
 * Walk the markup once, collecting the text a reader would see and noting any embedded element.
 *
 * It is a scan rather than a pair of regexes because the regexes were wrong in three ways that
 * a test with no `>` in an attribute could not see: `<[^>]*>` ends a tag at the first `>`, so
 * `<p title="a > b">` left `b">` behind as text; a search for `<img` in the raw string fired on
 * `<a title="<img>">` and on a comment holding the same four characters; and nothing dropped a
 * comment's or a script's contents. It is not a parser — it builds no tree, and needs none.
 */
function scan(html: string): Scan {
    let text = '';
    let embedded = false;
    let at = 0;

    while (at < html.length) {
        const open = html.indexOf('<', at);

        if (open === -1) {
            text += html.slice(at);
            break;
        }

        text += html.slice(at, open);

        if (html.startsWith('<!--', open)) {
            const end = html.indexOf('-->', open + 4);

            at = end === -1 ? html.length : end + 3;
            continue;
        }

        if (html.startsWith('<!', open) || html.startsWith('<?', open)) {
            const end = html.indexOf('>', open + 2);

            at = end === -1 ? html.length : end + 1;
            continue;
        }

        const name = TAG_NAME.exec(html.slice(open));

        if (name === null) {
            // A `<` that starts no tag is text, which is how `3 < 5` reads.
            text += '<';
            at = open + 1;
            continue;
        }

        const tag = name[1]!.toLowerCase();

        if (EMBEDDED_TAGS.has(tag)) {
            embedded = true;
        }

        // Find this tag's end, stepping over any `>` inside a quoted attribute value.
        let cursor = open + name[0].length;
        let quote = '';

        while (cursor < html.length) {
            const char = html[cursor]!;

            if (quote !== '') {
                if (char === quote) {
                    quote = '';
                }
            } else if (char === '"' || char === "'") {
                quote = char;
            } else if (char === '>') {
                break;
            }
            cursor += 1;
        }

        at = cursor + 1;

        // A raw-text element's children are not markup: skip to its closing tag.
        if (RAW_TEXT_TAGS.has(tag) && !name[0].startsWith('</')) {
            const close = html.toLowerCase().indexOf(`</${tag}`, at);

            at = close === -1 ? html.length : close;
        }
    }

    return { text, embedded };
}

function codePoint(value: number): string | undefined {
    return Number.isInteger(value) && value >= 0 && value <= 0x10ffff
        ? String.fromCodePoint(value)
        : undefined;
}

/** Numeric and named references, enough of them to tell a space from a word. */
function decodeSpaces(text: string): string {
    return text
        .replace(
            /&#[xX]([0-9a-fA-F]+);?/g,
            (whole, hex: string) => codePoint(parseInt(hex, 16)) ?? whole,
        )
        .replace(/&#(\d+);?/g, (whole, digits: string) => codePoint(Number(digits)) ?? whole)
        .replace(/&([a-zA-Z]+);?/g, (whole, name: string) => NAMED_SPACE[name] ?? whole);
}

/**
 * Whether a comment body holds nothing a reader would see.
 *
 * **Why this is not `trim()`.** An empty document is often still markup, `<p></p>` or `<p><br></p>`
 * (a stored body, or another editor's; `RichEditor` reports `''` while it is empty), and that
 * string is truthy — so a composer guarding with `body.trim()` posts an empty comment the moment
 * somebody presses the button, which is what one of the two implementations this family replaces
 * does today. The check has to read the markup.
 *
 * **Why it is not "has no text" either.** A comment whose whole content is one image carries no
 * text and is not blank. So the rule is: no text in the element flow, AND no embedded element.
 * Text that is not in the flow does not count — a `title` on a link, a comment, the body of a
 * `<script>` — and neither does anything of zero visible width.
 *
 * It is a scan rather than a DOM parse on purpose: this runs on every keystroke's worth of model
 * value, it must give the same answer on a server as in a browser, and the input is HTML the
 * consumer has already sanitised.
 */
export function isBlankBody(html: string | null | undefined): boolean {
    if (html === null || html === undefined) {
        return true;
    }

    const { text, embedded } = scan(html);

    if (embedded) {
        return false;
    }

    return decodeSpaces(text).replace(BLANK_CHARS, '') === '';
}
