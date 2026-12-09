import { useState } from 'react';
import {
    RelativeTime,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { customers } from '../../../playground/src/fixtures/workshop';

// The table's clock is fixed on the page, so that its column reads the same on every visit and
// the instrument measures the same text. The sentence below it keeps the live clock.
const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const customerName = (id: string): string => customers.find((c) => c.id === id)?.name ?? id;

const rows = [
    { tag: '#1042', customer: customerName('c-201'), readyAt: NOW - 5 * MIN },
    { tag: '#1043', customer: customerName('c-202'), readyAt: NOW - 3 * HOUR },
    { tag: '#1044', customer: customerName('c-203'), readyAt: NOW - DAY },
    { tag: '#1045', customer: customerName('c-204'), readyAt: NOW - 10 * DAY },
    { tag: '#1046', customer: customerName('c-205'), readyAt: NOW + 2 * HOUR },
];

const late = Date.UTC(2026, 11, 9, 23, 30);

export function RelativeTimeView() {
    const [readySince] = useState(() => Date.now() - 5 * MIN);
    return (
        <FamilyPage
            family="relative-time"
            crumb="Display · Relative time"
            title="Relative time"
            lead="A moment worded against the clock, in a `<time>` element that keeps itself current.
              The wording is the browser's, in units of elapsed time, and the ink is the
              surrounding text's. The exact time is in a tooltip, and is the element's
              description for a screen reader."
            variants={
                <DemoBlock
                    title="In a table"
                    note="The clock is fixed on this page, so the column reads 5 min. ago, 3 hr. ago,
                      yesterday, a date past the 7-day `absoluteAfter`, and in 2 hr. `focusable` is
                      off here: the row already opens the record, so a tab stop in every cell would
                      be one too many. The exact time is still on hover."
                >
                    <Table containerClass="border-border rounded-lg border">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Job</TableHead>
                                <TableHead>Customer</TableHead>
                                <TableHead>Ready since</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((row) => (
                                <TableRow key={row.tag}>
                                    <TableCell className="font-medium">{row.tag}</TableCell>
                                    <TableCell>{row.customer}</TableCell>
                                    <TableCell>
                                        <RelativeTime
                                            datetime={row.readyAt}
                                            now={NOW}
                                            absoluteAfter={7 * DAY}
                                            focusable={false}
                                            locale="en"
                                            timeZone="UTC"
                                        />
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="In a sentence"
                    note="The live clock: this text moves on by itself, every 10 seconds under a minute
                      and every minute under an hour. It is a tab stop with the focus ring, and
                      focusing or pointing at it shows the exact time. A change of text is never
                      announced."
                >
                    <p className="text-sm">
                        Repair job 1042, ready since <RelativeTime datetime={readySince} />, is on
                        the shelf by the door.
                    </p>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Locale and time zone"
                    note="The same moment in `en` and in `de`: the browser's own wording. The exact time
                      of 23:30 UTC is shown in two zones, so one reads 9 December and the other
                      10 December."
                >
                    <ul className="grid gap-1.5 text-sm">
                        <li>
                            en: <RelativeTime datetime={NOW - 3 * HOUR} now={NOW} locale="en" />
                        </li>
                        <li>
                            de: <RelativeTime datetime={NOW - 3 * HOUR} now={NOW} locale="de" />
                        </li>
                        <li>
                            In UTC:{' '}
                            <RelativeTime datetime={late} now={NOW} locale="en" timeZone="UTC" />
                        </li>
                        <li>
                            In Berlin:{' '}
                            <RelativeTime
                                datetime={late}
                                now={NOW}
                                locale="en"
                                timeZone="Europe/Berlin"
                            />
                        </li>
                    </ul>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { RelativeTime } from '@noix-dev/brix-react';

<RelativeTime datetime={job.readyAt} />

\`datetime\` is a Date, epoch milliseconds or an ISO string. \`absoluteAfter\` (milliseconds)
switches to a date past that distance, either way; with none, the text stays relative for ever.
\`locale\` and \`timeZone\` default to the page's and the runtime's. \`exactFormat\` and
\`absoluteFormat\` take \`Intl.DateTimeFormat\` options. \`now\` stops the clock and is used as is.
\`focusable={false}\` drops the tab stop, for a table whose row already opens the record.

All instances share one timer, and it stops when none is on the page.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
