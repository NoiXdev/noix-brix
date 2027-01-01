import type { FilePreviewSize } from '../file-preview/frame';

/** A file the field already holds: what the readout above the dropzone shows. */
export interface StoredFile {
    /** The file's name, shown in full or cut with an ellipsis. */
    name: string;
    /** Its size in bytes, shown in decimal units (`84 kB`, `1.2 MB`). */
    size?: number;
    /** Its MIME type, shown as a word (`application/pdf` is `PDF`). */
    type?: string;
    /** Where it opens, in a new tab. */
    url?: string;
    /** Where it downloads from; `url` when left out. */
    downloadUrl?: string;
    /**
     * Its thumbnail; `null` while one is on its way (the frame spins and the row says so), and
     * left out when none is coming (the type stands in its place).
     */
    previewUrl?: string | null;
}

/** The readout's list, above the dropzone. */
export const READOUT_LIST = 'mb-2 grid gap-2';

/** One stored file: a card row, the panel edge of a card. */
export const READOUT_ROW =
    'ring-foreground/10 bg-card text-card-foreground flex items-center gap-3 rounded-xl px-3 py-2.5 ring-1';

/**
 * The same row at `md` and `lg`: its parts aligned to the top (`items-start` in place of
 * `items-center`), so the tall frame leads and the meta and the actions sit at its top. Nothing
 * else in the row grows.
 */
export const READOUT_ROW_TOP =
    'ring-foreground/10 bg-card text-card-foreground flex items-start gap-3 rounded-xl px-3 py-2.5 ring-1';

/** The size a stored file's thumbnail is drawn at; anything but `md` and `lg` is `sm`. */
export function readoutPreviewSize(size: unknown): FilePreviewSize {
    return size === 'md' || size === 'lg' ? size : 'sm';
}

/** The row's class for a thumbnail size: centred at `sm`, aligned to the top above it. */
export function readoutRowClass(size: FilePreviewSize): string {
    return size === 'sm' ? READOUT_ROW : READOUT_ROW_TOP;
}

export const READOUT_META = 'grid min-w-0 flex-1 gap-0.5';

export const READOUT_NAME = 'truncate text-sm font-semibold';

export const READOUT_SUB =
    'text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-xs';

/** Open and Download: `--primary-on-wash` drawn plain on the card, a gated pair. */
export const READOUT_LINK =
    'text-primary-on-wash inline-flex items-center gap-1 rounded-[3px] font-semibold underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

export const READOUT_ACTIONS = 'flex shrink-0 items-center gap-1';

/** The tile's spinner while uploading: the pending frame's, at the tile's 20px. */
export const UPLOAD_SPINNER =
    'border-border border-t-primary h-5 w-5 animate-spin rounded-full border-2 motion-reduce:animate-none';

/** The dropzone's padding while a stored file is shown above it: 10px in place of 14px. */
export const DROPZONE_SLIM = 'px-3.5 py-2.5';

/** One refused file of the last pick. */
export interface Refusal {
    /** What is said under the dropzone. */
    message: string;
    /** Its place in the pick, which its key and its id keep when others are cleared. */
    at: number;
    /** It is about the number or the total of the files, which a stored file that leaves eases. */
    whole: boolean;
}

/** A key for a stored file, to tell whether the caller still holds it. */
export function storedKey(file: StoredFile): string {
    return `${file.name}\u0000${file.url ?? ''}`;
}

/**
 * A key per row that stays with its file: the stored key, and a count only for a second file of
 * the same name and address, so dropping the first row does not re-mount the rows below it.
 */
export function rowKeys(files: readonly StoredFile[]): string[] {
    const seen = new Map<string, number>();
    return files.map((file) => {
        const key = storedKey(file);
        const count = seen.get(key) ?? 0;
        seen.set(key, count + 1);
        return count === 0 ? key : `${key}\u0000${count}`;
    });
}
