import { useState } from 'react';
import { Badge, Breadcrumbs, Card, FormField, Input, LinkDoorProvider } from '@noix-dev/brix-react';
import type { BreadcrumbItem } from '@noix-dev/brix-react';
import { readDragItems, writeDragItems } from '@noix-dev/brix-core';
import { BENCH_LINK_DOOR } from '../components/BenchLink';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { followRow, hrefFor } from '../lib/navigation';
import { pointerHighlight } from '../lib/pointerHighlight';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { need, until } from '../../../playground/src/lib/mediaDrive';

/**
 * Why a row can stay dark with the pointer on it: the library takes a menu row's highlight from
 * a real focus event, which a document without focus does not fire.
 */
const FOCUS_NOTE =
    'the library takes a menu row’s highlight from a real focus event, so a document without focus cannot show it';

// Every crumb leads to a route this application has: the page itself, under the base it is served at.
const HERE = hrefFor('/breadcrumbs');

const trail: BreadcrumbItem[] = [
    { label: 'Workshop', to: HERE },
    { label: 'Customers', to: HERE },
    { label: 'Mara Linden', to: HERE },
    { label: 'Jobs', to: HERE },
    { label: 'Job #1042' },
];

const longLabel: BreadcrumbItem[] = [
    { label: 'Workshop', to: HERE },
    { label: 'Front suspension service and seal replacement', to: HERE },
    { label: 'Parts used' },
];

const single: BreadcrumbItem[] = [{ label: 'Workshop' }];

// The same trail through a link door, whose component takes the destination in `href` and puts
// the base in itself, so these paths carry none.
const doorTrail: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/breadcrumbs' },
    { label: 'Parts shelf', to: '/breadcrumbs' },
    { label: 'Brake pads' },
];

/**
 * The folded menu is drawn only while it is open and is portalled to `document.body`, so without
 * a state the `--popover` ground under its rows would be measured as a page with no menu on it.
 * It opens by the keyboard, as `MenuView` does, and puts its first row's highlight on by pointer.
 * It throws when the panel is absent.
 */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

function key(element: HTMLElement, name: string): void {
    element.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
}

const panels = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="menu"]'),
];

const openStates: OpenState[] = [
    {
        name: 'the folded menu open, the first row highlighted',
        open: async () => {
            if (panels().length > 0)
                throw new Error('a panel was already open: a state was left open');
            const trigger = need('bc-folded').querySelector<HTMLElement>(
                '[data-slot="breadcrumbs-more"]',
            );
            if (trigger === null) throw new Error('the folded trail draws no "…" button');
            trigger.focus({ preventScroll: true });
            key(trigger, 'Enter');
            await settle();
            if (!(await until(() => panels().length === 1))) {
                throw new Error('Enter on the "…" button did not open the menu');
            }
            const row = panels()[0]!.querySelector<HTMLElement>('[role="menuitem"]');
            if (row === null) throw new Error('the open menu holds no row');
            await pointerHighlight(row, 'data-highlighted', 'the first folded row', FOCUS_NOTE);
        },
        close: async () => {
            while (panels().length > 0) {
                const before = panels().length;
                key(panels()[before - 1]!, 'Escape');
                await settle();
                if (!(await until(() => panels().length < before))) {
                    throw new Error('Escape did not close the open menu');
                }
            }
        },
    },
];

// Dropping on a crumb: a document chip drags, and the two upper crumbs take it.
const dropTrail: BreadcrumbItem[] = [
    { label: 'Customers', to: HERE },
    { label: 'Mara Linden', to: HERE },
    { label: 'Job #1042' },
];
const DOCUMENT = { id: 'invoice-114', kind: 'document', label: 'invoice-114.pdf' };
// Asked with the crumb, its index and the event; only the event decides here.
const takesDocument = (...asked: [BreadcrumbItem, number, DragEvent]) =>
    readDragItems(asked[2])?.items.some((item) => item.kind === 'document') ?? false;

