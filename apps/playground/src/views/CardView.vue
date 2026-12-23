<script setup lang="ts">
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
} from '@noix-dev/brix-vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { customers, repairJobs, spareParts, stageLabels, stageTones } from '../fixtures/workshop';
import { formatDate, formatMoney } from '../lib/format';

const headline = repairJobs[0];
const bench = repairJobs.filter((job) => job.stage === 'in-workshop');

/**
 * A flat grey rectangle standing in for a photo of the bike, inline so the playground
 * fetches nothing. It is here for one reason: a card whose first child is an image loses
 * its top padding and rounds the image's top corners, and that is a rule worth seeing.
 */
const PHOTO_STAND_IN =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='640' height='200'><rect width='640' height='200' fill='%23b4bdbd'/></svg>";

const PARTS = spareParts.slice(0, 4);
const PART_COLUMNS: DataTableColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'group', label: 'Group' },
    { key: 'priceCents', label: 'Price' },
];
const MECHANICS = [
    { name: 'Jonas Weber', jobs: 5 },
    { name: 'Mara Linden', jobs: 3 },
];
const MECHANIC_COLUMNS: DataTableColumn[] = [
    { key: 'name', label: 'Mechanic' },
    { key: 'jobs', label: 'Jobs' },
];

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
</script>

