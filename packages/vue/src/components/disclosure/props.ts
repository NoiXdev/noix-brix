// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface DisclosureProps {
    /** The row's label. The `summary` slot wins over it. */
    summary?: string;
    /** The element that wraps the button. */
    titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** Disable the button. An open panel stays open. */
    disabled?: boolean;
}
