// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const saveBar = {
    saveBarLabel: 'Unsaved changes',
    saveBarSaving: 'Saving…',
    saveBarSaved: 'Saved',
    saveBarError: 'Could not save: {error}',
    saveBarSave: 'Save',
    saveBarSaveClose: 'Save and close',
    saveBarDiscard: 'Discard',
    saveBarRetry: 'Try again',
} satisfies Partial<UiLabels>;

/** The labels the save bar family reads, with their English defaults. */
export const SAVE_BAR_LABELS = Object.freeze(saveBar);

/** The save bar family's labels. */
export type SaveBarLabels = typeof SAVE_BAR_LABELS;
