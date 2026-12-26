// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface DiffViewProps {
    /** The old text; the family computes a line diff against `after`. */
    before?: string;
    /** The new text. */
    after?: string;
    /** A prepared unified diff; wins over `before` and `after`. */
    diff?: string;
    /** The region's name, such as "Changes to the service checklist". */
    label: string;
    /** The layout switch and the counts above the surface. */
    toolbar?: boolean;
    /** The unchanged lines kept on either side of a change. */
    context?: number;
    /** The rows drawn before the first press of Show all. */
    visibleLines?: number;
    /** The cap: past this many changed lines a warning shows, and a press draws this many rows more. */
    maxLines?: number;
    /** The two gutters. */
    lineNumbers?: boolean;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
