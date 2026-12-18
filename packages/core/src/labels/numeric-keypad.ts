// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const numericKeypad = {
    numericKeypadGroup: 'Number pad',
    numericKeypadBackspace: 'Delete last digit',
    numericKeypadSubmit: 'OK',
    numericKeypadMinimum: 'Minimum number of digits: {min}',
    numericKeypadCount: 'Digits entered: {count}',
} satisfies Partial<UiLabels>;

/** The labels the numeric keypad family reads, with their English defaults. */
export const NUMERIC_KEYPAD_LABELS = Object.freeze(numericKeypad);

/** The numeric keypad family's labels. */
export type NumericKeypadLabels = typeof NUMERIC_KEYPAD_LABELS;
