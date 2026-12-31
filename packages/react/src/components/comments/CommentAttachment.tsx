import { COMMENTS_LABELS, formatBytes, formatLabel, safeHref } from '@noix-dev/brix-core';
import { type ComponentProps, useEffect } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { FileTextIcon } from '../icon';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type CommentAttachmentProps = Omit<ComponentProps<'li'>, 'children'> & {
    /** The file's name, shown and read. */
    name: string;
    /** Where the file is opened or downloaded. */
    href: string;
    /** The file's size in bytes; `null` (an unknown size in a JSON payload) draws none. */
    size?: number | null;
    /**
     * The language the size is written in; the provided language, else the page's `<html lang>`, when
     * not given. With none of them, and for a tag `Intl` refuses, the number takes a point.
     */
    locale?: string;
    /** A picture of the file, drawn at 28px; null or not given draws the file glyph. */
    previewUrl?: string | null;
    /** The file's media type, given to the link as its `type`. */
    type?: string;
    /** Where the link opens (`_blank`, a frame's name); drawn with `rel="noopener noreferrer"`. */
    target?: string;
    /** Marks the link as a download, with the name to save under; `''` keeps the address's. */
    download?: string;
};

const NAME_CLASS = 'min-w-0 truncate font-semibold';

/**
 * The address rule is core's `safeHref`, read as a link for `href` (so `blob:` is never a link,
 * `download` or not) and as a picture for `previewUrl`, with one reading of the family's own: an
 * empty or blank address, which core refuses, is drawn as it always was here. A value that is not
 * a string is not drawn.
 */
function isBlank(value: unknown): boolean {
    // eslint-disable-next-line no-control-regex
    return typeof value === 'string' && /^[\u0000- ]*$/.test(value);
}
function isAttachmentHref(href: unknown): boolean {
    return isBlank(href) || safeHref(href as string, 'link') !== null;
}
function isAttachmentPreview(url: unknown): boolean {
    return isBlank(url) || safeHref(url as string, 'picture') !== null;
}

/**
 * One file a message carries, as a box: a 1px `--border` edge, a 28px picture (`previewUrl`) or a
 * 16px file glyph in `--muted-foreground`, the name as a link in `--primary-on-wash`, cut when it
 * is long, and the size in 11px muted. An item of `CommentAttachments`.
 *
 * **The link is named with the size**, by the label contract's `commentAttachmentName` ("{name},
 * {size}"), so a reader hears how large a file is before opening it. The size is formatted in
 * decimal units (`formatBytes`), its number in the page's language or `locale`.
 *
 * **Only a safe address is drawn.** `href` is drawn as a link when it is `http:`, `https:` or a
 * relative path, and `previewUrl` as a picture when it is one of those, `blob:` or a
 * `data:image/` value; anything else is not drawn (the name stays as text, the glyph replaces the
 * picture) and a development warning names it.
 *
 * **Opening it elsewhere.** `target` opens the link in another browsing context and always carries
 * `rel="noopener noreferrer"` with it; `download` marks it as a download, with the file name to
 * save under (`''` keeps the address's own). Neither is set by default, so a press opens the file
 * in the same tab.
 *
 * Attributes and `className` land on the item.
 */
export function CommentAttachment({
    name,
    href,
    size,
    locale,
    previewUrl,
    type,
    target,
    download,
    className,
    ...rest
}: CommentAttachmentProps) {
    const labels = useFamilyLabels(COMMENTS_LABELS);
    const provided = useUiLanguage();
    const language =
        locale ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '');
    const safeHref = isAttachmentHref(href);
    const given = previewUrl !== undefined && previewUrl !== null && previewUrl !== '';
    const preview = given && isAttachmentPreview(previewUrl) ? previewUrl : undefined;
    const sizeText = size === undefined || size === null ? undefined : formatBytes(size, language);
    const linkName =
        sizeText === undefined
            ? name
            : formatLabel(labels.commentAttachmentName, { name, size: sizeText });

    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        if (!safeHref) {
            console.warn(`[brix] CommentAttachment: "${href}" is not drawn as a link.`);
        }
        if (given && preview === undefined) {
            console.warn(`[brix] CommentAttachment: "${previewUrl}" is not drawn as a picture.`);
        }
    }, [safeHref, href, given, preview, previewUrl]);

    return (
        <li
            {...rest}
            data-slot="comment-attachment"
            className={cn(
                'border-border flex max-w-[280px] items-center gap-2 rounded-lg border py-1.5 ps-2 pe-2.5 text-[12.5px]',
                className,
            )}
        >
            {preview !== undefined ? (
                <img
                    src={preview}
                    alt=""
                    className="bg-muted -my-0.5 size-7 shrink-0 rounded object-cover"
                />
            ) : (
                <FileTextIcon
                    className="text-muted-foreground size-4 shrink-0"
                    aria-hidden="true"
                />
            )}
            {safeHref ? (
                <a
                    href={href}
                    type={type}
                    target={target}
                    rel={target === undefined ? undefined : 'noopener noreferrer'}
                    download={download}
                    aria-label={linkName}
                    className={cn(
                        NAME_CLASS,
                        'text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background rounded-[3px] underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                    )}
                >
                    {name}
                </a>
            ) : (
                <span className={cn(NAME_CLASS, 'text-foreground')}>{name}</span>
            )}
            {/* The link's name already says the size, so the drawn one is not read twice. */}
            {sizeText !== undefined ? (
                <span
                    aria-hidden={safeHref ? 'true' : undefined}
                    className="text-muted-foreground shrink-0 text-[11px] tabular-nums"
                >
                    {sizeText}
                </span>
            ) : null}
        </li>
    );
}
