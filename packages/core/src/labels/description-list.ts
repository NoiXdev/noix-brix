// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { descriptionEmpty } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const descriptionList = {
    descriptionEmpty,
    descriptionCopy: 'Copy {label}',
} satisfies Partial<UiLabels>;

/** The labels the description list family reads, with their English defaults. */
export const DESCRIPTION_LIST_LABELS = Object.freeze(descriptionList);

/** The description list family's labels. */
export type DescriptionListLabels = typeof DESCRIPTION_LIST_LABELS;
