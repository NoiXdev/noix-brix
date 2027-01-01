import type { ReactNode } from 'react';

/** One option of a `SegmentedChoice`; `V` is the type of its value, `string` unless narrowed. */
export interface SegmentedOption<V extends string = string> {
    /** The value passed on when this one is chosen. */
    value: V;
    /**
     * The option's words, or an element that holds them: a name with break points (`<wbr>`), a
     * glyph beside the words. Phrasing elements only, and no control: the option is a button.
     */
    label: ReactNode;
    /** The accessible name, for a `label` whose elements hold no words; else its words name it. */
    ariaLabel?: string;
    disabled?: boolean;
}
