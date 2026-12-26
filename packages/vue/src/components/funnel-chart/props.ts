// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

/** A step of a funnel. */
export interface FunnelStep {
    id: string;
    /** The step's name, in its row, its readout, its table row and its name. */
    label: string;
    /** How many reached the step; under 0, or not a finite number, it counts as 0. */
    value: number;
}

export interface FunnelChartProps {
    /** The steps, in order, the first the widest. */
    steps: FunnelStep[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** What the value counts, in the readout and the table's head ("Jobs"); "Value" when not given. */
    valueLabel?: string;
    /** Turns a value into text; the number in `locale`, then `unit`, when not given. */
    formatValue?: (value: number) => string;
    /** The unit written after a value the chart formats itself. */
    unit?: string;
    /** `toggle` adds the Chart and Table choice; the table is always behind the drawing. */
    table?: 'hidden' | 'toggle';
    /** Prints the data table under the drawing. */
    printTable?: boolean;
    /** Draws the loading look; the chart is busy. */
    loading?: boolean;
    /** Draws the chart's error in its place, the caller's words. */
    error?: string;
    /** The summary a screen reader hears, in place of the one the chart computes. */
    summary?: string;
    /**
     * The locale numbers and shares are written in; the provided language
     * (`createUiLanguage`) when not given, else the runtime's own.
     */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
