// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { SankeyGroup, SankeyLink, SankeyNode } from './sankeyTypes';
import type { HTMLAttributes } from 'vue';

export interface SankeyChartProps {
    /** The nodes; their order is where each column starts from. */
    nodes: SankeyNode[];
    /** The flows between them. */
    links: SankeyLink[];
    /** The groups in the order they take a colour; the nodes that name no group share one colour. */
    groups?: SankeyGroup[];
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /** The height of the drawing in pixels; 280 when not given. */
    height?: number;
    /** The most colours, "Other" counted; between 2 and 6, and 6 when not given. */
    maxCategories?: number;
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
