// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartOther,
    chartShowChart,
    chartShowTable,
    chartTableCaption,
    chartViewLabel,
    statTileRetry,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const pieChart = {
    chartOther,
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartTableCaption,
    statTileRetry,
    pieChartSummary: 'Parts: {count}, in all: {total}',
    pieChartSlice: '{label}: {value}, {share}',
    pieChartTotal: 'Total',
    pieChartOtherHolds: 'Other: {labels}',
    pieChartOtherIncludes: 'Includes {labels}',
    pieChartPart: 'Part',
    pieChartValue: 'Value',
    pieChartShare: 'Share',
    pieChartLeftOut: 'Left out, with no value above zero: {labels}',
} satisfies Partial<UiLabels>;

/** The labels the pie chart family reads, with their English defaults. */
export const PIE_CHART_LABELS = Object.freeze(pieChart);

/** The pie chart family's labels. */
export type PieChartLabels = typeof PIE_CHART_LABELS;
