/**
 * The scheme of an address that runs script when it is followed: `javascript:`, `vbscript:` and
 * `data:` (a `data:text/html` page runs its own script).
 */
const SCRIPT_SCHEME = /^(?:javascript|vbscript|data):/i;

function trimmed(value: string): string {
    // What a browser drops before it reads a scheme: leading controls and spaces, and a tab or a
    // line break anywhere (`java\tscript:` is still a script).
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\t\n\r]/g, '').replace(/^[\u0000- ]+/, '');
}

/**
 * The address a menu's link row may be drawn with, or `null`: `null` for no address, an empty
 * one or one of spaces alone, and for an address whose scheme can run script (`javascript:`,
 * `vbscript:`, `data:`, read as the browser reads them: whatever the case, after leading spaces
 * and control characters, and with tabs and line breaks dropped). Every other address is the
 * application's own and is drawn as given: `http:`, `https:`, `mailto:`, `tel:`, `blob:` and a
 * relative path. A row given `null` is drawn with no `href`, as a disabled row is.
 */
export function menuHref(url: string | null | undefined): string | null {
    if (typeof url !== 'string') return null;
    const value = trimmed(url);
    if (value === '' || SCRIPT_SCHEME.test(value)) return null;
    return url;
}
