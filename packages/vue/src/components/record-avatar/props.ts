// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface RecordAvatarProps {
    /** The record's picture. Null, undefined or empty all mean "no picture". */
    src?: string | null;
    /** Shown when there is no picture. One or two letters; the caller derives them. */
    initials: string;
    /**
     * Describes the picture. Leave it out when the name is already next to the square, which
     * is the normal case in a page head: repeating it makes a screen reader read the record
     * twice.
     */
    alt?: string;
    // The component docblock says why `round` is a named exception.

    /**
     * `square` (default) stands for a record. `round` is for a person's account only.
     */
    shape?: 'square' | 'round';
    class?: string;
}
