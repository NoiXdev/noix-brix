// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    chartEmptyTitle,
    chartLoading,
    chartShowChart,
    chartShowTable,
    chartTableCaption,
    chartViewLabel,
    statTileRetry,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const chart = {
    lineChartSummary: '{start} to {end}, {count} series',
    lineChartSeries: 'Series',
    lineChartEmptyTitle: 'No data in this window',
    lineChartReadout: '{time}: {values}',
    lineChartRange: '{low} to {high}',
    lineChartReadoutRange: '{label} {value}, {range}',
    lineChartSummaryRange: '{summary}; a range is shown for {series}',
    stackedBarChartTotal: 'Total',
    comboChartIncomplete: 'Incomplete',
    comboChartIncompleteCategory: '{label} (incomplete)',
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartTableCaption,
    statTileRetry,
    scatterChartSummary: 'Points: {count}, series: {series}',
    scatterChartPoint: '{label}: {x}, {y}',
    scatterChartPointSize: '{label}: {x}, {y}, {size}',
    scatterChartSize: 'Size',
    scatterChartPointHead: 'Point',
    scatterChartPointName: '{point} · {series}',
    scatterChartPointSpoken: '{point}, {series}',
    scatterChartSizeRange: '{min} · {max}',
} satisfies Partial<UiLabels>;

/** The labels the chart family reads, with their English defaults. */
export const CHART_LABELS = Object.freeze(chart);

/** The chart family's labels. */
export type ChartLabels = typeof CHART_LABELS;
