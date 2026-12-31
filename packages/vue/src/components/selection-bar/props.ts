// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BreakpointName } from '@noix-dev/brix-core';
import type { ComponentPublicInstance, HTMLAttributes } from 'vue';
import type { RowMenuAction } from '../row-actions/rowActions';

export interface SelectionBarProps {
    /** How many are selected. At 0 the resting toolbar is drawn, above it the bar. */
    count: number;
    /** How many there are in all: "Selected: 3 of 214". Left out, the count stands alone. */
    total?: number;
    /** What can be done with the selection, in the order it is drawn; the last ones fold first. */
    actions?: RowMenuAction[];
    /**
     * The collection the selection is in: a template ref's value (an element, or a component whose
     * root it is), or a function that returns one. When the bar
     * leaves while it holds the focus, the focus goes to the first tab stop inside this element.
     */
    returnFocus?:
        | HTMLElement
        | ComponentPublicInstance
        | null
        | (() => HTMLElement | ComponentPublicInstance | null | undefined);
    /**
     * Below this breakpoint the bar stands at the foot of the window, and the toolbar stays where
     * it is. `false` keeps the bar in the toolbar's place at every width.
     */
    dockBelow?: BreakpointName | false;
    class?: HTMLAttributes['class'];
}
