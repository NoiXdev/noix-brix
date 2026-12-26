// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { LinkTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface PageHeaderProps {
    /** The page's name. The `title` slot replaces it. */
    title?: string;
    /** The heading's element. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** A line under the heading. The `description` slot replaces it. */
    description?: string;
    /** The back link's destination, a path or a route object, through the link door. */
    backTo?: LinkTarget;
    /** The back link's words. Needed with `backTo`. */
    backLabel?: string;
    class?: HTMLAttributes['class'];
}
