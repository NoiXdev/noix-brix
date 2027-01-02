// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ByteUnit } from '@noix-dev/brix-core';
import type { StoredFile } from './readout';
import type { HTMLAttributes } from 'vue';

export interface FileUploadProps {
    /**
     * The file types the field takes, as for `<input type="file" accept>`: the picker offers
     * them, and a dropped or picked file of another type is refused with a message (core's
     * `matchesAccept`). A common extension stands in for a type the system left empty or
     * made up, and a file with no type and an uncommon extension is refused by type tokens
     * alone, so name its `.ext` beside them. Without `multiple` the first file of a pick or a
     * drop that `accept` names is taken.
     */
    accept?: string;
    /** Lets the picker/drop deliver several files — `select` still fires once per file. */
    multiple?: boolean;
    /** An upload is running: the dropzone takes no new files. */
    loading?: boolean;
    /**
     * The file is being uploaded: the dropzone takes no new files, is busy, and its headline
     * and a status region say so.
     */
    uploading?: boolean;
    /** The headline while uploading; the contract's `uploadUploading` when left out. */
    uploadingLabel?: string;
    /** Greys the dropzone out; it takes no files. */
    disabled?: boolean;
    /** The dropzone's words; the labels contract's `uploadDropzone` when left out. */
    label?: string;
    /** The line under the label; the contract's `uploadHint`, with this limit, when left out. */
    hint?: string;
    /** Files above this size are not handed on; a message under the dropzone names them. */
    maxBytes?: number;
    /**
     * How many files the field may hold, the stored ones and the new ones together; unlimited when
     * left out. The files past it are not handed on, and a message names each. Without `multiple`
     * a new file replaces the stored one, so it counts alone.
     */
    maxFiles?: number;
    /**
     * How large the stored files and the new ones may be together, in bytes; unlimited when left
     * out. A file that would go past it is not handed on, and a message names it; a smaller one
     * after it in the same pick is still taken when it fits. A stored file with no `size` counts
     * as 0. Only `files` counts as stored, so keep a file you were handed in it while it uploads.
     */
    maxTotalBytes?: number;
    /**
     * The language the sizes and the size limit are written in; the provided language, else the page's `<html lang>`, when
     * not given. With none of them, and for a tag `Intl` refuses, the number takes a point.
     */
    locale?: string;
    /**
     * What a kilobyte counts in every size the field writes: 1000 bytes with `decimal`, 1024 with
     * `binary`. Give `binary` where the limit was set in 1024s, as a server's usually is:
     * `5 * 1024 * 1024` then reads `5 MB` rather than `5.2 MB`. It changes no limit.
     */
    byteUnit?: ByteUnit;
    /** The file the field holds, shown above the dropzone; picking or dropping replaces it. */
    file?: StoredFile | null;
    /** With `multiple`, the files the field holds, one row each above the dropzone. */
    files?: readonly StoredFile[];
    /** The headline while a stored file is shown; the contract's `uploadReplace` when left out. */
    replaceLabel?: string;
    /** Draws a remove button in each stored file's row; `false` leaves it out. */
    removable?: boolean;
    /**
     * Says "required" in the dropzone's description; an explicit `aria-required` attribute wins
     * over it. The attribute itself is never drawn on the dropzone.
     */
    required?: boolean;
    /**
     * The size of a stored file's thumbnail: `sm` is 40 × 40 with the row's parts centred on
     * one line, `md` is 120 × 160 and `lg` 180 × 240 (`FilePreview`'s frames), with the row
     * aligned to the top beside the frame. Nothing else in the row grows. Any other value is
     * `sm`.
     */
    previewSize?: 'sm' | 'md' | 'lg';
    class?: HTMLAttributes['class'];
}
