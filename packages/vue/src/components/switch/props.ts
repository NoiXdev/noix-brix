// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SwitchProps {
    /** Whether the switch is on. Leave it out and the switch keeps its own state. */
    modelValue?: boolean;
    /** Greys the switch out and ignores presses. */
    disabled?: boolean;
    /** The id of the button, so a `<label for>` can name it. */
    id?: string;
    /** `sm` draws a smaller track and thumb. */
    size?: 'default' | 'sm';
    class?: HTMLAttributes['class'];
}

export interface SwitchFieldProps {
    /** Whether the switch is on. Leave it out and the row keeps its own state. */
    modelValue?: boolean;
    /** The visible name of the switch. Leave it out only for a switch named by `aria-label`. */
    label?: string;
    /** A line under the label, read as the switch's description. */
    description?: string;
    /** Greys the row out and ignores presses. */
    disabled?: boolean;
    /**
     * Disables the row and says why: the switch stays focusable (`aria-disabled`), ignores
     * presses, and the reason is read as part of its description.
     */
    disabledReason?: string;
    /** `end`, the settings row, puts the switch last; `start` puts it first. */
    side?: 'start' | 'end';
    /** `sm` draws the smaller switch. */
    size?: 'default' | 'sm';
    /** The id of the switch; generated when left out. */
    id?: string;
    class?: HTMLAttributes['class'];
}
