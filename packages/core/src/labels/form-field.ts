// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const formField = {
    formFieldOptional: '(optional)',
} satisfies Partial<UiLabels>;

/** The labels the form field family reads, with their English defaults. */
export const FORM_FIELD_LABELS = Object.freeze(formField);

/** The form field family's labels. */
export type FormFieldLabels = typeof FORM_FIELD_LABELS;
