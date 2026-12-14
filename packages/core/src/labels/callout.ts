// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { dismiss } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const callout = {
    dismiss,
} satisfies Partial<UiLabels>;

/** The labels the callout family reads, with their English defaults. */
export const CALLOUT_LABELS = Object.freeze(callout);

/** The callout family's labels. */
export type CalloutLabels = typeof CALLOUT_LABELS;
