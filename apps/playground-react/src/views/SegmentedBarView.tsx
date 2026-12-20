import { useState } from 'react';
import {
    Card,
    SegmentedBar,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    StatusDot,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    benchJobs,
    bookedIn,
    jobStates,
    jobsByState,
    repairPhases,
    shelfGroups,
} from '../../../playground/src/fixtures/repairPhases';

const palettes = [
    { value: 'series', text: 'Series roles' },
    { value: 'steps', text: 'Steps of one role' },
] as const;

export function SegmentedBarView() {
    const [palette, setPalette] = useState<'series' | 'steps'>('series');

    return (
        <FamilyPage
            family="segmented-bar"
            crumb="Data · Segmented bar"
            title="Segmented bar"
            lead="One horizontal bar split into ordered parts, drawn in HTML so it lives in the barrel,
              with a legend that holds the values. For a breakdown of time or a share of a whole."
            variants={
                <>
                    <DemoBlock
                        title="Phases of a repair"
                        note="The default palette, the five series roles in order: the stacked bar chart's
                      colours, held against the card and apart from one another. Every part grows
                      by its value; the shares add up to 100 and print one decimal."
                    >
                        <Card className="max-w-xl p-4">
                            <SegmentedBar
                                segments={repairPhases}
                                locale="en"
                                label="Labour on job #1042"
                                total="3 h 30 min"
                                unit="min"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Steps of one role"
                        note='`palette="steps"`: `--primary` at 100, 80, 65, 50 and 35% over the
                      card, for an order that matters more than telling the parts apart. The three
                      lightest steps are under 3:1 against the card in some themes, so the legend
                      carries every value.'
                    >
                        <Card className="max-w-xl p-4">
                            <SegmentedBar
                                segments={repairPhases}
                                locale="en"
                                label="Labour on job #1042"
                                total="3 h 30 min"
                                unit="min"
                                palette="steps"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="A share of a whole"
                        note="The 14px size. Bearings are 0.6% and are drawn at the 4px minimum, so the
                      part is there to be seen; the legend says how small it is."
                    >
                        <Card className="max-w-xl p-4">
                            <SegmentedBar
                                segments={shelfGroups}
                                locale="en"
                                label="Shelf value by group"
                                total="4,812.00"
                                unit="%"
                                size="md"
                            />
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Jobs by state"
                        note="A part's `tone` takes `StatusDot`'s classes, so the legend and the list of dots beside it read alike. The neutral part is hatched inside an outline in the secondary ink, and its swatch is the dot's hollow ring."
                    >
                        <Card className="grid max-w-xl gap-4 p-4">
                            <SegmentedBar
                                segments={jobsByState}
                                locale="en"
                                label="Repair jobs this week"
                                total="26 jobs"
                                data-testid="segmented-bar-tones"
                            />
                            <ul
                                className="grid gap-1.5 text-xs"
                                data-testid="segmented-bar-tone-dots"
                            >
                                {jobStates.map((item) => (
                                    <li key={item.job}>
                                        <StatusDot
                                            label={item.job}
                                            tone={item.tone}
                                            state={item.state}
                                        />
                                    </li>
                                ))}
                            </ul>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="In a table cell"
                        note="No legend and the 10px size. The bar is then an image named by its parts.
                      A phase at 0 is left out of the bar and kept in the name."
                    >
                        <Table containerClass="border-border rounded-lg border">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Job</TableHead>
                                    <TableHead>Labour</TableHead>
                                    <TableHead className="text-right">Total</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {benchJobs.map((row) => (
                                    <TableRow key={row.job}>
                                        <TableCell>{row.job}</TableCell>
                                        <TableCell>
                                            <SegmentedBar
                                                className="w-36"
                                                segments={row.phases}
                                                locale="en"
                                                label={`Labour on job ${row.job}`}
                                                unit="min"
                                                legend={false}
                                            />
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {row.total}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Nothing yet"
                    note="A job just booked in: every phase is at 0. No part is drawn, the bar keeps
                      its height as an empty row, and the legend lists every phase at 0."
                >
                    <Card className="max-w-xl p-4">
                        <SegmentedBar
                            segments={bookedIn}
                            locale="en"
                            label="Labour on job #1045"
                            total="0 min"
                            unit="min"
                        />
                    </Card>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Beside a palette select"
                    note="Choosing a palette redraws the same parts; nothing in the bar takes focus."
                >
                    <div className="grid max-w-xl gap-4">
                        <Select
                            value={palette}
                            onValueChange={(value) => setPalette(value as 'series' | 'steps')}
                        >
                            <SelectTrigger className="w-56" aria-label="Palette">
                                <SelectValue placeholder="Palette" />
                            </SelectTrigger>
                            <SelectContent>
                                {palettes.map((item) => (
                                    <SelectItem key={item.value} value={item.value}>
                                        {item.text}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Card className="p-4">
                            <SegmentedBar
                                segments={repairPhases}
                                locale="en"
                                label="Labour on job #1042"
                                unit="min"
                                palette={palette}
                                data-testid="segmented-bar-palette"
                            />
                        </Card>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { SegmentedBar, type BarSegment } from '@noix-dev/brix-react';

<SegmentedBar segments={phases} label="Labour on job #1042" total="3 h 30 min" unit="min" />
<SegmentedBar className="w-36" segments={phases} legend={false} />

\`segments\` are \`{ id, label, value, role?, tone?, step? }\` in the order they are
drawn. \`palette\` is \`series\` (the five series roles) or \`steps\` (\`--primary\` at five
strengths); a segment's \`tone\` takes \`StatusDot\`'s classes. \`role\` wins over
\`tone\`, and \`tone\` over \`step\`.
\`format\` and \`unit\` write the values, \`locale\` the numbers and the shares, which add up
to 100. Without the legend the bar is an image named by its parts.

It is on the root barrel: no subpath is needed, and it does not use the chart library.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
