// Type-only on purpose: a family module imports this one, and its module graph must not reach the
// module that holds the whole table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const dateFormat = {
    datePlaceholder: 'DD.MM.YYYY',
    datePlaceholderDay: 'DD',
    datePlaceholderMonth: 'MM',
    datePlaceholderYear: 'YYYY',
    dateInvalid: 'Enter a valid date (DD.MM.YYYY).',
    dateInvalidFormat: 'Enter a valid date ({format}).',
} satisfies Partial<UiLabels>;

/**
 * The words a typed date's format is written in, and its refusal, with their English defaults:
 * the date families each spread this group into their own constant; it is not exported from the
 * barrel.
 */
export const DATE_FORMAT_LABELS = Object.freeze(dateFormat);
