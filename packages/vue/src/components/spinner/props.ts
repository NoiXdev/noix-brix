// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SpinnerProps {
    /** `sm` (14px) or `default` (16px, alone). */
    size?: 'sm' | 'default';
    class?: HTMLAttributes['class'];
}
