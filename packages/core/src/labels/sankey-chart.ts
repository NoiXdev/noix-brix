// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    chartEmptyTitle,
    chartLoading,
    chartOther,
    chartShowChart,
    chartShowTable,
    chartTableCaption,
    chartViewLabel,
    statTileRetry,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const sankeyChart = {
    chartShowChart,
    chartShowTable,
    chartViewLabel,
    chartEmptyTitle,
    chartLoading,
    chartTableCaption,
    chartOther,
    statTileRetry,
    sankeyNode: '{label}: {in} in, {out} out',
    sankeyNodeIn: '{label}: {in} in',
    sankeyNodeOut: '{label}: {out} out',
    sankeyFrom: 'From {label}',
    sankeyTo: 'To {label}',
    sankeyLoop: 'A link that loops back is left out',
    sankeySummary: 'Nodes: {nodes}, links: {links}',
    sankeyStatus: '{label}: {flows}',
    sankeyFlowIn: '{value} in, from {links}',
    sankeyFlowOut: '{value} out, to {links}',
    sankeyFlowLink: '{label} {value}',
    sankeyLinkFrom: 'From',
    sankeyLinkTo: 'To',
    sankeyLinkValue: 'Value',
    sankeyOtherNode: '{label} ({other})',
} satisfies Partial<UiLabels>;

/** The labels the sankey family reads, with their English defaults. */
export const SANKEY_CHART_LABELS = Object.freeze(sankeyChart);

/** The sankey family's labels. */
export type SankeyChartLabels = typeof SANKEY_CHART_LABELS;
