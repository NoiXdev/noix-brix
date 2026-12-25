import { currentLinkItem } from '@noix-dev/brix-core';
import { useState } from 'react';
import type { MouseEvent } from 'react';
import {
    Button,
    FormField,
    Input,
    Tabs,
    type TabItem,
    type TabsChange,
} from '@noix-dev/brix-react';
import { followRow, hrefFor } from '../lib/navigation';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { repairJobs } from '../../../playground/src/fixtures/workshop';

const headline = repairJobs[0];

const sections: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'parts', label: 'Parts', count: 3 },
    { value: 'photos', label: 'Photos', count: 0 },
    { value: 'notes', label: 'Notes', tag: 'New' },
];
const kinds: TabItem[] = [
    { value: 'all', label: 'All', count: 12 },
    { value: 'open', label: 'Open', count: 4 },
    { value: 'done', label: 'Done', tag: 'New' },
];
const many: TabItem[] = [
    'Overview',
    'Parts on order',
    'Labour',
    'Photos',
    'Customer notes',
    'Invoices',
    'Warranty',
    'History',
    'Attachments',
].map((label) => ({ value: label.toLowerCase().replace(/\s+/g, '-'), label }));
const formTabs: TabItem[] = [
    { value: 'customer', label: 'Customer' },
    { value: 'bike', label: 'Bike' },
];

/** Three addresses of this page, one per repair-job section, told apart by the query. */
const jobLinks: TabItem[] = [
    { value: 'overview', label: 'Overview', to: hrefFor('/tabs?job=overview') },
    { value: 'parts', label: 'Parts', to: hrefFor('/tabs?job=parts'), count: 3 },
    { value: 'history', label: 'History', to: hrefFor('/tabs?job=history') },
];
/** A customer's sections and the main sections of a customer-facing site, as paths. */
const customerLinks: TabItem[] = [
    { value: 'overview', label: 'Overview', to: '/customers/12' },
    { value: 'jobs', label: 'Jobs', to: '/customers/12/jobs' },
    { value: 'invoices', label: 'Invoices', to: '/customers/12/invoices' },
    { value: 'bikes', label: 'Bikes', to: '/customers/12/bikes' },
    { value: 'notes', label: 'Notes', to: '/customers/12/notes' },
    { value: 'documents', label: 'Documents', to: '/customers/12/documents' },
];
const mainLinks: TabItem[] = [
    { value: 'home', label: 'Home', to: '/' },
    { value: 'bikes', label: 'My bikes', to: '/bikes' },
    { value: 'bookings', label: 'Bookings', to: '/bookings' },
    { value: 'invoices', label: 'Invoices', to: '/invoices' },
];

const counted: TabItem[] = [
    { value: 'open', label: 'Open jobs', count: 3, countLabel: '3 waiting on the bench' },
    { value: 'waiting', label: 'Waiting for parts', count: 140 },
    { value: 'done', label: 'Done', count: 12 },
];

const jobTabs: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'checks', label: 'Checks', count: 12, countTone: 'info' },
    { value: 'alerts', label: 'Alerts', count: 3, countTone: 'danger' },
    { value: 'waiting', label: 'Waiting', count: 2, countTone: 'warning' },
    { value: 'history', label: 'History', count: 120, countTone: 'neutral' },
];
const strip: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'parts', label: 'Parts', count: 4, countTone: 'info' },
    { value: 'labour', label: 'Labour' },
    { value: 'checks', label: 'Checks', count: 12, countTone: 'info' },
    { value: 'alerts', label: 'Alerts', count: 3, countTone: 'danger' },
    { value: 'photos', label: 'Photos' },
    { value: 'customer', label: 'Customer' },
    { value: 'history', label: 'History' },
];

const locked: TabItem[] = [
    { value: 'work', label: 'Work' },
    { value: 'parts', label: 'Parts', count: 4, disabled: true },
    {
        value: 'invoice',
        label: 'Invoice',
        disabledReason: 'The invoice opens once the repair is done.',
    },
    { value: 'history', label: 'History' },
];

/** The section the address names, read once as the page mounts. */
function sectionInAddress(): string {
    const job = new URLSearchParams(window.location.search).get('job');
    return jobLinks.some((item) => item.value === job) ? (job as string) : 'overview';
}

