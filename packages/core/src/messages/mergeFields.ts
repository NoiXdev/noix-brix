import { formatLabel } from '../labels/format';

/**
 * Merge fields: placeholders in a template that a server fills in later, written as plain
 * `{{token}}` text. Framework-free, for the rich editor's `mergeFields` preset, for `Prose`'s
 * `mergeFields` and for a caller's own server-side preview.
 *
 * The reading is one pattern: two opening braces, optional spaces, a name that starts with a letter
 * or `_` and holds letters, digits, `_` and `.`, optional spaces, two closing braces. Spaces inside
 * the braces are read, never written: `formatMergeField` writes `{{token}}`.
 */

/** One field a template can hold: written as `{{token}}`, shown as `label`. */
export interface MergeField {
    /** The name written between the braces. */
    token: string;
    /** What the chip shows instead of the token. */
    label: string;
    /** The heading the toolbar menu draws it under; fields without one come first. */
    group?: string;
}

/** The words a chip is read by: `name` "{label}, field", `unknown` "{token}, unknown field". */
export interface MergeFieldWords {
    /** The hidden name of a known field. Carries `{label}`. */
    name: string;
    /** The hidden name of a token the list does not hold. Carries `{token}`. */
    unknown: string;
}

const TOKEN = /^[A-Za-z_][A-Za-z0-9_.]*$/;

/** A token's shape: a letter or `_`, then letters, digits, `_` and `.`. */
export function isMergeFieldToken(token: string): boolean {
    return typeof token === 'string' && TOKEN.test(token);
}

/**
 * `{{ name }}` with optional spaces inside the braces, the name in the first group. It carries no
 * flags, because a shared global pattern keeps `lastIndex` between callers: copy it with `g`.
 */
export const MERGE_FIELD_PATTERN = /\{\{\s*([A-Za-z_][A-Za-z0-9_.]*)\s*\}\}/;

/**
 * Splits text into its plain runs and its tokens, in order: a token is `{ token }`, a run a
 * string. No run is empty; text without a token is one string, and empty text is no part at all.
 */
export function splitMergeFields(text: string): (string | { token: string })[] {
    const parts: (string | { token: string })[] = [];
    const pattern = new RegExp(MERGE_FIELD_PATTERN.source, 'g');
    let from = 0;
    for (const match of text.matchAll(pattern)) {
        const at = match.index ?? 0;
        if (at > from) parts.push(text.slice(from, at));
        parts.push({ token: match[1] ?? '' });
        from = at + match[0].length;
    }
    if (from < text.length) parts.push(text.slice(from));
    return parts;
}

/** A token as the value holds it: `'{{' + token + '}}'`, with no spaces. */
export function formatMergeField(token: string): string {
    return `{{${token}}}`;
}

/** The elements whose text is never read for tokens: code, and what is not text at all. */
const SKIPPED = 'code, pre, script, style, textarea, [data-type="merge-field"]';

/**
 * Replaces every `{{token}}` in the text nodes under `root` with `make(token)`, outside `code`,
 * `pre`, `script`, `style`, `textarea` and an element already `[data-type="merge-field"]`.
 * Returns how many it replaced. Browser only.
 */
export function wrapMergeFields(root: ParentNode, make: (token: string) => Element): number {
    const owner = root.ownerDocument ?? (root as Document);
    const walker = owner.createTreeWalker(root as Node, 4 /* NodeFilter.SHOW_TEXT */);
    const texts: Text[] = [];
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        const text = node as Text;
        if (!text.data.includes('{{')) continue;
        if (text.parentElement?.closest(SKIPPED)) continue;
        texts.push(text);
    }
    let made = 0;
    for (const text of texts) {
        const parts = splitMergeFields(text.data);
        if (!parts.some((part) => typeof part !== 'string')) continue;
        const nodes = parts.map((part) => {
            if (typeof part === 'string') return owner.createTextNode(part);
            made += 1;
            return make(part.token);
        });
        text.replaceWith(...nodes);
    }
    return made;
}

const SVG = 'http://www.w3.org/2000/svg';

/** The braces glyph's path, and the alert glyph's circle and path, as the approved page draws them. */
const BRACES =
    'M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5c0 1.1.9 2 2 2h1M16 21h1a2 2 0 0 0 2-2v-5c0-1.1.9-2 2-2a2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1';
const ALERT = 'M12 8v4M12 16h.01';

/** A 24-unit stroked glyph, hidden from assistive technology. */
function glyph(document: Document, unknown: boolean): SVGSVGElement {
    const svg = document.createElementNS(SVG, 'svg');
    const attributes: readonly (readonly [string, string])[] = [
        ['aria-hidden', 'true'],
        ['focusable', 'false'],
        ['viewBox', '0 0 24 24'],
        ['fill', 'none'],
        ['stroke', 'currentColor'],
        ['stroke-width', '2'],
        ['stroke-linecap', 'round'],
        ['stroke-linejoin', 'round'],
    ];
    for (const [name, value] of attributes) svg.setAttribute(name, value);
    if (unknown) {
        const circle = document.createElementNS(SVG, 'circle');
        circle.setAttribute('cx', '12');
        circle.setAttribute('cy', '12');
        circle.setAttribute('r', '10');
        svg.append(circle);
    }
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', unknown ? ALERT : BRACES);
    svg.append(path);
    return svg;
}

/**
 * A chip as the content rule draws it: `fields` a list draws the field's label (or marks the
 * token unknown); `true` draws the token itself, braces kept.
 *
 * The chip carries data attributes only, no class: `data-type="merge-field"` and `data-token`,
 * `data-unknown` for a token the list does not hold and `data-raw` for `true`. A known or unknown
 * chip holds the glyph, the visible text hidden from assistive technology, and after it the whole
 * name from `words` in an element marked `data-merge-field-name`, which the content rule hides
 * visually: so the chip is read in the order the label gives.
 */
export function createMergeFieldElement(
    document: Document,
    token: string,
    fields: readonly MergeField[] | true,
    words: MergeFieldWords,
): HTMLSpanElement {
    const chip = document.createElement('span');
    chip.setAttribute('data-type', 'merge-field');
    chip.setAttribute('data-token', token);
    if (fields === true) {
        chip.setAttribute('data-raw', '');
        chip.textContent = formatMergeField(token);
        return chip;
    }
    const field = fields.find((entry) => entry.token === token);
    if (field === undefined) chip.setAttribute('data-unknown', '');
    const shown = document.createElement('span');
    shown.setAttribute('aria-hidden', 'true');
    shown.textContent = field === undefined ? token : field.label;
    const name = document.createElement('span');
    name.setAttribute('data-merge-field-name', '');
    name.textContent =
        field === undefined
            ? formatLabel(words.unknown, { token })
            : formatLabel(words.name, { label: field.label });
    chip.append(glyph(document, field === undefined), shown, name);
    return chip;
}
