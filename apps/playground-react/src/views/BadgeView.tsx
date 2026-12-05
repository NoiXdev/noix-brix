import { Badge, Card, CardContent, CardHeader, CardTitle, type Tone } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    repairJobs,
    spareParts,
    stageLabels,
    stageTones,
} from '../../../playground/src/fixtures/workshop';

const tones: Tone[] = ['neutral', 'gray', 'blue', 'teal', 'orange', 'purple', 'green', 'red'];

const stages = Object.keys(stageLabels) as (keyof typeof stageLabels)[];

/** The shelf, as a consuming application would tone it: empty, low, or stocked. */
function shelfTone(inStock: number, reorderAt: number): Tone {
    if (inStock === 0) return 'red';

    return inStock <= reorderAt ? 'orange' : 'green';
}

function shelfLabel(inStock: number, reorderAt: number): string {
    if (inStock === 0) return 'Out of stock';

    return inStock <= reorderAt ? `Low · ${inStock}` : `${inStock} on the shelf`;
}

const DOT = 'M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10';

// The Vue page draws a form field, an input and two buttons around the badge. None of
// those families is ported yet, so the same arrangement is plain markup carrying the same
// roles; it is replaced by the components as each lands.
export function BadgeView() {
    return (
        <FamilyPage
            family="badge"
            crumb="Display · Badge"
            title="Badge"
            lead="Eight tones, each a wash of its own hue with ink to match, in both modes. `teal` is the
              theme's primary pair rather than a fixed hue, so it is the one tone that changes
              colour with the theme — and the one the contrast gate covers."
            variants={
                <>
                    <DemoBlock
                        title="Every tone"
                        note="On the page background: the surface the tones are most often read against."
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            {tones.map((tone) => (
                                <Badge key={tone} tone={tone}>
                                    {tone}
                                </Badge>
                            ))}
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="With a glyph, and with a number"
                        note="The badge is a flex row with a gap, so a dot or a count sits beside the text
                      without any extra class."
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            {tones.map((tone) => (
                                <Badge key={tone} tone={tone}>
                                    <svg
                                        className="size-2.5"
                                        viewBox="0 0 24 24"
                                        fill="currentColor"
                                        aria-hidden="true"
                                    >
                                        <path d={DOT} />
                                    </svg>
                                    {tone}
                                </Badge>
                            ))}
                            <Badge tone="teal">
                                Jobs <span className="opacity-70">12</span>
                            </Badge>
                            <Badge tone="neutral">
                                A rather long badge label that does not wrap
                            </Badge>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <p className="text-muted-foreground max-w-3xl text-sm">
                        A badge has no hover, focus or disabled state of its own. What can change is
                        the surface under it, and that is what is checked here.
                    </p>
                    <DemoBlock
                        title="The same eight, on a card"
                        note="The washes are translucent in dark mode, so the surface underneath shows
                      through and both have to be checked."
                    >
                        <Card className="max-w-xl">
                            <CardHeader>
                                <CardTitle>The same eight, on a card</CardTitle>
                            </CardHeader>
                            <CardContent className="flex flex-wrap items-center gap-2">
                                {tones.map((tone) => (
                                    <Badge key={tone} tone={tone}>
                                        {tone}
                                    </Badge>
                                ))}
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a label, a checkbox and a pair of buttons"
                    note="A badge in a form is read-only state: here the stage of the job sits under
                      the field it describes."
                >
                    <div className="grid max-w-md gap-3">
                        <div className="grid gap-1.5">
                            <label htmlFor="badge-job" className="text-sm font-medium">
                                Job
                            </label>
                            <input
                                id="badge-job"
                                defaultValue="W-1054"
                                className="border-muted-foreground bg-background h-9 rounded-md border px-3 text-sm"
                            />
                            <span>
                                <Badge tone="teal">In the workshop</Badge>
                            </span>
                        </div>
                        <label className="flex items-center gap-2 text-sm">
                            <input type="checkbox" defaultChecked />
                            Tell the customer when it is done
                        </label>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                className="bg-primary text-primary-foreground h-9 rounded-md px-4 text-sm font-medium"
                            >
                                Save
                            </button>
                            <button
                                type="button"
                                className="border-muted-foreground h-9 rounded-md border px-4 text-sm font-medium"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock
                        title="As a status, on real rows"
                        note="What the tones are actually for: the stage of a job, and the state of a shelf. The
                      tone is design, the stage is data — the mapping lives in the application."
                    >
                        <div className="grid gap-4 lg:grid-cols-2">
                            <div className="grid gap-2">
                                <span className="text-muted-foreground text-xs font-semibold">
                                    Job stages
                                </span>
                                <div className="flex flex-wrap gap-2">
                                    {stages.map((stage) => (
                                        <Badge key={stage} tone={stageTones[stage]}>
                                            {stageLabels[stage]}
                                        </Badge>
                                    ))}
                                </div>
                                <ul className="divide-border divide-y text-sm">
                                    {repairJobs.slice(0, 6).map((job) => (
                                        <li
                                            key={job.id}
                                            className="flex items-center justify-between gap-3 py-1.5"
                                        >
                                            <span className="truncate">
                                                {job.id} · {job.service}
                                            </span>
                                            <Badge tone={stageTones[job.stage]}>
                                                {stageLabels[job.stage]}
                                            </Badge>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                            <div className="grid gap-2">
                                <span className="text-muted-foreground text-xs font-semibold">
                                    Shelf state
                                </span>
                                <ul className="divide-border divide-y text-sm">
                                    {spareParts.slice(0, 9).map((part) => (
                                        <li
                                            key={part.sku}
                                            className="flex items-center justify-between gap-3 py-1.5"
                                        >
                                            <span className="truncate">{part.name}</span>
                                            <Badge tone={shelfTone(part.inStock, part.reorderAt)}>
                                                {shelfLabel(part.inStock, part.reorderAt)}
                                            </Badge>
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                    </DemoBlock>
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{'<Badge tone="teal">In the workshop</Badge>'}</code>
                    </pre>
                </>
            }
        />
    );
}
