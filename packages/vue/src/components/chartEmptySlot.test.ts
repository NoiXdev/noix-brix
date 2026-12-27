import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Comment, createTextVNode, h, type Component } from 'vue';
import ScatterChart from './chart/ScatterChart.vue';
import BoxPlot from './distribution-chart/BoxPlot.vue';
import Histogram from './distribution-chart/Histogram.vue';
import FunnelChart from './funnel-chart/FunnelChart.vue';
import CalendarHeatmap from './heatmap/CalendarHeatmap.vue';
import MatrixHeatmap from './heatmap/MatrixHeatmap.vue';
import PieChart from './pie-chart/PieChart.vue';
import RadarChart from './radar-chart/RadarChart.vue';
import SankeyChart from './sankey-chart/SankeyChart.vue';
import SunburstChart from './treemap-chart/SunburstChart.vue';
import TreemapChart from './treemap-chart/TreemapChart.vue';
import WaterfallChart from './waterfall-chart/WaterfallChart.vue';

/*
 * Every stage-25 chart kind takes an `empty` slot, as the line chart and the data table do: with
 * nothing to draw, the slot's content stands in for the standard empty state, and without the slot
 * the standard words stay, as they do for a slot of only whitespace or comments (`hasContent`, the
 * line chart's rule). No summary, status line or table is drawn either way.
 */

// The scatter chart reads its roles as it computes, empty or not.
const PALETTE = ['--card', '--border', '--muted-foreground', '--ring', '--series-1'];
beforeEach(() => {
    for (const name of PALETTE) document.documentElement.style.setProperty(name, '#555555');
});
afterEach(() => {
    for (const name of PALETTE) document.documentElement.style.removeProperty(name);
});

const root = { id: 'stock', label: 'Stock', children: [] };
const kinds: [string, Component, Record<string, unknown>][] = [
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

describe('the empty slot of the stage-25 chart kinds', () => {
    it.each(kinds)('%s draws the slot in place of the standard empty state', (_, kind, props) => {
        const wrapper = mount(kind, {
            props: { label: 'Parts on the shelf', ...props },
            slots: { empty: () => h('p', { 'data-testid': 'own' }, 'No parts counted yet') },
        });
        expect(wrapper.find('[data-testid="own"]').text()).toBe('No parts counted yet');
        expect(wrapper.find('[data-slot="empty-state"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot$="-summary"]').exists()).toBe(false);
        expect(wrapper.find('[role="status"]').exists()).toBe(false);
        expect(wrapper.find('table').exists()).toBe(false);
    });

    it.each(kinds)('%s keeps the standard empty state without the slot', (_, kind, props) => {
        const wrapper = mount(kind, { props: { label: 'Parts on the shelf', ...props } });
        expect(wrapper.find('[data-slot="empty-state"]').exists()).toBe(true);
        expect(wrapper.text()).toContain('No data');
        expect(wrapper.find('[data-slot$="-summary"]').exists()).toBe(false);
    });

    it.each(kinds)(
        '%s keeps the standard empty state for a slot that holds nothing',
        (_, kind, props) => {
            for (const nothing of [
                () => createTextVNode(''),
                () => createTextVNode('  '),
                () => h(Comment, 'none'),
            ]) {
                const wrapper = mount(kind, {
                    props: { label: 'Parts on the shelf', ...props },
                    slots: { empty: nothing },
                });
                expect(wrapper.find('[data-slot="empty-state"]').exists()).toBe(true);
                expect(wrapper.text()).toContain('No data');
                wrapper.unmount();
            }
        },
    );
});
