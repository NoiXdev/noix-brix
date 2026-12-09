import { useState } from 'react';
import {
    Card,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Sparkline,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

/** A repeatable series: a slow rise with a weekly wobble, so every window reads as a trend. */
function series(days: number, base: number, swing: number): number[] {
    return Array.from({ length: days }, (_, day) =>
        Math.round(base + day * 0.25 + Math.sin(day * 1.3) * swing),
    );
}

const closed = [3, 5, 4, 7, 6, 9, 8, 5, 6, 10, 9, 12, 11, 14];
const bench = [6, 7, 5, null, null, 8, 7, 9, 6, 8, 7, 10, 9, 8];

const parts: { name: string; stock: number; used: (number | null)[]; colour?: string }[] = [
    { name: 'Chain, 11-speed', stock: 14, used: series(30, 6, 3) },
    { name: 'Brake pads, front', stock: 4, used: series(30, 4, 3).reverse(), colour: '--warning' },
    { name: 'Inner tube 700c', stock: 31, used: [4, 5, 3, 4, null, 6, null, 5, 7, 6, 8] },
    { name: 'Rear derailleur', stock: 0, used: [] },
];

const windows = ['7', '14', '30'];

export function SparklineView() {
    const [usage, setUsage] = useState('14');

    return (
        <FamilyPage
            family="sparkline"
            crumb="Data · Sparkline"
            title="Sparkline"
            lead="A word-sized trend line with no axes, drawn as plain SVG so it can live in the barrel.
              It takes its size from its box, a list of numbers in which null is a gap, and one
              colour role, by default the first series role."
            variants={
                <>
                    <DemoBlock
                        title="In a tile-sized box"
                        note="The default box is 28px high and as wide as its parent. The line is 1.5px at
                      any size, and it is the first series role."
                    >
                        <div className="flex flex-wrap gap-4">
                            <Card className="grid w-60 gap-1 p-4">
                                <span className="text-muted-foreground text-xs">
                                    Jobs closed, last 14 days
                                </span>
                                <span className="text-[28px] leading-none font-semibold tabular-nums">
                                    38
                                </span>
                                <Sparkline
                                    label="Jobs closed per day, last 14 days"
                                    values={closed}
                                />
                            </Card>
                            <Card className="grid w-60 gap-1 p-4">
                                <span className="text-muted-foreground text-xs">Bench hours</span>
                                <span className="text-[28px] leading-none font-semibold tabular-nums">
                                    26 h
                                </span>
                                <Sparkline
                                    label="Bench hours per day, last 14 days"
                                    values={bench}
                                />
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="In a table of parts"
                        note="A 96 by 20px cell (`h-5 w-24` on the sparkline). The brake pad row names
                      another role, `--warning`; the tube row has a value alone between two gaps,
                      drawn as a point so it is visible at all; the last row is empty and keeps
                      its width."
                    >
                        <Table containerClass="border-border rounded-lg border">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Part</TableHead>
                                    <TableHead className="text-right">In stock</TableHead>
                                    <TableHead>Used, last 30 days</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {parts.map((part) => (
                                    <TableRow key={part.name}>
                                        <TableCell>{part.name}</TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {part.stock}
                                        </TableCell>
                                        <TableCell>
                                            <Sparkline
                                                className="h-5 w-24"
                                                label={`${part.name}, used per day`}
                                                values={part.used}
                                                color={part.colour}
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="A gap, a lone point, fewer than two points"
                        note="Two nulls break the line and nothing is drawn across them. A value alone
                      between gaps is a dot. With fewer than two values the svg is still there, so
                      the 28px are kept; the dashed outline is a review aid."
                    >
                        <div className="grid max-w-xs gap-4">
                            <Sparkline label="With a gap" values={[3, 5, 4, null, null, 6, 8, 7]} />
                            <Sparkline
                                label="With a lone point"
                                values={[3, 5, null, 7, null, 4, 6]}
                            />
                            <Sparkline
                                label="Fewer than two points"
                                values={[null, 4, null]}
                                className="outline-border outline outline-1 outline-dashed"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="All equal, and a fixed domain"
                        note="Equal values sit at mid-height. With `domain` 0 to 100 the same shape reads
                      as a low percentage, not as a full-height swing."
                    >
                        <div className="grid max-w-xs gap-4">
                            <Sparkline label="Flat" values={[5, 5, 5, 5, 5]} />
                            <Sparkline label="Automatic domain" values={[10, 14, 12, 16]} />
                            <Sparkline
                                label="Fixed domain 0 to 100"
                                values={[10, 14, 12, 16]}
                                domain={[0, 100]}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A state role, and decorative"
                        note="`--warning` and `--destructive` are held at 3:1 against a card. The last line
                      is decorative: no role, no name."
                    >
                        <Card className="grid max-w-xs gap-4 p-4">
                            <Sparkline label="Warning" values={closed} color="--warning" />
                            <Sparkline label="Danger" values={closed} color="--destructive" />
                            <Sparkline decorative values={closed} />
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a window select"
                    note="Choosing a window gives the line new values; the summary in its name follows."
                >
                    <div className="flex flex-wrap items-center gap-4">
                        <Select value={usage} onValueChange={setUsage}>
                            <SelectTrigger className="w-48" aria-label="Usage window">
                                <SelectValue placeholder="Usage window" />
                            </SelectTrigger>
                            <SelectContent>
                                {windows.map((days) => (
                                    <SelectItem key={days} value={days}>
                                        Last {days} days
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Sparkline
                            className="h-7 w-48"
                            label={`Usage, last ${usage} days`}
                            values={series(Number(usage), 5, 3)}
                            data-testid="sparkline-usage"
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Sparkline } from '@noix-dev/brix-react';

<Sparkline label="Jobs closed per day" values={[3, 5, 4, null, 6, 8]} />
<Sparkline className="h-5 w-24" values={used} color="--warning" decorative />

\`values\` is a list of numbers in which null, NaN and Infinity are gaps. The box is the
caller's: a className sets its size. \`domain\` fixes the range; \`color\` names a custom property
(default \`--series-1\`). The name is \`label\` plus a summary it computes in the page's language
("1 to 5", "no data"), or your own \`summary\`. Only the series, \`--warning\` and \`--destructive\`
roles are measured against a card.

It is on the root barrel: no subpath is needed, and it does not use the chart library.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
