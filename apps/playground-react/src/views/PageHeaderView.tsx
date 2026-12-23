import { Avatar, Badge, Button, Card, PageHeader, Tabs } from '@noix-dev/brix-react';
import { useState } from 'react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

// The tabs are links (`kind="links"`, as the page draws them): each goes to its own address, and
// `onNavigate` routes it. Here the route is a state of the page, and the actions are drawn from
// the same value, so they follow the tab.
const tabs = [
    { value: 'work', label: 'Work', to: '#job-work' },
    { value: 'parts', label: 'Parts', to: '#job-parts' },
    { value: 'history', label: 'History', to: '#job-history' },
];

export function PageHeaderView() {
    const [tab, setTab] = useState('work');
    return (
        <FamilyPage
            family="page-header"
            crumb="Structure & overlays · Page header"
            title="Page header"
            lead="The head of a record or settings page: a back link, a real heading with badges beside
              it, a description line, the page's actions and its tabs. Inside a page-shape marker
              the page density axis moves it."
            variants={
                <>
                    <DemoBlock
                        title="A job record"
                        note="Job #1042 inside a `data-brix-page-shape` card, so the appearance picker's
                      page density moves its padding and its heading. The badges sit beside the
                      heading and are not part of it; the tabs are links to the job's pages, and
                      the actions follow the active one: the page holds the tab's value and draws
                      both from it, so the header owns no tab state. The heading is an `h2`
                      because this page has its own `h1`."
                    >
                        <Card data-brix-page-shape className="gap-0 py-0">
                            <PageHeader
                                title="#1042 Brake service"
                                titleAs="h2"
                                description="Mara Linden · city bike · booked in on Monday"
                                backTo="/jobs"
                                backLabel="Jobs"
                                badges={
                                    <>
                                        <Badge tone="info">On the bench</Badge>
                                        <Badge tone="warning">Waiting for parts</Badge>
                                    </>
                                }
                                actions={
                                    <>
                                        <Button variant="outline">Print</Button>
                                        {tab === 'work' ? <Button>Mark ready</Button> : null}
                                        {tab === 'parts' ? <Button>Order a part</Button> : null}
                                    </>
                                }
                                tabs={
                                    <Tabs
                                        kind="links"
                                        value={tab}
                                        items={tabs}
                                        listLabel="Job"
                                        onNavigate={(to, event) => {
                                            event.preventDefault();
                                            setTab(to.replace('#job-', ''));
                                        }}
                                    />
                                }
                            />
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="A visual before the name"
                        note="The `leading` prop sits before the title block, outside the heading,
                      centred against the heading and the description. The avatar names the
                      customer already, so it is `decorative`; a picture that says something
                      carries its own name. The heading's name stays the title."
                    >
                        <Card data-brix-page-shape className="gap-0 py-0">
                            <PageHeader
                                title="Mara Linden"
                                titleAs="h2"
                                description="Customer since 2019 · 3 bikes on file"
                                leading={<Avatar name="Mara Linden" size="lg" decorative />}
                                badges={<Badge tone="success">Regular</Badge>}
                                actions={<Button variant="outline">New job</Button>}
                            />
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="A heading alone"
                    note="No back link, no badges, no actions: the head draws the heading and nothing
                      else. `titleAs` makes it an `h2` here, because this page has its own `h1`."
                >
                    <PageHeader title="Workshop settings" titleAs="h2" />
                </DemoBlock>
            }
            form={
                <PageHeader
                    title="New customer"
                    titleAs="h2"
                    backTo="/customers"
                    backLabel="Customers"
                    actions={<Button type="submit">Save</Button>}
                />
            }
            usage={
                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                    <code>
                        {
                            '<PageHeader title="#1042 Brake service" backTo="/jobs" backLabel="Jobs"\n    badges={<Badge tone="info">On the bench</Badge>}\n    actions={<Button>Mark ready</Button>} />'
                        }
                    </code>
                </pre>
            }
        />
    );
}
