// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface EmptyStateProps {
    /** Which state this is: it picks the glyph, the words, the tone and the built-in action. */
    variant?: 'empty' | 'no-results' | 'error' | 'no-access' | 'not-found';
    /** `block` is for a card or a table body, `page` for a whole page area. */
    size?: 'block' | 'page';
    /** The title, in place of the variant's words. The `title` slot wins over it. */
    title?: string;
    /** The element the title is drawn as; `h3` at `block`, `h1` at `page`. */
    titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /**
     * Draws no title at all: no heading element, whatever `title`, the `title` slot or
     * `titleAs` say, so the state adds nothing to the page outline. The tile, the description
     * and the actions are unchanged. A caller who needs the state announced adds
     * `role="status"` to it.
     */
    hideTitle?: boolean;
    /** The description, in place of the variant's words. The error's message goes here. */
    description?: string;
}

export interface SkeletonProps {
    /** `line` is a bar of text, `block` a panel, `circle` an avatar. */
    shape?: 'line' | 'block' | 'circle';
    /** How many lines a `line` draws. Ignored by the other shapes. */
    lines?: number;
    /** A CSS length for the root's width. Unset, the root is as wide as its host. */
    width?: string;
}

export interface SkeletonGroupProps {
    /** What is loading, as words. Unset or empty, the label contract's `skeletonLoading`. */
    label?: string;
}
