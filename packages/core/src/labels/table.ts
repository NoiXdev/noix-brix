// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { tableLoading } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const table = {
    tableLoading,
} satisfies Partial<UiLabels>;

/** The labels the table family reads, with their English defaults. */
export const TABLE_LABELS = Object.freeze(table);

/** The table family's labels. */
export type TableLabels = typeof TABLE_LABELS;
