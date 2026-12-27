import type { GraphChange, GraphDocument, GraphLoadReport } from '@noix-dev/brix-core';
import { useState } from 'react';
import { Card, CardContent, FormField, NetworkGraph } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { brokenMap, partsMap, repairFlow } from '../../../playground/src/fixtures/partsMap';

export function NetworkGraphView() {
    const [selected, setSelected] = useState<string[]>(['tube']);
    const [path, setPath] = useState<[string, string] | null>(['road', 'motor']);
    const [query, setQuery] = useState('brake');
    const [lastPress, setLastPress] = useState('');
    const [reported, setReported] = useState('');
    const [failed, setFailed] = useState(true);
    const [reorder, setReorder] = useState<string[]>([]);
    const [edited, setEdited] = useState<GraphDocument>(partsMap);
    const [lastChange, setLastChange] = useState('');
    const onEdit = (change: GraphChange) =>
        setLastChange(`${change.kind}: ${change.keys.join(', ')}`);
    const onReport = (found: GraphLoadReport) =>
        setReported(
            `Missing ends: ${found.missingEnds.join(', ')}; used twice: ${found.duplicateNodes.join(', ')}`,
        );

    return (
        <FamilyPage
            family="network-graph"
            crumb="Data · Network graph"
            title="Network graph"
            lead="Free nodes and the links between them, read: the workshop's parts map. The head
              chooses the layout: Free keeps every stored place, Force and Layered lay the graph out
              again. The canvas is one tab stop: an arrow goes to the nearest node that way, Enter
              selects, and the menu draws a path or shows a node's neighbours. A table holds the
              same graph, and a phone draws it first."
            variants={
                <>
                    <DemoBlock
                        title="The parts map"
                        note="The free layout, every group a series role and its dot. Inner tube is
                      selected; the link widths follow `weight`."
                    >
                        <NetworkGraph
                            className="h-[440px]"
                            label="Parts map"
                            value={partsMap}
                            selected={selected}
                            onSelectedChange={setSelected}
                            minimap
                            onNodePress={(node) => setLastPress(`Pressed ${node.label}`)}
                        />
                        <p
                            data-testid="network-graph-last-press"
                            className="mt-2 text-xs text-muted-foreground"
                        >
                            {lastPress}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Layered, directed"
                        note="Layered, with `orientation='across'`: a repair's order, arrowheads on
                      every link, and a loop back from the test ride."
                    >
                        <NetworkGraph
                            label="Repair flow"
                            defaultLayout="layered"
                            orientation="across"
                            value={repairFlow}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Editable"
                        note="`editable`: Add a node, a double press on the canvas, Rename, Link to…, a
                      drag from the selected node's end dot, Space to lift a node and the arrows
                      to move it, Remove, and undo with Ctrl+Z."
                    >
                        <NetworkGraph
                            className="h-[440px]"
                            label="Parts map, editable"
                            value={edited}
                            onValueChange={setEdited}
                            onEdit={onEdit}
                            editable
                        />
                        <p
                            data-testid="network-graph-last-change"
                            className="mt-2 text-xs text-muted-foreground"
                        >
                            {lastChange}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Chart or table"
                        note="`table='toggle'`: the Chart and Table choice draws the table in the canvas's
                      place."
                    >
                        <NetworkGraph
                            label="Parts map, chart or table"
                            value={partsMap}
                            table="toggle"
                        />
                    </DemoBlock>
                    <DemoBlock title="Right to left" note="The layout and the arrow keys mirror.">
                        <div dir="rtl">
                            <NetworkGraph label="Parts map, right to left" value={partsMap} />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="A path"
                        note="The fewest links from Road bike to Hub motor, in `--primary`, its ends badged
                      From and To. The menu's Path from here… draws another."
                    >
                        <NetworkGraph
                            label="Parts map, a path"
                            value={partsMap}
                            path={path}
                            onPathChange={setPath}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Filtered"
                        note="Only the hits and their neighbours are drawn, the hits underlined."
                    >
                        <NetworkGraph
                            label="Parts map, filtered"
                            value={partsMap}
                            query={query}
                            onQueryChange={setQuery}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Links that name no node"
                        note="They are drawn nowhere and reported once, after the graph mounts."
                    >
                        <NetworkGraph
                            label="Seat parts"
                            value={brokenMap}
                            toolbar={false}
                            onLoadReport={onReport}
                        />
                        <p
                            data-testid="network-graph-report"
                            className="mt-2 text-xs text-muted-foreground"
                        >
                            {reported}
                        </p>
                    </DemoBlock>
                    <DemoBlock title="Loading" note="The box's skeleton, `aria-busy`.">
                        <NetworkGraph label="Parts map, loading" value={partsMap} loading />
                    </DemoBlock>
                    <DemoBlock title="Failed" note="The caller's line and Try again.">
                        <NetworkGraph
                            label="Parts map, failed"
                            value={partsMap}
                            error={failed ? 'The parts map could not load.' : null}
                            onRetry={() => setFailed(false)}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="In a card, empty"
                        note="One line, or the caller's `empty` slot."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <NetworkGraph
                                    label="No parts yet"
                                    surface="card"
                                    value={{ version: 1, nodes: [], edges: [] }}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a form"
                    note="A field's label names the graph through `label`: a group is not a labelable
                      element. The selection is the field's value."
                >
                    <FormField label="Parts to reorder">
                        {() => (
                            <NetworkGraph
                                label="Parts to reorder"
                                selection="multiple"
                                toolbar={false}
                                value={partsMap}
                                selected={reorder}
                                onSelectedChange={setReorder}
                            />
                        )}
                    </FormField>
                </DemoBlock>
            }
        />
    );
}
