// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BarSegment } from './barSegment';
import type { HTMLAttributes } from 'vue';

export interface SegmentedBarProps {
    /** The parts, in the order they are drawn. */
    segments: BarSegment[];
    /** The heading above the bar, the caller's own text. */
    label?: string;
    /** Text beside the heading, on the end side, such as a formatted sum. */
    total?: string;
    /** Written after every value, after a no-break space (`min`). */
    unit?: string;
    /** Turns a value into text; the number in `locale` when not given. `unit` still follows. */
    format?: (value: number) => string;
    /** Draws the legend. Without it the bar is an image named by its parts. */
    legend?: boolean;
    /** `series`, the five series roles; `steps`, one role at five strengths. */
    palette?: 'series' | 'steps';
    /** `sm` draws the bar 10px tall, `md` 14px. */
    size?: 'sm' | 'md';
    /**
     * The locale numbers and shares are written in; the provided language
     * (`createUiLanguage`) when not given, else the runtime's own, which a tag `Intl`
     * refuses (`en_US`) also falls back to.
     */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
