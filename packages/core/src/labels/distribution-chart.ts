// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartShowChart,
    chartShowTable,
    chartTableCaption,
    chartViewLabel,
    statTileRetry,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const distributionChart = {
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartTableCaption,
    statTileRetry,
    boxPlotMedian: 'Median',
    boxPlotMiddle: 'Middle half',
    boxPlotWhiskers: 'Whiskers',
    boxPlotOutliers: 'Outliers',
    boxPlotNone: 'none',
    boxPlotGroup: '{label}: median {median}, middle half {low} to {high}',
    boxPlotRange: '{low} to {high}',
    boxPlotSummary: 'Groups: {count}',
    boxPlotGroupHead: 'Group',
    histogramBin: '{from} to {to}',
    histogramBinHead: 'Bin',
    histogramBinName: '{range}: count {count}, {share}',
    histogramCount: 'Count',
    histogramShare: 'Share',
    histogramSummary: 'Values: {count}, bins: {bins}',
} satisfies Partial<UiLabels>;

/** The labels the distribution chart family reads, with their English defaults. */
export const DISTRIBUTION_CHART_LABELS = Object.freeze(distributionChart);

/** The distribution chart family's labels. */
export type DistributionChartLabels = typeof DISTRIBUTION_CHART_LABELS;
