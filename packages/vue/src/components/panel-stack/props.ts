// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PanelStackLabels, PanelStackSession, PortalTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

/** One panel of a stack. */
export interface PanelStackPanel {
    /** Names the panel; it stays the same for as long as the panel is there. */
    id: string;
    /** The title in the header, in every button's name and, unless the caller draws it, on the bar. */
    title: string;
}

export interface PanelStackProps<T extends PanelStackPanel = PanelStackPanel> {
    /**
     * The panels there are. The caller adds one to open it and takes it away to close it; how they
     * stand is the stack's, so the list's own order counts only for panels that arrive together.
     */
    panels: readonly T[];
    /** Where the stack and its enlarged panel are drawn: a selector, an element, or `null` for in place. */
    portalTarget?: PortalTarget;
    class?: HTMLAttributes['class'];
}

/** One panel of the row, private to the stack. */
export interface StackPanelProps {
    id: string;
    title: string;
    open: boolean;
    /** Whether its content is in the dialog. */
    enlarged: boolean;
    phone: boolean;
    session: PanelStackSession;
    labels: PanelStackLabels;
}
