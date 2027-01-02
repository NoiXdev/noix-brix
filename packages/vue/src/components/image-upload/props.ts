// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AspectRatioText, ByteUnit, CropVariant } from '@noix-dev/brix-core';

/** Every string of the upload chain; an omitted member keeps the labels contract's wording. */
export interface ImageUploadLabels {
    /** Helper line under the dropzone label. */
    hint: string;
    recrop: string;
    remove: string;
    converting: string;
    /** Fallback when `convertPdf` rejects with something that is not an `Error`. */
    convertError: string;
    /** What `error` carries for a PDF when no `convertPdf` was given. */
    pdfUnsupported: string;
    /** Dropzone headline. */
    fileLabel: string;
    /** Placeholder shown while the thumbnail is still being generated. */
    previewLabel: string;
    cropTitle: string;
    cropClose: string;
    zoomIn: string;
    zoomOut: string;
    rotateLeft: string;
    rotateRight: string;
    flip: string;
    cropReset: string;
    cropCancel: string;
    cropProcessing: string;
    cropApply: string;
    /** Shown instead of the crop stage when the source image cannot be loaded. */
    cropLoadError: string;
    cropLoadErrorHint: string;
    /**
     * The crop variants, for an upload that was given `variants`: the strip's heading and the
     * marker on a shape nobody has framed, the ratio row's heading and its chip for a shape that
     * allows exactly one, and the footer's count, its sentence naming the shapes that are not set,
     * and its apply button for a set of more than one. They carry through to the dialog like every
     * other string here — a consumer who reaches the crop through this component can override all
     * of it, or none of it, in one place.
     */
    cropVariants: string;
    cropVariantAuto: string;
    cropAspectRatio: string;
    cropRatioOnly: string;
    cropRatioFree: string;
    cropVariantsStatus: string;
    cropVariantsPending: string;
    cropApplyAll: string;
    /** The crop dialog's Use as is and the sentence that describes it (`allowOriginal`). */
    cropUseOriginal: string;
    cropUseOriginalHint: string;
}

export interface ImageUploadProps {
    /** The stored picture's thumbnail address, or `null` while there is none yet. */
    previewUrl: string | null;
    /**
     * The address of the stored original that "adjust crop" opens the dialog on; `null`
     * disables that action.
     */
    recropUrl: string | null;
    /**
     * Whether a file is stored: the thumbnail and its actions are drawn in place of the
     * dropzone.
     */
    hasFile: boolean;
    /**
     * Locks the crop to this width-to-height ratio, such as `1` or `'1:1'` for a square; free
     * when not given. Handed to the dialog as given.
     */
    aspectRatio?: number | AspectRatioText;
    /**
     * The file types the field takes, as for `<input type="file" accept>`: the picker
     * offers them, and the dropzone refuses a dropped or picked file of another type on its
     * own line. The default is `image/jpeg,image/png`, with `application/pdf` beside them
     * when `convertPdf` is given. So by default every other image type (WebP, GIF, SVG,
     * AVIF, HEIC, BMP, TIFF, …) is refused, dropped or picked, where a dropped one used to
     * open the dialog; name a type here to take it. Without `convertPdf` a PDF reaches the
     * `error` path (`uploadPdfUnsupported`) only when this names PDF; under the default the
     * dropzone refuses it first.
     */
    accept?: string;
    /**
     * What a kilobyte counts in the sizes the dropzone writes, handed to `FileUpload` as given:
     * 1000 bytes with `decimal`, 1024 with `binary`, which reads the limit as `100 MB` rather than
     * `104.9 MB`. It changes no limit.
     */
    byteUnit?: ByteUnit;
    /** Blocks picking, adjusting and removing. */
    disabled?: boolean;
    /** The caller is saving: every action is blocked until it falls back to false. */
    busy?: boolean;
    /** Circular avatar-style preview and dropzone. The crop itself is unaffected: `aspectRatio` still drives it. */
    round?: boolean;
    /** Dropzone headline. When set it wins over `labels.fileLabel`. */
    label?: string;
    /** Dropzone helper line; `''` hides it. When set it wins over `labels.hint`. */
    hint?: string;
    /** Overrides the contract's wording member by member. */
    labels?: Partial<ImageUploadLabels>;
    /** The cropped file's format: JPEG for photos and scans, PNG where transparency matters (logos). */
    outputType?: 'image/jpeg' | 'image/png';
    /**
     * Turns a picked PDF into an image; the consumer owns the rendering. Without it a PDF is
     * refused with `error`.
     */
    convertPdf?: (file: File) => Promise<File>;
    /**
     * Named crop shapes cut from the one photograph, handed to the dialog as given. `select` and
     * `recrop` then carry the dialog's `crops` beside `cropped`, which is the first variant's file.
     */
    variants?: CropVariant[];
    /**
     * The share of the picture the crop box opens on, handed to the dialog as given: `1` for the
     * whole picture, 0.85 when not given.
     */
    initialCoverage?: number;
    /**
     * Offers the crop dialog's "Use as is" on a fresh pick: `select` then carries the picked file
     * itself as `cropped` and as `original`, not re-encoded. Not offered with a readable
     * `aspectRatio`, with `variants`, or when the stored picture is cropped again.
     */
    allowOriginal?: boolean;
}
