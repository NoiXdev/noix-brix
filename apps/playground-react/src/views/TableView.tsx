import { useState } from 'react';
import {
    Button,
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { customerOf, repairJobs, stageLabels } from '../../../playground/src/fixtures/workshop';
import { formatDate, formatHours, formatMoney } from '../../../playground/src/lib/format';

// Twelve rows: hover, selection and the last-row rule only show with enough of them, and a
// short table would measure none of that.
const jobs = repairJobs;
const total = jobs.reduce((sum, job) => sum + job.totalCents, 0);

const densities = [
    { label: 'Normal', value: undefined },
    { label: 'Compact', value: 'compact' },
    { label: 'Dense', value: 'dense' },
] as const;
const few = jobs.slice(0, 4);

// The same arrangement as the Vue page, with the family that is not ported yet as plain markup
// carrying the Vue family's class strings: `Checkbox`, which swaps in when it lands.
const CHECKBOX_CLASS =
    'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50';

function CheckboxStandIn({
    checked,
    label,
    onChange,
}: {
    checked: boolean | 'indeterminate';
    label: string;
    onChange: (on: boolean) => void;
}) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={checked === 'indeterminate' ? 'mixed' : checked}
            aria-label={label}
            data-state={
                checked === 'indeterminate' ? 'indeterminate' : checked ? 'checked' : 'unchecked'
            }
            className={CHECKBOX_CLASS}
            onClick={() => onChange(checked !== true)}
        >
            {checked === 'indeterminate' ? (
                <svg
                    className="text-primary-foreground h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    aria-hidden="true"
                    focusable="false"
                >
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6 12h12" />
                </svg>
            ) : checked ? (
                <svg
                    className="text-primary-foreground h-3.5 w-3.5"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    focusable="false"
                >
                    <path d="m5 12 5 5 9-10" />
                </svg>
            ) : null}
        </button>
    );
}

