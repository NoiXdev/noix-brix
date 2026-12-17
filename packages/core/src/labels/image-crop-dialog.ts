// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { cancel, close, reset } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const imageCropDialog = {
    cancel,
    close,
    reset,
    cropTitle: 'Crop image',
    cropZoomIn: 'Zoom in',
    cropZoomOut: 'Zoom out',
    cropRotateLeft: 'Rotate left',
    cropRotateRight: 'Rotate right',
    cropFlip: 'Flip horizontally',
    cropProcessing: 'Processing…',
    cropApply: 'Apply',
    cropLoadError: 'The image could not be loaded.',
    cropLoadErrorHint: 'Close the dialog and try again.',
    cropVariants: 'Variants',
    cropAspectRatio: 'Aspect ratio',
    cropRatioOnly: 'Only {ratio}',
    cropRatioFree: 'Free',
    cropVariantAuto: 'auto',
    cropVariantsStatus: '{set} of {total} set',
    cropVariantsPending: 'Not set: {names}. Each is cropped centred.',
    cropApplyAll: 'Apply all crops ({count})',
    cropUseOriginal: 'Use as is',
    cropUseOriginalHint: 'Keeps the whole picture, without turning or mirroring it.',
} satisfies Partial<UiLabels>;

/** The labels the image crop dialog family reads, with their English defaults. */
export const IMAGE_CROP_DIALOG_LABELS = Object.freeze(imageCropDialog);

/**
 * The image crop dialog family's labels, named apart because the component packages export
 * `ImageCropDialogLabels` for the `labels` prop.
 */
export type ImageCropDialogUiLabels = typeof IMAGE_CROP_DIALOG_LABELS;
