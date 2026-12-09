/**
 * Which addresses an attachment draws. A link goes to `http:`, `https:` or a relative path, and a
 * preview also takes `blob:` and a `data:image/` value, because an image source runs no script.
 * Anything else (`javascript:`, `data:text/html`, a scheme the family does not know) is not drawn:
 * the name stays as text and the glyph replaces the picture.
 */
const SCHEME = /^[a-z][a-z0-9+.-]*:/i;

function trimmed(value: string): string {
    // What a browser drops before it reads a scheme: leading controls and spaces, and a tab or a
    // line break anywhere (`java\tscript:` is still a script).
    // eslint-disable-next-line no-control-regex
    return value.replace(/[\t\n\r]/g, '').replace(/^[\u0000-\u0020]+/, '');
}

/** True for a link the attachment may draw. */
export function isAttachmentHref(href: string): boolean {
    const value = trimmed(href);
    return !SCHEME.test(value) || /^https?:/i.test(value);
}

/** True for a picture the attachment may draw. */
export function isAttachmentPreview(url: string): boolean {
    const value = trimmed(url);
    return isAttachmentHref(value) || /^blob:/i.test(value) || /^data:image\//i.test(value);
}
