<script setup lang="ts">
import {
    Button,
    Checkbox,
    Table,
    TableBody,
    TableCaption,
    TableCell,
    TableEmpty,
    TableFooter,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { customerOf, repairJobs, stageLabels } from '../fixtures/workshop';
import { formatDate, formatMoney, formatHours } from '../lib/format';

// Twelve rows: hover, selection and the last-row rule only show with enough of them, and a
// short table would measure none of that.
const jobs = repairJobs;
const total = computed(() => jobs.reduce((sum, job) => sum + job.totalCents, 0));

const picked = ref<Set<string>>(new Set(['W-1043']));
function toggle(id: string, on: boolean): void {
    const next = new Set(picked.value);
    if (on) next.add(id);
    else next.delete(id);
    picked.value = next;
}
const allPicked = computed<boolean | 'indeterminate'>(() =>
    picked.value.size === 0 ? false : picked.value.size === jobs.length ? true : 'indeterminate',
);
function toggleAll(on: boolean): void {
    picked.value = on ? new Set(jobs.map((job) => job.id)) : new Set();
}

const loading = ref(true);
const densities = [
    { label: 'Comfortable', value: 'comfortable' },
    { label: 'Normal', value: undefined },
    { label: 'Compact', value: 'compact' },
    { label: 'Dense', value: 'dense' },
] as const;
const few = jobs.slice(0, 4);
const expanded = ref('W-1043');
</script>

<template>
    <FamilyPage
        family="table"
        crumb="Structure & overlays · Table"
        title="Table"
        lead="Nine small parts that draw an ordinary HTML table: the table in its scrolling
              container, a caption, header, body and footer, a row, a head cell, a cell, and the
              one row a table draws when it has nothing to show or is still waiting. Each is one
              element with one `data-slot` hook, which is what the table density setting
              addresses. Sorting, selection and paging are the caller's."
    >
        <template #variants>
            <DemoBlock
                title="A table with every part"
                note="Caption, header, twelve rows and a footer. A row washes on hover, a selected
                      row (`data-state=selected`) takes a stronger wash, and the last body row
                      drops its rule so the footer's own border is the only one."
            >
                <Table container-class="border-border rounded-lg border">
                    <TableCaption class="pb-2">Jobs on the bench this week</TableCaption>
                    <TableHeader>
                        <TableRow>
                            <TableHead class="w-8">
                                <Checkbox
                                    :model-value="allPicked"
                                    aria-label="Select every job"
                                    @update:model-value="toggleAll"
                                />
                            </TableHead>
                            <TableHead>Tag</TableHead>
                            <TableHead>Customer</TableHead>
                            <TableHead>Service</TableHead>
                            <TableHead>Stage</TableHead>
                            <TableHead>Due</TableHead>
                            <TableHead class="text-right">Hours</TableHead>
                            <TableHead class="text-right">Total</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        <TableRow
                            v-for="job in jobs"
                            :key="job.id"
                            :data-state="picked.has(job.id) ? 'selected' : undefined"
                        >
                            <TableCell>
                                <Checkbox
                                    :model-value="picked.has(job.id)"
                                    :aria-label="`Select ${job.id}`"
                                    @update:model-value="(on: boolean) => toggle(job.id, on)"
                                />
                            </TableCell>
                            <TableCell class="font-medium">{{ job.id }}</TableCell>
                            <TableCell>{{ customerOf(job)?.name }}</TableCell>
                            <TableCell>{{ job.service }}</TableCell>
                            <TableCell>{{ stageLabels[job.stage] }}</TableCell>
                            <TableCell>{{ formatDate(job.dueOn) }}</TableCell>
                            <TableCell class="text-right tabular-nums">{{
                                formatHours(job.hours)
                            }}</TableCell>
                            <TableCell class="text-right tabular-nums">{{
                                formatMoney(job.totalCents)
                            }}</TableCell>
                        </TableRow>
                    </TableBody>
                    <TableFooter>
                        <TableRow>
                            <TableCell colspan="7">Total, {{ jobs.length }} jobs</TableCell>
                            <TableCell class="text-right tabular-nums">{{
                                formatMoney(total)
                            }}</TableCell>
                        </TableRow>
                    </TableFooter>
                </Table>
            </DemoBlock>

            <DemoBlock
                title="At the four table densities"
                note="Four steps, roomiest first. Comfortable pads a cell 10px above and below and
                      raises the head to 36px; normal is the components' own 6px and 32px; compact
                      pads 3.5px with 12px text and a 28px head; dense takes the padding down to
                      1px, the head to 24px and the text to 11.5px. A row of text alone is 39.75,
                      31.75, 26 and 17.375px high, computed from the rules. Each table sits under
                      its own `data-brix-table-density`, so all four show at once; the setting the
                      page owner chose in the appearance picker is on the document and reaches the
                      normal one too."
            >
                <div class="grid gap-4">
                    <div
                        v-for="density in densities"
                        :key="density.label"
                        :data-brix-table-density="density.value"
                    >
                        <p class="text-muted-foreground mb-1 text-xs">{{ density.label }}</p>
                        <Table container-class="border-border rounded-lg border">
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Tag</TableHead>
                                    <TableHead>Service</TableHead>
                                    <TableHead class="text-right">Total</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <TableRow v-for="job in few" :key="job.id">
                                    <TableCell class="font-medium">{{ job.id }}</TableCell>
                                    <TableCell>{{ job.service }}</TableCell>
                                    <TableCell class="text-right tabular-nums">{{
                                        formatMoney(job.totalCents)
                                    }}</TableCell>
                                </TableRow>
                            </TableBody>
                        </Table>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Loading is not empty"
                note="With `loading` the row says the contract's loading sentence and ignores the
                      caller's message; without it the row says the caller's. Both are a polite
                      live region, the same element in both states, so the change from one to the
                      other is announced. `Table` takes `loading` too and sets `aria-busy`."
            >
                <div class="grid gap-4">
                    <div class="flex items-center gap-2">
                        <Button variant="outline" size="sm" @click="loading = !loading">
                            {{ loading ? 'Finish loading' : 'Load again' }}
                        </Button>
                    </div>
                    <Table :loading="loading" container-class="border-border rounded-lg border">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tag</TableHead>
                                <TableHead>Service</TableHead>
                                <TableHead class="text-right">Total</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableEmpty :colspan="3" :loading="loading"
                                >No jobs match this filter.</TableEmpty
                            >
                        </TableBody>
                    </Table>
                    <Table container-class="border-border rounded-lg border">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tag</TableHead>
                                <TableHead>Service</TableHead>
                                <TableHead class="text-right">Total</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableEmpty :colspan="3">No jobs match this filter.</TableEmpty>
                        </TableBody>
                    </Table>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Selected and expanded rows"
                note="A selected row takes the `muted` wash. A row that holds an open menu or
                      disclosure (`aria-expanded` anywhere inside it) takes the hover wash while
                      it is open, so the row stays marked once the pointer has left it."
            >
                <Table container-class="border-border rounded-lg border">
                    <TableBody>
                        <TableRow data-state="selected">
                            <TableCell class="font-medium">W-1042</TableCell>
                            <TableCell>Selected</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell class="font-medium">W-1043</TableCell>
                            <TableCell>
                                <button
                                    type="button"
                                    :aria-expanded="expanded === 'W-1043'"
                                    class="focus-visible:ring-ring focus-visible:ring-offset-background rounded px-1 outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                                    @click="expanded = expanded === 'W-1043' ? '' : 'W-1043'"
                                >
                                    Expanded: {{ expanded === 'W-1043' ? 'yes' : 'no' }}
                                </button>
                            </TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell class="font-medium">W-1044</TableCell>
                            <TableCell>Plain</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </DemoBlock>

            <DemoBlock
                title="More columns than fit"
                note="The container scrolls sideways rather than squeezing the cells, and every cell keeps
                      its text on one line. The page is held to 28rem so there is something to
                      scroll."
            >
                <div class="max-w-md">
                    <Table container-class="border-border rounded-lg border">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tag</TableHead>
                                <TableHead>Customer</TableHead>
                                <TableHead>Bike</TableHead>
                                <TableHead>Service</TableHead>
                                <TableHead>Mechanic</TableHead>
                                <TableHead>Received</TableHead>
                                <TableHead>Due</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow v-for="job in few" :key="job.id">
                                <TableCell class="font-medium">{{ job.id }}</TableCell>
                                <TableCell>{{ customerOf(job)?.name }}</TableCell>
                                <TableCell>{{ job.bike }}</TableCell>
                                <TableCell>{{ job.service }}</TableCell>
                                <TableCell>{{ job.mechanic }}</TableCell>
                                <TableCell>{{ formatDate(job.receivedOn) }}</TableCell>
                                <TableCell>{{ formatDate(job.dueOn) }}</TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Inside a form section"
                note="A parts list as part of a form, in the page's form section and page-shape
                      card. The table axis, not the page axis, sets its row height, so the two
                      density settings are independent here: the page setting shrinks the section
                      around the table and the table setting shrinks the rows."
            >
                <div class="grid max-w-xl gap-3">
                    <Table container-class="border-border rounded-lg border">
                        <TableHeader>
                            <TableRow>
                                <TableHead>Part</TableHead>
                                <TableHead class="text-right">Quantity</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow v-for="line in jobs[0]?.parts" :key="line.sku">
                                <TableCell>{{ line.sku }}</TableCell>
                                <TableCell class="text-right tabular-nums">{{
                                    line.quantity
                                }}</TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                    <div class="flex items-center gap-2">
                        <Button>Save</Button>
                        <Button variant="outline">Cancel</Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;Table :loading="pending"&gt;
  &lt;TableHeader&gt;&lt;TableRow&gt;&lt;TableHead&gt;Tag&lt;/TableHead&gt;&lt;/TableRow&gt;&lt;/TableHeader&gt;
  &lt;TableBody&gt;
    &lt;TableEmpty v-if="!rows.length" :colspan="1" :loading="pending"&gt;
      No jobs.
    &lt;/TableEmpty&gt;
    &lt;TableRow v-for="row in rows" :key="row.id"&gt;
      &lt;TableCell&gt;&#123;&#123; row.id &#125;&#125;&lt;/TableCell&gt;
    &lt;/TableRow&gt;
  &lt;/TableBody&gt;
&lt;/Table&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
