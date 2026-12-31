// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { uploadPreviewPending, uploadTooLarge } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const fileUpload = {
    uploadPreviewPending,
    uploadTooLarge,
    fileUploadWrongType: '“{name}” is not a file type this field takes.',
    fileUploadTooMany: '“{name}” was not added – maximum number of files: {max}.',
    fileUploadOverTotal:
        '“{name}” was not added – all files together would be {total}, the maximum is {max}.',
    uploadHint: 'JPG, PNG or PDF · max. {max}',
    uploadDropzone: 'Choose a file or drag it here',
    uploadUploading: 'Uploading…',
    uploadReplace: 'Replace the file',
    uploadOpen: 'Open',
    uploadOpenName: 'Open {name}, in a new tab',
    uploadDownload: 'Download',
    uploadDownloadName: 'Download {name}',
    uploadRemoveName: 'Remove {name}',
    uploadRemoved: '{name} removed',
    uploadDone: 'Uploaded',
    uploadUnnamed: 'File',
    uploadRequired: 'Required',
} satisfies Partial<UiLabels>;

/** The labels the file upload family reads, with their English defaults. */
export const FILE_UPLOAD_LABELS = Object.freeze(fileUpload);

/** The file upload family's labels. */
export type FileUploadLabels = typeof FILE_UPLOAD_LABELS;
