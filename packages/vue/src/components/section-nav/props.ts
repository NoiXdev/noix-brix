// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SectionNavEntry, SectionNavScroller } from './sectionScroll';
import type { BreakpointName } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface SectionNavProps {
    /** The sections, in page order. */
    sections: SectionNavEntry[];
    /** The `nav`'s accessible name and its visible heading. Defaults to the label contract's `sectionNavLabel`. */
    label?: string;
    /**
     * The observer line, and where a followed section's top lands: pixels below the top of the
     * viewport (or of `scroller`), or the name of a custom property read on the `nav` as
     * pixels. Defaults to the frame bar's height plus 8 on the window, and 8 in a scroller.
     */
    offset?: number | string;
    /** The element the sections scroll in, or a function that returns it. Defaults to the window. */
    scroller?: SectionNavScroller;
    /** Below this breakpoint the nav is one button that opens a menu. */
    narrowBelow?: BreakpointName;
    /** The section shown as current. Without it the nav shows what it computes. */
    current?: string;
    class?: HTMLAttributes['class'];
}
