import { defineWorkflowCatalogue } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { Comment, createTextVNode, h, type Component } from 'vue';
import GanttChart from './gantt-chart/GanttChart.vue';
import NetworkGraph from './network-graph/NetworkGraph.vue';
import SortableTree from './sortable-tree/SortableTree.vue';
import TreeDiagram from './tree-diagram/TreeDiagram.vue';
import WorkflowBuilder from './workflow-builder/WorkflowBuilder.vue';

/*
 * The trees, the plan, the workflow and the graph take an `empty` slot, as the chart kinds do
 * (`chartEmptySlot.test.ts`): with nothing to draw the slot's content stands in for the family's
 * own words, and a slot of nothing, only whitespace or only a comment keeps those words
 * (`hasContent`, the line chart's rule).
 */

const catalogue = defineWorkflowCatalogue({ triggers: [] });
const families: [string, Component, Record<string, unknown>, string, string][] = [
    ['TreeDiagram', TreeDiagram, { nodes: [] }, 'tree-diagram-empty', 'Nothing to show'],
    ['SortableTree', SortableTree, { rows: [] }, 'sortable-tree-empty', 'Nothing here yet.'],
    ['GanttChart', GanttChart, { tasks: [] }, 'gantt-chart-empty', 'Nothing planned'],
    [
        'WorkflowBuilder',
        WorkflowBuilder,
        {
            catalogue,
            modelValue: {
                version: 1,
                trigger: { key: 't', kind: 'trigger', type: 'job.done' },
                steps: [],
            },
        },
        'workflow-empty',
        'No steps yet',
    ],
    [
        'NetworkGraph',
        NetworkGraph,
        { modelValue: { version: 1, nodes: [], edges: [] } },
        'network-graph-empty',
        'No data',
    ],
];

describe('the empty slot of the trees, the plan, the workflow and the graph', () => {
    it.each(families)('%s draws the slot in place of its own words', (_, kind, props, slot) => {
        const wrapper = mount(kind, {
            props: { label: 'Workshop', ...props },
            slots: { empty: () => h('p', { 'data-testid': 'own' }, 'Nothing on the bench yet') },
        });
        expect(wrapper.get(`[data-slot="${slot}"]`).text()).toBe('Nothing on the bench yet');
    });

    it.each(families)(
        '%s keeps its own words for a slot that holds nothing',
        (_, kind, props, slot, words) => {
            for (const nothing of [
                () => null,
                () => createTextVNode(''),
                () => createTextVNode('  '),
                () => h(Comment, 'none'),
            ]) {
                const wrapper = mount(kind, {
                    props: { label: 'Workshop', ...props },
                    slots: { empty: nothing },
                });
                expect(wrapper.get(`[data-slot="${slot}"]`).text()).toContain(words);
                wrapper.unmount();
            }
        },
    );
});
