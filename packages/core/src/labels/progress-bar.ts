// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const progressBar = {
    progressBarAnnounce: '{label}: {readout}',
    progressBarDone: '{label}: done',
} satisfies Partial<UiLabels>;

/** The labels the progress bar family reads, with their English defaults. */
export const PROGRESS_BAR_LABELS = Object.freeze(progressBar);

/** The progress bar family's labels. */
export type ProgressBarLabels = typeof PROGRESS_BAR_LABELS;
