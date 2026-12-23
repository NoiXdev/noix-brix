// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const pinField = {
    pinFieldGroup: 'Security code',
    pinFieldDigit: 'Digit {position} of {total}',
    pinFieldFilled: 'Digits entered: {filled} of {total}',
    pinFieldRepeat: 'Repeat the PIN',
    pinFieldMatch: 'The PINs match',
    pinFieldMismatch: 'The PINs do not match. Enter the PIN again.',
    pinFieldCharacter: 'Character {position} of {total}',
    pinFieldCharactersFilled: 'Characters entered: {filled} of {total}',
} satisfies Partial<UiLabels>;

/** The labels the PIN field family reads, with their English defaults. */
export const PIN_FIELD_LABELS = Object.freeze(pinField);

/** The PIN field family's labels. */
export type PinFieldLabels = typeof PIN_FIELD_LABELS;
