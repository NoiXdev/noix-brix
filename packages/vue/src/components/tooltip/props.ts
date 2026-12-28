// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PortalTarget } from '@noix-dev/brix-core';
import type { TooltipContentProps } from 'reka-ui';
import type { HTMLAttributes } from 'vue';

export interface TooltipProps {
    /** Keeps the tooltip shut however the open state is driven, and closes an open one. */
    disabled?: boolean;
    /** Whether the tooltip describes the trigger (the default) or names it. */
    as?: 'description' | 'label';
    /** Merged over the tooltip's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
    /** Which side of the trigger the tooltip prefers. */
    side?: TooltipContentProps['side'];
    /** How the tooltip lines up with the trigger along that side. */
    align?: TooltipContentProps['align'];
    /** The gap between the trigger and the tooltip, in pixels. */
    sideOffset?: TooltipContentProps['sideOffset'];
    /** Milliseconds the pointer rests on the trigger before the tooltip opens. */
    delay?: number;
    /** Lets the tooltip exist only while its trigger's text is cut (its own overflow). */
    onlyWhenTruncated?: boolean;
    /**
     * Lets a press on the trigger open the tooltip and a second press close it, and says what a
     * press opened through a polite live region: a tooltip a touch screen can reach.
     */
    openOnPress?: boolean;
    /**
     * Where the tooltip is drawn: a selector, an element, or `null` for in place, where it is
     * declared. Unset, the provided target (`createPortalTarget`, `providePortalTarget`), else
     * `document.body`. Give a selector under server rendering, where no element exists yet. Inside a
     * target the stacking layers rank the overlays against one another, and against the rest of the
     * page only if the target is not inside a lower stacking context; in place, an ancestor with
     * `overflow: hidden` clips it.
     */
    portalTarget?: PortalTarget;
}
