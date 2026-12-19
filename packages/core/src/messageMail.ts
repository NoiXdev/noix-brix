/**
 * The message reader's body, as far as it is not a framework's: the pass over a received mail
 * before it is written into the sandboxed frame, the frame's document (its policy, its referrer
 * rule and its base style), whether the mail follows the dark mode or sits on a light paper, how
 * the theme's roles are read for the base style, and the guard that stops a mail that grows its
 * own frame. Both component packages draw the body from these, so the code that keeps a stranger's
 * HTML from acting exists once.
 *
 * NONE OF THIS CLEANS THE MAIL. The pass removes what would break the frame's own promises (a
 * `<meta>` refresh or referrer rule, a `<base>`, a `<link>` that could reach the network, and while
 * remote pictures are blocked every remote picture address) and nothing else. Scripts, event
 * attributes and `javascript:` addresses are left for the frame to refuse: the sandbox runs nothing
 * and the policy allows no script. Cleaning the HTML with an allow list stays the caller's.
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
    /** How many remote pictures the pass took out; 0 while remote content is allowed. */
    blocked: number;
    /** Whether the mail sets colours of its own (an attribute, a style attribute or a `<style>`). */
    coloured: boolean;
    /** Whether the mail declares that it handles a dark scheme (`color-scheme` naming `dark`). */
    declaresDark: boolean;
}

/** What {@link prepareMessageMail} takes besides the mail. */
export interface MessageMailOptions {
    /** Whether remote pictures are allowed to load. Off: every remote picture address is taken out. */
    remoteContent?: boolean;
    /** Each `cid:` reference's `blob:` or `data:` address, by the reference without its scheme. */
    inlineImages?: Readonly<Record<string, string>>;
    /** The words a blocked picture with no alt text is named by. */
    blockedImageLabel: string;
}

/** Whether an address loads nothing from a server: a `data:` or a `blob:` address. */
function isLocalAddress(value: string): boolean {
    return /^\s*(data|blob):/i.test(value);
}

/** Whether an address is a `cid:` reference to a part of the message. */
function isCidAddress(value: string): boolean {
    return /^\s*cid:/i.test(value);
}

