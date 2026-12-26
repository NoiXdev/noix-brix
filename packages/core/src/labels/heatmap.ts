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
const heatmap = {
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartTableCaption,
    statTileRetry,
    heatmapLess: 'Less',
    heatmapMore: 'More',
    heatmapNoData: 'No data',
    heatmapDay: '{date}: {value}',
    heatmapCell: '{row}, {column}: {value}',
    heatmapCellHeading: '{row}, {column}',
    heatmapStep: 'Step: {from} to {to} of {max}',
    heatmapSummary: '{start} to {end}, days with data: {count}',
    heatmapMatrixSummary: 'Rows: {rows}, columns: {columns}, the most: {max}',
    heatmapDate: 'Day',
    heatmapValue: 'Value',
} satisfies Partial<UiLabels>;

/** The labels the heatmap family reads, with their English defaults. */
export const HEATMAP_LABELS = Object.freeze(heatmap);

/** The heatmap family's labels. */
export type HeatmapLabels = typeof HEATMAP_LABELS;
