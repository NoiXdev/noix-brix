import { useState } from 'react';
import { Card, EmptyState, PieChart, type PieSlice } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { bikesOnBench, jobsByType, nothingBooked } from '../../../playground/src/fixtures/jobTypes';

const jobs = (value: number) => `${value} jobs`;

export function PieChartView() {
    const [pressed, setPressed] = useState('Nothing pressed yet.');
    const onPress = (slice: PieSlice | null, holds: PieSlice[]) =>
        setPressed(
            slice
                ? `Pressed ${slice.label}.`
                : `Pressed Other: ${holds.map((item) => item.label).join(', ')}.`,
        );

    return (
        <FamilyPage
            family="pie-chart"
            crumb="Data · Pie chart"
            title="Pie chart"
            lead="The parts of one whole as slices, drawn in SVG so it lives in the barrel, with a
              legend beside it and a data table behind it. A donut with `hole`."
            variants={
                <>
                    <DemoBlock
                        title="A donut"
                        note="Five series colours and a hatched Other, which folds the two smallest parts.
                      The hole says the total; a slice the keyboard reaches lifts, takes a ring past
                      a 1px gap and puts its share in the hole."
                    >
                        <Card className="max-w-xl p-4">
                            <PieChart
                                slices={jobsByType}
                                label="Jobs by type this month"
                                locale="en"
                                hole
                                formatValue={jobs}
                                caption="Jobs"
                                data-testid="pie-chart-donut"
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="A pie"
                        note="No hole: the readout opens beside the held slice. Tandems are at 0, left out
                      and said in the summary."
                    >
                        <Card className="max-w-xl p-4">
                            <PieChart
                                slices={bikesOnBench}
                                label="Bicycles on the bench"
                                locale="en"
                                data-testid="pie-chart-pie"
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Loading"
                        note="A muted ring and three bars; the chart is busy."
                    >
                        <Card className="max-w-xl p-4">
                            <PieChart slices={[]} label="Jobs by type" locale="en" loading />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Could not load"
                        note="The caller's words, and Try again because a retry is given."
                    >
                        <Card className="max-w-xl p-4">
                            <PieChart
                                slices={[]}
                                label="Jobs by type"
                                locale="en"
                                error="The jobs did not load."
                                data-testid="pie-chart-error"
                                onRetry={() => undefined}
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock title="Nothing to draw" note="Every part is at 0.">
                        <Card className="max-w-xl p-4">
                            <PieChart slices={nothingBooked} label="Jobs by type" locale="en" />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own empty state"
                        note="The `empty` node replaces the No data words."
                    >
                        <Card className="max-w-xl p-4">
                            <PieChart
                                slices={nothingBooked}
                                label="Jobs by type"
                                locale="en"
                                empty={
                                    <EmptyState
                                        title="No jobs booked yet"
                                        description="Jobs appear here once the bench takes its first bike."
                                    />
                                }
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Chart or table, and a press"
                    note='`table="toggle"` adds the Chart and Table choice. Enter on a slice, or a
                      click, calls `onSlicePress`; Other hands back what it holds.'
                >
                    <Card className="grid max-w-xl gap-3 p-4">
                        <PieChart
                            slices={jobsByType}
                            label="Jobs by type this month"
                            locale="en"
                            hole
                            table="toggle"
                            printTable
                            data-testid="pie-chart-toggle"
                            onSlicePress={onPress}
                        />
                        <p
                            className="text-muted-foreground text-xs"
                            data-testid="pie-chart-pressed"
                        >
                            {pressed}
                        </p>
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { PieChart, type PieSlice } from '@noix-dev/brix-react';

<PieChart slices={jobs} label="Jobs by type this month" hole onSlicePress={open} />

\`slices\` are \`{ id, label, value, role? }\` in the order they are drawn. At most five
take a colour; past \`maxCategories\` marks (6) the rest fold into a hatched Other.
\`hole\` draws a donut, \`table="toggle"\` the Chart and Table choice, \`printTable\` prints
the table. \`loading\`, \`error\` and \`onRetry\` draw the states.

It is on the root barrel: no subpath is needed, and it does not use the chart library.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