export function TabsView() {
    const [main, setMain] = useState('overview');
    const [nested, setNested] = useState('parts');
    const [inner, setInner] = useState('open');
    const [kept, setKept] = useState('overview');
    const [crowded, setCrowded] = useState('overview');
    const [focus, setFocus] = useState('parts');
    const [form, setForm] = useState('customer');
    const [note, setNote] = useState(headline?.note ?? '');
    const [manual, setManual] = useState('overview');
    const [changes, setChanges] = useState<string[]>([]);
    const [jobSection, setJobSection] = useState(sectionInAddress);
    // A child page of Jobs: the bar marks the section it is in.
    const [recordPath, setRecordPath] = useState('/customers/12/jobs/1042');
    const [sitePath, setSitePath] = useState('/bikes/7');
    const [countedValue, setCountedValue] = useState('open');
    const [lockedLine, setLockedLine] = useState('work');
    const [lockedPill, setLockedPill] = useState('work');
    const [toned, setToned] = useState('alerts');
    const [wrapped, setWrapped] = useState('work');
    const [phone, setPhone] = useState('alerts');

    function logChange(value: string, change: TabsChange): void {
        setManual(value);
        setChanges((before) => [`${value} (${change.source})`, ...before].slice(0, 4));
    }
    function followJob(to: string, event: MouseEvent<HTMLAnchorElement>): void {
        followRow(to, event);
        setJobSection(jobLinks.find((item) => item.to === to)?.value ?? 'overview');
    }

    function followPath(setPath: (path: string) => void) {
        return (to: string, event: MouseEvent<HTMLAnchorElement>): void => {
            event.preventDefault();
            setPath(to);
        };
    }

    return (
        <FamilyPage
            family="tabs"
            crumb="Structure & overlays · Tabs"
            title="Tabs"
            lead="A tab bar with one panel per tab, for a page whose parts are peers you step between
              rather than read in order. The caller owns the selected value. Tab lands on the bar
              once, and the left and right arrows move to the previous or next tab and select it,
              wrapping at the ends; Home and End jump to the first and last."
            variants={
                <>
                    <DemoBlock
                        title="Underline bar, with counts and a tag"
                        note="The selected tab is the primary ink with a 2px primary underline; the others are
                      muted ink. A count appears only above zero (Photos shows none), and a tag
                      marks a tab that holds something new."
                    >
                        <Tabs
                            value={main}
                            onValueChange={setMain}
                            items={sections}
                            listLabel="Job sections"
                            panels={{
                                overview: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        {headline?.service} · {headline?.bike}
                                    </p>
                                ),
                                parts: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        Three parts on the shelf.
                                    </p>
                                ),
                                photos: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        No photos yet.
                                    </p>
                                ),
                                notes: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        {headline?.note}
                                    </p>
                                ),
                            }}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Pill bar nested in a panel"
                        note="Two underlined bars on one screen read as one bar that has lost its place, so a
                      set inside a panel is drawn as pills: the selected pill is a wash with a primary
                      edge."
                    >
                        <Tabs
                            value={nested}
                            onValueChange={setNested}
                            items={sections}
                            listLabel="Job sections (outer)"
                            panels={{
                                parts: (
                                    <div className="p-3">
                                        <Tabs
                                            value={inner}
                                            onValueChange={setInner}
                                            items={kinds}
                                            listLabel="Parts (inner)"
                                            variant="pill"
                                            panels={{
                                                all: (
                                                    <p className="text-muted-foreground pt-2 text-sm">
                                                        Every part.
                                                    </p>
                                                ),
                                                open: (
                                                    <p className="text-muted-foreground pt-2 text-sm">
                                                        Parts still to arrive.
                                                    </p>
                                                ),
                                                done: (
                                                    <p className="text-muted-foreground pt-2 text-sm">
                                                        Fitted parts.
                                                    </p>
                                                ),
                                            }}
                                        />
                                    </div>
                                ),
                            }}
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Focus"
                        note="Press Tab to land on the bar, then the arrow keys. The focused tab takes the ring,
                      2px wide on a 2px gap of `--background`: without the gap a ring beside a
                      primary edge is the same colour as it. The scrolling bar reaches 4px past the
                      tabs, so it does not clip the ring, and the underline still meets the rule."
                    >
                        <Tabs
                            value={focus}
                            onValueChange={setFocus}
                            items={sections}
                            listLabel="Focus me with the Tab key"
                            panels={{
                                parts: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        The panel is focusable too, and draws the same ring.
                                    </p>
                                ),
                            }}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Disabled tabs"
                        note="Parts is `disabled` and Invoice has a `disabledReason`, shown in a tooltip on
                      hover and on keyboard focus and read as the tab's description. A disabled tab
                      is faded and cannot be chosen, by a press, Enter or Space, or the arrows; the
                      arrows still land on it, and its focus ring stays whole."
                    >
                        <div data-testid="tabs-disabled" className="grid gap-4">
                            <Tabs
                                value={lockedLine}
                                onValueChange={setLockedLine}
                                items={locked}
                                listLabel="Job record, locked"
                                panels={Object.fromEntries(
                                    locked.map((item) => [
                                        item.value,
                                        <p
                                            key={item.value}
                                            className="text-muted-foreground p-3 text-sm"
                                        >
                                            The {item.label} section.
                                        </p>,
                                    ]),
                                )}
                            />
                            <Tabs
                                value={lockedPill}
                                onValueChange={setLockedPill}
                                items={locked}
                                listLabel="Job record, locked pills"
                                variant="pill"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="More tabs than fit"
                        note="The underline bar scrolls sideways rather than wrapping. Narrow the window and
                      step through with the arrow keys: the focused tab keeps its whole ring, and the
                      chosen tab is scrolled into view (the bar only, never the page)."
                    >
                        <div className="max-w-md">
                            <Tabs
                                value={crowded}
                                onValueChange={setCrowded}
                                items={many}
                                listLabel="Many sections"
                                panels={{
                                    overview: (
                                        <p className="text-muted-foreground p-3 text-sm">
                                            Nine tabs in a narrow column.
                                        </p>
                                    ),
                                }}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Panels kept mounted"
                        note="With `forceMount` every panel stays in the page and the ones not selected are
                      hidden, for a panel that would otherwise fetch again on every switch back."
                    >
                        <Tabs
                            value={kept}
                            onValueChange={setKept}
                            items={sections.slice(0, 2)}
                            listLabel="Kept panels"
                            forceMount
                            panels={{
                                overview: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        Overview stays mounted.
                                    </p>
                                ),
                                parts: (
                                    <p className="text-muted-foreground p-3 text-sm">
                                        So do the parts.
                                    </p>
                                ),
                            }}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Manual activation"
                        note='With `activationMode="manual"` the arrows move focus only, and Enter or
                      Space selects. Every change says how it came, as the second argument of
                      `onValueChange`: a page that keeps the tab in the URL replaces the entry on
                      `keyboard` and pushes one on `pointer`. The log shows the last four.'
                    >
                        <Tabs
                            value={manual}
                            items={sections}
                            listLabel="Manual sections"
                            activationMode="manual"
                            onValueChange={logChange}
                        />
                        <p
                            data-testid="tabs-change-log"
                            className="text-muted-foreground mt-2 text-xs"
                        >
                            {changes.length > 0 ? changes.join(' · ') : 'No change yet.'}
                        </p>
                    </DemoBlock>

                    <DemoBlock
                        title="Links"
                        note='`kind="links"` draws a `nav` of links, here three addresses of this
                      page, and hands a press to `onNavigate`, which routes it. The current one
                      carries `aria-current="page"` and the active tab&apos;s look; the arrows do
                      nothing and each link is a tab stop of its own.'
                    >
                        <Tabs
                            value={jobSection}
                            items={jobLinks}
                            listLabel="Repair job W-1042"
                            kind="links"
                            onNavigate={followJob}
                        />
                        <p className="text-muted-foreground p-3 text-sm">
                            Showing the {jobSection} section.
                        </p>
                    </DemoBlock>

                    <DemoBlock
                        title="Horizontal navigation: a record page"
                        note="`currentLinkItem(items, path)` finds the current link from the path: the
                      longest address that is a segment prefix of it, so the child page
                      `/customers/12/jobs/1042` marks Jobs, and `/customers/120` would mark nothing.
                      The bar stays blind to the route; the page passes the result as `value` and
                      routes a press in `onNavigate`, which here only writes the path."
                    >
                        <div data-testid="tabs-record">
                            <Tabs
                                value={currentLinkItem(customerLinks, recordPath)}
                                items={customerLinks}
                                listLabel="Customer sections"
                                kind="links"
                                overflow="scroll"
                                onNavigate={followPath(setRecordPath)}
                            />
                            <p
                                className="text-muted-foreground p-3 text-sm"
                                data-testid="tabs-record-path"
                            >
                                {recordPath}
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Horizontal navigation: a top bar"
                        note="The same bar in a top bar with `barClass=&quot;border-b-0&quot;`, the bar's
                      own rule dropped for the top bar's. The root link names only `/`, so Home
                      does not mark every page."
                    >
                        <div
                            className="border-border flex h-[52px] items-center gap-4 rounded-lg border px-4"
                            data-testid="tabs-topbar"
                        >
                            <span className="text-sm font-extrabold whitespace-nowrap">
                                Spoke &amp; Chain
                            </span>
                            <Tabs
                                value={currentLinkItem(mainLinks, sitePath)}
                                items={mainLinks}
                                listLabel="Main"
                                kind="links"
                                barClass="border-b-0"
                                onNavigate={followPath(setSitePath)}
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Count label and cap"
                        note="`countLabel` is what a screen reader hears for the count, with the number hidden
                      from it. `countCap` shows 99+ above 99, and the full number is read."
                    >
                        <Tabs
                            value={countedValue}
                            items={counted}
                            listLabel="Bench queues"
                            countCap={99}
                            onValueChange={setCountedValue}
                        />
                    </DemoBlock>
                    <DemoBlock
                        title="Toned counts"
                        note="Each count names its state tone, drawn on an opaque page-coloured pill so it reads the same on the active pill's tint. History is capped at 99, and its full number is read."
                    >
                        <div data-testid="tabs-toned">
                            <Tabs
                                items={jobTabs}
                                value={toned}
                                onValueChange={setToned}
                                listLabel="Job record"
                                countCap={99}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A wrapping strip"
                        note={
                            '`overflow="wrap"`: eight sections wrap into rows instead of scrolling, the rule stays under the last row.'
                        }
                    >
                        <div data-testid="tabs-wrapped" className="max-w-sm">
                            <Tabs
                                items={strip}
                                value={wrapped}
                                onValueChange={setWrapped}
                                listLabel="Job record, all sections"
                                overflow="wrap"
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A menu on phones"
                        note={
                            '`overflow="menu"`: below `md` the bar is one menu button naming the current tab and its count; each row carries its count as a hint. Narrow the window to see it.'
                        }
                    >
                        <div data-testid="tabs-phone">
                            <Tabs
                                items={jobTabs}
                                value={phone}
                                onValueChange={setPhone}
                                listLabel="Job record on a phone"
                                overflow="menu"
                                countCap={99}
                                panels={Object.fromEntries(
                                    jobTabs.map((item) => [
                                        item.value,
                                        <p
                                            key={item.value}
                                            className="text-muted-foreground p-3 text-sm"
                                        >
                                            The {item.label} section.
                                        </p>,
                                    ]),
                                )}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Around a form's sections"
                    note="A long form split into peers. The panel not shown is not in the tab order, so Tab
                      goes from the bar into the fields of the selected panel only."
                >
                    <Tabs
                        value={form}
                        onValueChange={setForm}
                        items={formTabs}
                        listLabel="Job form"
                        className="max-w-xl"
                        panels={{
                            customer: (
                                <div className="grid gap-3 p-3">
                                    <FormField label="Pick-up note">
                                        {({ id }) => (
                                            <Input id={id} value={note} onValueChange={setNote} />
                                        )}
                                    </FormField>
                                    <div className="flex items-center gap-2">
                                        <Button>Save</Button>
                                        <Button variant="outline">Cancel</Button>
                                    </div>
                                </div>
                            ),
                            bike: (
                                <p className="text-muted-foreground p-3 text-sm">
                                    {headline?.bike}
                                </p>
                            ),
                        }}
                    />
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<Tabs
    value={section}
    onValueChange={setSection}
    items={items}
    listLabel="Job sections"
    panels={{ overview: <p>...</p> }}
/>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
