import { moveTreeRow } from '@noix-dev/brix-core';
import { useState } from 'react';
import {
    Card,
    CardContent,
    FormField,
    TreeDiagram,
    type TreeDiagramMoveRequest,
    type TreeDiagramNode,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    refuseIntoFleet,
    stockRoom,
    workshopPeople,
} from '../../../playground/src/fixtures/workshopPeople';

export function TreeDiagramView() {
    const [chart, setChart] = useState(workshopPeople);
    const [selected, setSelected] = useState<string | null>('bench');
    const [many, setMany] = useState<string[]>(['jonas', 'ada']);
    const [query, setQuery] = useState('courier');
    const [refused, setRefused] = useState(workshopPeople);
    const [lastOpen, setLastOpen] = useState('');
    const [where, setWhere] = useState<string | null>(null);

    /** The stock room's people fail to load the first time and arrive the second. */
    const [loading, setLoading] = useState<TreeDiagramNode[]>([...workshopPeople, stockRoom]);
    const [tries, setTries] = useState(0);
    const load = (key: string): Promise<void> => {
        const first = tries === 0;
        setTries((now) => now + 1);
        return new Promise((resolve, reject) =>
            setTimeout(() => {
                if (first) {
                    reject(new Error('offline'));
                    return;
                }
                setLoading((now) => [
                    ...now.map((node) => (node.key === key ? { ...node, unloaded: false } : node)),
                    { key: 'noor', parentKey: key, label: 'Noor Haddad', detail: 'Stock keeper' },
                ]);
                resolve();
            }, 1200),
        );
    };
    const refuse = (move: TreeDiagramMoveRequest): string | void => {
        const reason = refuseIntoFleet(refused, move);
        if (reason !== undefined) return reason;
        setRefused((now) => moveTreeRow(now, move));
    };

    return (
        <FamilyPage
            family="tree-diagram"
            crumb="Data · Tree diagram"
            title="Tree diagram"
            lead="A tree drawn as a diagram: the workshop's people as cards, laid out by core's tidy tree
              down, up or across, joined by connectors. The canvas is one tab stop: the arrows walk
              the tree, Space selects, Enter opens a node, and the menu shows the tree from a node.
              The filter hides what it does not find; the plate zooms and fits; below `sm` the
              tree is an indented outline."
            variants={
                <>
                    <DemoBlock
                        title="Down, as cards"
                        note="Repair bench is selected: its ring and its path to the root in `--primary`.
                      A shut branch draws a stub and its count. Hire fleet is locked."
                    >
                        <TreeDiagram
                            className="h-[420px]"
                            label="Workshop people"
                            nodes={chart}
                            selected={selected}
                            onSelectedChange={setSelected}
                            onMove={(move) => setChart((now) => moveTreeRow(now, move))}
                            onNodeOpen={(node) => setLastOpen(`Open ${node.label}`)}
                        />
                        <p
                            data-testid="tree-diagram-last-open"
                            className="mt-2 text-xs text-muted-foreground"
                        >
                            {lastOpen}
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Across, as pills"
                        note="`orientation='across'` and `template='pill'`: the tone is the pill's dot."
                    >
                        <TreeDiagram
                            label="Workshop people, across"
                            orientation="across"
                            template="pill"
                            nodes={workshopPeople}
                            openDepth={3}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Compact, several selected"
                        note="`compact` stacks leaf children under their parent; `selection='multiple'`
                      takes Ctrl, Shift and Ctrl+A."
                    >
                        <TreeDiagram
                            label="Workshop people, compact"
                            compact
                            selection="multiple"
                            nodes={workshopPeople}
                            openDepth={3}
                            minimap
                            selected={many}
                            onSelectedChange={setMany}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Right to left"
                        note="The layout and the menu mirror the inline axis."
                    >
                        <div dir="rtl">
                            <TreeDiagram
                                label="Workshop people, right to left"
                                nodes={workshopPeople}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Filtered"
                        note="Only the hits and what is above them are drawn, the current hit in a
                      `--warning` ring; Enter steps, Escape clears and shuts what it opened."
                    >
                        <TreeDiagram
                            label="Workshop people, filtered"
                            nodes={workshopPeople}
                            query={query}
                            onQueryChange={setQuery}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A branch that loads"
                        note="The stock room asks for its people when it opens: a spinner at its stub, a
                      failed card with Try again the first time."
                    >
                        <TreeDiagram
                            label="Workshop people, loading"
                            nodes={loading}
                            onLoad={load}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A refused move"
                        note="Move a mechanic under Tom Albers: the caller refuses it, and the reason is
                      drawn under the box for 6 seconds."
                    >
                        <TreeDiagram
                            label="Workshop people, the fleet refuses"
                            nodes={refused}
                            openDepth={3}
                            onMove={refuse}
                        />
                    </DemoBlock>
                    <DemoBlock title="In a card, empty" note="One line, or the caller's `empty`.">
                        <Card className="max-w-md">
                            <CardContent>
                                <TreeDiagram label="Nobody yet" surface="card" nodes={[]} />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a form"
                    note="A field's label names the tree through `label`: a tree is not a labelable
                      element. The selection is the field's value."
                >
                    <FormField label="Who signs off the job">
                        {() => (
                            <TreeDiagram
                                label="Who signs off the job"
                                toolbar={false}
                                nodes={workshopPeople}
                                selected={where}
                                onSelectedChange={setWhere}
                            />
                        )}
                    </FormField>
                </DemoBlock>
            }
        />
    );
}
