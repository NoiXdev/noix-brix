// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { mergeFieldName, mergeFieldUnknown } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const prose = {
    proseTable: 'Table',
    proseCode: 'Code',
    mergeFieldName,
    mergeFieldUnknown,
} satisfies Partial<UiLabels>;

/** The labels the prose family reads, with their English defaults. */
export const PROSE_LABELS = Object.freeze(prose);

/** The prose family's labels. */
export type ProseLabels = typeof PROSE_LABELS;
