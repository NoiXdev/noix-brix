// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface DetailLayoutProps {
    /** Below this breakpoint the two columns stack, the nav above the main column. */
    stackBelow?: BreakpointName;
    class?: HTMLAttributes['class'];
}
