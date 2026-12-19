/**
 * The message reader's body, as far as it is not a framework's: the pass over a received mail
 * before it is written into the sandboxed frame, the frame's document (its policy, its referrer
 * rule and its base style), whether the mail follows the dark mode or sits on a light paper, how
 * the theme's roles are read for the base style, and the guard that stops a mail that grows its
 * own frame. Both component packages draw the body from these, so the code that keeps a stranger's
 * HTML from acting exists once.
 *
 * NONE OF THIS CLEANS THE MAIL. The pass removes what would break the frame's own promises (a
 * `<meta>` refresh or referrer rule, a `<base>`, a `<link>` that could reach the network, a
 * template that could carry a shadow root, a nested document, and every remote picture address the
 * reader has not allowed), and scripts and event attributes, which the frame refuses anyway, so
 * that the loaded document can be checked for them. `javascript:` addresses are left for the page
 * to drop: the frame follows no link. Cleaning the HTML with an allow list stays the caller's.
 */

/** Whether a message body follows the page's mode, sits on a light paper, or is decided per mail. */
export type MessageScheme = 'auto' | 'follow' | 'paper';

/** What {@link prepareMessageMail} found and made of a mail. */
export interface PreparedMail {
    /** `html` when the HTML part had content, else `text`. */
    kind: 'html' | 'text';
    /** The parsed and treated HTML document; `null` for a plain-text mail. */
    document: Document | null;
    /** The plain text, for a `text` mail; `''` for an HTML one. */
    text: string;
    /** How many remote picture addresses the pass took out, while blocked and while shown. */
    blocked: number;
    /** Whether the mail sets colours of its own (an attribute, a style attribute or a `<style>`). */
    coloured: boolean;
    /** Whether the mail declares that it handles a dark scheme (`color-scheme` naming `dark`). */
    declaresDark: boolean;
}

/** What {@link prepareMessageMail} takes besides the mail. */
export interface MessageMailOptions {
    /** Whether remote pictures may load. Off: every remote picture address is taken out. */
    remoteContent?: boolean;
    /** Each `cid:` reference's `blob:` or `data:` address, by the reference without its scheme. */
    inlineImages?: Readonly<Record<string, string>>;
    /** The words a blocked picture with no alt text is named by. */
    blockedImageLabel: string;
    /**
     * The address the frame's document resolves against: the page's (`document.baseURI`). While
     * remote content is shown, a picture whose address names this origin is dropped as if blocked.
     * Without it no address is known to be the page's, so pass it wherever a document is at hand.
     * The rule judges the address as written and is no boundary: a redirect, a same-site host of
     * another name and an alias of the page's host still reach it (`docs/residuals.md`).
     */
    pageUrl?: string;
}

/** Whether an address loads nothing from a server: a `data:` or a `blob:` address. */
function isLocalAddress(value: string): boolean {
    return /^\s*(data|blob):/i.test(value);
}

/** Whether an address is a `cid:` reference to a part of the message. */
function isCidAddress(value: string): boolean {
    return /^\s*cid:/i.test(value);
}

/** The elements that would open a document of their own inside the frame. */
const NESTED_CONTENT = 'iframe, frame, frameset, object, embed, applet, portal';

/** A colour or a background declared in CSS text. */
const COLOUR_DECLARATION = /(?:^|[\s;{])(?:color|background(?:-color|-image)?)\s*:/i;
/** `color-scheme` naming `dark` in CSS text. */
const DARK_DECLARATION = /color-scheme\s*:[^;}]*\bdark\b/i;
/** The attributes an old mail sets its colours with. */
const COLOUR_ATTRIBUTES = ['bgcolor', 'color', 'text', 'link', 'vlink', 'alink'];
/** The XLink namespace, which an SVG `image` may name its address in. */
const XLINK = 'http://www.w3.org/1999/xlink';
/** The SVG namespace. */
const SVG = 'http://www.w3.org/2000/svg';
/** The SVG animations, which can set an attribute after the pass has judged it. */
const SVG_ANIMATIONS = new Set([
    'set',
    'animate',
    'animateMotion',
    'animateTransform',
    'animateColor',
    'discard',
]);
/** The SVG elements that fetch a picture from their reference. */
const SVG_PICTURES = new Set(['image', 'feImage']);
/** The SVG elements kept only while their reference names a part of the mail. */
const SVG_FRAGMENT_ONLY = new Set(['use', 'mpath']);

/** The glyph a blocked picture's box draws: an image with a stroke through it. */
const BLOCKED_GLYPH =
    '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M3 3l18 18"/><path d="M21 15V5H9M3 7v12h14"/><path d="m3 16 5-5 3 3"/></svg>';

/** A length the mail declared for a picture, as CSS, or `null` when it declared none. */
function declaredLength(element: Element, side: 'width' | 'height'): string | null {
    const attribute = element.getAttribute(side)?.trim();
    if (attribute && /^\d+(\.\d+)?(px)?$/.test(attribute)) {
        return `${parseFloat(attribute)}px`;
    }
    if (attribute && /^\d+(\.\d+)?%$/.test(attribute)) return attribute;
    const style = element.getAttribute('style') ?? '';
    const match = new RegExp(`(?:^|;)\\s*${side}\\s*:\\s*([0-9.]+(?:px|%))`, 'i').exec(style);
    return match?.[1] ?? null;
}

