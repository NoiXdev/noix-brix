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
const waterfallChart = {
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartTableCaption,
    statTileRetry,
    waterfallStepHead: 'Step',
    waterfallChange: 'Change',
    waterfallRunningTotal: 'Running total',
    waterfallRise: 'Adds',
    waterfallFall: 'Takes off',
    waterfallTotal: 'Total',
    waterfallStepName: '{label}: {change}, running total {total}',
    waterfallTotalName: '{label}: total {total}',
    waterfallSummary: 'Steps: {count}, ending at {total}.',
} satisfies Partial<UiLabels>;

/** The labels the waterfall chart family reads, with their English defaults. */
export const WATERFALL_CHART_LABELS = Object.freeze(waterfallChart);

/** The waterfall chart family's labels. */
export type WaterfallChartLabels = typeof WATERFALL_CHART_LABELS;
