import { useState } from 'react';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Input,
    Label,
} from '@noix-dev/brix-react';
import { BarChart, StackedBarChart } from '@noix-dev/brix-react/chart';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { type JobStage, repairJobs, stageLabels } from '../../../playground/src/fixtures/workshop';

/**
 * Both charts paint to a canvas, which the contrast walk cannot read: the page's job is to show
 * them with their legend and tick labels so a person can measure what is drawn, in every theme,
 * mode and density. One chart takes a single series; the stacked one takes five, which is the
 * whole palette.
 *
 * The data is built once, at module scope, from the same fixtures the Vue page reads, so every
 * render hands the charts the same arrays and they redraw only when the appearance moves.
 */
const mechanics = [...new Set(repairJobs.map((job) => job.mechanic))].sort();

const hoursBooked = mechanics.map((name) =>
    repairJobs.filter((job) => job.mechanic === name).reduce((sum, job) => sum + job.hours, 0),
);

// Five stages, one series each. Cancelled jobs are left out: that would be a sixth series.
const stages: JobStage[] = ['intake', 'in-workshop', 'waiting-for-part', 'ready', 'collected'];
const jobsByStage = stages.map((stage) => ({
    label: stageLabels[stage],
    values: mechanics.map(
        (name) => repairJobs.filter((job) => job.mechanic === name && job.stage === stage).length,
    ),
}));

export function ChartView() {
    const [week, setWeek] = useState('Week 47');

    return (
        <FamilyPage
            family="chart"
            crumb="Data · Chart"
            title="Chart"
            lead="Two bar charts drawn to a canvas, behind their own entry point so an application that
              draws none carries none of the charting library. Every colour is a role read out of the
              stylesheet and resolved to a value the canvas can paint, again whenever the appearance
              changes: the bars take a role by name, the stacked chart takes the series palette by
              position."
            variants={
                <>
                    <DemoBlock
                        title="One series"
                        note="Horizontal bars in the primary role over the card. The tick labels take the muted
                      ink and the grid the border, each composited over the card, because a canvas
                      has nothing to blend a translucent colour with."
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle>Hours booked this week</CardTitle>
                                <CardDescription>
                                    Labour on the jobs on the bench, by mechanic.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <BarChart
                                    labels={mechanics}
                                    values={hoursBooked}
                                    valueSuffix=" h"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Five series, stacked"
                        note="One series per stage, each on its own series role in order, with the legend
                      underneath. Five is the whole palette: a sixth series has to name a role of its
                      own, and one that does not is refused."
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle>Jobs by stage</CardTitle>
                                <CardDescription>
                                    Every job in the workshop, by mechanic.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <StackedBarChart labels={mechanics} datasets={jobsByStage} />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="On a ground that is not the card"
                    note="The grid is composited over the ground the chart names. A chart that sits on the
                      page, not on a card, says so with `ground`."
                >
                    <BarChart
                        labels={mechanics}
                        values={hoursBooked}
                        color="--series-3"
                        ground="--background"
                        className="h-48"
                    />
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a form field"
                    note="A chart next to the field that chooses what it shows."
                >
                    <div className="grid max-w-xl gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="chart-week">Week</Label>
                            <Input id="chart-week" value={week} onValueChange={setWeek} />
                        </div>
                        <Card>
                            <CardContent>
                                <BarChart
                                    labels={mechanics}
                                    values={hoursBooked}
                                    valueSuffix=" h"
                                    className="h-40"
                                />
                            </CardContent>
                        </Card>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`import { BarChart, StackedBarChart } from '@noix-dev/brix-react/chart';

<BarChart labels={names} values={hours} valueSuffix=" h" />
<StackedBarChart labels={names} datasets={[{ label: 'Ready', values: [2, 1, 3] }]} />`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
