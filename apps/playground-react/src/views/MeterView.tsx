import { useState } from 'react';
import { Card, Input, Meter, MeterList } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    cardMeters,
    eveningDay,
    openingHours,
    pickUpSlots,
    seriesRoles,
    servicesBooked,
    stateTones,
} from '../../../playground/src/fixtures/meterResults';

export function MeterView() {
    const [booked, setBooked] = useState('31');

    return (
        <FamilyPage
            family="meter"
            crumb="Data · Meter"
            title="Meter"
            lead="One horizontal bar for a value out of a maximum, with a label and a readout of the
              value and its share; and the same bar option by option, for results counted per
              option. Drawn in HTML, so it lives in the barrel."
            variants={
                <>
                    <DemoBlock
                        title="One meter, on a card"
                        note="The default fill is `--primary`; a `tone` takes the badge's dot fill. Above
                      the maximum the fill is the whole track and the readout writes the true value
                      and share; the tone stays the caller's."
                    >
                        <Card className="grid max-w-md gap-4 p-4">
                            {cardMeters.map((meter) => (
                                <Meter
                                    key={meter.id}
                                    label={meter.label}
                                    value={meter.value}
                                    max={meter.max}
                                    unit={'unit' in meter ? meter.unit : undefined}
                                    tone={'tone' in meter ? meter.tone : undefined}
                                    locale="en"
                                />
                            ))}
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Edges of the range"
                        note="0 draws the empty track and writes 0 and 0%. A value above 0 never draws under
                      4px: 1 of 400 reads 0.3%. At the maximum the fill is the whole track."
                    >
                        <div className="grid max-w-md gap-4">
                            <Meter label="Spoke keys out on loan" value={0} max={12} locale="en" />
                            <Meter label="Bearings sold today" value={1} max={400} locale="en" />
                            <Meter
                                label="Brake pads fitted"
                                value={20}
                                max={20}
                                tone="success"
                                locale="en"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The readout and the small size"
                        note='`readout` is `both`, `value`, `share` or `none`; the value text keeps both.
                      `format` writes the value; `size="sm"` is the 4px bar.'
                    >
                        <Card className="grid max-w-md gap-4 p-4">
                            <Meter label="Inner tubes, both" value={14} max={40} locale="en" />
                            <Meter
                                label="Inner tubes, value"
                                value={14}
                                max={40}
                                readout="value"
                                locale="en"
                            />
                            <Meter
                                label="Inner tubes, share"
                                value={14}
                                max={40}
                                readout="share"
                                locale="en"
                            />
                            <Meter
                                label="Inner tubes, formatted"
                                value={14}
                                max={40}
                                format={(value) => `${value} of 40`}
                                locale="en"
                            />
                            <Meter
                                label="Inner tubes, small"
                                value={14}
                                max={40}
                                size="sm"
                                locale="en"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="In a popover"
                        note="On a static panel with the popover's ground and the card's hairline."
                    >
                        <div className="bg-popover text-popover-foreground ring-foreground/10 max-w-xs rounded-xl p-4 ring-1">
                            <Meter
                                label="Photo storage"
                                value={3.2}
                                max={5}
                                unit="GB"
                                locale="en"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The list, stacked"
                        note="The default layout: a meter per option, the label at 400 and the readout
                      above the bar. Shares are of the sum and add up to 100%. With `markLeading`,
                      the option with the most answers carries a neutral badge."
                    >
                        <Card className="max-w-xl p-4">
                            <MeterList
                                items={openingHours}
                                label="Saturday opening hours"
                                total="87 answers"
                                markLeading
                                locale="en"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="The list, inline"
                        note='`layout="inline"`: every option on one row of a shared grid, so the bars start
                      and end in one place and the count and the share are columns.'
                    >
                        <Card className="max-w-2xl p-4">
                            <MeterList
                                items={openingHours}
                                label="Saturday opening hours"
                                total="87 answers"
                                layout="inline"
                                markLeading
                                locale="en"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Several answers allowed"
                        note="`outOf` 64: each share is the count over the 64 customers who answered, so
                      the shares add up to more than 100%."
                    >
                        <Card className="max-w-2xl p-4">
                            <MeterList
                                items={servicesBooked}
                                label="Services booked this year"
                                total="64 customers"
                                outOf={64}
                                layout="inline"
                                locale="en"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Colours"
                        note="The default and the five state tones; then `role` with the five series roles.
                      A role the caller names is theirs to measure: against the track `--series-1`
                      reads 2.92 at worst in dark and `--series-5` 2.77 in every light mode, under
                      3:1. The readout writes every value."
                    >
                        <div className="grid max-w-2xl gap-6 md:grid-cols-2">
                            <Card className="grid gap-4 p-4">
                                <Meter label="Default" value={24} max={40} locale="en" />
                                <MeterList label="Tones" items={stateTones} locale="en" />
                            </Card>
                            <Card className="p-4">
                                <MeterList label="Series roles" items={seriesRoles} locale="en" />
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="At phone width"
                        note="360px. The stacked list is unchanged; the inline list falls back to the
                      stacked shape under 26rem of its own width, by a container query."
                    >
                        <div className="grid max-w-[360px] gap-6">
                            <Card className="p-4">
                                <MeterList
                                    items={openingHours}
                                    label="Saturday opening hours"
                                    total="87 answers"
                                    markLeading
                                    locale="en"
                                />
                            </Card>
                            <Card className="p-4">
                                <MeterList
                                    items={openingHours}
                                    label="Saturday opening hours"
                                    total="87 answers"
                                    layout="inline"
                                    markLeading
                                    locale="en"
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="A tie, and nothing counted yet"
                    note="Every option with the highest count is marked. With nothing counted, every
                      bar is the empty track, every share 0%, and nothing is marked."
                >
                    <div className="grid max-w-xl gap-4">
                        <Card className="p-4">
                            <MeterList
                                items={eveningDay}
                                label="Evening workshop day"
                                total="29 answers"
                                markLeading
                                locale="en"
                            />
                        </Card>
                        <Card className="p-4">
                            <MeterList
                                items={pickUpSlots}
                                label="Pick-up slot next week"
                                total="No answers yet"
                                markLeading
                                locale="en"
                            />
                        </Card>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside an hours field"
                    note="Typing the hours booked redraws the bar; nothing in the meter takes focus."
                >
                    <div className="grid max-w-md gap-4">
                        <Input
                            value={booked}
                            onValueChange={setBooked}
                            type="number"
                            className="w-32"
                            aria-label="Hours booked"
                            data-testid="meter-hours"
                        />
                        <Meter
                            label="Bench hours booked this week"
                            value={Number(booked) || 0}
                            max={40}
                            unit="h"
                            locale="en"
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Meter, MeterList, type MeterItem } from '@noix-dev/brix-react';

<Meter label="Bench hours booked this week" value={31} max={40} unit="h" />
<MeterList label="Saturday opening hours" total="87 answers" items={answers} markLeading />

\`items\` are \`{ id, label, value, tone?, role? }\` in the order they are drawn. Shares are of the
sum, or of \`outOf\`; \`layout\` is \`stacked\` or \`inline\`. \`tone\` takes a state tone and \`role\` a
custom property's name. The track is \`role="meter"\`, named by the label.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