/** `url(…)` with any address but `data:` and `blob:`. */
const REMOTE_URL = /url\(\s*(['"]?)(?!\s*(?:data|blob):)[^)]*\)/gi;

/** A colour or a background declared in CSS text. */
const COLOUR_DECLARATION = /(?:^|[\s;{])(?:color|background(?:-color|-image)?)\s*:/i;
/** `color-scheme` naming `dark` in CSS text. */
const DARK_DECLARATION = /color-scheme\s*:[^;}]*\bdark\b/i;
/** The attributes an old mail sets its colours with. */
const COLOUR_ATTRIBUTES = ['bgcolor', 'color', 'text', 'link', 'vlink', 'alink'];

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

/** Removes the remote addresses of a `srcset`, keeping `data:` and `blob:` entries; true if any. */
function stripSrcset(element: Element): boolean {
    const value = element.getAttribute('srcset');
    if (value === null) return false;
    const kept = value
        .split(',')
        .map((entry) => entry.trim())
        .filter((entry) => entry !== '' && isLocalAddress(entry));
    if (kept.length === value.split(',').filter((part) => part.trim() !== '').length) return false;
    if (kept.length === 0) element.removeAttribute('srcset');
    else element.setAttribute('srcset', kept.join(', '));
    return true;
}

/** Replaces the remote `url(…)` of a stretch of CSS with `none`; returns the text and the count. */
function stripCssUrls(css: string): { css: string; count: number } {
    let count = 0;
    const result = css.replace(REMOTE_URL, () => {
        count += 1;
        return 'none';
    });
    return { css: result, count };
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

/** Whether a mail declares a dark scheme in a `<meta name="color-scheme">`. */
function metaDeclaresDark(doc: Document): boolean {
    return Array.from(doc.querySelectorAll('meta[name]')).some(
        (meta) =>
            meta.getAttribute('name')?.toLowerCase() === 'color-scheme' &&
            /\bdark\b/i.test(meta.getAttribute('content') ?? ''),
    );
}

/**
 * Reads a received mail and makes it ready for the frame. With `html` that has content the mail is
 * parsed with `DOMParser` (which runs and fetches nothing) and treated: every `<meta>`, `<base>`
 * and `<link>` is removed; each `cid:` picture found in `inlineImages` takes its address, and an
 * unmapped one becomes the blocked box; and while `remoteContent` is off every remote picture
 * address is taken out and counted (an `img`, `input[type=image]` or SVG `image` becomes the blocked
 * box; a `srcset`, a `poster` and a `background` attribute are removed; a `url(…)` in a style
 * attribute or a `<style>` becomes `none`). Remote is anything but `data:`, `blob:` and a mapped
 * `cid:`: a relative address would resolve against the page. Nothing else is touched. With no HTML,
 * `text` that has content is a plain-text mail. Neither: `null`.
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
    for (const element of Array.from(doc.querySelectorAll('meta, base, link'))) element.remove();

    const blocking = options.remoteContent !== true;
    const label = options.blockedImageLabel;
    let blocked = 0;

    for (const image of Array.from(doc.querySelectorAll('img, input[type="image" i]'))) {
        const src = image.getAttribute('src');
        if (src !== null && isCidAddress(src)) {
            const mapped = mapCid(src, options.inlineImages);
            if (mapped === null) {
                replaceWithBlockedBox(image, label);
                continue;
            }
            image.setAttribute('src', mapped);
        }
        if (!blocking) continue;
        const current = image.getAttribute('src');
        const remoteSrc = current !== null && current.trim() !== '' && !isLocalAddress(current);
        const remoteSet = stripSrcset(image);
        if (remoteSrc) {
            replaceWithBlockedBox(image, label);
            blocked += 1;
        } else if (remoteSet) {
            blocked += 1;
        }
    }
    if (blocking) {
        for (const source of Array.from(doc.querySelectorAll('source'))) {
            if (stripSrcset(source)) blocked += 1;
            const src = source.getAttribute('src');
            if (src !== null && !isLocalAddress(src)) {
                source.removeAttribute('src');
                blocked += 1;
            }
        }
        for (const element of Array.from(doc.querySelectorAll('[poster]'))) {
            if (!isLocalAddress(element.getAttribute('poster') ?? '')) {
                element.removeAttribute('poster');
                blocked += 1;
            }
        }
        for (const element of Array.from(doc.querySelectorAll('[background]'))) {
            if (!isLocalAddress(element.getAttribute('background') ?? '')) {
                element.removeAttribute('background');
                blocked += 1;
            }
        }
        for (const image of Array.from(doc.querySelectorAll('image'))) {
            const href = image.getAttribute('href') ?? image.getAttribute('xlink:href');
            if (href !== null && !isLocalAddress(href)) {
                replaceWithBlockedBox(image, label);
                blocked += 1;
            }
        }
        for (const element of Array.from(doc.querySelectorAll('[style]'))) {
            const stripped = stripCssUrls(element.getAttribute('style') ?? '');
            if (stripped.count > 0) {
                element.setAttribute('style', stripped.css);
                blocked += stripped.count;
            }
        }
        for (const style of Array.from(doc.querySelectorAll('style'))) {
            const stripped = stripCssUrls(style.textContent ?? '');
            if (stripped.count > 0) {
                style.textContent = stripped.css;
                blocked += stripped.count;
            }
        }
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
 * nothing is fetched but inline styles and `data:` and `blob:` pictures and fonts, no form is sent
 * and no `<base>` applies; while `remoteContent` is on, `https:` pictures too.
 */
export function messageFramePolicy(remoteContent: boolean): string {
    return [
        "default-src 'none'",
        "style-src 'unsafe-inline'",
        `img-src data: blob:${remoteContent ? ' https:' : ''}`,
        'font-src data:',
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
        'html{height:auto;overflow-x:auto;overflow-y:hidden}',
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

/** What the height guard remembers between measurements. */
export interface FrameHeightState {
    /** The last height set. */
    height: number;
    /** The step of the last growth, or 0 after anything but a growth. */
    step: number;
    /** How many growths in a row were by that same step. */
    run: number;
}

/** How many growths in a row by the same step stop the frame from following its content. */
export const MESSAGE_FRAME_LOOP_LIMIT = 3;

/**
 * The frame's next height after a measurement of its content, with the loop guard: a mail sized to
 * its window (`min-height: 100vh`, a `height: 100%` chain with padding) grows the frame, which
 * grows the window, without end. When the height grows on three measurements in a row by the same
 * step the guard stops: the height stays where it was and the frame scrolls on its own.
 */
export function nextFrameHeight(
    state: FrameHeightState,
    measured: number,
): { height: number; stopped: boolean; state: FrameHeightState } {
    const height = Math.max(0, Math.ceil(measured));
    const step = height - state.height;
    if (step <= 0) {
        return { height, stopped: false, state: { height, step: 0, run: 0 } };
    }
    const run = step === state.step ? state.run + 1 : 1;
    if (run >= MESSAGE_FRAME_LOOP_LIMIT) {
        return { height: state.height, stopped: true, state: { ...state, run } };
    }
    return { height, stopped: false, state: { height, step, run } };
}
