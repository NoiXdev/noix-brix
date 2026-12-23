// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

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
} satisfies Partial<UiLabels>;

/** The labels the chart family reads, with their English defaults. */
export const CHART_LABELS = Object.freeze(chart);

/** The chart family's labels. */
export type ChartLabels = typeof CHART_LABELS;
