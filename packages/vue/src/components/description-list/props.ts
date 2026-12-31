// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { DescriptionItem } from './descriptionItem';
import type { HTMLAttributes } from 'vue';

export interface DescriptionListProps {
    /**
     * The facts, in order. A value is drawn as text when it is a string, a number, a bigint or a
     * boolean; `null`, `undefined`, `''` and any other kind draw the empty mark and never throw.
     */
    items: DescriptionItem[];
    /**
     * `stacked` puts a label above its value; `columns` puts it left of it, one pair per row;
     * `inline` sets the pairs one after another on a line that wraps.
     */
    layout?: 'stacked' | 'columns' | 'inline';
    /**
     * How many columns the stacked list draws when its container is wide enough. The other
     * layouts ignore it.
     */
    columns?: 1 | 2 | 3;
    /**
     * Lets every value drawn as text wrap instead of being cut with an ellipsis. An item's own
     * `wrap` wins over it.
     */
    wrap?: boolean;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
