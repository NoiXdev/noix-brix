// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PieSlice } from './pieSlice';
import type { HTMLAttributes } from 'vue';

export interface PieChartProps {
    /** The parts, in the order they are drawn. */
    slices: PieSlice[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** `true` draws a donut, a hole at 62 % of the radius; a number is its own share. */
    hole?: boolean | number;
    /** The most marks drawn, "Other" counted; between 2 and 6, and 6 when not given. */
    maxCategories?: number;
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** The word under the total in a donut's hole; "Total" when not given. */
    caption?: string;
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
