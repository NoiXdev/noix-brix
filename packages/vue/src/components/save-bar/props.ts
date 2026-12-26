// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SaveBarProps {
    /** What the form is doing. */
    state: 'clean' | 'dirty' | 'saving' | 'saved' | 'error';
    /** Why saving failed, read after "Could not save:". */
    error?: string;
    /** Draws "Save and close" beside Save. Ignored with `single`. */
    saveAndClose?: boolean;
    /** How long, in ms, the bar says "Saved" before it leaves (or, persistent, falls silent). */
    savedFor?: number;
    /** Draws the bar in every state; while clean it says nothing and shows its submits. */
    persistent?: boolean;
    /** Draws Discard while dirty, saving or failed. Defaults to the opposite of `persistent`. */
    discardable?: boolean;
    /** Draws one submit of the value `save-close`, so Enter in a field saves and closes. */
    single?: boolean;
    /** The region's name while the bar has something to say, instead of the label contract's. */
    ariaLabel?: string;
    class?: HTMLAttributes['class'];
}
