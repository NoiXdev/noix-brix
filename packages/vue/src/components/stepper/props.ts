// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { StepperStep } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface StepperProps {
    /** The steps, in order, each with its own state. */
    steps: StepperStep[];
    /** `vertical` (default), `horizontal`, or the `compact` count and bar. */
    layout?: 'vertical' | 'horizontal' | 'compact';
    /** A width in pixels: below it the stepper draws the compact form. No default. */
    compactBelow?: number;
    /** The list's, or the compact group's, accessible name. */
    label?: string;
    class?: HTMLAttributes['class'];
}
