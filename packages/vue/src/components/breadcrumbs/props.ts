// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BreadcrumbItem } from './trail';
import type { HTMLAttributes } from 'vue';

export interface BreadcrumbsProps {
    /** The levels of the trail, in order. The last one is the current page. */
    items: BreadcrumbItem[];
    /** The `nav`'s accessible name. */
    label?: string;
    /** Folds earlier than the width would: at most this many entries stay visible. Under 2 counts as 2. */
    maxItems?: number;
    /** Crumbs that are links as drop targets; never the current crumb, never a folded one. */
    canDrop?: (item: BreadcrumbItem, index: number, event: DragEvent) => boolean;
    class?: HTMLAttributes['class'];
}
