import { Card, WaterfallChart } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { jobBill } from '../../../playground/src/fixtures/waterfall';

export function WaterfallChartView() {
    return (
        <FamilyPage
            family="waterfall-chart"
            crumb="Data · Waterfall chart"
            title="Waterfall chart"
            lead="How a total is built up step by step, each change floating from the running total,
              drawn in SVG so it lives in the barrel, with a data table behind it."
            variants={
                <>
                    <DemoBlock
                        title="A waterfall"
                        note="A rise is the success colour and a fall the destructive one, each with its sign
                      and a glyph; a total stands from zero in the foreground colour. A dashed line
                      runs from each level to the next, and the legend names the three."
                    >
                        <Card className="max-w-2xl p-4">
                            <WaterfallChart
                                steps={jobBill}
                                label="Bill for job 2417"
                                unit="EUR"
                                locale="en"
                                data-testid="waterfall"
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="On a phone"
                        note="Under 480px the steps are rows, their bars running in the reading direction."
                    >
                        <Card className="max-w-[340px] p-4">
                            <WaterfallChart
                                steps={jobBill}
                                label="Bill for job 2417"
                                unit="EUR"
                                locale="en"
                                data-testid="waterfall-narrow"
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock title="Loading" note="Muted bars; the chart is busy.">
                        <Card className="max-w-2xl p-4">
                            <WaterfallChart
                                steps={[]}
                                label="Bill for job 2417"
                                locale="en"
                                loading
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Could not load"
                        note="The caller's words, and Try again because a retry is listened for."
                    >
                        <Card className="max-w-2xl p-4">
                            <WaterfallChart
                                steps={[]}
                                label="Bill for job 2417"
                                locale="en"
                                error="The bill did not load."
                                data-testid="waterfall-error"
                                onRetry={() => undefined}
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock title="Nothing to draw" note="No step.">
                        <Card className="max-w-2xl p-4">
                            <WaterfallChart steps={[]} label="Bill for job 2417" locale="en" />
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Chart or table"
                    note='`table="toggle"` adds the Chart and Table choice; the table holds each change
                      and the running total. `printTable` prints it under the drawing.'
                >
                    <Card className="max-w-2xl p-4">
                        <WaterfallChart
                            steps={jobBill}
                            label="Bill for job 2417"
                            unit="EUR"
                            locale="en"
                            table="toggle"
                            printTable
                            data-testid="waterfall-toggle"
                        />
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { WaterfallChart, type WaterfallStep } from '@noix-dev/brix-react';

<WaterfallChart steps={steps} label="Bill for job 2417" unit="EUR" />

A step is \`{ id, label, value, kind? }\`, in order; \`kind: 'total'\` draws the running total
from zero. \`start\` is the level the first change floats from. \`table="toggle"\`,
\`printTable\`, \`loading\`, \`error\` and \`onRetry\` as on the pie chart.

It is on the root barrel: no subpath is needed, and it uses no chart library.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
