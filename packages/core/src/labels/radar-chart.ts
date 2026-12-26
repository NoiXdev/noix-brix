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
const radarChart = {
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartTableCaption,
    statTileRetry,
    radarChartSummary: 'Axes: {axes}, series: {count}',
    radarChartAxis: '{axis}: {values}',
    radarChartOf: '{value} of {max}',
    radarChartSeries: 'Series',
    radarChartAxisHead: 'Axis',
} satisfies Partial<UiLabels>;

/** The labels the radar chart family reads, with their English defaults. */
export const RADAR_CHART_LABELS = Object.freeze(radarChart);

/** The radar chart family's labels. */
export type RadarChartLabels = typeof RADAR_CHART_LABELS;
