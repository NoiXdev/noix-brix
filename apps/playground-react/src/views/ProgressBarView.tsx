import { useEffect, useRef, useState } from 'react';
import {
    Button,
    Card,
    ProgressBar,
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
    cardBars,
    jobRows,
    listRows,
    toneBars,
} from '../../../playground/src/fixtures/progressBars';

export function ProgressBarView() {
    const [sent, setSent] = useState(0);
    const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

    useEffect(
        () => () => {
            if (timer.current !== undefined) clearInterval(timer.current);
        },
        [],
    );

    function startUpload(): void {
        if (timer.current !== undefined) clearInterval(timer.current);
        setSent(0);
        timer.current = setInterval(() => {
            setSent((value) => {
                const next = Math.min(value + 3.1, 31);
                if (next >= 31 && timer.current !== undefined) {
                    clearInterval(timer.current);
                    timer.current = undefined;
                }
                return next;
            });
        }, 800);
    }

    return (
        <FamilyPage
            family="progress-bar"
            crumb="Display · Progress bar"
            title="Progress bar"
            lead="A bar for work that is under way: determinate in whole percents, or indeterminate with
              a sweep. Named, with a readout the caller formats, a second line, the state tones and
              two sizes. It takes no focus. Drawn in HTML, so it lives in the barrel."
            variants={
                <>
                    <DemoBlock
                        title="Running, on a card"
                        note="The second line is one line, cut with an ellipsis, its whole text in `title`.
                      Without a value the bar is indeterminate and sweeps; at 0 the track is empty."
                    >
                        <Card className="grid max-w-md gap-4 p-4">
                            {cardBars.map((bar) => (
                                <ProgressBar
                                    key={bar.id}
                                    label={bar.label}
                                    value={bar.value}
                                    max={bar.max}
                                    readout={bar.readout}
                                    share={bar.share}
                                    detail={bar.detail}
                                />
                            ))}
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="The tones, and an outcome keeps its bar"
                        note="A failed or cancelled run keeps its bar at the value it reached, in its tone.
                      The readout says the same in words."
                    >
                        <Card className="grid max-w-md gap-4 p-4">
                            {toneBars.map((bar) => (
                                <ProgressBar
                                    key={bar.id}
                                    label={bar.label}
                                    value={bar.value}
                                    max={bar.max}
                                    readout={bar.readout}
                                    tone={bar.tone}
                                />
                            ))}
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Where the readout goes, and the small size"
                        note="`head` after the label, `end` after the bar in the muted 12px, `none` in the
                      value text only. `sm` is 4px."
                    >
                        <div className="grid max-w-md gap-4">
                            <ProgressBar label="Readout after the label" value={31} readout="31%" />
                            <ProgressBar
                                label="No readout shown"
                                value={31}
                                readout="31%"
                                readoutPosition="none"
                            />
                            <ProgressBar
                                aria-label="Readout after the bar"
                                value={31}
                                readout="31%"
                                readoutPosition="end"
                            />
                            <ProgressBar label="Small, with its head" value={64} size="sm" />
                            <ProgressBar
                                aria-label="Small and indeterminate"
                                value={null}
                                readout="Reading the file…"
                                readoutPosition="end"
                                size="sm"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="In a popover"
                        note="On a static panel with the popover's ground and the card's hairline."
                    >
                        <div className="bg-popover text-popover-foreground ring-foreground/10 grid max-w-xs gap-4 rounded-xl p-4 ring-1">
                            <ProgressBar
                                label="Uploading photos for job 1042"
                                value={9.6}
                                max={31}
                                readout="9.6 MB of 31 MB"
                                share="31%"
                            />
                            <ProgressBar
                                label="Uploading the invoice scans"
                                value={19.8}
                                max={31}
                                readout="Failed"
                                tone="danger"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="In a table cell"
                        note="`sm` with the readout at the end, named by the job's own cell through
                      `aria-labelledby`. The second row is drawn hovered and the third chosen,
                      where the track takes the row's own colour."
                    >
                        <Table className="max-w-xl">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Job</TableHead>
                                    <TableHead>Photos</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {jobRows.map((row) => (
                                    <TableRow
                                        key={row.id}
                                        className={
                                            'state' in row && row.state === 'hovered'
                                                ? 'bg-muted/50'
                                                : undefined
                                        }
                                        data-state={
                                            'state' in row && row.state === 'chosen'
                                                ? 'selected'
                                                : undefined
                                        }
                                    >
                                        <TableCell id={`job-${row.id}`}>
                                            {row.job} {row.work}
                                        </TableCell>
                                        <TableCell className="w-48">
                                            <ProgressBar
                                                aria-labelledby={`job-${row.id}`}
                                                value={row.value}
                                                readout={`${row.value}%`}
                                                readoutPosition="end"
                                                size="sm"
                                            />
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </DemoBlock>

                    <DemoBlock
                        title="In a list row"
                        note="A list row gives the bar a fixed 10rem so the bars line up."
                    >
                        <ul className="grid max-w-md gap-3">
                            {listRows.map((row) => (
                                <li
                                    key={row.id}
                                    className="flex items-center justify-between gap-3 text-sm"
                                >
                                    <span id={`list-${row.id}`} className="min-w-0 truncate">
                                        {row.label}{' '}
                                        {row.detail ? (
                                            <span className="text-muted-foreground">
                                                {row.detail}
                                            </span>
                                        ) : null}
                                    </span>
                                    <ProgressBar
                                        className="w-40 shrink-0"
                                        aria-labelledby={`list-${row.id}`}
                                        value={row.value}
                                        readout={row.readout}
                                        readoutPosition="end"
                                        size="sm"
                                    />
                                </li>
                            ))}
                        </ul>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Indeterminate, and under reduced motion"
                    note="A third of the track crosses it; with reduced motion set in the system it
                      stands still in the middle. There is no switch on this page."
                >
                    <div className="grid max-w-md gap-4">
                        <ProgressBar
                            label="Importing the parts catalogue"
                            value={null}
                            readout="Reading the file…"
                        />
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A bar that announces"
                    note="With `announce`, a status line speaks each new quarter, at most every ten
                      seconds, and the end. The button sends 31 MB in steps."
                >
                    <div className="grid max-w-md gap-4">
                        <Button
                            className="justify-self-start"
                            data-testid="progress-start"
                            onClick={startUpload}
                        >
                            Upload the photos
                        </Button>
                        <ProgressBar
                            label="Uploading photos for job 1042"
                            value={sent}
                            max={31}
                            readout={`${sent.toFixed(1)} MB of 31 MB`}
                            announce
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { ProgressBar } from '@noix-dev/brix-react';

<ProgressBar label="Uploading photos for job 1042" value={9.6} max={31}
    readout="9.6 MB of 31 MB" share="31%" detail="rear-hub-close-up.jpg" />
<ProgressBar label="Importing the parts catalogue" readout="Reading the file…" />

Without \`value\` the bar is indeterminate. \`readoutPosition\` is \`head\`, \`end\` or \`none\`;
\`tone\` takes a state tone, \`size\` is \`md\` or \`sm\`, and \`announce\` speaks the progress.
The track is \`role="progressbar"\`, named by the label.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