/** Puts the blocked box in place of a picture element. */
function replaceWithBlockedBox(image: Element, label: string): void {
    const doc = image.ownerDocument;
    const box = doc.createElement('span');
    const alt = image.getAttribute('alt')?.trim() ?? '';
    box.setAttribute('data-brix-blocked', '');
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', alt === '' ? label : alt);
    const width = declaredLength(image, 'width');
    const height = declaredLength(image, 'height');
    box.setAttribute(
        'style',
        `width:${width ?? (height === null ? '24px' : 'auto')};height:${height ?? (width === null ? '24px' : 'auto')}`,
    );
    box.innerHTML = BLOCKED_GLYPH;
    if (alt !== '') {
        const words = doc.createElement('span');
        words.textContent = alt;
        box.appendChild(words);
    }
    image.replaceWith(box);
}

/**
 * What the pass makes of one picture address: `keep` it as the given text, or `drop` it, counted
 * (`remote`) or not (an unmapped `cid:` reference, which names a part the message does not hold).
 */
type Verdict = { keep: string } | { drop: 'remote' | 'cid' };

/** What one pass judges every address by. */
interface Judge {
    blocking: boolean;
    inlineImages: Readonly<Record<string, string>> | undefined;
    /** The origin the frame's document resolves addresses against, or `null` when unknown. */
    origin: string | null;
}

/** Maps a `cid:` address through `inlineImages`, or `null` when the map has no part for it. */
function mapCid(
    value: string,
    inlineImages: Readonly<Record<string, string>> | undefined,
): string | null {
    const reference = value.trim().replace(/^cid:/i, '').replace(/^<|>$/g, '');
    const mapped = inlineImages?.[reference];
    return mapped !== undefined && isLocalAddress(mapped) ? mapped : null;
}

/**
 * An origin as the pass compares it: the scheme, the host without a trailing dot (which names the
 * same host) and a port other than the scheme's own.
 */
function originKey(url: URL): string {
    const host = url.hostname.replace(/\.+$/, '');
    return `${url.protocol}//${host}${url.port === '' ? '' : `:${url.port}`}`;
}

/** Whether an address names a part of the document it sits in, `#…`, and nothing else. */
function isFragment(value: string): boolean {
    return value.trim().startsWith('#');
}

/**
 * A shown remote address as it may load: an absolute `https:` address, or a protocol-relative one
 * resolved to `https:`, whose origin as written is not the page's (a trailing dot on the host is
 * read as the same host). `null` for anything else: a relative or a same-origin address would reach
 * the page's own server with its cookies, and `http:` or another scheme is not allowed by the
 * policy at all. What the address leads to after a redirect, or to which hosts a cookie is sent,
 * cannot be judged here.
 */
function shownAddress(value: string, origin: string | null): string | null {
    const trimmed = value.trim();
    const absolute = trimmed.startsWith('//') ? `https:${trimmed}` : trimmed;
    if (!/^https:/i.test(absolute)) return null;
    let url: URL;
    try {
        url = new URL(absolute);
    } catch {
        return null;
    }
    if (origin !== null && originKey(url) === origin) return null;
    return url.href;
}

/** Judges one picture address. */
function judge(value: string, rules: Judge): Verdict {
    if (isLocalAddress(value)) return { keep: value };
    if (isCidAddress(value)) {
        const mapped = mapCid(value, rules.inlineImages);
        return mapped === null ? { drop: 'cid' } : { keep: mapped };
    }
    if (rules.blocking) return { drop: 'remote' };
    const shown = shownAddress(value, rules.origin);
    return shown === null ? { drop: 'remote' } : { keep: shown };
}

/**
 * The entries of a `srcset`, read as HTML reads them: an address runs to the next whitespace
 * (so a `data:` address and an address with commas in it stay whole), a comma at its end ends the
 * entry, and otherwise its descriptors run to the next comma.
 */
function srcsetEntries(value: string): Array<{ address: string; descriptor: string }> {
    const entries: Array<{ address: string; descriptor: string }> = [];
    let index = 0;
    while (index < value.length) {
        while (index < value.length && /[\s,]/.test(value[index]!)) index += 1;
        if (index >= value.length) break;
        const start = index;
        while (index < value.length && !/\s/.test(value[index]!)) index += 1;
        let address = value.slice(start, index);
        let descriptor = '';
        if (/,$/.test(address)) address = address.replace(/,+$/, '');
        else {
            const from = index;
            while (index < value.length && value[index] !== ',') index += 1;
            descriptor = value.slice(from, index).trim();
        }
        if (address !== '') entries.push({ address, descriptor });
    }
    return entries;
}

/** Judges every address of a `srcset`, keeping what may load; returns how many remote it dropped. */
function treatSrcset(element: Element, rules: Judge): number {
    const value = element.getAttribute('srcset');
    if (value === null) return 0;
    let dropped = 0;
    const kept: string[] = [];
    for (const { address, descriptor } of srcsetEntries(value)) {
        const verdict = judge(address, rules);
        if ('keep' in verdict)
            kept.push(descriptor === '' ? verdict.keep : `${verdict.keep} ${descriptor}`);
        else if (verdict.drop === 'remote') dropped += 1;
    }
    if (kept.length === 0) element.removeAttribute('srcset');
    else element.setAttribute('srcset', kept.join(', '));
    return dropped > 0 ? 1 : 0;
}

/** Turns CSS escapes into the characters they stand for, so that `u\72l(` reads as `url(`. */
function unescapeCss(css: string): string {
    return css
        .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, hex: string) => {
            const code = parseInt(hex, 16);
            return code === 0 || code > 0x10ffff ? '�' : String.fromCodePoint(code);
        })
        .replace(/\\([^\n0-9a-f])/gi, '$1');
}

