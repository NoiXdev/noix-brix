import {
    Badge,
    Button,
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
    DataTable,
    type DataTableColumn,
    FormField,
    Input,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    customers,
    repairJobs,
    spareParts,
    stageLabels,
    stageTones,
} from '../../../playground/src/fixtures/workshop';
import { formatDate, formatMoney } from '../../../playground/src/lib/format';
import { followRow, hrefFor } from '../lib/navigation';

const headline = repairJobs[0];
const bench = repairJobs.filter((job) => job.stage === 'in-workshop');
const sizes = ['default', 'sm'] as const;
const parts = spareParts.slice(0, 4);
const partColumns: DataTableColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'group', label: 'Group' },
    { key: 'priceCents', label: 'Price' },
];
const mechanics = [
    { name: 'Jonas Weber', jobs: 5 },
    { name: 'Mara Linden', jobs: 3 },
];
const mechanicColumns: DataTableColumn[] = [
    { key: 'name', label: 'Mechanic' },
    { key: 'jobs', label: 'Jobs' },
];
const mechanicCells = {
    name: ({ row }: { row: (typeof mechanics)[number] }) => row.name,
    jobs: ({ row }: { row: (typeof mechanics)[number] }) => row.jobs,
};

/**
 * A flat grey rectangle standing in for a photo of the bike, inline so the playground
 * fetches nothing. It is here for one reason: a card whose first child is an image loses
 * its top padding and rounds the image's top corners, and that is a rule worth seeing.
 */
const PHOTO_STAND_IN =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='640' height='200'><rect width='640' height='200' fill='%23b4bdbd'/></svg>";

const KEBAB = ['M12 5h.01', 'M12 12h.01', 'M12 19h.01'];

const LINK_CARDS = [
    { to: '/stat-tile', title: 'Stat tile', description: 'A number that matters, with its label.' },
    {
        to: '/containers',
        title: 'Containers',
        description: 'Boxes and sections that group a page.',
    },
    {
        to: '/badge',
        title: 'Badge',
        description: 'A short word in a tone.',
        footer: 'Five semantic tones',
    },
];

