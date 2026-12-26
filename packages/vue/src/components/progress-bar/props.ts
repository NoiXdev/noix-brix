// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { StateTone } from '../badge';
import type { MeterBarSize } from '../meter/meterBarClasses';
import type { HTMLAttributes } from 'vue';

export interface ProgressBarProps {
    /** How far the work is, out of `max`; `null` (the default) is indeterminate. */
    value?: number | null;
    /** The amount of the whole work; 0 or below draws the empty track. */
    max?: number;
    /** The name, drawn above the bar; without it name the bar with `aria-label`. */
    label?: string;
    /** The caller's readout (`9.6 MB of 31 MB`); the percent when not given. */
    readout?: string;
    /** Written after the readout in the muted ink (`31%`), and in the value text. */
    share?: string;
    /** Where the readout is shown: after the label, after the bar, or not at all. */
    readoutPosition?: 'head' | 'end' | 'none';
    /** A second line under the bar, cut to one line with its whole text in `title`. */
    detail?: string;
    /** The fill: one of the badge's state tones; `--primary` when not given. */
    tone?: StateTone;
    /** `md` draws the track 8px tall, `sm` 4px. */
    size?: MeterBarSize;
    /** Speaks the progress at each quarter, at most every ten seconds, and at the end. */
    announce?: boolean;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
