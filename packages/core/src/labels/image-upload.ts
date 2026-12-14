// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { uploadPreviewPending } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const imageUpload = {
    uploadPreviewPending,
    uploadHintImages: 'JPG or PNG · max. {max}',
    uploadRecrop: 'Adjust crop',
    uploadRemove: 'Remove',
    uploadConverting: 'Converting PDF…',
    uploadConvertError: 'PDF conversion failed.',
    uploadPdfUnsupported: 'PDF files cannot be used here.',
} satisfies Partial<UiLabels>;

/** The labels the image upload family reads, with their English defaults. */
export const IMAGE_UPLOAD_LABELS = Object.freeze(imageUpload);

/**
 * The image upload family's labels, named apart because the component packages export
 * `ImageUploadLabels` for the `labels` prop.
 */
export type ImageUploadUiLabels = typeof IMAGE_UPLOAD_LABELS;
