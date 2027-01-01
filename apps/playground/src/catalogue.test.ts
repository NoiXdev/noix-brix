import { describe, expect, test } from 'vitest';
import { catalogue, familyCount, shippedCount } from './catalogue';
import facts from './facts.generated.json';
import { routes } from './routes';

const allEntries = () => catalogue.flatMap((group) => group.entries);

describe('the catalogue', () => {
    test('holds every family in the catalogue', () => {
        expect(familyCount).toBe(139);
        expect(shippedCount).toBe(139);
    });

    test('has a page for each of the twenty-one data families', () => {
        const data = catalogue.find((group) => group.title === 'Data');
        expect(data?.entries).toEqual([
            { name: 'Data table', status: 'shipped', route: 'data-table' },
            { name: 'Tile grid', status: 'shipped', route: 'tile-grid' },
            { name: 'Chart', status: 'shipped', route: 'chart' },
            { name: 'Segmented bar', status: 'shipped', route: 'segmented-bar' },
            { name: 'Pie chart', status: 'shipped', route: 'pie-chart' },
            { name: 'Heatmap', status: 'shipped', route: 'heatmap' },
            { name: 'Treemap and sunburst', status: 'shipped', route: 'treemap-chart' },
            { name: 'Sankey chart', status: 'shipped', route: 'sankey-chart' },
            { name: 'Radar chart', status: 'shipped', route: 'radar-chart' },
            { name: 'Distribution chart', status: 'shipped', route: 'distribution-chart' },
            { name: 'Funnel chart', status: 'shipped', route: 'funnel-chart' },
            { name: 'Waterfall chart', status: 'shipped', route: 'waterfall-chart' },
            { name: 'Meter', status: 'shipped', route: 'meter' },
            { name: 'Sparkline', status: 'shipped', route: 'sparkline' },
            { name: 'Stat tile', status: 'shipped', route: 'stat-tile' },
            { name: 'JSON viewer', status: 'shipped', route: 'json-viewer' },
            { name: 'Diff view', status: 'shipped', route: 'diff-view' },
            { name: 'Log viewer', status: 'shipped', route: 'log-viewer' },
            { name: 'Filter menu', status: 'shipped', route: 'filter-check-menu' },
            { name: 'Sortable list', status: 'shipped', route: 'sortable-list' },
            { name: 'Sortable tree', status: 'shipped', route: 'sortable-tree' },
            { name: 'Tree diagram', status: 'shipped', route: 'tree-diagram' },
            { name: 'Network graph', status: 'shipped', route: 'network-graph' },
            { name: 'Board', status: 'shipped', route: 'board' },
            { name: 'Dashboard grid', status: 'shipped', route: 'dashboard-grid' },
            { name: 'Filter bar', status: 'shipped', route: 'filter-bar' },
            { name: 'Rule builder', status: 'shipped', route: 'rule-builder' },
            { name: 'Workflow builder', status: 'shipped', route: 'workflow-builder' },
            { name: 'Message list', status: 'shipped', route: 'message-list' },
            { name: 'Message reader', status: 'shipped', route: 'message-reader' },
        ]);
    });

    test('shipped entries number the families that have generated facts', () => {
        // The spec's sentence "the catalogue's shipped entries also number" is this equality.
        expect(shippedCount).toBe(Object.keys(facts).length);
    });

    test('gives a route to every shipped entry and to nothing else', () => {
        for (const { name, status, route } of allEntries()) {
            expect(Boolean(route), `${name} is ${status}`).toBe(status === 'shipped');
        }
    });

    test('names only routes that exist, and leaves no route unlisted', () => {
        const declared = new Set(routes.map((route) => route.name));
        const listed = new Set(allEntries().flatMap((entry) => (entry.route ? [entry.route] : [])));
        expect([...listed].filter((name) => !declared.has(name))).toEqual([]);
        expect([...declared].filter((name) => !listed.has(name))).toEqual([]);
    });

    test('lists twelve groups, and only the page groups stay out of the family count', () => {
        expect(catalogue).toHaveLength(12);
        expect(catalogue.filter((group) => group.pages).map((group) => group.title)).toEqual([
            'Foundations',
            'Patterns',
        ]);
        expect(allEntries()).toHaveLength(145);
    });
});
