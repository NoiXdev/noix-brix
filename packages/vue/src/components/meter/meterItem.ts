import type { StateTone } from '../badge';

/** One option of a meter list. */
export interface MeterItem {
    /** Stable across renders: the row's key. */
    id: string;
    /** What the option is: the item's name, beside the bar. */
    label: string;
    /** The option's count; negative or non-finite counts as 0. */
    value: number;
    /** This option's fill, over the list's. */
    tone?: StateTone;
    /** A custom property's name for this option's fill, over `tone` and the list's. */
    role?: string;
}
