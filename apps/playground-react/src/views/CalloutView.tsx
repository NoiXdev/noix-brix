import { useState } from 'react';
import { Button, Callout } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

export function CalloutView() {
    const [waiting, setWaiting] = useState(true);
    const [cardDismissed, setCardDismissed] = useState(false);
    const [stocktake, setStocktake] = useState(true);
    const [announced, setAnnounced] = useState<number[]>([]);

    return (
        <FamilyPage
            family="callout"
            crumb="Display · Callout"
            title="Callout"
            lead="A notice inside a page, in the five state tones the badge draws: a wash of the state
              role under its own ink, with an edge at 40%. The tone is never the only signal: each
              has its own glyph, and the title is words. Glyph, title, body, actions and dismiss
              are each optional."
            variants={
                <>
                    <DemoBlock
                        title="The five tones"
                        note="Every word is the tone's one on-wash ink; the title is set apart by weight. An
                      action is an outline small `Button`, or a link in the callout's own ink. The
                      dismiss control only reports: the page decides what hiding means."
                    >
                        <div className="grid max-w-2xl gap-3">
                            <Callout tone="info" title="This is a trial run">
                                Nothing is booked out of stock until the job is confirmed.
                            </Callout>
                            <Callout tone="success" title="Parts have arrived">
                                All three parts for job #1042 are on the shelf.
                            </Callout>
                            {waiting ? (
                                <Callout
                                    tone="warning"
                                    title="Waiting for a part for 9 days"
                                    dismissible
                                    onDismiss={() => setWaiting(false)}
                                    actions={
                                        <>
                                            <Button variant="outline" size="sm">
                                                Order elsewhere
                                            </Button>
                                            <a href="#tell" onClick={(e) => e.preventDefault()}>
                                                Tell the customer
                                            </a>
                                        </>
                                    }
                                >
                                    The rear derailleur for job #1043 has not been delivered.
                                </Callout>
                            ) : (
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setWaiting(true)}
                                >
                                    Show the dismissed notice again
                                </Button>
                            )}
                            <Callout
                                tone="danger"
                                title="The invoice could not be sent"
                                actions={
                                    <Button variant="outline" size="sm">
                                        Add an address
                                    </Button>
                                }
                            >
                                The customer has no email address on file.
                            </Callout>
                            <Callout tone="neutral" title="Closed on Mondays">
                                Jobs dropped off on a Monday are booked in on Tuesday.
                            </Callout>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The banner"
                        note="A strip between the top bar and the page: no radius, one edge, the whole
                      width. Text, link and dismiss share a row and wrap under each other when
                      the strip is narrow. It is washed, never solid."
                    >
                        <div className="border-border max-w-3xl overflow-hidden rounded-lg border">
                            <div className="bg-card border-border flex items-center gap-4 border-b px-4 py-2.5 text-sm">
                                <b>Workshop</b>
                                <span className="text-muted-foreground">Jobs</span>
                                <span className="text-muted-foreground">Customers</span>
                                <span className="text-muted-foreground">Parts</span>
                            </div>
                            {stocktake && (
                                <Callout
                                    variant="banner"
                                    tone="warning"
                                    title="Stocktake in progress."
                                    dismissible
                                    onDismiss={() => setStocktake(false)}
                                    actions={
                                        <a href="#counted" onClick={(e) => e.preventDefault()}>
                                            See what is counted
                                        </a>
                                    }
                                >
                                    Part counts may be out of date until 14:00.
                                </Callout>
                            )}
                            <div className="grid gap-3 p-4">
                                <span className="bg-muted h-3 w-2/5 rounded"></span>
                                <span className="bg-muted h-3 w-3/4 rounded"></span>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Three sizes"
                        note="`md` is the default. `lg` is a page's lead message. `display` is for a screen
                      read from across the workshop: the title at 28px, the body at 22px, and no
                      actions or dismiss, because nobody touches a wall screen."
                    >
                        <div className="grid gap-4" data-demo="callout-sizes">
                            <Callout
                                tone="info"
                                title="Pick-ups move to the side door"
                                actions={<a href="#sizes">See the map</a>}
                            >
                                <p>
                                    From Monday, collect finished bikes at the side door on Mill
                                    Lane.
                                </p>
                            </Callout>
                            <Callout
                                size="lg"
                                tone="info"
                                title="Pick-ups move to the side door"
                                actions={<a href="#sizes">See the map</a>}
                            >
                                <p>
                                    From Monday, collect finished bikes at the side door on Mill
                                    Lane.
                                </p>
                            </Callout>
                            <Callout size="display" tone="warning" title="Bench 2 is closed today">
                                <p>The truing stand is being recalibrated.</p>
                                <p>Wheel jobs go to bench 4 until 17:00.</p>
                            </Callout>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Announced"
                    note='A callout that is there from the start has no role. For one that appears later the
                      page keeps a live region (`role="status"`) mounted from the start and puts
                      the callout into it: text added to a region that already exists may be
                      announced, a region inserted already filled is announced unreliably. Not
                      tried in a screen reader.'
                >
                    <div className="grid max-w-2xl gap-3">
                        <div>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setAnnounced((ids) => [...ids, ids.length + 1])}
                            >
                                Book the job in
                            </Button>
                        </div>
                        <div role="status" className="grid gap-3">
                            {announced.map((id) => (
                                <Callout
                                    key={id}
                                    tone="success"
                                    title={`Job #${1050 + id} is booked in`}
                                />
                            ))}
                        </div>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="On a card"
                    note="This section is itself a card, so the notices below sit on `--card`. A body
                      with no title, a title with no glyph, and a title with a dismiss control."
                >
                    <div className="grid gap-3">
                        <Callout tone="warning">
                            Body only: one line, no title. The glyph still names the tone.
                        </Callout>
                        <Callout tone="info" hideIcon title="No icon">
                            The title carries the meaning alone.
                        </Callout>
                        {!cardDismissed && (
                            <Callout
                                tone="danger"
                                title="Title only"
                                dismissible
                                onDismiss={() => setCardDismissed(true)}
                            />
                        )}
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Button, Callout } from '@noix-dev/brix-react';

<Callout
  tone="warning"
  title="Waiting for a part"
  actions={<Button variant="outline" size="sm">Order elsewhere</Button>}
  dismissible
  onDismiss={() => setOpen(false)}
>
  The rear derailleur has not been delivered.
</Callout>

\`tone\` is neutral, info (the default), success, warning or danger. \`variant="banner"\` draws the
full-width strip. \`titleAs\` makes the title a heading. \`icon\` replaces the tone's glyph and
\`hideIcon\` removes it. There is no role until you give one, and no dismissed state: \`onDismiss\`
is yours to act on.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
