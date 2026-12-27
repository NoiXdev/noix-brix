import { cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ScatterChart } from './chart/ScatterChart';
import { BoxPlot } from './distribution-chart/BoxPlot';
import { Histogram } from './distribution-chart/Histogram';
import { FunnelChart } from './funnel-chart/FunnelChart';
import { CalendarHeatmap } from './heatmap/CalendarHeatmap';
import { MatrixHeatmap } from './heatmap/MatrixHeatmap';
import { PieChart } from './pie-chart/PieChart';
import { RadarChart } from './radar-chart/RadarChart';
import { SankeyChart } from './sankey-chart/SankeyChart';
import { SunburstChart } from './treemap-chart/SunburstChart';
import { TreemapChart } from './treemap-chart/TreemapChart';
import { WaterfallChart } from './waterfall-chart/WaterfallChart';

/*
 * Every stage-25 chart kind takes an `empty` node, as the line chart and the data table do: with
 * nothing to draw, the node stands in for the standard empty state, and without it (or with a node
 * that holds nothing) the standard words stay. No summary, status line or table is drawn either way.
 */

// The scatter chart reads its roles as it computes, empty or not.
const PALETTE = ['--card', '--border', '--muted-foreground', '--ring', '--series-1'];
beforeEach(() => {
    for (const name of PALETTE) document.documentElement.style.setProperty(name, '#555555');
});
afterEach(() => {
    cleanup();
    for (const name of PALETTE) document.documentElement.style.removeProperty(name);
});

const root = { id: 'stock', label: 'Stock', children: [] };
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- twelve prop types, one table
const kinds: [string, ComponentType<any>, Record<string, unknown>][] = [
    ['PieChart', PieChart, { slices: [] }],
    ['CalendarHeatmap', CalendarHeatmap, { days: [], start: '2026-11-01', end: '2026-11-30' }],
    ['MatrixHeatmap', MatrixHeatmap, { rows: [], columns: [], values: [] }],
    ['TreemapChart', TreemapChart, { root }],
    ['SunburstChart', SunburstChart, { root }],
    ['SankeyChart', SankeyChart, { nodes: [], links: [] }],
    ['RadarChart', RadarChart, { axes: [], series: [] }],
    ['ScatterChart', ScatterChart, { series: [] }],
    ['BoxPlot', BoxPlot, { groups: [] }],
    ['Histogram', Histogram, { values: [] }],
    ['FunnelChart', FunnelChart, { steps: [] }],
    ['WaterfallChart', WaterfallChart, { steps: [] }],
];

describe('the empty node of the stage-25 chart kinds', () => {
    it.each(kinds)('%s draws the node in place of the standard empty state', (_, Kind, props) => {
        const { container, getByTestId } = render(
            <Kind
                label="Parts on the shelf"
                {...props}
                empty={<p data-testid="own">No parts counted yet</p>}
            />,
        );
        expect(getByTestId('own').textContent).toBe('No parts counted yet');
        expect(container.querySelector('[data-slot="empty-state"]')).toBeNull();
        expect(container.querySelector('[data-slot$="-summary"]')).toBeNull();
        expect(container.querySelector('[role="status"]')).toBeNull();
        expect(container.querySelector('table')).toBeNull();
    });

    it.each(kinds)('%s keeps the standard empty state without the node', (_, Kind, props) => {
        for (const empty of [undefined, null, '']) {
            const { container, unmount } = render(
                <Kind label="Parts on the shelf" {...props} empty={empty} />,
            );
            expect(container.querySelector('[data-slot="empty-state"]')).not.toBeNull();
            expect(container.textContent).toContain('No data');
            expect(container.querySelector('[data-slot$="-summary"]')).toBeNull();
            unmount();
        }
    });
});
