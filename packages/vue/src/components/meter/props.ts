// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { StateTone } from '../badge';
import type { MeterBarSize } from './meterBarClasses';
import type { MeterItem } from './meterItem';
import type { HTMLAttributes } from 'vue';

export interface MeterProps {
    /** The value; below 0 or not finite reads as 0, above `max` is written as it is. */
    value: number;
    /** The maximum; 0 or below draws the empty track and writes no share. */
    max?: number;
    /** The name and the head's start; without it a caller names the meter with `aria-label`. */
    label?: string;
    /** What the head's end shows; the value text always carries both. */
    readout?: 'both' | 'value' | 'share' | 'none';
    /** Written after the value, after a no-break space (`h`). */
    unit?: string;
    /** Turns the value into text; the number in `locale` when not given. `unit` still follows. */
    format?: (value: number) => string;
    /**
     * The locale the value and the share are written in; the provided language
     * (`createUiLanguage`) when not given, else the runtime's own.
     */
    locale?: string;
    /** The fill: one of the badge's state tones; `--primary` when not given. */
    tone?: StateTone;
    /** A custom property's name for the fill (`--series-2`); wins over `tone`. */
    role?: string;
    /** `md` draws the track 8px tall, `sm` 4px. */
    size?: MeterBarSize;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface MeterListProps {
    /** The options, drawn in the order given. */
    items: MeterItem[];
    /** The list's name and the head's start, the caller's own text. */
    label?: string;
    /** Text on the head's end side, such as "87 answers". */
    total?: string;
    /** What every share is taken of; the sum of the counts when not given. */
    outOf?: number;
    /** Marks every option with the highest count above 0. */
    markLeading?: boolean;
    /** `stacked`, a meter per option; `inline`, the options on one aligned grid. */
    layout?: 'stacked' | 'inline';
    /** What each option shows beside its bar; the value text always carries both. */
    readout?: 'both' | 'value' | 'share' | 'none';
    /** Written after every count, after a no-break space. */
    unit?: string;
    /** Turns a count into text; the number in `locale` when not given. `unit` still follows. */
    format?: (value: number) => string;
    /**
     * The locale counts and shares are written in; the provided language
     * (`createUiLanguage`) when not given, else the runtime's own.
     */
    locale?: string;
    /** Every option's fill, unless the option names its own: one of the badge's state tones. */
    tone?: StateTone;
    /** A custom property's name for every option's fill; wins over `tone`. */
    role?: string;
    /** `md` draws each track 8px tall, `sm` 4px. */
    size?: MeterBarSize;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
