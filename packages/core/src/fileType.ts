/**
 * What a file is, read from its name and its MIME type, for a preview that has no picture and a
 * readout that says a file's type. Framework-free, so both component packages read one rule.
 */

const IMAGE_EXTENSIONS = new Set([
    'avif',
    'bmp',
    'gif',
    'heic',
    'heif',
    'jpeg',
    'jpg',
    'png',
    'svg',
    'tif',
    'tiff',
    'webp',
]);

const SHORT_WORD = /^[a-z0-9]{1,5}$/;

function extensionOf(name: string | undefined): string {
    const dot = name?.lastIndexOf('.') ?? -1;
    return name !== undefined && dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/**
 * The file's type in capitals, as a person reads it: the MIME subtype when it is a short word
 * (`application/pdf` is `PDF`, `image/jpeg` is `JPEG`), else the name's extension, else `null`.
 */
export function fileTypeLabel(name?: string, type?: string): string | null {
    const mime = type?.trim().toLowerCase() ?? '';
    const subtype = mime.includes('/') ? mime.slice(mime.indexOf('/') + 1) : '';
    if (SHORT_WORD.test(subtype)) return subtype.toUpperCase();
    const extension = extensionOf(name);
    return SHORT_WORD.test(extension) ? extension.toUpperCase() : null;
}

/**
 * Whether the file is a picture: its MIME type decides, then the name's extension; `null` when
 * neither says.
 */
export function fileIsImage(name?: string, type?: string): boolean | null {
    const mime = type?.trim().toLowerCase() ?? '';
    if (mime !== '') return mime.startsWith('image/');
    const extension = extensionOf(name);
    if (extension === '') return null;
    return IMAGE_EXTENSIONS.has(extension);
}
