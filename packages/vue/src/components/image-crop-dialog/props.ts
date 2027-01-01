// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AspectRatioText, CropVariant } from '@noix-dev/brix-core';

/** Every button and aria string of the dialog except the heading, which stays the `title` prop. */
export interface ImageCropDialogLabels {
    close: string;
    zoomIn: string;
    zoomOut: string;
    rotateLeft: string;
    rotateRight: string;
    flip: string;
    reset: string;
    cancel: string;
    processing: string;
    apply: string;
    /** Shown instead of the stage when the source image cannot be loaded. */
    loadError: string;
    loadErrorHint: string;
    /** The variant strip's heading, and the marker on a variant nobody has framed. */
    variants: string;
    auto: string;
    /** The ratio row's heading, its chip for one allowed ratio, and its chip for none. */
    aspectRatio: string;
    ratioOnly: string;
    ratioFree: string;
    /**
     * The footer's count of framed variants (`{set}`, `{total}`), the sentence naming the ones
     * that are not (`{names}`), and Apply for a set of more than one (`{count}`).
     */
    variantsStatus: string;
    variantsPending: string;
    applyAll: string;
    /** Use as is, and the sentence that describes it (`allowOriginal`). */
    useOriginal: string;
    useOriginalHint: string;
}

export interface ImageCropDialogProps {
    /** Whether the dialog is open; it is drawn only while `src` is set as well. */
    open: boolean;
    /** The address of the image to crop, or `null` for none. */
    src: string | null;
    /**
     * Locks the selection to this width-to-height ratio, such as `1` or `'1:1'` for a square;
     * free when not given or not readable.
     */
    aspectRatio?: number | AspectRatioText;
    /**
     * The named shapes this image is cropped into. Absent, or an empty array, is the
     * single-crop dialog, unchanged. A variant whose `ratios` list is empty is free, and a
     * duplicate `name` warns in development with the later variant winning.
     */
    variants?: CropVariant[];
    /** The heading and the dialog's name; the contract's `cropTitle` when left out. */
    title?: string;
    /** Overrides the button and aria wording member by member; omitted members keep the contract's. */
    labels?: Partial<ImageCropDialogLabels>;
    /**
     * JPEG keeps a full-resolution photo or scan small enough to upload. PNG keeps
     * transparency, for logos.
     */
    outputType?: 'image/jpeg' | 'image/png';
    /**
     * What Apply hands back: `'file'` emits `apply` with the cropped file; `'rect'` renders
     * nothing and emits `apply-rect` with the crop in the original's pixels.
     */
    output?: 'file' | 'rect';
    /** Whether the two rotate buttons are drawn. */
    rotatable?: boolean;
    /** Whether the flip button is drawn. */
    flippable?: boolean;
    /**
     * Whether the two zoom buttons are drawn and the wheel and a pinch zoom the picture. The
     * gestures follow the value the cropper was built with (a new picture, Reset).
     */
    zoomable?: boolean;
    /**
     * The share of the picture the box opens on, above 0 and up to 1, which is the whole picture:
     * for a logo that reaches the edges of its file. With a locked ratio it is the largest box of
     * that ratio inside that share. Another value gives 0.85. Read when the cropper is built (a new
     * picture, Reset), and not used with `variants`, whose boxes are their own.
     */
    initialCoverage?: number;
    /**
     * Offers "Use as is" in the footer, which finishes with the whole picture uncropped. Drawn
     * only with a free ratio and no variants.
     */
    allowOriginal?: boolean;
}
