import {
    Box,
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    FormField,
    Input,
    Section,
    SectionAction,
    SectionContent,
    SectionDescription,
    SectionHeader,
    SectionTitle,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const accents = ['teal', 'amber', 'indigo'];

export function ContainersView() {
    return (
        <FamilyPage
            family="containers"
            crumb="Structure & overlays · Containers"
            title="Containers"
            lead="Two surfaces that sit beside the shipped Card. A Section is what a page is made of: a
              header with a title, an optional description and an optional action, over a content
              region the application fills. A Box is a border, a radius, padding and the page surface:
              no head and no divider."
            variants={
                <>
                    <DemoBlock
                        title="Three things, three jobs"
                        note="A `Section` has a header with a divider and an optional accent bar. A `Box`
                      has no head and paints the page surface. A `Card` has a header, a footer and a
                      ring, and is the shipped surface the other two take their sizes from."
                    >
                        <div
                            data-testid="three-jobs"
                            className="grid items-start gap-4 lg:grid-cols-3"
                        >
                            <Section accent="teal">
                                <SectionHeader>
                                    <SectionTitle>Section</SectionTitle>
                                    <SectionDescription>
                                        Accent bar, description, action.
                                    </SectionDescription>
                                    <SectionAction>
                                        <Button variant="ghost" size="sm">
                                            Edit
                                        </Button>
                                    </SectionAction>
                                </SectionHeader>
                                <SectionContent>
                                    The content. The section draws nothing in it.
                                </SectionContent>
                            </Section>
                            <Box>
                                <strong>Box</strong>
                                <br />
                                Border, radius, padding. No head, no divider.
                            </Box>
                            <Card>
                                <CardHeader>
                                    <CardTitle>Card</CardTitle>
                                    <CardDescription>Already shipped, unchanged.</CardDescription>
                                </CardHeader>
                                <CardContent>Ring, background, header and footer.</CardContent>
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A section with an accent, a description and an action"
                        note="The action sits at the header's right edge and is top-aligned and spans
                      both rows, so a header with a description keeps it at the top."
                    >
                        <Section data-testid="section-full" accent="teal" className="max-w-xl">
                            <SectionHeader>
                                <SectionTitle>Open jobs</SectionTitle>
                                <SectionDescription>
                                    Everything on the bench or waiting for a part.
                                </SectionDescription>
                                <SectionAction>
                                    <Button variant="outline" size="sm">
                                        New job
                                    </Button>
                                </SectionAction>
                            </SectionHeader>
                            <SectionContent>
                                Rows, a form, a list: whatever the page puts here.
                            </SectionContent>
                        </Section>
                    </DemoBlock>

                    <DemoBlock
                        title="A section with none of those"
                        note="A title alone. There is no accent bar, no second row and no action column, and
                      no element is drawn for any of them."
                    >
                        <Section data-testid="section-plain" className="max-w-xl">
                            <SectionHeader>
                                <SectionTitle>Notes</SectionTitle>
                            </SectionHeader>
                            <SectionContent>Nothing else in the header.</SectionContent>
                        </Section>
                    </DemoBlock>

                    <DemoBlock
                        title="Named as a region"
                        note="With `region`, a section is a landmark named by its first title, here a real
                      `h2`. Use it for the few sections a page is navigated by."
                    >
                        <Section data-testid="section-region" region className="max-w-xl">
                            <SectionHeader>
                                <SectionTitle as="h2">Parts on the shelf</SectionTitle>
                            </SectionHeader>
                            <SectionContent>Brake pads, inner tubes and two chains.</SectionContent>
                        </Section>
                    </DemoBlock>

                    <DemoBlock
                        title="A section with no header at all"
                        note="A headerless section keeps its own top padding. When a direct-child
                      header is present it supplies the top instead, so Card's figures hold
                      either way."
                    >
                        <Section data-testid="section-headless" className="max-w-xl">
                            <SectionContent>Content with no header above it.</SectionContent>
                        </Section>
                    </DemoBlock>

                    <DemoBlock
                        title="A box"
                        note="`p-4`, `rounded-xl`, a 1px border and `bg-background`. It paints the page
                      surface where `Card` paints `bg-card`, so on a tinted ground such as the
                      muted one below it stays page-coloured rather than taking the ground."
                    >
                        <div className="grid max-w-xl gap-4 sm:grid-cols-2">
                            <Box>On the page background.</Box>
                            <div className="bg-muted rounded-xl p-4">
                                <Box>On a muted surface.</Box>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <p className="text-muted-foreground max-w-3xl text-sm">
                        A container has no hover, focus or disabled state of its own. What can vary
                        is the accent, and that is shown here.
                    </p>
                    <DemoBlock
                        title="What an accent does and does not do"
                        note="An accent does more than draw a bar. A theme's accent set rebinds the brand
                      colours for the whole section: `--primary`, `--ring`,
                      `--primary-on-wash`, `--accent-base`, `--accent-tint` and
                      `--accent-head-ink`, so every primary button and every focus ring inside it
                      takes the accent's colour. Only kingfisher ships accent sets, so under
                      graphite and noix every accent name draws the same brand-coloured bar and
                      the same button. That is the mechanism, not a defect. Switch the theme and
                      every bar below changes colour, but the three differ from one another only
                      under kingfisher, where `teal` matches the theme's own brand for `--primary`, `--ring`
                      and `--accent-base`, so no button or ring changes under it, while the tint
                      does move."
                    >
                        <div data-testid="accent-sets" className="grid gap-4 lg:grid-cols-3">
                            {accents.map((accent) => (
                                <Section key={accent} accent={accent}>
                                    <SectionHeader>
                                        <SectionTitle>{accent}</SectionTitle>
                                        <SectionDescription>
                                            accent=&quot;{accent}&quot;
                                        </SectionDescription>
                                    </SectionHeader>
                                    <SectionContent className="grid justify-items-start gap-3">
                                        <span>The bar is at the header&apos;s left edge.</span>
                                        <Button size="sm">Primary button</Button>
                                    </SectionContent>
                                </Section>
                            ))}
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Where the header has to sit"
                        note="The bar is drawn against the header's direct parent, so the header must be a
                      direct child of the section. Wrapped in any element it draws no bar."
                    >
                        <div className="grid gap-4 lg:grid-cols-2">
                            <Section accent="teal">
                                <SectionHeader>
                                    <SectionTitle>Direct child</SectionTitle>
                                </SectionHeader>
                                <SectionContent>The bar draws.</SectionContent>
                            </Section>
                            <Section accent="teal">
                                <div>
                                    <SectionHeader>
                                        <SectionTitle>Wrapped</SectionTitle>
                                    </SectionHeader>
                                </div>
                                <SectionContent>The bar is lost.</SectionContent>
                            </Section>
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A form inside a section"
                    note="The section is the page's frame and the fields sit in its content region."
                >
                    <Section accent="teal" className="max-w-xl">
                        <SectionHeader>
                            <SectionTitle>Customer</SectionTitle>
                            <SectionDescription>Who the bike belongs to.</SectionDescription>
                            <SectionAction>
                                <Button size="sm">Save</Button>
                            </SectionAction>
                        </SectionHeader>
                        <SectionContent className="grid gap-3">
                            <FormField label="Name">
                                {({ id, describedBy }) => (
                                    <Input id={id} defaultValue="" aria-describedby={describedBy} />
                                )}
                            </FormField>
                        </SectionContent>
                    </Section>
                </DemoBlock>
            }
            usage={
                <DemoBlock
                    title="Composed"
                    note="`SectionHeader` is a direct child of `Section`; its title, description and
                      action are its children."
                >
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`<Section accent="teal">
    <SectionHeader>
        <SectionTitle>Open jobs</SectionTitle>
        <SectionDescription>On the bench.</SectionDescription>
        <SectionAction><Button>New job</Button></SectionAction>
    </SectionHeader>
    <SectionContent>...</SectionContent>
</Section>`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
