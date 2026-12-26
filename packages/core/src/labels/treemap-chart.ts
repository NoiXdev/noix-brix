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
const treemapChart = {
    chartOther,
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartMarkPosition,
    chartTableCaption,
    statTileRetry,
    treemapUp: 'Up a level',
    treemapPath: 'Levels',
    treemapTile: '{label}: {value}, {share}',
    treemapHolds: 'Inside: {count}',
    sunburstCentreUp: 'Go up to {label}',
    treemapSummary: 'Parts: {count}, in all: {total}',
    treemapOtherIncludes: 'Includes {labels}',
    treemapPart: 'Part',
    treemapGroup: 'Group',
    treemapValue: 'Value',
    treemapShare: 'Share',
} satisfies Partial<UiLabels>;

/** The labels the treemap chart family reads, with their English defaults. */
export const TREEMAP_CHART_LABELS = Object.freeze(treemapChart);

/** The treemap chart family's labels. */
export type TreemapChartLabels = typeof TREEMAP_CHART_LABELS;
