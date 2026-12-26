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
    locationMapZoomIn,
    locationMapZoomOut,
    statTileRetry,
    treeDiagramFit,
    treeDiagramZoom,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording. The zoom
// plate's names are the location map's and the tree diagram's, and the loading, empty, table,
// "Other", Chart and Table and Try again words every chart kind's, shared through `common.ts`.
const networkGraph = {
    networkFilter: 'Filter the nodes',
    networkFilterHits: 'Matches: {count}',
    networkNeighbours: 'And their neighbours',
    networkPathFrom: 'Path from here\u2026',
    networkPathTo: 'Path to {label}',
    networkPathSteps: 'Path from {from} to {to}, steps: {count}',
    networkPathNone: 'No path from {from} to {to}',
    networkFrom: 'From',
    networkTo: 'To',
    networkNode: '{label}, {group}, links: {count}',
    networkNodeNoGroup: '{label}, links: {count}',
    networkNodeLinks: '{node}, to {labels}',
    networkLinks: 'Links',
    networkTableNode: 'Node',
    networkTableGroup: 'Group',
    networkGoToNeighbour: 'Go to a neighbour',
    networkShowNeighbours: 'Show its neighbours',
    networkPathClear: 'Clear the path',
    networkPathHint: 'Arrows choose a node, Enter draws the path, Escape cancels',
    networkMenu: 'Actions for {label}',
    networkGroups: 'Groups',
    networkMinimap: 'Overview',
    networkSummary: 'Nodes: {nodes}, links: {links}',
    networkLayout: 'Layout',
    networkLayoutFree: 'Free',
    networkLayoutForce: 'Force',
    networkLayoutLayered: 'Layered',
    networkAroundClear: 'Show every node',
    chartLoading,
    chartEmptyTitle,
    chartTableCaption,
    chartOther,
    chartViewLabel,
    chartShowChart,
    chartShowTable,
    statTileRetry,
    locationMapZoomIn,
    locationMapZoomOut,
    treeDiagramFit,
    treeDiagramZoom,
} satisfies Partial<UiLabels>;

/** The labels the network graph family reads, with their English defaults. */
export const NETWORK_GRAPH_LABELS = Object.freeze(networkGraph);

/** The network graph family's labels. */
export type NetworkGraphLabels = typeof NETWORK_GRAPH_LABELS;
