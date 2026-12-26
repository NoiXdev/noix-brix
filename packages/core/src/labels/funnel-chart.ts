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
const funnelChart = {
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartTableCaption,
    statTileRetry,
    funnelStepHead: 'Step',
    funnelValue: 'Value',
    funnelOfPrevious: 'Of the step before',
    funnelOfFirst: 'Of the first step',
    funnelRowShare: '{share} of the step before',
    funnelStepName: '{label}: {value}',
    funnelSummary: 'Steps: {count}.',
    funnelLarger: 'A step is larger than the one before.',
} satisfies Partial<UiLabels>;

/** The labels the funnel chart family reads, with their English defaults. */
export const FUNNEL_CHART_LABELS = Object.freeze(funnelChart);

/** The funnel chart family's labels. */
export type FunnelChartLabels = typeof FUNNEL_CHART_LABELS;