export function BreadcrumbsView() {
    const [jobTitle, setJobTitle] = useState('Front suspension service');
    const [dropped, setDropped] = useState('');

    return (
        <FamilyPage
            family="breadcrumbs"
            crumb="Structure & overlays · Breadcrumbs"
            title="Breadcrumbs"
            openStates={openStates}
            lead="The trail to the page you are on: a navigation landmark holding an ordered list of
              links. The last entry is the current page, not a link. When the trail does not fit,
              the middle folds into one button that opens the system's menu, and a label wider
              than sixteen characters is cut and says the rest in a tooltip."
            variants={
                <>
                    <DemoBlock
                        title="The full trail in a top bar"
                        note="Links in the muted ink, the current page in the foreground at weight 600, and
                      the system's caret turned to point along the trail."
                    >
                        <div className="border-border flex items-center gap-3 rounded-lg border px-4 py-2">
                            <Breadcrumbs items={trail} onNavigate={followRow} />
                            <Badge tone="info" className="ml-auto">
                                In workshop
                            </Badge>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A separator of your own"
                        note="The `separator` prop replaces the caret. It is decoration and stays hidden
                      from assistive technology."
                    >
                        <div className="border-border rounded-lg border px-4 py-2">
                            <Breadcrumbs items={trail} onNavigate={followRow} separator="/" />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Through a link door"
                        note="`LinkDoorProvider` hands every link to the application's own link
                      component, here a stand-in whose address prop is `href`. The crumbs are drawn
                      by that component, in the same look, and need no `onNavigate`."
                    >
                        <div
                            className="border-border rounded-lg border px-4 py-2"
                            data-testid="bc-door"
                        >
                            <LinkDoorProvider door={BENCH_LINK_DOOR}>
                                <Breadcrumbs items={doorTrail} />
                            </LinkDoorProvider>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Dropping on a crumb"
                        note="With `canDrop` a crumb that is a link takes what is dragged over it: drag the document onto Customers or Mara Linden. The crumb is marked with a dashed `--primary` edge on a 10% wash, and `onCrumbDrop` says where it landed. The current page and a folded crumb take nothing."
                    >
                        <div className="grid gap-3" data-testid="bc-drop">
                            <div className="border-border rounded-lg border px-4 py-2">
                                <Breadcrumbs
                                    items={dropTrail}
                                    canDrop={takesDocument}
                                    onCrumbDrop={({ index }) =>
                                        setDropped(
                                            `${DOCUMENT.label} moved to ${dropTrail[index]!.label}`,
                                        )
                                    }
                                />
                            </div>
                            <div className="flex items-center gap-3 text-sm">
                                <span
                                    draggable="true"
                                    data-testid="bc-drop-document"
                                    className="bg-muted cursor-grab rounded-md px-2 py-1"
                                    onDragStart={(event) =>
                                        writeDragItems(event.nativeEvent, {
                                            source: 'breadcrumbs-page',
                                            items: [DOCUMENT],
                                        })
                                    }
                                >
                                    {DOCUMENT.label}
                                </span>
                                <span className="text-muted-foreground" role="status">
                                    {dropped}
                                </span>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Folded, cut, one level and narrow"
                    note="`maxItems` of 3 keeps the first entry, the button and the last two. The long
                      label is cut at sixteen characters and shows its full text in a tooltip on
                      hover and on focus. A trail of one is a list of one. The narrow frame is
                      300px wide, so the width folds the middle."
                >
                    <div className="grid gap-4">
                        <div className="border-border rounded-lg border px-4 py-2">
                            <Breadcrumbs
                                data-testid="bc-folded"
                                items={trail}
                                maxItems={3}
                                onNavigate={followRow}
                            />
                        </div>
                        <div className="border-border rounded-lg border px-4 py-2">
                            <Breadcrumbs items={longLabel} onNavigate={followRow} />
                        </div>
                        <div className="border-border rounded-lg border px-4 py-2">
                            <Breadcrumbs items={single} />
                        </div>
                        <div className="border-border w-[300px] rounded-lg border px-4 py-2">
                            <Breadcrumbs items={trail} onNavigate={followRow} />
                        </div>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Above a record form's title"
                    note="The trail sits over the page title of a record, in the card's own column."
                >
                    <Card className="max-w-xl p-4">
                        <Breadcrumbs items={trail} onNavigate={followRow} />
                        <h3 className="mt-2 text-lg font-semibold">Repair job 1042</h3>
                        <form
                            className="mt-3 grid gap-3"
                            onSubmit={(event) => event.preventDefault()}
                        >
                            <FormField label="Job title">
                                {({ id }) => (
                                    <Input
                                        id={id}
                                        value={jobTitle}
                                        onChange={(event) => setJobTitle(event.target.value)}
                                    />
                                )}
                            </FormField>
                        </form>
                    </Card>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { Breadcrumbs, type BreadcrumbItem } from '@noix-dev/brix-react';

const trail: BreadcrumbItem[] = [
  { label: 'Workshop', to: '/' },
  { label: 'Customers', to: '/customers' },
  { label: 'Mara Linden', to: '/customers/mara-linden' },
  { label: 'Jobs', to: '/customers/mara-linden/jobs' },
  { label: 'Job #1042' },
];

<Breadcrumbs items={trail} onNavigate={(to, event) => { event.preventDefault(); go(to); }} />

The last entry is the current page: its \`to\` is ignored and it is no link. A crumb with \`to\` is
a plain anchor; \`onNavigate\` is called for a press the application may route. \`maxItems\` folds
earlier than the width would, \`label\` names the nav, and \`separator\` replaces the caret.
Attributes and \`className\` land on the nav.

It is on the root barrel: no subpath is needed.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}
