import type { WorkflowChange, WorkflowDocument, WorkflowProblem } from '@noix-dev/brix-core';
import { useState, type FormEvent } from 'react';
import { Button } from '@noix-dev/brix-react';
import { WorkflowBuilder } from '@noix-dev/brix-react/workflow-builder';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    pickUpRun,
    pickUpWorkflow,
    unfinishedWorkflow,
    workshopCatalogue,
} from '../../../playground/src/fixtures/workshopWorkflow';

const shown = pickUpWorkflow();
const newer = { ...pickUpWorkflow(), version: 2 };

export function WorkflowBuilderView() {
    const [main, setMain] = useState<WorkflowDocument>(pickUpWorkflow);
    const [lastChange, setLastChange] = useState<WorkflowChange | null>(null);
    const [canvas, setCanvas] = useState<WorkflowDocument>(() => ({
        ...pickUpWorkflow(),
        view: { presentation: 'canvas', zoom: 1, x: 0, y: 0 },
    }));
    const [rtl, setRtl] = useState<WorkflowDocument>(pickUpWorkflow);
    const [unfinished, setUnfinished] = useState<WorkflowDocument>(unfinishedWorkflow);
    const [problems, setProblems] = useState<WorkflowProblem[]>([]);
    const [turnedOn, setTurnedOn] = useState(false);

    function turnOn(event: FormEvent): void {
        event.preventDefault();
        setTurnedOn(true);
    }

    return (
        <FamilyPage
            family="workflow-builder"
            crumb="Data · Workflow builder"
            title="Workflow builder"
            lead="A trigger and its steps, with conditions, loops, waits, parallel paths and an end,
              edited in an outline and on a canvas over one plain object that holds the positions
              too. A load writes nothing; every change is one update with its kind."
            variants={
                <>
                    <DemoBlock
                        title="In a card"
                        note="The approved sample: parts that have to arrive, then a text or an email. The
                      object below is what the application saves; the keys the builder does not
                      know stay where they were."
                    >
                        <div className="grid gap-3">
                            <WorkflowBuilder
                                value={main}
                                catalogue={workshopCatalogue}
                                label="Pick-up messages"
                                onValueChange={(next, change) => {
                                    setMain(next);
                                    setLastChange(change);
                                }}
                            />
                            <p
                                data-testid="workflow-last-change"
                                className="text-xs text-muted-foreground"
                            >
                                {lastChange === null
                                    ? 'Nothing changed yet'
                                    : `Last change: ${lastChange.kind}`}
                            </p>
                            <pre
                                data-testid="workflow-saved"
                                className="max-h-64 overflow-auto rounded-lg bg-muted p-3 text-xs"
                            >
                                {JSON.stringify(main, null, 2)}
                            </pre>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="On the canvas"
                        note="The same object as blocks at their positions; a step with none is placed
                      beside the one before it and badged Placed. Alt with an arrow nudges a block."
                    >
                        <WorkflowBuilder
                            value={canvas}
                            onValueChange={setCanvas}
                            catalogue={workshopCatalogue}
                            label="Pick-up messages on the canvas"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Right to left"
                        note="The outline and the carry follow the reading direction."
                    >
                        <div dir="rtl">
                            <WorkflowBuilder
                                value={rtl}
                                onValueChange={setRtl}
                                catalogue={workshopCatalogue}
                                surface="page"
                                label="Pick-up messages, right to left"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Read only, with a run"
                        note="A run read from the application's engine, drawn on top and never written."
                    >
                        <WorkflowBuilder
                            value={shown}
                            catalogue={workshopCatalogue}
                            run={pickUpRun}
                            readonly
                            label="Last run"
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="A newer version"
                        note="An object a newer builder wrote is drawn read-only under a neutral notice."
                    >
                        <WorkflowBuilder
                            value={newer}
                            catalogue={workshopCatalogue}
                            label="Written elsewhere"
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Turning a workflow on"
                    note="A text with no message and a step whose type is gone: each is named on its row
                      and listed above, a link that opens the step. The page keeps Turn on
                      disabled, with its reason, while the builder reports problems."
                >
                    <form className="grid gap-2" onSubmit={turnOn}>
                        <WorkflowBuilder
                            value={unfinished}
                            onValueChange={setUnfinished}
                            catalogue={workshopCatalogue}
                            label="Unfinished messages"
                            onProblems={setProblems}
                        />
                        <div className="flex items-center gap-2">
                            <Button
                                type="submit"
                                size="sm"
                                disabledReason={
                                    problems.length > 0 ? 'Fix the problems first' : undefined
                                }
                            >
                                Turn on
                            </Button>
                            <span
                                data-testid="workflow-problem-count"
                                className="text-xs text-muted-foreground"
                            >
                                {turnedOn ? 'Turned on' : `Problems reported: ${problems.length}`}
                            </span>
                        </div>
                    </form>
                </DemoBlock>
            }
        />
    );
}
