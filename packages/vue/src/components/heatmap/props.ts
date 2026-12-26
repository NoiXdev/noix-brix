// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';
import type { CalendarHeatmapDays, HeatmapCategory } from './heatmapTypes';

export interface CalendarHeatmapProps {
    /** The chart's name, which the grid, the table's caption and the summary carry. */
    label: string;
    /** Each day's value, 'YYYY-MM-DD' to a number or `null` (no data). */
    days: CalendarHeatmapDays;
    /** The range's first day, 'YYYY-MM-DD', drawn. */
    start: string;
    /** The range's last day, 'YYYY-MM-DD', drawn: the newest week is scrolled into view. */
    end: string;
    /** The weekday of the first row, 0 Sunday to 6 Saturday; 1, Monday, when not given. */
    weekStart?: number;
    /** Three rising upper bounds of the first three steps; equal ranges when not given. */
    thresholds?: number[];
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** The value's name, in the readout and the table's head; "Value" when not given. */
    valueLabel?: string;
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
     * The locale dates and numbers are written in; the provided language
     * (`createUiLanguage`) when not given, else the runtime's own.
     */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface MatrixHeatmapProps {
    /** The chart's name, which the grid, the table's caption and the summary carry. */
    label: string;
    /** The rows, top to bottom. */
    rows: HeatmapCategory[];
    /** The columns, in the reading direction. */
    columns: HeatmapCategory[];
    /** The values, row-major (`row * columns.length + column`), a number or `null`. */
    values: Array<number | null>;
    /** Prints each value above zero on a card plate over its cell. */
    showValues?: boolean;
    /** Three rising upper bounds of the first three steps; equal ranges when not given. */
    thresholds?: number[];
    /** Turns a value into text; the number in `locale` when not given. */
    formatValue?: (value: number) => string;
    /** The value's name, in the readout; "Value" when not given. */
    valueLabel?: string;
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
     * The locale numbers are written in; the provided language (`createUiLanguage`) when
     * not given, else the runtime's own.
     */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}
