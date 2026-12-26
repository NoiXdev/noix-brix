import { useState } from 'react';
import { Card, RadarChart } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    benchChecks,
    morningBench,
    serviceCheck,
    shopAxes,
    shopWeek,
} from '../../../playground/src/fixtures/benchChecks';

export function RadarChartView() {
    const [hidden, setHidden] = useState<string[]>(['city']);

    return (
        <FamilyPage
            family="radar-chart"
            crumb="Data · Radar chart"
            title="Radar chart"
            lead="Series of values over three or more axes, each a closed line over its tint, drawn in
              SVG so it lives in the barrel, with a legend of toggles and a data table behind it."
            variants={
                <>
                    <DemoBlock
                        title="Before and after"
                        note="Two series, each a 2px line in a casing of the card over its 10% tint, with a
                      point of its shape at every axis. The axis the keyboard reaches lights its
                      spoke, and the readout lists both series there."
                    >
                        <Card className="max-w-xl p-4">
                            <RadarChart
                                axes={benchChecks}
                                series={serviceCheck}
                                label="Bench check"
                                locale="en"
                                data-testid="radar-chart-pair"
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Five series"
                        note="One per series colour and one per shape: circle, square, triangle, diamond
                      and cross. The city bike starts hidden; its legend toggle shows it."
                    >
                        <Card className="max-w-xl p-4">
                            <RadarChart
                                axes={benchChecks}
                                series={morningBench}
                                hiddenSeries={hidden}
                                onHiddenSeriesChange={setHidden}
                                label="Bicycles on the bench this morning"
                                locale="en"
                                data-testid="radar-chart-five"
                            />
                            <p
                                className="text-muted-foreground mt-2 text-xs"
                                data-testid="radar-chart-hidden"
                            >
                                Hidden: {hidden.length ? hidden.join(', ') : 'none'}
                            </p>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Axes with tops of their own"
                        note="One scale from 0 to the largest top, 40; the readout reads each value against
                      its own axis's top, so Returns says 2 of 10."
                    >
                        <Card className="max-w-xl p-4">
                            <RadarChart
                                axes={shopAxes}
                                series={shopWeek}
                                label="The workshop's week"
                                locale="en"
                                data-testid="radar-chart-tops"
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock title="Loading" note="Three muted bars; the chart is busy.">
                        <Card className="max-w-xl p-4">
                            <RadarChart
                                axes={[]}
                                series={[]}
                                label="Bench check"
                                locale="en"
                                loading
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Could not load"
                        note="The caller's words, and Try again because a retry is given."
                    >
                        <Card className="max-w-xl p-4">
                            <RadarChart
                                axes={[]}
                                series={[]}
                                label="Bench check"
                                locale="en"
                                error="The checks did not load."
                                data-testid="radar-chart-error"
                                onRetry={() => undefined}
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock title="Nothing to draw" note="Fewer than three axes draw no radar.">
                        <Card className="max-w-xl p-4">
                            <RadarChart
                                axes={benchChecks.slice(0, 2)}
                                series={serviceCheck}
                                label="Bench check"
                                locale="en"
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Chart or table"
                    note='`table="toggle"` adds the Chart and Table choice; the table lists every axis
                      against each shown series. `printTable` prints it under the drawing.'
                >
                    <Card className="max-w-xl p-4">
                        <RadarChart
                            axes={benchChecks}
                            series={serviceCheck}
                            label="Bench check"
                            locale="en"
                            table="toggle"
                            printTable
                            data-testid="radar-chart-toggle"
                        />
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { RadarChart, type RadarAxis, type RadarSeries } from '@noix-dev/brix-react';

<RadarChart axes={checks} series={bikes} label="Bench check" onHiddenSeriesChange={setHidden} />

\`axes\` are \`{ id, label, max? }\`, clockwise from twelve; \`series\` are
\`{ id, label, values, role? }\`, one value per axis, at most five drawn. Every axis is on
one scale, and the readout reads a value against its axis's own top. \`table="toggle"\`
draws the Chart and Table choice, \`printTable\` prints the table. \`loading\`, \`error\` and
\`onRetry\` draw the states.

It is on the root barrel: no subpath is needed, and it does not use the chart library.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
