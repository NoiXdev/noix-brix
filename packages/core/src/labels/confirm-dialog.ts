// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { cancel } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const confirmDialog = {
    cancel,
    confirm: 'Confirm',
    confirmPending: 'Checking what this affects…',
} satisfies Partial<UiLabels>;

/** The labels the confirm dialog family reads, with their English defaults. */
export const CONFIRM_DIALOG_LABELS = Object.freeze(confirmDialog);

/** The confirm dialog family's labels. */
export type ConfirmDialogLabels = typeof CONFIRM_DIALOG_LABELS;
