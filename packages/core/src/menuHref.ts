import { safeHref } from './safeHref';

/**
 * The address a menu's link row may be drawn with, or `null`: `null` for no address, an empty
 * one or one of spaces alone, and for an address whose scheme can run script (`javascript:`,
 * `vbscript:`, `data:`, read as the browser reads them: whatever the case, after leading spaces
 * and control characters, and with tabs and line breaks dropped). Every other address is the
 * application's own and is drawn as given: `http:`, `https:`, `mailto:`, `tel:`, `blob:` and a
 * relative path. A row given `null` is drawn with no `href`, as a disabled row is. The rule is
 * `safeHref` read for `menu`.
 */
export const menuHref = (url: string | null | undefined): string | null => safeHref(url, 'menu');