export function TableView() {
    const [picked, setPicked] = useState<Set<string>>(new Set(['W-1043']));
    const toggle = (id: string, on: boolean): void => {
        setPicked((current) => {
            const next = new Set(current);
            if (on) next.add(id);
            else next.delete(id);
            return next;
        });
    };
    const allPicked: boolean | 'indeterminate' =
        picked.size === 0 ? false : picked.size === jobs.length ? true : 'indeterminate';
    const toggleAll = (on: boolean): void => {
        setPicked(on ? new Set(jobs.map((job) => job.id)) : new Set());
    };

    const [loading, setLoading] = useState(true);
    const [expanded, setExpanded] = useState('W-1043');

    return (
        <FamilyPage
            family="table"
            crumb="Structure & overlays · Table"
            title="Table"
            lead="Nine small parts that draw an ordinary HTML table: the table in its scrolling
              container, a caption, header, body and footer, a row, a head cell, a cell, and the
              one row a table draws when it has nothing to show or is still waiting. Each is one
              element with one `data-slot` hook, which is what the table density setting
              addresses. Sorting, selection and paging are the caller's."
            variants={
                <>
                    <DemoBlock
                        title="A table with every part"
                        note="Caption, header, twelve rows and a footer. A row washes on hover, a selected
                      row (`data-state=selected`) takes a stronger wash, and the last body row
                      drops its rule so the footer's own border is the only one."
                    >
                        <Table containerClass="border-border rounded-lg border">
                            <TableCaption className="pb-2">
                                Jobs on the bench this week
                            </TableCaption>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-8">
                                        <CheckboxStandIn
                                            checked={allPicked}
                                            label="Select every job"
                                            onChange={toggleAll}
                                        />
                                    </TableHead>
                                    <TableHead>Tag</TableHead>
                                    <TableHead>Customer</TableHead>
                                    <TableHead>Service</TableHead>
                                    <TableHead>Stage</TableHead>
                                    <TableHead>Due</TableHead>
                                    <TableHead className="text-right">Hours</TableHead>
                                    <TableHead className="text-right">Total</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {jobs.map((job) => (
                                    <TableRow
                                        key={job.id}
                                        data-state={picked.has(job.id) ? 'selected' : undefined}
                                    >
                                        <TableCell>
                                            <CheckboxStandIn
                                                checked={picked.has(job.id)}
                                                label={`Select ${job.id}`}
                                                onChange={(on) => toggle(job.id, on)}
                                            />
                                        </TableCell>
                                        <TableCell className="font-medium">{job.id}</TableCell>
                                        <TableCell>{customerOf(job)?.name}</TableCell>
                                        <TableCell>{job.service}</TableCell>
                                        <TableCell>{stageLabels[job.stage]}</TableCell>
                                        <TableCell>{formatDate(job.dueOn)}</TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {formatHours(job.hours)}
                                        </TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {formatMoney(job.totalCents)}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                            <TableFooter>
                                <TableRow>
                                    <TableCell colSpan={7}>Total, {jobs.length} jobs</TableCell>
                                    <TableCell className="text-right tabular-nums">
                                        {formatMoney(total)}
                                    </TableCell>
                                </TableRow>
                            </TableFooter>
                        </Table>
                    </DemoBlock>

                    <DemoBlock
                        title="At the three table densities"
                        note="Dense takes the row padding down to 1px, the head to 24px and the cell text to
                      11.5px. Compact sets the padding to 8px, which is 2px more than a normal row
                      has: its figure is calibrated for rows that hold a row-actions menu, so a row
                      of text alone is about 3px taller than normal. Each table sits under its own
                      `data-brix-table-density`, so all three show at once; the setting the page
                      owner chose in the appearance picker is on the document and reaches the
                      first one too."
                    >
                        <div className="grid gap-4">
                            {densities.map((density) => (
                                <div key={density.label} data-brix-table-density={density.value}>
                                    <p className="text-muted-foreground mb-1 text-xs">
                                        {density.label}
                                    </p>
                                    <Table containerClass="border-border rounded-lg border">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Tag</TableHead>
                                                <TableHead>Service</TableHead>
                                                <TableHead className="text-right">Total</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {few.map((job) => (
                                                <TableRow key={job.id}>
                                                    <TableCell className="font-medium">
                                                        {job.id}
                                                    </TableCell>
                                                    <TableCell>{job.service}</TableCell>
                                                    <TableCell className="text-right tabular-nums">
                                                        {formatMoney(job.totalCents)}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Loading is not empty"
                        note="With `loading` the row says the contract's loading sentence and ignores the
                      caller's message; without it the row says the caller's. Both are a polite
                      live region, the same element in both states, so the change from one to the
                      other is announced. `Table` takes `loading` too and sets `aria-busy`."
                    >
                        <div className="grid gap-4">
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setLoading((current) => !current)}
                                >
                                    {loading ? 'Finish loading' : 'Load again'}
                                </Button>
                            </div>
                            <Table
                                loading={loading}
                                containerClass="border-border rounded-lg border"
                            >
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tag</TableHead>
                                        <TableHead>Service</TableHead>
                                        <TableHead className="text-right">Total</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <TableEmpty colspan={3} loading={loading}>
                                        No jobs match this filter.
                                    </TableEmpty>
                                </TableBody>
                            </Table>
                            <Table containerClass="border-border rounded-lg border">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tag</TableHead>
                                        <TableHead>Service</TableHead>
                                        <TableHead className="text-right">Total</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    <TableEmpty colspan={3}>No jobs match this filter.</TableEmpty>
                                </TableBody>
                            </Table>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Selected and expanded rows"
                        note="A selected row takes the `muted` wash. A row that holds an open menu or
                      disclosure (`aria-expanded` anywhere inside it) takes the hover wash while
                      it is open, so the row stays marked once the pointer has left it."
                    >
                        <Table containerClass="border-border rounded-lg border">
                            <TableBody>
                                <TableRow data-state="selected">
                                    <TableCell className="font-medium">W-1042</TableCell>
                                    <TableCell>Selected</TableCell>
                                </TableRow>
                                <TableRow>
                                    <TableCell className="font-medium">W-1043</TableCell>
                                    <TableCell>
                                        <button
                                            type="button"
                                            aria-expanded={expanded === 'W-1043'}
                                            className="focus-visible:ring-ring focus-visible:ring-offset-background rounded px-1 outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                                            onClick={() =>
                                                setExpanded(expanded === 'W-1043' ? '' : 'W-1043')
                                            }
                                        >
                                            Expanded: {expanded === 'W-1043' ? 'yes' : 'no'}
                                        </button>
                                    </TableCell>
                                </TableRow>
                                <TableRow>
                                    <TableCell className="font-medium">W-1044</TableCell>
                                    <TableCell>Plain</TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </DemoBlock>

                    <DemoBlock
                        title="More columns than fit"
                        note="The container scrolls sideways rather than squeezing the cells, and every cell keeps
                      its text on one line. The page is held to 28rem so there is something to
                      scroll."
                    >
                        <div className="max-w-md">
                            <Table containerClass="border-border rounded-lg border">
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Tag</TableHead>
                                        <TableHead>Customer</TableHead>
                                        <TableHead>Bike</TableHead>
                                        <TableHead>Service</TableHead>
                                        <TableHead>Mechanic</TableHead>
                                        <TableHead>Received</TableHead>
                                        <TableHead>Due</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {few.map((job) => (
                                        <TableRow key={job.id}>
                                            <TableCell className="font-medium">{job.id}</TableCell>
                                            <TableCell>{customerOf(job)?.name}</TableCell>
                                            <TableCell>{job.bike}</TableCell>
                                            <TableCell>{job.service}</TableCell>
                                            <TableCell>{job.mechanic}</TableCell>
                                            <TableCell>{formatDate(job.receivedOn)}</TableCell>
                                            <TableCell>{formatDate(job.dueOn)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Inside a form section"
                    note="A parts list as part of a form, in the page's form section and page-shape
                      card. The table axis, not the page axis, sets its row height, so the two
                      density settings are independent here: the page setting shrinks the section
                      around the table and the table setting shrinks the rows."
                >
                    <div className="grid max-w-xl gap-3">
                        <Table containerClass="border-border rounded-lg border">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Part</TableHead>
                                    <TableHead className="text-right">Quantity</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {jobs[0]?.parts.map((line) => (
                                    <TableRow key={line.sku}>
                                        <TableCell>{line.sku}</TableCell>
                                        <TableCell className="text-right tabular-nums">
                                            {line.quantity}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <div className="flex items-center gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`<Table loading={pending}>
  <TableHeader><TableRow><TableHead>Tag</TableHead></TableRow></TableHeader>
  <TableBody>
    {rows.length === 0 && (
      <TableEmpty colspan={1} loading={pending}>
        No jobs.
      </TableEmpty>
    )}
    {rows.map((row) => (
      <TableRow key={row.id}>
        <TableCell>{row.id}</TableCell>
      </TableRow>
    ))}
  </TableBody>
</Table>`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
