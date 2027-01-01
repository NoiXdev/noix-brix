/**
 * Which addresses a family draws as a link or a picture when the address comes from a record
 * rather than from the application's own routes. A link goes to `http:`, `https:` or a relative
 * path; a download also takes `blob:` (a file not yet stored); a picture also takes `blob:` and a
 * `data:image/` value, because an image source runs no script. A menu's link row (`menu`) is the
 * application's own and refuses only an address whose scheme can run script (`javascript:`,
 * `vbscript:`, `data:`), so `mailto:`, `tel:`, `blob:` and any other scheme pass. Anything else (`javascript:`,
 * `data:text/html`, a scheme the family does not know) is refused: the family draws the words as
 * plain text, or no picture. The rule is the comment attachment's, read the same way.
 *
 * "Relative" means "carries no scheme", so `//host/x` and `\\host\x` (which a browser reads as
 * `//host/x` too) pass: they resolve against the page's own scheme, http or https, to another
 * host, which is no wider than the `https:` this rule allows anyway. A value that is not a string
 * (a `URL` object, a number, from a caller without types) is refused like a bad scheme, never
 * thrown on: pass `String(url)` to draw a `URL`.
 */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * The scheme of an address that runs script when it is followed: `javascript:`, `vbscript:` and
 * `data:` (a `data:text/html` page runs its own script).
 */
const SCRIPT_SCHEME = /^(?:javascript|vbscript|data):/i;

/** What an address is used for: a link, a download, a picture's source, or a menu's link row. */
export type SafeHrefUse = 'link' | 'download' | 'picture' | 'menu';

function trimmed(value: string): string {
    // What a browser drops before it reads a scheme: leading controls and spaces, and a tab or a
    // line break anywhere (`java\tscript:` is still a script).
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\t\n\r]/g, '').replace(/^[\u0000- ]+/, '');
}

/**
 * The address when the family may draw it for `use` (`link` when left out), else `null`: also
 * `null` for no address, an empty one or one of spaces alone.
 */
export function safeHref(url: string | null | undefined, use: SafeHrefUse = 'link'): string | null {
    if (typeof url !== 'string') return null;
    const value = trimmed(url);
    if (value === '') return null;
    if (use === 'menu') return SCRIPT_SCHEME.test(value) ? null : url;
    if (!SCHEME.test(value) || /^https?:/i.test(value)) return url;
    if (use !== 'link' && /^blob:/i.test(value)) return url;
    if (use === 'picture' && /^data:image\//i.test(value)) return url;
    return null;
}