<template>
    <FamilyPage
        family="card"
        crumb="Display · Card"
        title="Card"
        lead="Seven parts that compose: the card itself plus a header, a title, a description, an
              action, content and a footer. The card is the only one that takes a size, and the
              other six follow it."
    >
        <template #variants>
            <DemoBlock
                title="All seven parts, both sizes"
                note='`size="sm"` tightens the padding and the gaps of every part through the
                      card&apos;s own group class — the parts are not given a size of their own.'
            >
                <div class="grid gap-4 lg:grid-cols-2">
                    <Card v-for="size in ['default', 'sm'] as const" :key="size" :size="size">
                        <CardHeader class="border-b">
                            <CardTitle>Job {{ headline?.id }}</CardTitle>
                            <CardDescription>
                                {{ headline?.service }} · {{ headline?.bike }}
                            </CardDescription>
                            <CardAction>
                                <Button variant="ghost" size="icon-sm" aria-label="More actions">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2.5"
                                        stroke-linecap="round"
                                        aria-hidden="true"
                                    >
                                        <path v-for="d in KEBAB" :key="d" :d="d" />
                                    </svg>
                                </Button>
                            </CardAction>
                        </CardHeader>
                        <CardContent class="grid gap-2">
                            <p>{{ headline?.note }}</p>
                            <div class="flex flex-wrap items-center gap-2">
                                <Badge :hue="stageTones[headline?.stage ?? 'intake']">
                                    {{ stageLabels[headline?.stage ?? 'intake'] }}
                                </Badge>
                                <span class="text-muted-foreground text-xs">
                                    due {{ formatDate(headline?.dueOn ?? '') }}
                                </span>
                            </div>
                        </CardContent>
                        <CardFooter class="justify-between">
                            <code class="text-muted-foreground text-xs">size="{{ size }}"</code>
                            <span class="font-semibold">{{
                                formatMoney(headline?.totalCents ?? 0)
                            }}</span>
                        </CardFooter>
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Without a footer, and with an image first"
                note="A card with no footer keeps its bottom padding; one whose first child is an image
                      drops its top padding and rounds the image to the card's corners."
            >
                <div class="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Shelf check</CardTitle>
                            <CardDescription
                                >Three groups below their reorder level.</CardDescription
                            >
                        </CardHeader>
                        <CardContent>
                            <p>
                                Hub bearing sets are out. The rest can wait for the Thursday order.
                            </p>
                        </CardContent>
                    </Card>
                    <Card>
                        <img :src="PHOTO_STAND_IN" alt="" />
                        <CardHeader>
                            <CardTitle>{{ headline?.bike }}</CardTitle>
                            <CardDescription>On the stand in bay 1.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <p class="text-muted-foreground text-xs">
                                The grey block stands in for a photo, so this page fetches nothing.
                            </p>
                        </CardContent>
                    </Card>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="A card holding a form"
                note="The card as the surface a form sits on: a field, a checkbox and a pair of
                      buttons in the footer."
            >
                <Card class="max-w-md">
                    <CardHeader>
                        <CardTitle>Book a job in</CardTitle>
                    </CardHeader>
                    <CardContent class="grid gap-3">
                        <FormField v-slot="{ id }" label="Bike">
                            <Input :id="id" model-value="Gravel 700c, frame 54" />
                        </FormField>
                        <label class="flex items-center gap-2 text-sm">
                            <input type="checkbox" checked />
                            Tell the customer when it is done
                        </label>
                    </CardContent>
                    <CardFooter class="gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </CardFooter>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock
                title="Named as a region"
                note="With `region`, a card is a landmark named by its first title, which here is a
                      real heading. Use it for the few cards a page is navigated by."
            >
                <div class="grid gap-4 sm:grid-cols-2" data-demo="region-cards">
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
                        <CardContent>One job waiting for a chain from the shelf.</CardContent>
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
                <div class="grid gap-4 sm:grid-cols-3" data-demo="link-cards">
                    <Card
                        v-for="(card, index) in LINK_CARDS"
                        :key="card.to"
                        size="sm"
                        :to="card.to"
                        arrow
                    >
                        <CardHeader>
                            <CardTitle as="h3">{{ card.title }}</CardTitle>
                            <CardDescription>{{ card.description }}</CardDescription>
                            <CardAction v-if="index === 0">
                                <Button variant="ghost" size="icon-sm" aria-label="More actions">
                                    <svg
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2.5"
                                        stroke-linecap="round"
                                        aria-hidden="true"
                                    >
                                        <path v-for="d in KEBAB" :key="d" :d="d" />
                                    </svg>
                                </Button>
                            </CardAction>
                        </CardHeader>
                        <CardFooter v-if="card.footer">
                            <span class="text-muted-foreground">{{ card.footer }}</span>
                        </CardFooter>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A figure card, and a list card"
                note="The two shapes a card most often takes in a real application: one number with a
                      label, and a short list with a footer action."
            >
                <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <!-- A figure tile is a small card carrying one large number, which is the
                         one shape where the card must not size its own title: `size="3xl"`
                         takes that decision from it. Handing in `class="text-3xl"` instead
                         would lose to the card's group class on specificity. -->
                    <Card size="sm">
                        <CardHeader>
                            <CardDescription>On the bench</CardDescription>
                            <CardTitle size="3xl" class="font-bold">{{ bench.length }}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card size="sm">
                        <CardHeader>
                            <CardDescription>Customers on file</CardDescription>
                            <CardTitle size="3xl" class="font-bold">{{
                                customers.length
                            }}</CardTitle>
                        </CardHeader>
                    </Card>
                    <Card size="sm" class="sm:col-span-2">
                        <CardHeader>
                            <CardTitle>On the stands</CardTitle>
                            <CardAction>
                                <Badge hue="teal">{{ bench.length }}</Badge>
                            </CardAction>
                        </CardHeader>
                        <CardContent>
                            <ul class="divide-border divide-y text-sm">
                                <li
                                    v-for="job in bench"
                                    :key="job.id"
                                    class="flex items-center justify-between gap-3 py-1.5"
                                >
                                    <span class="truncate">{{ job.id }} · {{ job.service }}</span>
                                    <span class="text-muted-foreground shrink-0 text-xs">
                                        {{ job.mechanic }}
                                    </span>
                                </li>
                            </ul>
                        </CardContent>
                        <CardFooter>
                            <Button size="sm" variant="outline">Open the day list</Button>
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
                <div class="grid gap-4 lg:grid-cols-2" data-demo="flush-cards">
                    <Card flush data-scene="table-footer">
                        <CardHeader>
                            <CardTitle>Parts on order</CardTitle>
                            <CardDescription
                                >Four parts for three jobs on the bench.</CardDescription
                            >
                        </CardHeader>
                        <DataTable
                            flush
                            :sort="null"
                            :columns="PART_COLUMNS"
                            :rows="PARTS"
                            :row-key="(row) => row.sku"
                        >
                            <template #cell:name="{ row }">{{ row.name }}</template>
                            <template #cell:group="{ row }">{{ row.group }}</template>
                            <template #cell:priceCents="{ row }">{{
                                formatMoney(row.priceCents)
                            }}</template>
                        </DataTable>
                        <CardFooter class="justify-between">
                            <span class="text-muted-foreground">{{ PARTS.length }} parts</span>
                            <span class="font-semibold">{{
                                formatMoney(PARTS.reduce((sum, part) => sum + part.priceCents, 0))
                            }}</span>
                        </CardFooter>
                    </Card>
                    <Card flush data-scene="list">
                        <CardHeader>
                            <CardTitle>Due today</CardTitle>
                        </CardHeader>
                        <ul class="divide-border border-t text-sm divide-y">
                            <li
                                v-for="job in bench"
                                :key="job.id"
                                class="flex items-center justify-between gap-3 px-4 py-2"
                            >
                                <span class="truncate">{{ job.bike }}</span>
                                <span class="text-muted-foreground shrink-0 text-xs">
                                    {{ job.id }}
                                </span>
                            </li>
                        </ul>
                    </Card>
                    <Card flush data-scene="table-only">
                        <DataTable
                            flush
                            :sort="null"
                            :columns="MECHANIC_COLUMNS"
                            :rows="MECHANICS"
                            :row-key="(row) => row.name"
                        >
                            <template #cell:name="{ row }">{{ row.name }}</template>
                            <template #cell:jobs="{ row }">{{ row.jobs }}</template>
                        </DataTable>
                    </Card>
                    <Card flush data-scene="content-first">
                        <CardHeader>
                            <CardTitle>Job {{ headline?.id }}</CardTitle>
                        </CardHeader>
                        <CardContent class="text-muted-foreground text-sm">
                            New chain, rear brake pads, true the back wheel.
                        </CardContent>
                        <DataTable
                            flush
                            :sort="null"
                            :columns="MECHANIC_COLUMNS"
                            :rows="MECHANICS"
                            :row-key="(row) => row.name"
                        >
                            <template #cell:name="{ row }">{{ row.name }}</template>
                            <template #cell:jobs="{ row }">{{ row.jobs }}</template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;Card size="sm"&gt;
  &lt;CardHeader&gt;&lt;CardTitle&gt;Shelf check&lt;/CardTitle&gt;&lt;/CardHeader&gt;
  &lt;CardContent&gt;...&lt;/CardContent&gt;
&lt;/Card&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
