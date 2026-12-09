import { useState } from 'react';
import { Badge, Button, Card, Disclosure } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function DisclosureView() {
    const [controlled, setControlled] = useState(false);

    return (
        <FamilyPage
            family="disclosure"
            crumb="Structure & overlays · Disclosure"
            title="Disclosure"
            lead="A row that opens a panel below it. The caret leads the row, the same chevron the
              navigation group draws, and turns when the panel opens. A count or a badge sits at
              the row's end. The panel is not in the page while it is shut."
            variants={
                <>
                    <DemoBlock
                        title="On the page, alone"
                        note="No card and no rule: the row's hover fill and the caret are all it draws."
                    >
                        <Disclosure className="max-w-xl" summary="Show the full quote" defaultOpen>
                            Labour 45 min · Chain 11-speed · Brake pads, front. The price holds
                            until 16 December.
                        </Disclosure>
                    </DemoBlock>
                    <DemoBlock
                        title="As a heading"
                        note="`titleAs` wraps the button in the heading, so a screen reader lists the
                      disclosure among the page's headings. The look does not change with the
                      level."
                    >
                        <Disclosure className="max-w-xl" summary="Warranty terms" titleAs="h3">
                            Parts carry a twelve month warranty. Labour carries three.
                        </Disclosure>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Controlled"
                    note="A button outside the disclosure opens and closes it. The button inside the
                      panel closes it too, and the focus returns to the row instead of dropping to
                      the page. A disabled disclosure keeps an open panel open."
                >
                    <div className="grid max-w-xl gap-3">
                        <div>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setControlled((v) => !v)}
                            >
                                {controlled ? 'Close the notes' : 'Open the notes'}
                            </Button>
                        </div>
                        <Disclosure
                            summary="Handover notes"
                            open={controlled}
                            onOpenChange={setControlled}
                        >
                            The bike goes back to the customer on Friday.
                            <div className="mt-2">
                                <Button size="sm" onClick={() => setControlled(false)}>
                                    Done
                                </Button>
                            </div>
                        </Disclosure>
                        <Disclosure summary="Locked while the job is invoiced" disabled defaultOpen>
                            The invoice has been sent.
                        </Disclosure>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="In a card"
                    note="The four rows of a job record. The rule between rows is the page's, not the
                      family's. The count and the toned badge sit in the `end` slot."
                >
                    <Card className="max-w-xl gap-0 py-1">
                        <Disclosure summary="Delivery notes">
                            Leave with the neighbour at number 14 if nobody is in.
                        </Disclosure>
                        <Disclosure
                            className="border-border border-t"
                            summary="Parts used"
                            end={<Badge tone="neutral">3</Badge>}
                            defaultOpen
                        >
                            Chain, 11-speed · Brake pads, front · Inner tube 700c
                        </Disclosure>
                        <Disclosure
                            className="border-border border-t"
                            summary="Open questions"
                            end={
                                <Badge tone="warning" dot>
                                    2 unanswered
                                </Badge>
                            }
                        >
                            Does the customer want the old chain back? Is the mudguard part of the
                            job?
                        </Disclosure>
                        <Disclosure className="border-border border-t" summary="History">
                            Booked in on 2 December, quoted on 3 December.
                        </Disclosure>
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Badge, Disclosure } from '@noix-dev/brix-react';

<Disclosure open={open} onOpenChange={setOpen} summary="Parts used" end={<Badge tone="neutral">3</Badge>}>
  Chain, 11-speed · Brake pads, front
</Disclosure>

\`summary\` is the row's label. \`end\` is a count or a badge at the row's end. \`titleAs\` wraps
the button in a heading. The panel is drawn only while open. When it closes around the focus, the
focus goes to the row. A rule between rows is the page's.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
