// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { BoxSummary } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

/** A group of a box plot: its values, or the five figures the caller worked out. */
export interface BoxPlotGroup {
    id: string;
    /** The group's name, under its box, in its readout, its table row and its name. */
    label: string;
    /** The values the box is worked out from (core's `boxSummary`). */
    values?: number[];
    /**
     * The figures, where the caller has them; they win over `values`. Five figures out of order
     * are sorted (core's `orderedSummary`).
     */
    summary?: BoxSummary;
    /** A role the box is drawn in (`--series-2`); `--series-1` when not given. */
    role?: string;
}

/** What both kinds of the family take. */
interface DistributionChartShared {
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** Turns a value into text; the number in `locale`, then `unit`, when not given. */
    formatValue?: (value: number) => string;
    /** The unit written after a value the chart formats itself (`h`, `EUR`). */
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

export interface BoxPlotProps extends DistributionChartShared {
    /** The groups, in the order they are drawn. */
    groups: BoxPlotGroup[];
    /**
     * `vertical`, a column per group, or `horizontal`, a row per group. Not given, a box narrower
     * than 480px (a phone) draws rows and a wider one columns.
     */
    orientation?: 'vertical' | 'horizontal';
}

export interface HistogramProps extends DistributionChartShared {
    /** The values the bins count. */
    values: number[];
    /** A count of equal bins, or their edges; a round width by default (core's `histogramBins`). */
    bins?: number | number[];
    /** Turns a bin's edge into text; `formatValue` when not given. */
    formatBin?: (value: number) => string;
}