/**
 * `url(…)`, with the address quoted or not. Like CSS itself, it also ends at the end of the text,
 * where an unclosed `url(` and an unclosed string inside it are closed.
 */
const CSS_URL = /url\(\s*(?:"([^"]*)"?|'([^']*)'?|([^)]*?))\s*(?:\)|$)/gi;
/**
 * An `@import` rule, of a string or a `url()`, with or without a space after the keyword. It ends
 * at its `;`, or before a brace or a line break, so a last one with no `;` takes nothing after it.
 */
const CSS_IMPORT = /@import\b[^;{}\n]*(?:;|(?=[{}\n])|$)/gi;
/** What may fetch in CSS: what the treatment removes, so none of it may be left afterwards. */
const CSS_FETCHES = /url\(|image-set\(|@import|(?<![\w-])src\(/gi;

/** How many times CSS text names something that may fetch. */
function fetchesIn(css: string): number {
    return (css.match(CSS_FETCHES) ?? []).length;
}

/**
 * Keeps the `url(…)`s a treatment writes or leaves out of the scan for survivors, behind a NUL,
 * which no parsed mail can hold (the HTML parser turns every NUL into U+FFFD), and puts them back.
 */
function urlKeeper() {
    const kept: string[] = [];
    return {
        keep(text: string): string {
            kept.push(text);
            return `\u0000${kept.length - 1}\u0000`;
        },
        restore(text: string): string {
            return kept.reduce(
                (result, url, index) => result.replace(`\u0000${index}\u0000`, () => url),
                text,
            );
        },
    };
}

/**
 * Treats a stretch of CSS: every `@import` is removed and counted (the policy refuses it either
 * way), every `image-set(…)` is replaced by `none` and counted, a `url(#…)`, which names a part of
 * the mail (a gradient, a filter, a mask), stays in a property of {@link REFERENCE_PROPERTIES} and
 * becomes `none` and is counted in any other, and each other `url(…)` keeps what may load or
 * becomes `none`. CSS that spells an address with escapes is not read past: when the text with its
 * escapes undone names more of these than the text as written, the whole stretch is dropped, and
 * the difference counted. It fails closed: when anything that may fetch is left that the
 * treatment did not keep itself, the CSS is `null`, to be dropped whole, and each such thing is
 * counted. Returns the text and the count.
 */
function treatCss(css: string, rules: Judge): { css: string | null; count: number } {
    const plain = unescapeCss(css);
    if (plain !== css) {
        const hidden = fetchesIn(plain) - fetchesIn(css);
        if (hidden > 0) return { css: '', count: hidden };
    }
    let count = 0;
    const urls = urlKeeper();
    let result = css.replace(CSS_IMPORT, () => {
        count += 1;
        return '';
    });
    result = replaceImageSets(result, () => {
        count += 1;
        return 'none';
    });
    result = result.replace(
        CSS_URL,
        (whole, double?: string, single?: string, bare?: string, ...rest: unknown[]) => {
            const address = (double ?? single ?? bare ?? '').trim();
            if (isFragment(address)) {
                const [offset, text] = rest as [number, string];
                if (REFERENCE_PROPERTIES.has(propertyAt(text, offset) ?? ''))
                    return urls.keep(whole);
                count += 1;
                return 'none';
            }
            const verdict = judge(address, rules);
            if ('keep' in verdict) {
                return urls.keep(verdict.keep === address ? whole : `url("${verdict.keep}")`);
            }
            if (verdict.drop === 'remote') count += 1;
            return 'none';
        },
    );
    const survivors = fetchesIn(result);
    if (survivors > 0) return { css: null, count: count + survivors };
    return { css: urls.restore(result), count };
}

/**
 * The properties, and the SVG attributes of the same names, that read a bare `url(#…)` as a part
 * of the document: a paint server, a filter, a mask, a clip path or a marker. Anywhere else (a
 * background, a border image, a list marker, a cursor, `content`) Chromium resolves the fragment
 * against the frame's base address and requests the reader's own page.
 */
const REFERENCE_PROPERTIES = new Set([
    'fill',
    'stroke',
    'filter',
    'mask',
    'clip-path',
    'marker',
    'marker-start',
    'marker-mid',
    'marker-end',
]);

/** CSS comments, an unclosed last one included. */
const CSS_COMMENT = /\/\*[\s\S]*?(?:\*\/|$)/g;

/**
 * The property whose value holds the text at `offset`, lower-cased, or `null` when none can be
 * read: the declaration runs from the last `;`, `{` or `}` before it, comments taken out first,
 * so a comment cannot name another property.
 */
function propertyAt(css: string, offset: number): string | null {
    const before = css.slice(0, offset).replace(CSS_COMMENT, ' ');
    const start =
        Math.max(before.lastIndexOf(';'), before.lastIndexOf('{'), before.lastIndexOf('}')) + 1;
    const declared = /^\s*(-?[a-z][\w-]*)\s*:/i.exec(before.slice(start));
    return declared === null ? null : declared[1]!.toLowerCase();
}

/**
 * Treats the value of an SVG attribute that may name a reference: a `url(#…)` stays where
 * `fragments` says the attribute reads it as a reference ({@link REFERENCE_PROPERTIES}) and every
 * other `url(…)` becomes `none`, which nothing loads either way. `count` is how many `url(#…)` it
 * took out. `value` is `null` when something that may fetch is left, or is spelled with escapes:
 * the attribute is dropped.
 */
function treatReferences(
    value: string,
    fragments: boolean,
): { value: string | null; count: number } {
    const plain = unescapeCss(value);
    if (plain !== value && fetchesIn(plain) > fetchesIn(value)) return { value: null, count: 0 };
    const urls = urlKeeper();
    let count = 0;
    let result = value.replace(
        CSS_URL,
        (whole, double?: string, single?: string, bare?: string) => {
            if (!isFragment(double ?? single ?? bare ?? '')) return 'none';
            if (fragments) return urls.keep(whole);
            count += 1;
            return 'none';
        },
    );
    result = replaceImageSets(result, () => 'none');
    if (fetchesIn(result) > 0) return { value: null, count };
    return { value: urls.restore(result), count };
}

/** The attributes of an animation that hold the values it sets. */
const SVG_ANIMATION_VALUES = new Set(['from', 'to', 'by', 'values']);

/**
 * Whether an attribute of an SVG element reads a `url(#…)` as a reference: one named in
 * {@link REFERENCE_PROPERTIES}, or a value of an animation that sets one.
 */
function readsFragments(element: Element, attribute: Attr): boolean {
    const name = attribute.localName.toLowerCase();
    if (REFERENCE_PROPERTIES.has(name)) return true;
    if (!SVG_ANIMATIONS.has(element.localName) || !SVG_ANIMATION_VALUES.has(name)) return false;
    const target = element.getAttribute('attributeName')?.trim().toLowerCase() ?? '';
    return REFERENCE_PROPERTIES.has(target);
}

/**
 * Treats the SVG of a mail, whose references could fetch what the pass judges nowhere else:
 *
 * - an animation that sets `href` or `xlink:href` (by any prefix), or holds a `url(…)` other than
 *   `url(#…)` in any attribute, is removed: it would re-point a reference after the pass;
 * - a `use` and an `mpath` stay only while every reference names a part of the mail, `#…`;
 * - an `image` and a `feImage` are judged as a picture (a `feImage` may also name a part of the
 *   mail), and a dropped one is removed and counted;
 * - any other element loses a reference that is not `#…`, except a link, which the page catches;
 * - every other attribute keeps a `url(#…)` where it reads one as a reference (a paint, a filter,
 *   a mask, a clip path, a marker, or an animation's value for one of those) and loses every other
 *   `url(…)`; a `url(#…)` it loses is counted.
 *
 * Returns how many remote pictures and page references it dropped.
 */
function treatSvg(doc: Document, rules: Judge): number {
    let blocked = 0;
    for (const element of Array.from(doc.querySelectorAll('*'))) {
        if (element.namespaceURI !== SVG || !element.isConnected) continue;
        const name = element.localName;
        if (SVG_ANIMATIONS.has(name)) {
            const target = element.getAttribute('attributeName')?.trim() ?? '';
            const reaches = Array.from(element.attributes).some(
                (attribute) =>
                    treatReferences(attribute.value, readsFragments(element, attribute)).value !==
                    attribute.value,
            );
            if (/(^|:)href$/i.test(target) || reaches) {
                element.remove();
                continue;
            }
        }
        const href = element.getAttribute('href');
        const xlinkHref = element.getAttributeNS(XLINK, 'href');
        if (SVG_FRAGMENT_ONLY.has(name)) {
            if ([href, xlinkHref].some((value) => value !== null && !isFragment(value))) {
                element.remove();
                continue;
            }
        } else if (SVG_PICTURES.has(name)) {
            const reference = href ?? xlinkHref;
            if (reference !== null && !(name === 'feImage' && isFragment(reference))) {
                const verdict = judge(reference, rules);
                if (!('keep' in verdict)) {
                    // An HTML box inside an `<svg>` would break out of it on the frame's parse.
                    element.remove();
                    if (verdict.drop === 'remote') blocked += 1;
                    continue;
                }
                element.removeAttributeNS(XLINK, 'href');
                element.setAttribute('href', verdict.keep);
            }
        } else if (name !== 'a') {
            if (href !== null && !isFragment(href)) element.removeAttribute('href');
            if (xlinkHref !== null && !isFragment(xlinkHref)) {
                element.removeAttributeNS(XLINK, 'href');
            }
        }
        for (const attribute of Array.from(element.attributes)) {
            if (attribute.localName === 'href' || attribute.name === 'style') continue;
            const treated = treatReferences(attribute.value, readsFragments(element, attribute));
            blocked += treated.count;
            if (treated.value === null) element.removeAttributeNode(attribute);
            else if (treated.value !== attribute.value) attribute.value = treated.value;
        }
    }
    return blocked;
}

/** Replaces each `image-set(…)` (and its `-webkit-` twin), with its nested parentheses. */
function replaceImageSets(css: string, replacement: () => string): string {
    const pattern = /(?:-webkit-)?image-set\(/gi;
    let result = '';
    let from = 0;
    for (let match = pattern.exec(css); match !== null; match = pattern.exec(css)) {
        if (match.index < from) continue;
        let depth = 1;
        let index = match.index + match[0].length;
        while (index < css.length && depth > 0) {
            if (css[index] === '(') depth += 1;
            else if (css[index] === ')') depth -= 1;
            index += 1;
        }
        result += css.slice(from, match.index) + replacement();
        from = index;
        pattern.lastIndex = index;
    }
    return result + css.slice(from);
}

/** Whether a mail declares a dark scheme in a `<meta name="color-scheme">`. */
function metaDeclaresDark(doc: Document): boolean {
    return Array.from(doc.querySelectorAll('meta[name]')).some(
        (meta) =>
            meta.getAttribute('name')?.toLowerCase() === 'color-scheme' &&
            /\bdark\b/i.test(meta.getAttribute('content') ?? ''),
    );
}

/** The origin of the address the frame's document resolves against, or `null`. */
function originOf(pageUrl: string | undefined): string | null {
    if (pageUrl === undefined) return null;
    try {
        const url = new URL(pageUrl);
        return url.origin === 'null' ? null : originKey(url);
    } catch {
        return null;
    }
}

/**
 * Reads a received mail and makes it ready for the frame. With `html` that has content the mail is
 * parsed with `DOMParser` (which runs and fetches nothing) and treated:
 *
 * - every `<meta>`, `<base>` and `<link>` is removed, and every `<template>` with its content (a
 *   template can carry a declarative shadow root, which the parse here never attaches and the
 *   frame's would, out of reach of every other step);
 * - every `<script>` and every `on…` attribute is removed, which the frame would refuse to run
 *   anyway, so that the document the frame loads can be checked for them afterwards;
 * - every `<iframe>`, `<frame>`, `<frameset>`, `<object>`, `<embed>`, `<applet>` and `<portal>` is
 *   removed and counted nowhere: a mail has no use for a document inside it, which the pass could
 *   not treat and the page could not catch links in;
 * - every picture address is judged: `data:` and `blob:` stay, a `cid:` reference takes its
 *   address from `inlineImages` or is dropped, and every other address is remote. While
 *   `remoteContent` is off every remote one is dropped. While it is on, only an absolute `https:`
 *   address whose origin is not `pageUrl`'s may stay (a protocol-relative one is resolved to
 *   `https:` first, and a trailing dot on a host is read as the same host): a relative or a
 *   same-origin address would reach the page's own server with its cookies, so it is dropped as if
 *   blocked. This judges the address as written and is no boundary: a redirect from another host
 *   back to the page's, a same-site host of another name that receives the page's `Domain=`
 *   cookies, and an alias of the page's host are not seen (`docs/residuals.md`);
 * - a dropped `img`, `input[type=image]` becomes the blocked box, an SVG `image` or `feImage` is
 *   removed, and `srcset` (read as HTML reads it), `poster` and `background` lose the address; CSS
 *   keeps a `url(#…)` in a paint or reference property (`fill`, `stroke`, `filter`, `mask`,
 *   `clip-path`, `marker…`) and a `url(…)` that may load, and loses the rest, and loses every
 *   `@import` and `image-set(…)`, which the policy refuses. CSS fails closed: a style attribute or a
 *   `<style>` that still names anything that may fetch afterwards is dropped whole, and counted;
 * - SVG references are judged too: an animation that would re-point one is removed, a `use` or an
 *   `mpath` stays only while it names a part of the mail, and every other attribute keeps a
 *   `url(#…)` where it is a paint or a reference and loses every other `url(…)`.
 *
 * `blocked` counts the remote addresses dropped, and each `url(#…)` taken out because it would
 * request the page itself, in both modes. Nothing else is touched. With no
 * HTML, `text` that has content is a plain-text mail. Neither: `null`.
 */
export function prepareMessageMail(
    mail: { html?: string | null; text?: string | null },
    options: MessageMailOptions,
): PreparedMail | null {
    const html = mail.html ?? '';
    if (html.trim() === '') {
        const text = mail.text ?? '';
        if (text.trim() === '') return null;
        return {
            kind: 'text',
            document: null,
            text,
            blocked: 0,
            coloured: false,
            declaresDark: false,
        };
    }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const declaresDarkMeta = metaDeclaresDark(doc);
    for (const element of Array.from(doc.querySelectorAll(`meta, base, link, template`))) {
        element.remove();
    }
    for (const element of Array.from(doc.querySelectorAll(NESTED_CONTENT))) element.remove();
    for (const element of Array.from(doc.querySelectorAll('script'))) element.remove();
    for (const element of Array.from(doc.querySelectorAll('*'))) {
        for (const attribute of Array.from(element.attributes)) {
            if (/^on/i.test(attribute.name)) element.removeAttribute(attribute.name);
        }
    }

    const rules: Judge = {
        blocking: options.remoteContent !== true,
        inlineImages: options.inlineImages,
        origin: originOf(options.pageUrl),
    };
    const label = options.blockedImageLabel;
    let blocked = 0;

    for (const image of Array.from(doc.querySelectorAll('img, input[type="image" i]'))) {
        blocked += treatSrcset(image, rules);
        const src = image.getAttribute('src');
        if (src === null || src.trim() === '') continue;
        const verdict = judge(src, rules);
        if ('keep' in verdict) {
            if (verdict.keep !== src) image.setAttribute('src', verdict.keep);
            continue;
        }
        replaceWithBlockedBox(image, label);
        if (verdict.drop === 'remote') blocked += 1;
    }
    for (const source of Array.from(doc.querySelectorAll('source'))) {
        blocked += treatSrcset(source, rules);
        const src = source.getAttribute('src');
        if (src === null) continue;
        const verdict = judge(src, rules);
        if ('keep' in verdict) source.setAttribute('src', verdict.keep);
        else {
            source.removeAttribute('src');
            if (verdict.drop === 'remote') blocked += 1;
        }
    }
    for (const name of ['poster', 'background']) {
        for (const element of Array.from(doc.querySelectorAll(`[${name}]`))) {
            const verdict = judge(element.getAttribute(name) ?? '', rules);
            if ('keep' in verdict) element.setAttribute(name, verdict.keep);
            else {
                element.removeAttribute(name);
                if (verdict.drop === 'remote') blocked += 1;
            }
        }
    }
    blocked += treatSvg(doc, rules);
    for (const element of Array.from(doc.querySelectorAll('[style]'))) {
        const css = element.getAttribute('style') ?? '';
        const treated = treatCss(css, rules);
        if (treated.css === null) element.removeAttribute('style');
        else if (treated.css !== css) element.setAttribute('style', treated.css);
        blocked += treated.count;
    }
    for (const style of Array.from(doc.querySelectorAll('style'))) {
        const css = style.textContent ?? '';
        const treated = treatCss(css, rules);
        if (treated.css === null) style.remove();
        else if (treated.css !== css) style.textContent = treated.css;
        blocked += treated.count;
    }

    const styles = [
        ...Array.from(doc.querySelectorAll('[style]')).map((e) => e.getAttribute('style') ?? ''),
        ...Array.from(doc.querySelectorAll('style')).map((e) => e.textContent ?? ''),
    ];
    const coloured =
        COLOUR_ATTRIBUTES.some((name) => doc.querySelector(`[${name}]`) !== null) ||
        styles.some((css) => COLOUR_DECLARATION.test(css));
    const declaresDark = declaresDarkMeta || styles.some((css) => DARK_DECLARATION.test(css));
    return { kind: 'html', document: doc, text: '', blocked, coloured, declaresDark };
}

/**
 * Whether a prepared mail is drawn following the page's mode or on a light paper. `follow` and
 * `paper` force it. `auto`: plain text follows, an HTML mail that sets colours of its own and
 * declares no dark scheme goes on paper, and every other mail follows.
 */
export function resolveMessageScheme(
    mail: PreparedMail,
    scheme: MessageScheme,
): 'follow' | 'paper' {
    if (scheme === 'follow' || scheme === 'paper') return scheme;
    if (mail.kind === 'text') return 'follow';
    return mail.coloured && !mail.declaresDark ? 'paper' : 'follow';
}

/** The roles the frame's base style is written with, each as a resolved colour. */
export const MESSAGE_FRAME_ROLES = Object.freeze([
    '--foreground',
    '--muted-foreground',
    '--primary-on-wash',
    '--ring',
    '--muted',
    '--background',
    '--border',
] as const);

/** One resolved colour for each of {@link MESSAGE_FRAME_ROLES}. */
export type MessageRoles = Record<(typeof MESSAGE_FRAME_ROLES)[number], string>;

/**
 * The policy the frame's document carries, as a `<meta http-equiv="Content-Security-Policy">`:
 * nothing is fetched but inline styles and `data:` and `blob:` pictures and fonts, no frame, worker
 * or plug-in loads, no form is sent and no `<base>` applies; while `remoteContent` is on, `https:`
 * pictures too.
 */
export function messageFramePolicy(remoteContent: boolean): string {
    return [
        "default-src 'none'",
        "style-src 'unsafe-inline'",
        `img-src data: blob:${remoteContent ? ' https:' : ''}`,
        'font-src data:',
        "frame-src 'none'",
        "child-src 'none'",
        "object-src 'none'",
        "form-action 'none'",
        "base-uri 'none'",
    ].join('; ');
}

/** A resolved value made safe inside a CSS declaration: no character that ends one. */
function cssValue(value: string): string {
    return value.replace(/[;{}<>]/g, '').trim();
}

/**
 * The base style written first in the frame's head. Every rule but the root's sizing is wrapped in
 * `:where()`, so anything the mail says wins: the text and link colours, a quote's edge, a link's
 * focus ring, the blocked box, `img { max-width: 100% }` and the body's padding. The roles are
 * written as `--brix-*` properties so a mail's own custom properties cannot collide with them.
 * `paper` gives the root the resolved `--background`: the light paper a coloured mail is drawn on
 * while the page is dark. Otherwise the root is transparent and the frame shows the page's ground.
 */
export function messageBaseStyle(
    roles: MessageRoles,
    colorScheme: 'light' | 'dark',
    paper = false,
): string {
    const value = (role: keyof MessageRoles) => cssValue(roles[role]);
    return [
        `:root{color-scheme:${colorScheme};--brix-foreground:${value('--foreground')};` +
            `--brix-muted-foreground:${value('--muted-foreground')};` +
            `--brix-link:${value('--primary-on-wash')};--brix-ring:${value('--ring')};` +
            `--brix-muted:${value('--muted')};--brix-background:${value('--background')};` +
            `--brix-border:${value('--border')}}`,
        'html{height:auto;overflow-x:auto;overflow-y:hidden;scrollbar-gutter:stable}',
        `:where(html){background:${paper ? 'var(--brix-background)' : 'transparent'}}`,
        ':where(body){margin:0;padding:16px 20px 20px;color:var(--brix-foreground);' +
            'font:14px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif;overflow-wrap:break-word}',
        ':where(a){color:var(--brix-link);text-decoration:underline;text-underline-offset:2px;' +
            'border-radius:2px}',
        ':where(a):focus-visible{outline:2px solid var(--brix-ring);outline-offset:2px}',
        ':where(blockquote){margin:12px 0 0;padding-inline-start:12px;' +
            'border-inline-start:2px solid var(--brix-border);color:var(--brix-muted-foreground)}',
        ':where(img){max-width:100%;height:auto}',
        ':where([data-brix-blocked]){display:inline-grid;place-items:center;gap:2px;' +
            'box-sizing:border-box;max-width:100%;margin:2px 0 10px;padding:8px;' +
            'border:1px dashed var(--brix-muted-foreground);border-radius:4px;' +
            'background:color-mix(in srgb,var(--brix-muted) 40%,var(--brix-background));' +
            'color:var(--brix-muted-foreground);font-size:12px;line-height:1.35;' +
            'text-align:center;vertical-align:top;overflow:hidden}',
        ':where([data-brix-text]){white-space:pre-wrap;font:13.5px/1.6 system-ui,-apple-system,' +
            '"Segoe UI",sans-serif}',
    ].join('\n');
}

/** Escapes text for HTML. */
function escapeHtml(text: string): string {
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

/** The policy, referrer and base-style elements, in the order they open the frame's head. */
function frameHead(
    roles: MessageRoles,
    colorScheme: 'light' | 'dark',
    remoteContent: boolean,
    paper: boolean,
): string {
    return (
        `<meta http-equiv="Content-Security-Policy" content="${messageFramePolicy(remoteContent)}">` +
        '<meta name="referrer" content="no-referrer">' +
        `<style data-brix-base>${messageBaseStyle(roles, colorScheme, paper)}</style>`
    );
}

/**
 * The whole document the frame is given as `srcdoc`: the policy `<meta>`, the referrer `<meta>`
 * and the base style first in its head, then the mail's own head and body as the pass left them. A
 * plain-text mail is escaped and set in one `div[data-brix-text]` that keeps its line breaks.
 */
export function messageFrameDocument(
    mail: PreparedMail,
    options: {
        roles: MessageRoles;
        colorScheme: 'light' | 'dark';
        remoteContent: boolean;
        paper?: boolean;
    },
): string {
    const head = frameHead(
        options.roles,
        options.colorScheme,
        options.remoteContent,
        options.paper === true,
    );
    if (mail.kind === 'text' || mail.document === null) {
        return (
            `<!doctype html><html><head>${head}</head>` +
            `<body><div data-brix-text>${escapeHtml(mail.text)}</div></body></html>`
        );
    }
    const doc = mail.document;
    const html = doc.documentElement;
    const attributes = Array.from(html.attributes)
        .map((attribute) => ` ${attribute.name}="${escapeHtml(attribute.value)}"`)
        .join('');
    return (
        `<!doctype html><html${attributes}><head>${head}${doc.head.innerHTML}</head>` +
        `${doc.body.outerHTML}</html>`
    );
}

/** Whether a rule's selector is exactly a theme's light selector, in either quote. */
function isLightSelector(selector: string, theme: string): boolean {
    const normal = selector.replace(/\s+/g, '').replace(/"/g, "'");
    return normal === `[data-brix-theme='${theme}']`;
}

/** The custom properties a style rule declares, in order. */
function customProperties(style: CSSStyleDeclaration, cssText: string): Record<string, string> {
    const found: Record<string, string> = {};
    for (let index = 0; index < style.length; index += 1) {
        const name = style.item(index);
        if (name.startsWith('--')) found[name] = style.getPropertyValue(name).trim();
    }
    if (Object.keys(found).length > 0) return found;
    // A CSSOM that keeps no custom properties in `style`: read them off the rule's own text.
    const body = cssText.slice(cssText.indexOf('{') + 1, cssText.lastIndexOf('}'));
    for (const match of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) {
        const [, name, value] = match;
        if (name !== undefined && value !== undefined) found[name] = value.trim();
    }
    return found;
}

/** Walks a list of rules and the grouping rules (`@layer`, `@media`, `@supports`) inside it. */
function findLightRule(rules: CSSRuleList, theme: string): Record<string, string> | null {
    let found: Record<string, string> | null = null;
    for (const rule of Array.from(rules)) {
        const style = (rule as CSSStyleRule).style as CSSStyleDeclaration | undefined;
        const selector = (rule as CSSStyleRule).selectorText;
        if (typeof selector === 'string' && style && isLightSelector(selector, theme)) {
            found = { ...(found ?? {}), ...customProperties(style, rule.cssText) };
            continue;
        }
        const inner = (rule as CSSGroupingRule).cssRules as CSSRuleList | undefined;
        if (inner) {
            const nested = findLightRule(inner, theme);
            if (nested) found = { ...(found ?? {}), ...nested };
        }
    }
    return found;
}

/**
 * The custom properties a theme declares for light mode: those of every rule whose selector is
 * exactly `[data-brix-theme='<theme>']`, in every stylesheet the document can read (a cross-origin
 * sheet that refuses its rules is skipped), inside `@layer`, `@media` and `@supports` too. Later
 * rules win. `null` when no such rule is found. This is how the message reader writes a light paper
 * while the page is dark: one document cannot draw an element outside the `.dark` scope.
 */
export function readThemeLightRule(doc: Document, theme: string): Record<string, string> | null {
    let found: Record<string, string> | null = null;
    for (const sheet of Array.from(doc.styleSheets)) {
        let rules: CSSRuleList;
        try {
            rules = sheet.cssRules;
        } catch {
            continue;
        }
        const inSheet = findLightRule(rules, theme);
        if (inSheet) found = { ...(found ?? {}), ...inSheet };
    }
    return found;
}

/** Where a message body sits: whether its page is dark, and the theme it is drawn in. */
export function messageFrameEnvironment(host: Element): { dark: boolean; theme: string | null } {
    return {
        dark: host.closest('.dark') !== null,
        theme: host.closest('[data-brix-theme]')?.getAttribute('data-brix-theme') ?? null,
    };
}

/**
 * The roles the frame's base style needs, each resolved to a colour as `host` sees it. A hidden
 * probe is put inside `host`, given `overrides` (a theme's light rule) as inline custom properties,
 * which beat the dark rule and resolve every `var()` on that one element, and read role by role
 * through `color: var(--role)`; then it is removed. A role that resolves to nothing is `''`.
 */
export function readMessageRoles(
    host: HTMLElement,
    overrides: Readonly<Record<string, string>> | null,
): MessageRoles {
    const doc = host.ownerDocument;
    const view = doc.defaultView;
    const probe = doc.createElement('span');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.position = 'absolute';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    if (overrides) {
        for (const [name, value] of Object.entries(overrides)) probe.style.setProperty(name, value);
    }
    host.appendChild(probe);
    const roles = {} as MessageRoles;
    try {
        for (const role of MESSAGE_FRAME_ROLES) {
            probe.style.color = `var(${role})`;
            roles[role] = view ? view.getComputedStyle(probe).color : '';
        }
    } finally {
        probe.remove();
    }
    return roles;
}

/**
 * The light paper's roles where no light rule of the theme can be read (a stylesheet of another
 * origin, a tree with no `data-brix-theme`): fixed light values, never the page's dark roles, which
 * would put a mail's own dark ink on a dark ground. Measured against the white ground with the
 * tokens package's contrast maths: the ink 17.40, the muted text 7.00, the link and the focus ring
 * 6.39, and the muted text on the blocked box's ground 6.71; the quote's edge reads 1.54, and is
 * decoration beside the quote's muted text.
 */
export const MESSAGE_PAPER_ROLES: Readonly<MessageRoles> = Object.freeze({
    '--foreground': '#1a1a1a',
    '--muted-foreground': '#595959',
    '--primary-on-wash': '#0b57d0',
    '--ring': '#0b57d0',
    '--muted': '#f2f2f2',
    '--background': '#ffffff',
    '--border': '#d0d0d0',
});

/** How a prepared mail is drawn where it sits: on paper or not, its scheme, and its roles. */
export interface MessageFrameLook {
    paper: boolean;
    colorScheme: 'light' | 'dark';
    roles: MessageRoles;
}

/**
 * How a prepared mail is drawn inside `host`: with the resolved `scheme`, a mail on a dark page
 * that goes on paper takes the theme's light roles (read from its light rule) or, where none can be
 * read, {@link MESSAGE_PAPER_ROLES}; every other mail takes the roles `host` sees, in the page's
 * mode when it follows and in light otherwise. Reads the document: call it after mount.
 */
export function messageFrameLook(
    host: HTMLElement,
    mail: PreparedMail,
    scheme: MessageScheme,
): MessageFrameLook {
    const env = messageFrameEnvironment(host);
    const resolved = resolveMessageScheme(mail, scheme);
    const paper = resolved === 'paper' && env.dark;
    const colorScheme = env.dark && resolved === 'follow' ? 'dark' : 'light';
    if (!paper) return { paper, colorScheme, roles: readMessageRoles(host, null) };
    const light = env.theme ? readThemeLightRule(host.ownerDocument, env.theme) : null;
    const roles = light === null ? { ...MESSAGE_PAPER_ROLES } : readMessageRoles(host, light);
    return { paper, colorScheme, roles };
}

/** What the height guard remembers between measurements. */
export interface FrameHeightState {
    /** The last height set. */
    height: number;
    /** How many growths in a row were echoes of the frame's own resize. */
    run: number;
    /** The width the run was counted at; a new width starts the guard again. */
    width: number;
    /** Whether the guard has stopped following the content. */
    stopped: boolean;
}

/** How many growths in a row, each the echo of the frame's own resize, stop the frame following. */
export const MESSAGE_FRAME_LOOP_LIMIT = 3;

/**
 * The tallest the frame grows, in px. At the ceiling it stops following its content and scrolls
 * on its own, as a stopped guard does. It is the backstop that needs no timing: a mail whose every
 * echo arrives too late to count as one (a delayed transition, a slow stepped animation) still
 * stops here.
 */
export const MESSAGE_FRAME_MAX_HEIGHT = 20000;

/**
 * The frame's next height after a measurement of its content, with the loop guard. A mail sized to
 * its window (`min-height: 100vh`, `110vh`, `calc(100vh + 10%)`, a `height: 100%` chain with
 * padding) grows the frame, which grows the window, without end, by the same step or by a larger
 * one each time. So the guard counts growths of any size that are `own`, measured as the echo of
 * the frame's own resize, and on the third in a row it stops: the height stays where it was and the
 * frame scrolls on its own. A growth that is not an echo (a picture that loaded) and anything but a
 * growth start the count again, and so does a new `width`, which also lets a stopped frame follow
 * its content again. Past {@link MESSAGE_FRAME_MAX_HEIGHT} it stops at the ceiling, whatever the
 * timing. A new document starts from a fresh state.
 */
export function nextFrameHeight(
    state: FrameHeightState,
    measured: number,
    measurement: { width: number; own: boolean },
): { height: number; stopped: boolean; state: FrameHeightState } {
    const current =
        measurement.width === state.width
            ? state
            : { height: state.height, run: 0, width: measurement.width, stopped: false };
    if (current.stopped) return { height: current.height, stopped: true, state: current };
    const height = Math.max(0, Math.ceil(measured));
    if (height > MESSAGE_FRAME_MAX_HEIGHT) {
        const top = MESSAGE_FRAME_MAX_HEIGHT;
        return { height: top, stopped: true, state: { ...current, height: top, stopped: true } };
    }
    if (height <= current.height || !measurement.own) {
        return { height, stopped: false, state: { ...current, height, run: 0 } };
    }
    const run = current.run + 1;
    if (run >= MESSAGE_FRAME_LOOP_LIMIT) {
        return { height: current.height, stopped: true, state: { ...current, run, stopped: true } };
    }
    return { height, stopped: false, state: { ...current, height, run } };
}
