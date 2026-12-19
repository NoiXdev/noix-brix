<script setup lang="ts">
import { Badge, Breadcrumbs, Card, Input, FormField } from '@noix-dev/brix-vue';
import type { BreadcrumbItem } from '@noix-dev/brix-vue';
import { readDragItems, writeDragItems } from '@noix-dev/brix-core';
import { ref } from 'vue';
import BenchLinkDoor from '../components/BenchLinkDoor.vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';
import { need, until } from '../lib/mediaDrive';
import { pointerHighlight } from '../lib/pointerHighlight';

// Every crumb leads to a route this application has: the page itself.
const HERE = '/breadcrumbs';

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

// The same trail through a link door, whose component takes the destination in `href`.
const doorTrail: BreadcrumbItem[] = [
    { label: 'Workshop', to: HERE },
    { label: 'Parts shelf', to: HERE },
    { label: 'Brake pads' },
];

const jobTitle = ref('Front suspension service');

// Dropping on a crumb: a document chip drags, and the two upper crumbs take it.
const dropTrail: BreadcrumbItem[] = [
    { label: 'Customers', to: HERE },
    { label: 'Mara Linden', to: HERE },
    { label: 'Job #1042' },
];
const DOCUMENT = { id: 'invoice-114', kind: 'document', label: 'invoice-114.pdf' };
const dropped = ref('');
function dragDocument(event: DragEvent): void {
    writeDragItems(event, { source: 'breadcrumbs-page', items: [DOCUMENT] });
}
// Asked with the crumb, its index and the event; only the event decides here.
const takesDocument = (...asked: [BreadcrumbItem, number, DragEvent]) =>
    readDragItems(asked[2])?.items.some((item) => item.kind === 'document') ?? false;
function onCrumbDrop({ index }: { index: number; event: DragEvent }): void {
    dropped.value = `${DOCUMENT.label} moved to ${dropTrail[index]!.label}`;
}

/**
 * The folded menu is drawn only while it is open and is portalled to `document.body`, so without
 * a state the `--popover` ground under its rows would be measured as a page with no menu on it.
 * It opens by the keyboard, as `MenuView` does, and puts its first row's highlight on by pointer
 * (a focus-driven highlight never appears in a browser pane). It throws when the panel is absent.
 */
const ticks = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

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
            await ticks();
            if (!(await until(() => panels().length === 1))) {
                throw new Error('Enter on the "…" button did not open the menu');
            }
            const row = panels()[0]!.querySelector<HTMLElement>('[role="menuitem"]');
            if (row === null) throw new Error('the open menu holds no row');
            await pointerHighlight(row, 'data-highlighted', 'the first folded row');
        },
        close: async () => {
            while (panels().length > 0) {
                const before = panels().length;
                key(panels()[before - 1]!, 'Escape');
                await ticks();
                if (!(await until(() => panels().length < before))) {
                    throw new Error('Escape did not close the open menu');
                }
            }
        },
    },
];
</script>

<template>
    <FamilyPage
        family="breadcrumbs"
        crumb="Structure & overlays · Breadcrumbs"
        title="Breadcrumbs"
        :open-states="openStates"
        lead="The trail to the page you are on: a navigation landmark holding an ordered list of
              links. The last entry is the current page, not a link. When the trail does not fit,
              the middle folds into one button that opens the system's menu, and a label wider
              than sixteen characters is cut and says the rest in a tooltip."
    >
        <template #variants>
            <DemoBlock
                title="The full trail in a top bar"
                note="Links in the muted ink, the current page in the foreground at weight 600, and
                      the system's caret turned to point along the trail."
            >
                <div class="border-border flex items-center gap-3 rounded-lg border px-4 py-2">
                    <Breadcrumbs :items="trail" />
                    <Badge tone="info" class="ml-auto">In workshop</Badge>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A separator of your own"
                note="The `separator` slot replaces the caret. It is decoration and stays hidden
                      from assistive technology."
            >
                <div class="border-border rounded-lg border px-4 py-2">
                    <Breadcrumbs :items="trail">
                        <template #separator>/</template>
                    </Breadcrumbs>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Through a link door"
                note="`provideLinkDoor` (or the `createLinkDoor` plugin) hands every link to the
                      application's own link component, here a stand-in whose address prop is
                      `href`. The crumbs are drawn by that component, in the same look."
            >
                <div class="border-border rounded-lg border px-4 py-2" data-testid="bc-door">
                    <BenchLinkDoor>
                        <Breadcrumbs :items="doorTrail" />
                    </BenchLinkDoor>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Dropping on a crumb"
                note="With `canDrop` a crumb that is a link takes what is dragged over it: drag the
                      document onto Customers or Mara Linden. The crumb is marked with a dashed
                      `--primary` edge on a 10% wash, and `crumbDrop` says where it landed. The
                      current page and a folded crumb take nothing."
            >
                <div class="grid gap-3" data-testid="bc-drop">
                    <div class="border-border rounded-lg border px-4 py-2">
                        <Breadcrumbs
                            :items="dropTrail"
                            :can-drop="takesDocument"
                            @crumb-drop="onCrumbDrop"
                        />
                    </div>
                    <div class="flex items-center gap-3 text-sm">
                        <span
                            draggable="true"
                            data-testid="bc-drop-document"
                            class="bg-muted cursor-grab rounded-md px-2 py-1"
                            @dragstart="dragDocument"
                            >{{ DOCUMENT.label }}</span
                        >
                        <span class="text-muted-foreground" role="status">{{ dropped }}</span>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Folded, cut, one level and narrow"
                note="`maxItems` of 3 keeps the first entry, the button and the last two. The long
                      label is cut at sixteen characters and shows its full text in a tooltip on
                      hover and on focus. A trail of one is a list of one. The narrow frame is
                      300px wide, so the width folds the middle."
            >
                <div class="grid gap-4">
                    <div class="border-border rounded-lg border px-4 py-2">
                        <Breadcrumbs data-testid="bc-folded" :items="trail" :max-items="3" />
                    </div>
                    <div class="border-border rounded-lg border px-4 py-2">
                        <Breadcrumbs :items="longLabel" />
                    </div>
                    <div class="border-border rounded-lg border px-4 py-2">
                        <Breadcrumbs :items="single" />
                    </div>
                    <div class="border-border w-[300px] rounded-lg border px-4 py-2">
                        <Breadcrumbs :items="trail" />
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Above a record form's title"
                note="The trail sits over the page title of a record, in the card's own column."
            >
                <Card class="max-w-xl p-4">
                    <Breadcrumbs :items="trail" />
                    <h3 class="mt-2 text-lg font-semibold">Repair job 1042</h3>
                    <form class="mt-3 grid gap-3" @submit.prevent>
                        <FormField label="Job title">
                            <template #default="{ id }">
                                <Input :id="id" v-model="jobTitle" />
                            </template>
                        </FormField>
                    </form>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { Breadcrumbs, type BreadcrumbItem } from '@noix-dev/brix-vue';

const trail: BreadcrumbItem[] = [
  { label: 'Workshop', to: '/' },
  { label: 'Customers', to: '/customers' },
  { label: 'Mara Linden', to: '/customers/mara-linden' },
  { label: 'Jobs', to: '/customers/mara-linden/jobs' },
  { label: 'Job #1042' },
];

&lt;Breadcrumbs :items="trail" /&gt;

The last entry is the current page: its `to` is ignored and it is no link. A crumb with `to` is
the application's registered `RouterLink`, or a plain anchor where there is none. `max-items`
folds earlier than the width would, `label` names the nav, and the `separator` slot replaces the
caret. Attributes and `class` land on the nav.

It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
