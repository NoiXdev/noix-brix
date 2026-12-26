// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RadarAxis, RadarSeries } from './radarTypes';
import type { HTMLAttributes } from 'vue';

export interface RadarChartProps {
    /** The axes, clockwise from twelve in their order; fewer than three draw nothing. */
    axes: RadarAxis[];
    /** The series, each a closed line over the axes; only the first five are drawn. */
    series: RadarSeries[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** The ids of the series that are hidden (`v-model:hidden-series`). */
    hiddenSeries?: string[];
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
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
