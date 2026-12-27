import { Card, FunnelChart } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { quoteToPaid, walkInWeek } from '../../../playground/src/fixtures/funnel';

export function FunnelChartView() {
    const [pressed, setPressed] = useState('');
    return (
        <FamilyPage
            family="funnel-chart"
            crumb="Data · Funnel chart"
            title="Funnel chart"
            lead="How many reach each step of a sequence, drawn as HTML rows, one per step,
              so it lives in the barrel, with a data table behind it."
            variants={
                <>
                    <DemoBlock
                        title="A funnel"
                        note="Each bar is centred and as wide as its share of the largest step, a band runs
                      down from the bar before, and each row prints its share of the step before.
                      Pressing a step calls onStepPress."
                    >
                        <Card className="max-w-2xl p-4">
                            <FunnelChart
                                steps={quoteToPaid}
                                label="From quote to paid"
                                valueLabel="Jobs"
                                locale="en"
                                data-testid="funnel"
                                onStepPress={(step) => setPressed(step.label)}
                            />
                            <p
                                className="text-muted-foreground mt-2 text-xs"
                                data-testid="funnel-pressed"
                            >
                                Pressed: {pressed || 'nothing yet'}
                            </p>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="On a phone"
                        note="Under 480px the name and the value stand above a bar from the inline start."
                    >
                        <Card className="max-w-[340px] p-4">
                            <FunnelChart
                                steps={quoteToPaid}
                                label="From quote to paid"
                                valueLabel="Jobs"
                                locale="en"
                                data-testid="funnel-narrow"
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="A step larger than the one before"
                        note="Drawn as it is, and said in the summary a screen reader hears."
                    >
                        <Card className="max-w-2xl p-4">
                            <FunnelChart
                                steps={walkInWeek}
                                label="Bikes this week"
                                valueLabel="Bikes"
                                locale="en"
                                data-testid="funnel-larger"
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Loading"
                        note="Four muted bars that narrow; the chart is busy."
                    >
                        <Card className="max-w-2xl p-4">
                            <FunnelChart
                                steps={[]}
                                label="From quote to paid"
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
                            <FunnelChart
                                steps={[]}
                                label="From quote to paid"
                                locale="en"
                                error="The quotes did not load."
                                data-testid="funnel-error"
                                onRetry={() => undefined}
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock title="Nothing to draw" note="No step.">
                        <Card className="max-w-2xl p-4">
                            <FunnelChart steps={[]} label="From quote to paid" locale="en" />
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Chart or table"
                    note='`table="toggle"` adds the Chart and Table choice; the table holds the share of
                      the step before and of the first. `printTable` prints it under the drawing.'
                >
                    <Card className="max-w-2xl p-4">
                        <FunnelChart
                            steps={quoteToPaid}
                            label="From quote to paid"
                            valueLabel="Jobs"
                            locale="en"
                            table="toggle"
                            printTable
                            data-testid="funnel-toggle"
                        />
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { FunnelChart, type FunnelStep } from '@noix-dev/brix-react';

<FunnelChart steps={steps} label="From quote to paid" valueLabel="Jobs" />

A step is \`{ id, label, value }\`, in order. \`onStepPress\` makes the steps pressable.
\`table="toggle"\`, \`printTable\`, \`loading\`, \`error\` and \`onRetry\` as on the pie chart.

It is on the root barrel: no subpath is needed, and it uses no chart library.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
