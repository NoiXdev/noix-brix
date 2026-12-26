// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface KeycapProps {
    /** The keys of the shortcut, in order, each drawn as one cap: `['Ctrl', 'K']`. */
    keys: string[];
    class?: HTMLAttributes['class'];
}
