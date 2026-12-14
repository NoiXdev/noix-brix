// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const stepper = {
    stepperDone: 'Done: ',
    stepperCurrent: 'Current: ',
    stepperUpcoming: 'Upcoming: ',
    stepperError: 'Needs attention: ',
    stepperErrorWord: 'Needs attention.',
    stepperCount: 'Step {current} of {total}',
    stepperLabel: 'Progress',
} satisfies Partial<UiLabels>;

/** The labels the stepper family reads, with their English defaults. */
export const STEPPER_LABELS = Object.freeze(stepper);

/** The stepper family's labels. */
export type StepperLabels = typeof STEPPER_LABELS;
