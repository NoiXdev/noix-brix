import { defineWorkflowCatalogue } from '@noix-dev/brix-core';
import { cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { GanttChart } from './gantt-chart/GanttChart';
import { NetworkGraph } from './network-graph/NetworkGraph';
import { SortableTree } from './sortable-tree/SortableTree';
import { TreeDiagram } from './tree-diagram/TreeDiagram';
import { WorkflowBuilder } from './workflow-builder/WorkflowBuilder';

/*
 * The trees, the plan, the workflow and the graph take an `empty` node, as the chart kinds do
 * (`chartEmptySlot.test.tsx`): with nothing to draw the node stands in for the family's own words,
 * and a node that holds nothing (`false`, `null`, an empty or a blank string) keeps those words
 * (`hasContent`), as an empty Vue slot does.
 */

afterEach(cleanup);

const catalogue = defineWorkflowCatalogue({ triggers: [] });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- five prop types, one table
const families: [string, ComponentType<any>, Record<string, unknown>, string, string][] = [
    ['TreeDiagram', TreeDiagram, { nodes: [] }, 'tree-diagram-empty', 'Nothing to show'],
    ['SortableTree', SortableTree, { rows: [] }, 'sortable-tree-empty', 'Nothing here yet.'],
    ['GanttChart', GanttChart, { tasks: [] }, 'gantt-chart-empty', 'Nothing planned'],
    [
        'WorkflowBuilder',
        WorkflowBuilder,
        {
            catalogue,
            value: {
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
        { value: { version: 1, nodes: [], edges: [] } },
        'network-graph-empty',
        'No data',
    ],
];

const region = (container: HTMLElement, slot: string) =>
    container.querySelector(`[data-slot="${slot}"]`)!;

describe('the empty node of the trees, the plan, the workflow and the graph', () => {
    it.each(families)('%s draws the node in place of its own words', (_, Kind, props, slot) => {
        const { container } = render(
            <Kind label="Workshop" {...props} empty={<p>Nothing on the bench yet</p>} />,
        );
        expect(region(container, slot).textContent).toBe('Nothing on the bench yet');
    });

    it.each(families)(
        '%s keeps its own words for a node that holds nothing',
        (_, Kind, props, slot, words) => {
            for (const nothing of [undefined, null, false, '', '  ']) {
                const { container, unmount } = render(
                    <Kind label="Workshop" {...props} empty={nothing} />,
                );
                expect(region(container, slot).textContent).toContain(words);
                unmount();
            }
        },
    );
});
