import { useState } from 'react';
import type { GanttScale } from '@noix-dev/brix-core';
import { Card, SegmentedChoice } from '@noix-dev/brix-react';
import {
    GanttChart,
    type GanttChartAdd,
    type GanttChartChange,
    type GanttChartLink,
    type GanttChartMove,
    type GanttColumn,
    type GanttTask,
} from '@noix-dev/brix-react/gantt-chart';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    REBUILD_CLOSED,
    REBUILD_TODAY,
    applyRebuildChange,
    rebuildTasks,
} from '../../../playground/src/fixtures/frameRebuild';

const LAST_PICKUP = '2027-01-08';
const NO_TASKS: GanttTask[] = [];
const cardScales: { value: GanttScale; label: string }[] = [
    { value: 'day', label: 'Days' },
    { value: 'week', label: 'Weeks' },
    { value: 'month', label: 'Months' },
];
let added = 0;

export function GanttChartView() {
    // The planner: a change waits a moment, as a save would, and the pickup never moves past
    // 8 January.
    const [tasks, setTasks] = useState<GanttTask[]>(() => rebuildTasks.slice());
    const [selected, setSelected] = useState<string | null>(null);
    const [scale, setScale] = useState<GanttScale>('day');
    const [critical, setCritical] = useState(false);
    const [baseline, setBaseline] = useState(false);
    const [columns, setColumns] = useState<GanttColumn[]>(['start', 'duration']);
    const [answerLine, setAnswerLine] = useState('');
    const [opened, setOpened] = useState('');
    // The job card: the scale is the card's own control, and the chart draws no head.
    const [cardScale, setCardScale] = useState<GanttScale>('week');

    function plan(change: GanttChartChange): Promise<boolean | string> {
        return new Promise((resolve) => {
            setTimeout(() => {
                const pickup = change.pushed.find((each) => each.key === 'ready');
                const label = tasks.find((task) => task.key === change.key)?.label ?? change.key;
                if ((change.key === 'ready' ? change.start : (pickup?.start ?? '')) > LAST_PICKUP) {
                    setAnswerLine(`${label} was not changed: the customer collects by 8 January.`);
                    resolve('the customer collects by 8 January');
                    return;
                }
                setTasks((now) => applyRebuildChange(now, change));
                setAnswerLine(
                    `${label}: ${change.start} to ${change.end}, ${change.pushed.length} pushed.`,
                );
                resolve(true);
            }, 400);
        });
    }
    function link(event: GanttChartLink): void {
        setTasks((now) =>
            now.map((task) =>
                task.key === event.to
                    ? {
                          ...task,
                          dependsOn: [
                              ...(task.dependsOn ?? []),
                              { key: event.from, kind: event.kind, lag: event.lag },
                          ],
                      }
                    : task,
            ),
        );
        setAnswerLine(`${event.to} now depends on ${event.from}.`);
    }
    function move(event: GanttChartMove): void {
        const carried = tasks.find((task) => task.key === event.key);
        if (carried === undefined) return;
        const rest = tasks.filter((task) => task.key !== event.key);
        const siblings = rest.filter((task) => (task.parentKey ?? null) === event.parentKey);
        const before = siblings[event.index];
        const at = before === undefined ? rest.length : rest.indexOf(before);
        rest.splice(at, 0, { ...carried, parentKey: event.parentKey });
        setTasks(rest);
        setAnswerLine(`${carried.label} moved in the plan.`);
    }
    function add(event: GanttChartAdd): void {
        added += 1;
        const siblings = tasks.filter((task) => (task.parentKey ?? null) === event.parentKey);
        const after = siblings[event.index - 1];
        const at = after === undefined ? tasks.length : tasks.indexOf(after) + 1;
        const next = tasks.slice();
        next.splice(at, 0, {
            key: `added-${added}`,
            parentKey: event.parentKey,
            label: event.label,
            start: event.start,
            end: event.end,
        });
        setTasks(next);
        setAnswerLine(`${event.label} added.`);
    }

    return (
        <FamilyPage
            family="gantt-chart"
            crumb="Date & time · Gantt chart"
            title="Gantt chart"
            lead="Tasks in phases over calendar days, with their progress, dependencies, today's line,
              weekends and the days the shop is shut. A plan to read at a glance, and with
              editable, to reschedule by pointer and by keyboard."
            variants={
                <>
                    <DemoBlock
                        title="The frame rebuild"
                        note="Order the frame, wait for it, fit the groupset and true the wheels, then a
                      test ride and the pickup. Drag a bar or a selected bar's edges; or focus a row,
                      press Space and use the arrows: successors are pushed while you carry. The row
                      menu (Shift+F10) changes the progress, links a task or moves it in the plan. A
                      change that pushes the pickup past 8 January is refused with a reason."
                    >
                        <div className="grid gap-2">
                            <GanttChart
                                selected={selected}
                                onSelectedChange={setSelected}
                                scale={scale}
                                onScaleChange={setScale}
                                critical={critical}
                                onCriticalChange={setCritical}
                                baseline={baseline}
                                onBaselineChange={setBaseline}
                                tasks={tasks}
                                label="Frame rebuild"
                                today={REBUILD_TODAY}
                                closed={REBUILD_CLOSED}
                                columns={columns}
                                onColumnsChange={setColumns}
                                editable
                                data-testid="gantt-chart-planner"
                                onChange={plan}
                                onLink={(event) => {
                                    link(event);
                                }}
                                onMove={(event) => {
                                    move(event);
                                }}
                                onAdd={(event) => {
                                    add(event);
                                }}
                                onTaskOpen={(task) => setOpened(task.label)}
                            />
                            <p
                                className="text-sm text-muted-foreground"
                                data-testid="gantt-chart-answer"
                            >
                                {answerLine || 'Change a task to see the answer.'}
                            </p>
                            <p
                                className="text-sm text-muted-foreground"
                                data-testid="gantt-chart-opened"
                            >
                                {opened ? `Opened: ${opened}` : 'Press Enter on a task to open it.'}
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Read only, at the week scale, with the critical path"
                        note="Without editable the chart is a tree to read: the same keys move through
                      it, and Enter opens a task. The critical path's bars take a ring and its
                      connectors are drawn heavier."
                    >
                        <GanttChart
                            tasks={rebuildTasks}
                            label="Frame rebuild, read only"
                            today={REBUILD_TODAY}
                            closed={REBUILD_CLOSED}
                            scale="week"
                            critical
                            toolbar={false}
                            data-testid="gantt-chart-read"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Nothing planned"
                        note="An empty chart says so in the task column."
                    >
                        <GanttChart tasks={NO_TASKS} label="Spring service" today={REBUILD_TODAY} />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="In a job card"
                    note="The card holds its own scale control; with toolbar={false} the chart draws
                      no head and the models are the card's to drive. The column set shows the end
                      and who does each task."
                >
                    <Card className="grid gap-3 p-4">
                        <div className="flex items-center justify-between gap-2">
                            <h3 className="text-sm font-semibold">Job #1042 · Frame rebuild</h3>
                            <SegmentedChoice
                                value={cardScale}
                                onValueChange={setCardScale}
                                options={cardScales}
                                groupLabel="Scale"
                                testidPrefix="gantt-chart-card-scale"
                            />
                        </div>
                        <GanttChart
                            scale={cardScale}
                            onScaleChange={setCardScale}
                            tasks={rebuildTasks}
                            label="Job #1042"
                            today={REBUILD_TODAY}
                            closed={REBUILD_CLOSED}
                            columns={['end', 'assignee']}
                            toolbar={false}
                            data-testid="gantt-chart-card"
                        />
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { GanttChart } from '@noix-dev/brix-react/gantt-chart';

<GanttChart tasks={tasks} label="Frame rebuild" editable
    closed={holidays} onChange={save} onTaskOpen={open} />

\`tasks\` are flat, each under a phase by \`parentKey\`; dates are 'YYYY-MM-DD', the end
inclusive. It is a door: the week start comes from the date fields' calendar, so install
\`react-aria\`, \`react-stately\` and \`@internationalized/date\` as for the date fields.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
