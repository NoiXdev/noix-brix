// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const chip = {
    chipRemove: 'Remove {label}',
    chipLocked: 'Locked',
} satisfies Partial<UiLabels>;

/** The labels the chip family reads, with their English defaults. */
export const CHIP_LABELS = Object.freeze(chip);

/** The chip family's labels. */
export type ChipLabels = typeof CHIP_LABELS;
