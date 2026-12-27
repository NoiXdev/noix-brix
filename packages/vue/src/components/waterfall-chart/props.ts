// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { WaterfallKind } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

/** A step of a waterfall. */
export interface WaterfallStep {
    id: string;
    /** The step's name, under its bar, in its readout, its table row and its name. */
    label: string;
    /**
     * The change. A `total` step needs none: its value is not read, it draws the running total. A
     * change without one counts as 0.
     */
    value?: number;
    /** `change` by default; `total` draws the running total at that point from zero. */
    kind?: WaterfallKind;
}

export interface WaterfallChartProps {
    /** The steps, in order. */
    steps: WaterfallStep[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** The opening level the first change floats from; 0 by default. */
    start?: number;
    /** Turns a value into text; the number in `locale`, then `unit`, when not given. */
    formatValue?: (value: number) => string;
    /** The unit written after a value the chart formats itself (`EUR`). */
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
     * The locale numbers are written in; the provided language (`createUiLanguage`) when not
     * given, else the runtime's own.
     */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