export function CardView() {
    return (
        <FamilyPage
            family="card"
            crumb="Display · Card"
            title="Card"
            lead="Seven parts that compose: the card itself plus a header, a title, a description, an
              action, content and a footer. The card is the only one that takes a size, and the
              other six follow it."
            variants={
                <DemoBlock
                    title="All seven parts, both sizes"
                    note={
                        '`size="sm"` tightens the padding and the gaps of every part through the card\'s own group class — the parts are not given a size of their own.'
                    }
                >
                    <div className="grid gap-4 lg:grid-cols-2">
                        {sizes.map((size) => (
                            <Card key={size} size={size}>
                                <CardHeader className="border-b">
                                    <CardTitle>Job {headline?.id}</CardTitle>
                                    <CardDescription>
                                        {headline?.service} · {headline?.bike}
                                    </CardDescription>
                                    <CardAction>
                                        <Button
                                            variant="ghost"
                                            size="icon-sm"
                                            aria-label="More actions"
                                        >
                                            <svg
                                                viewBox="0 0 24 24"
                                                fill="none"
                                                stroke="currentColor"
                                                strokeWidth="2.5"
                                                strokeLinecap="round"
                                                aria-hidden="true"
                                            >
                                                {KEBAB.map((d) => (
                                                    <path key={d} d={d} />
                                                ))}
                                            </svg>
                                        </Button>
                                    </CardAction>
                                </CardHeader>
                                <CardContent className="grid gap-2">
                                    <p>{headline?.note}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge hue={stageTones[headline?.stage ?? 'intake']}>
                                            {stageLabels[headline?.stage ?? 'intake']}
                                        </Badge>
                                        <span className="text-muted-foreground text-xs">
                                            due {formatDate(headline?.dueOn ?? '')}
                                        </span>
                                    </div>
                                </CardContent>
                                <CardFooter className="justify-between">
                                    <code className="text-muted-foreground text-xs">
                                        size=&quot;{size}&quot;
                                    </code>
                                    <span className="font-semibold">
                                        {formatMoney(headline?.totalCents ?? 0)}
                                    </span>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                </DemoBlock>
            }
            states={
                <DemoBlock
                    title="Without a footer, and with an image first"
                    note="A card with no footer keeps its bottom padding; one whose first child is an image
                      drops its top padding and rounds the image to the card's corners."
                >
                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <CardTitle>Shelf check</CardTitle>
                                <CardDescription>
                                    Three groups below their reorder level.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p>
                                    Hub bearing sets are out. The rest can wait for the Thursday
                                    order.
                                </p>
                            </CardContent>
                        </Card>
                        <Card>
                            <img src={PHOTO_STAND_IN} alt="" />
                            <CardHeader>
                                <CardTitle>{headline?.bike}</CardTitle>
                                <CardDescription>On the stand in bay 1.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <p className="text-muted-foreground text-xs">
                                    The grey block stands in for a photo, so this page fetches
                                    nothing.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="A card holding a form"
                    note="The card as the surface a form sits on: a field, a checkbox and a pair of
                      buttons in the footer."
                >
                    <Card className="max-w-md">
                        <CardHeader>
                            <CardTitle>Book a job in</CardTitle>
                        </CardHeader>
                        <CardContent className="grid gap-3">
                            <FormField label="Bike">
                                {({ id }) => <Input id={id} defaultValue="Gravel 700c, frame 54" />}
                            </FormField>
                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" defaultChecked />
                                Tell the customer when it is done
                            </label>
                        </CardContent>
                        <CardFooter className="gap-2">
                            <Button>Save</Button>
                            <Button variant="outline">Cancel</Button>
                        </CardFooter>
                    </Card>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="Named as a region"
                        note="With `region`, a card is a landmark named by its first title, which here is a
                      real heading. Use it for the few cards a page is navigated by."
                    >
                        <div className="grid gap-4 sm:grid-cols-2" data-demo="region-cards">
                            <Card region>
                                <CardHeader>
                                    <CardTitle as="h3">Bench 1</CardTitle>
                                    <CardDescription>Wheels and brakes</CardDescription>
                                </CardHeader>
                                <CardContent>Two jobs waiting, one on the stand.</CardContent>
                            </Card>
                            <Card region>
                                <CardHeader>
                                    <CardTitle as="h3">Bench 2</CardTitle>
                                    <CardDescription>Drivetrain</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    One job waiting for a chain from the shelf.
                                </CardContent>
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Link cards"
                        note="`to` makes the title a link that covers the card: one stop, named by the title,
                      with the stat tile's hover ground and focus ring, and an underline on the title
                      under the pointer and on focus. `arrow` draws the arrow after the title; a
                      footer keeps its own ground under the pointer."
                    >
                        <div className="grid gap-4 sm:grid-cols-3" data-demo="link-cards">
                            {LINK_CARDS.map((card, index) => (
                                <Card
                                    key={card.to}
                                    size="sm"
                                    to={hrefFor(card.to)}
                                    onNavigate={followRow}
                                    arrow
                                >
                                    <CardHeader>
                                        <CardTitle as="h3">{card.title}</CardTitle>
                                        <CardDescription>{card.description}</CardDescription>
                                        {index === 0 ? (
                                            <CardAction>
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    aria-label="More actions"
                                                >
                                                    <svg
                                                        viewBox="0 0 24 24"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2.5"
                                                        strokeLinecap="round"
                                                        aria-hidden="true"
                                                    >
                                                        {KEBAB.map((d) => (
                                                            <path key={d} d={d} />
                                                        ))}
                                                    </svg>
                                                </Button>
                                            </CardAction>
                                        ) : null}
                                    </CardHeader>
                                    {card.footer ? (
                                        <CardFooter>
                                            <span className="text-muted-foreground">
                                                {card.footer}
                                            </span>
                                        </CardFooter>
                                    ) : null}
                                </Card>
                            ))}
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A figure card, and a list card"
                        note="The two shapes a card most often takes in a real application: one number with a
                      label, and a short list with a footer action."
                    >
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {/* A figure tile is a small card carrying one large number, which is the
                                one shape where the card must not size its own title: `size="3xl"`
                                takes that decision from it. Handing in `className="text-3xl"` instead
                                would lose to the card's group class on specificity. */}
                            <Card size="sm">
                                <CardHeader>
                                    <CardDescription>On the bench</CardDescription>
                                    <CardTitle size="3xl" className="font-bold">
                                        {bench.length}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                            <Card size="sm">
                                <CardHeader>
                                    <CardDescription>Customers on file</CardDescription>
                                    <CardTitle size="3xl" className="font-bold">
                                        {customers.length}
                                    </CardTitle>
                                </CardHeader>
                            </Card>
                            <Card size="sm" className="sm:col-span-2">
                                <CardHeader>
                                    <CardTitle>On the stands</CardTitle>
                                    <CardAction>
                                        <Badge hue="teal">{bench.length}</Badge>
                                    </CardAction>
                                </CardHeader>
                                <CardContent>
                                    <ul className="divide-border divide-y text-sm">
                                        {bench.map((job) => (
                                            <li
                                                key={job.id}
                                                className="flex items-center justify-between gap-3 py-1.5"
                                            >
                                                <span className="truncate">
                                                    {job.id} · {job.service}
                                                </span>
                                                <span className="text-muted-foreground shrink-0 text-xs">
                                                    {job.mechanic}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>
                                <CardFooter>
                                    <Button size="sm" variant="outline">
                                        Open the day list
                                    </Button>
                                </CardFooter>
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A flush card"
                        note="`flush` drops the card's block padding and the gap between its parts, so a table or
                      a list runs to the card's edges. The header takes its own room back, the content
                      keeps its room below it (and above it when it comes first), the footer is
                      unchanged, and a bare child gets nothing. The flush table's top rule is the one
                      line under the header."
                    >
                        <div className="grid gap-4 lg:grid-cols-2" data-demo="flush-cards">
                            <Card flush data-scene="table-footer">
                                <CardHeader>
                                    <CardTitle>Parts on order</CardTitle>
                                    <CardDescription>
                                        Four parts for three jobs on the bench.
                                    </CardDescription>
                                </CardHeader>
                                <DataTable
                                    flush
                                    sort={null}
                                    columns={partColumns}
                                    rows={parts}
                                    rowKey={(row) => row.sku}
                                    cells={{
                                        name: ({ row }) => row.name,
                                        group: ({ row }) => row.group,
                                        priceCents: ({ row }) => formatMoney(row.priceCents),
                                    }}
                                />
                                <CardFooter className="justify-between">
                                    <span className="text-muted-foreground">
                                        {parts.length} parts
                                    </span>
                                    <span className="font-semibold">
                                        {formatMoney(
                                            parts.reduce((sum, part) => sum + part.priceCents, 0),
                                        )}
                                    </span>
                                </CardFooter>
                            </Card>
                            <Card flush data-scene="list">
                                <CardHeader>
                                    <CardTitle>Due today</CardTitle>
                                </CardHeader>
                                <ul className="divide-border border-t text-sm divide-y">
                                    {bench.map((job) => (
                                        <li
                                            key={job.id}
                                            className="flex items-center justify-between gap-3 px-4 py-2"
                                        >
                                            <span className="truncate">{job.bike}</span>
                                            <span className="text-muted-foreground shrink-0 text-xs">
                                                {job.id}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            </Card>
                            <Card flush data-scene="table-only">
                                <DataTable
                                    flush
                                    sort={null}
                                    columns={mechanicColumns}
                                    rows={mechanics}
                                    rowKey={(row) => row.name}
                                    cells={mechanicCells}
                                />
                            </Card>
                            <Card flush data-scene="content-first">
                                <CardHeader>
                                    <CardTitle>Job {headline?.id}</CardTitle>
                                </CardHeader>
                                <CardContent className="text-muted-foreground text-sm">
                                    New chain, rear brake pads, true the back wheel.
                                </CardContent>
                                <DataTable
                                    flush
                                    sort={null}
                                    columns={mechanicColumns}
                                    rows={mechanics}
                                    rowKey={(row) => row.name}
                                    cells={mechanicCells}
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {
                                '<Card size="sm">\n  <CardHeader><CardTitle>Shelf check</CardTitle></CardHeader>\n  <CardContent>...</CardContent>\n</Card>'
                            }
                        </code>
                    </pre>
                </>
            }
        />
    );
}
