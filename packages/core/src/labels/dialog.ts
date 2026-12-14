// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { close } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const dialog = {
    close,
    dialogDiscardTitle: 'Discard changes?',
    dialogDiscardKeep: 'Keep editing',
    dialogDiscardConfirm: 'Discard',
} satisfies Partial<UiLabels>;

/** The labels the dialog family reads, with their English defaults. */
export const DIALOG_LABELS = Object.freeze(dialog);

/** The dialog family's labels. */
export type DialogLabels = typeof DIALOG_LABELS;
