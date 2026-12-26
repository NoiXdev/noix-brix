// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ShareNode } from './shareNode';
import type { HTMLAttributes } from 'vue';

/** What the treemap and the sunburst share. */
interface ShareChartProps {
    /** The whole: its children are the first level drawn. */
    root: ShareNode;
    /** The chart's name, which the group, the table's caption and the summary carry. */
    label: string;
    /**
     * The ids from below the root to the shown part (written `v-model:path`); `[]`, the root, when
     * not given. It is followed as far as it names parts with children.
     */
    path?: string[];
    /** The most marks drawn at each level, "Other" counted; between 2 and 6, and 6 when not given. */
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
     * The locale numbers and shares are written in; the provided language
     * (`createUiLanguage`) when not given, else the runtime's own.
     */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface TreemapChartProps extends ShareChartProps {
    /**
     * `group` (the default) draws each tile in its group's tint with a start edge and its words;
     * `value` draws it on the sequential scale by its value, with no words.
     */
    colourBy?: 'group' | 'value';
    /** The drawing's width before the box is measured, and on a server; 640 when not given. */
    width?: number;
    /** The drawing's height; 360 when not given. */
    height?: number;
}

export type SunburstChartProps = ShareChartProps;
