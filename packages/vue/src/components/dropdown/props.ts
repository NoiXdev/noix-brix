// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DropdownItem } from './dropdown';
import type { HTMLAttributes } from 'vue';

export interface DropdownProps {
    /**
     * What the panel holds, in order: actions, links, separators, headings, radio lists,
     * tickable rows and sub-menus.
     */
    items: DropdownItem[];
    /** Accessible name of a trigger with no text of its own. */
    label?: string;
    /** Where the panel sits against the trigger. Forwarded to the panel. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    /** How the panel lines up with the trigger along that side. Forwarded to the panel. */
    align?: 'start' | 'center' | 'end';
    /**
     * Controlled when given; otherwise the component holds its own open state. Decide which
     * at mount: the engine fixes controlled-or-not at setup, so a dropdown mounted with
     * `open` undefined ignores the prop for good, even once it becomes a boolean.
     */
    open?: boolean;
    /** Classes for the panel. `class` itself lands on the trigger. */
    panelClass?: HTMLAttributes['class'];
}
