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
 * The file's type in capitals, as a person reads it: the name's extension when it is a short word
 * (`notes.txt` is `TXT`, `rear-hub-crack.jpg` is `JPG`), else the MIME subtype when that is one
 * (`application/pdf` is `PDF`), else `null`.
 */
export function fileTypeLabel(name?: string, type?: string): string | null {
    const extension = extensionOf(name);
    if (SHORT_WORD.test(extension)) return extension.toUpperCase();
    const mime = type?.trim().toLowerCase() ?? '';
    const subtype = mime.includes('/') ? mime.slice(mime.indexOf('/') + 1) : '';
    return SHORT_WORD.test(subtype) ? subtype.toUpperCase() : null;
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

/**
 * The controls that embed, override or isolate a direction (U+202A to U+202E, U+2066 to U+2069)
 * and the invisible direction marks (U+200E, U+200F, U+061C).
 */
const DIRECTION_CONTROLS = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u061C]/g;

/**
 * A file's name as it is shown: the name without the characters that reorder text around them, so
 * a right-to-left override in `photo` + U+202E + `gpj.exe` cannot make it read `photoexe.jpg`.
 * Every other character is kept, a name in a right-to-left script included. A name with nothing
 * left to see (empty, spaces, or those controls alone) is shown as `fallback`, the label
 * contract's `uploadUnnamed` in the families, so no row is nameless and no download is named `""`.
 */
export function displayFileName(name: string, fallback: string): string {
    const shown = name.replace(DIRECTION_CONTROLS, '');
    return shown.trim() === '' ? fallback : shown;
}
