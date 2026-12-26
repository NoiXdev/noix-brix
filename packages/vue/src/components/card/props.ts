// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { CardTitleVariants } from '.';
import type { LinkTarget } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface CardProps {
    class?: HTMLAttributes['class'];
    /** `sm` tightens the card's spacing and pulls its title down to a smaller size. */
    size?: 'default' | 'sm';
    /**
     * Drops the card's block padding and the gap between its parts, for a table or a list that
     * runs to the card's edges. The parts keep their own room.
     */
    flush?: boolean;
    /** Makes the card a region named by its title. */
    region?: boolean;
    /** Makes the card a link to this destination, a path or a route object, drawn in its title. */
    to?: LinkTarget;
    /** Makes the card a plain link to this address, drawn in its title; `to` wins over it. */
    href?: string;
    /**
     * Draws an arrow after the title's words, inside the link. Read only while the card is a
     * link; ignored otherwise. Write the title's words on the `CardTitle` tag's line, so no
     * space is left before the arrow.
     */
    arrow?: boolean;
}

export interface CardActionProps {
    class?: HTMLAttributes['class'];
}

export interface CardContentProps {
    class?: HTMLAttributes['class'];
}

export interface CardDescriptionProps {
    class?: HTMLAttributes['class'];
}

export interface CardFooterProps {
    class?: HTMLAttributes['class'];
}

export interface CardHeaderProps {
    class?: HTMLAttributes['class'];
}

export interface CardTitleProps {
    // `auto` is how the title has always been drawn.

    /**
     * `auto` (the default) lets the card decide. Any explicit value takes the decision away
     * from it — see `cardTitleVariants` for why that cannot be done from the outside with a
     * class.
     */
    size?: CardTitleVariants['size'];
    class?: HTMLAttributes['class'];
    /**
     * The element the title is drawn as. The default is a `div`, so no existing page changes; a page
     * that wants real headings picks the level its outline needs. The look does not depend on it.
     */
    as?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
}
