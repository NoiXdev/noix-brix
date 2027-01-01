// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { dismiss } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const toast = {
    dismiss,
    toastActionAvailable: '{action} available.',
    toastActionKey: '{action}: press {key}.',
    toastOpen: 'Open →',
    writeError: 'Something went wrong. Please try again.',
} satisfies Partial<UiLabels>;

/** The labels the toast family reads, with their English defaults. */
export const TOAST_LABELS = Object.freeze(toast);

/** The toast family's labels. */
export type ToastLabels = typeof TOAST_LABELS;
