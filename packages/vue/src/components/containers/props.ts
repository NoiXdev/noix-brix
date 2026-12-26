// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface BoxProps {
    class?: HTMLAttributes['class'];
}

export interface SectionProps {
    class?: HTMLAttributes['class'];
    /**
     * A colour accent by name, set as `data-brix-accent`: it draws a bar on the header and rebinds
     * the theme's brand colours inside the section.
     */
    accent?: string;
    /** Makes the section a region named by its title. */
    region?: boolean;
}

export interface SectionActionProps {
    class?: HTMLAttributes['class'];
}

export interface SectionContentProps {
    class?: HTMLAttributes['class'];
}

export interface SectionDescriptionProps {
    class?: HTMLAttributes['class'];
}

export interface SectionHeaderProps {
    class?: HTMLAttributes['class'];
}

export interface SectionTitleProps {
    class?: HTMLAttributes['class'];
    /**
     * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
     * that wants real headings picks the level its outline needs. The look does not depend on it.
     */
    as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}
