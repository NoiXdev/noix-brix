import { useId } from 'react';
import {
    Badge,
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
    cn,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    customers,
    repairJobs,
    stageLabels,
    stageTones,
} from '../../../playground/src/fixtures/workshop';
import { formatDate, formatMoney } from '../../../playground/src/lib/format';

const headline = repairJobs[0];
const bench = repairJobs.filter((job) => job.stage === 'in-workshop');
const sizes = ['default', 'sm'] as const;

/**
 * A flat grey rectangle standing in for a photo of the bike, inline so the playground
 * fetches nothing. It is here for one reason: a card whose first child is an image loses
 * its top padding and rounds the image's top corners, and that is a rule worth seeing.
 */
const PHOTO_STAND_IN =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='640' height='200'><rect width='640' height='200' fill='%23b4bdbd'/></svg>";

const KEBAB = ['M12 5h.01', 'M12 12h.01', 'M12 19h.01'];

// The same arrangement as the Vue page, with the families that are not ported yet as plain markup
// carrying the Vue families' own class strings. Swap in `Button`, `FormField` and `Input` as each
// lands.
const BUTTON_BASE =
    'focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0';
const BUTTON_SIZE =
    'h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2';
const BUTTON_SIZE_SM =
    'h-7 gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*=size-])]:size-3.5';
const BUTTON_SIZE_ICON_SM =
    'size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg';
const BUTTON_DEFAULT = 'bg-primary text-primary-foreground [a]:hover:bg-primary/80';
const BUTTON_OUTLINE =
    'border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground';
const BUTTON_GHOST =
    'hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground';
const INPUT =
    'dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50';
const LABEL =
    'gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed';

export function CardView() {
    const fieldId = useId();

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
                                        <button
                                            type="button"
                                            data-slot="button"
                                            aria-label="More actions"
                                            className={cn(
                                                BUTTON_BASE,
                                                BUTTON_GHOST,
                                                BUTTON_SIZE_ICON_SM,
                                            )}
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
                                        </button>
                                    </CardAction>
                                </CardHeader>
                                <CardContent className="grid gap-2">
                                    <p>{headline?.note}</p>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge tone={stageTones[headline?.stage ?? 'intake']}>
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
                            <div data-slot="form-field" className="grid gap-1.5">
                                <label data-slot="label" htmlFor={fieldId} className={LABEL}>
                                    Bike
                                </label>
                                <input
                                    id={fieldId}
                                    data-slot="input"
                                    defaultValue="Gravel 700c, frame 54"
                                    className={INPUT}
                                />
                            </div>
                            <label className="flex items-center gap-2 text-sm">
                                <input type="checkbox" defaultChecked />
                                Tell the customer when it is done
                            </label>
                        </CardContent>
                        <CardFooter className="gap-2">
                            <button
                                type="button"
                                data-slot="button"
                                className={cn(BUTTON_BASE, BUTTON_DEFAULT, BUTTON_SIZE)}
                            >
                                Save
                            </button>
                            <button
                                type="button"
                                data-slot="button"
                                className={cn(BUTTON_BASE, BUTTON_OUTLINE, BUTTON_SIZE)}
                            >
                                Cancel
                            </button>
                        </CardFooter>
                    </Card>
                </DemoBlock>
            }
            usage={
                <>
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
                                        <Badge tone="teal">{bench.length}</Badge>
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
                                    <button
                                        type="button"
                                        data-slot="button"
                                        className={cn(BUTTON_BASE, BUTTON_OUTLINE, BUTTON_SIZE_SM)}
                                    >
                                        Open the day list
                                    </button>
                                </CardFooter>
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
