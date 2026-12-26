// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface DropAreaProps {
    /** The file types the area takes, in the `<input accept>` syntax; every type when left out. */
    accept?: string;
    /** Whether a dropped folder is walked; `false` refuses it. */
    folders?: boolean;
    /** The largest file the area takes, in bytes; no limit when left out. */
    maxBytes?: number;
    /** How many files one drop may hand on; no limit when left out. */
    maxFiles?: number;
    /** What the files go into, for the panel's words ("… to {target}"). */
    target?: string;
    /** The panel's first line while files are over the area; the label contract's when left out. */
    label?: string;
    /** The panel's second line in every state but reading. */
    hint?: string;
    /** Takes nothing and draws nothing. */
    disabled?: boolean;
    /** Takes nothing, and says why in the panel while files are over the area; wins over `disabled`. */
    disabledReason?: string;
    /** Classes for the root. */
    class?: HTMLAttributes['class'];
}
