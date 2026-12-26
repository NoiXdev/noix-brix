// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PortalTarget } from '@noix-dev/brix-core';
import type { PopoverContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

export interface PopoverPanelProps {
    /** Keeps the panel shut however the open state is driven, and disables the trigger. */
    disabled?: boolean;
    /** Replaces the panel's own padding, radius and caps, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
    /** Which side of the trigger the panel takes. */
    side?: PopoverContentProps['side'];
    /** How the panel lines up with the trigger along that side. */
    align?: PopoverContentProps['align'];
    /** The gap between the trigger and the panel, in pixels. */
    sideOffset?: PopoverContentProps['sideOffset'];
    /**
     * Where the panel is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
     * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
     * target the stacking layers rank the overlays against one another, and against the rest of the
     * page only if the target is not inside a lower stacking context; in place, an ancestor with
     * `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
}
