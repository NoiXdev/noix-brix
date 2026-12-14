// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const moneyField = {
    moneyFieldNegative: 'The amount cannot be negative.',
    moneyFieldAtMost: 'At most {amount}.',
    moneyFieldAtLeast: 'At least {amount}.',
    moneyFieldUnreadable: 'Type an amount such as {example}.',
} satisfies Partial<UiLabels>;

/** The labels the money field family reads, with their English defaults. */
export const MONEY_FIELD_LABELS = Object.freeze(moneyField);

/** The money field family's labels. */
export type MoneyFieldLabels = typeof MONEY_FIELD_LABELS;
