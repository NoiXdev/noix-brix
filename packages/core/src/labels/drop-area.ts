// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { uploadTooLarge } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const dropArea = {
    uploadTooLarge,
    // Documented words: the caller's own buttons say them, read through the label contract like
    // any other word; the area draws neither.
    uploadFiles: 'Upload files',
    uploadFolder: 'Upload a folder',
    dropAreaDrop: 'Drop files to upload them',
    dropAreaDropTo: 'Drop files to upload them to {target}',
    dropAreaInto: 'Drop to upload into “{name}”',
    dropAreaRefused: "These files can't be uploaded here",
    dropAreaDisabled: "You can't upload here",
    dropAreaDisabledTo: "You can't upload to {target}",
    dropAreaReading: 'Reading folders…',
    dropAreaReadCount: 'Files read: {count}',
    dropAreaNotUploaded: 'Files not uploaded: {count}',
    dropAreaWrongType: '“{name}” is not a file type that can be uploaded here.',
    dropAreaFolder: "Folders can't be uploaded here.",
    dropAreaTooMany: '“{name}” is over the limit of files per drop ({max}).',
    dropAreaUnreadable: '“{name}” could not be read.',
    dropAreaUnreadableItem: 'A dropped item could not be read.',
    dropAreaMoreRefused: 'And {count} more',
} satisfies Partial<UiLabels>;

/** The labels the drop area family reads, with their English defaults. */
export const DROP_AREA_LABELS = Object.freeze(dropArea);

/** The drop area family's labels. */
export type DropAreaLabels = typeof DROP_AREA_LABELS;
