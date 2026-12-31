import {
    Badge,
    Card,
    CardContent,
    DescriptionList,
    FormField,
    Input,
    type DescriptionItem,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const BIKE = 'Gravel 700c, size 54, with the long-reach brake calipers';

const facts: DescriptionItem[] = [
    { label: 'Customer', value: 'Mara Linden' },
    { label: 'Booked in', value: '2 December 2026' },
    { label: 'Frame number', value: 'WKS-54-7781-0429', copy: true },
    { label: 'Bike', value: BIKE },
    { label: 'Pick-up note', value: null },
    { label: 'Mechanic', value: 'Pavel Idris' },
];

const columned: DescriptionItem[] = [
    { label: 'Customer', value: 'Mara Linden' },
    { label: 'Frame number', value: 'WKS-54-7781-0429', mono: true, copy: true },
    { label: 'Bike', value: BIKE },
    { label: 'Pick-up note', value: null },
];

const header: DescriptionItem[] = [
    { label: 'Order', value: 'R-2041', copy: true },
    { label: 'Customer', value: 'Mara Linden' },
    { label: 'Bench', value: 2 },
    { label: 'Collected', value: null },
    {
        label: 'Folder',
        value: '/workshop/2026/repairs/linden/gravel-bike/photos-before-and-after',
        copy: true,
    },
];

const status: DescriptionItem[] = [
    { label: 'Customer', value: 'Mara Linden' },
    { label: 'Status', value: 'ready' },
    { label: 'Mechanic', value: 'Pavel Idris' },
];

export function DescriptionListView() {
    return (
        <FamilyPage
            family="description-list"
            crumb="Display · Description list"
            title="Description list"
            lead="Label and value facts as a real description list. Stacked puts the label above the
              value and follows the page density; two columns puts it left. A long value is cut
              with an ellipsis and is reachable, with its full text, only while it is cut."
            variants={
                <>
                    <DemoBlock
                        title="Stacked"
                        note="Three columns where the container is wide enough, fewer where it is not. The card carries the page-shape marker, so the page density in the appearance picker reaches the list. The cut value takes its full text in a tooltip, on focus and on hover."
                    >
                        <Card data-brix-page-shape className="max-w-3xl">
                            <CardContent>
                                <DescriptionList items={facts} columns={3} />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Two columns"
                        note="The label left at 8.5rem, the value right, a hairline between rows. It ignores page density. The list is 24rem wide, over the 22rem the columns need, and the bike is cut there; tab to it. The frame number is `mono`, so it takes the monospace face and wraps where it has to."
                    >
                        <Card className="max-w-md">
                            <CardContent>
                                <DescriptionList
                                    items={columned}
                                    layout="columns"
                                    className="w-96"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Narrow container"
                        note="The same list in a 20rem box, under the 22rem the columns need on purpose: the two-column layout falls back to stacked rows."
                    >
                        <Card className="w-80">
                            <CardContent>
                                <DescriptionList items={columned} layout="columns" />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="On one line"
                        note="A few facts under a page title: the label beside its value, pair after pair, wrapping where the line ends. Space alone parts them. The folder is longer than the line and is cut; tab to it. `columns` and the page density do nothing here."
                    >
                        <div className="grid max-w-xl gap-1.5">
                            <h3 className="text-lg font-semibold">Gravel bike, full service</h3>
                            <DescriptionList items={header} layout="inline" />
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Values as nodes"
                    note="The `value` render prop replaces the drawn value: a status badge here. It is drawn as given, with no measuring and no tooltip."
                >
                    <Card className="max-w-md">
                        <CardContent>
                            <DescriptionList
                                items={status}
                                layout="columns"
                                value={(item) =>
                                    item.label === 'Status' ? (
                                        <Badge tone="success">Ready</Badge>
                                    ) : null
                                }
                            />
                        </CardContent>
                    </Card>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Above a form"
                    note="The facts of a record sit above the fields that change it."
                >
                    <DescriptionList items={columned} columns={2} />
                    <FormField label="Pick-up note">
                        {({ id, describedBy }) => (
                            <Input id={id} defaultValue="" aria-describedby={describedBy} />
                        )}
                    </FormField>
                </DemoBlock>
            }
        />
    );
}
