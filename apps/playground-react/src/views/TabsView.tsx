import { useState } from 'react';
import { Button, FormField, Input, Tabs, type TabItem } from '@noix-dev/brix-react';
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

export function TabsView() {
    const [main, setMain] = useState('overview');
    const [nested, setNested] = useState('parts');
    const [inner, setInner] = useState('open');
    const [kept, setKept] = useState('overview');
    const [crowded, setCrowded] = useState('overview');
    const [focus, setFocus] = useState('parts');
    const [form, setForm] = useState('customer');
    const [note, setNote] = useState(headline?.note ?? '');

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
                        title="More tabs than fit"
                        note="The underline bar scrolls sideways rather than wrapping. Narrow the window and
                      step through with the arrow keys: the focused tab keeps its whole ring."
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
