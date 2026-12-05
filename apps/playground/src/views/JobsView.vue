<script setup lang="ts">
import { Badge, Button, Card, CardFooter, Input } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import type { JobStage } from '../fixtures/workshop';
import { customerOf, repairJobs, stageLabels, stageTones } from '../fixtures/workshop';
import SwitchStrip from '../components/SwitchStrip.vue';
import { formatDate, formatHours, formatMoney } from '../lib/format';

/**
 * A list page, in the shape a real one takes: a head with an icon and the count, a filter
 * row, the table and the paging in one card.
 *
 * This is the page the TABLE density axis is for. Every `<th>` carries
 * `data-slot="table-head"`, every `<td>` carries `data-slot="table-cell"`, and the actions
 * cell wraps its button in `data-slot="row-actions"` — those three markers are what the
 * rules in the token package's `density.css` key on. The row-actions wrapper brings the
 * vertical padding of a list row with it, and the two denser settings take that padding
 * out, which is where most of the height goes.
 */

const query = ref('');
const stageFilter = ref<JobStage | 'all'>('all');

const stages = Object.keys(stageLabels) as JobStage[];
const stageOptions = [
    { id: 'all', label: 'All' },
    ...stages.map((stage) => ({ id: stage, label: stageLabels[stage] })),
];

const filtered = computed(() => {
    const needle = query.value.trim().toLowerCase();

    return repairJobs.filter((job) => {
        if (stageFilter.value !== 'all' && job.stage !== stageFilter.value) return false;
        if (needle === '') return true;
        const haystack = [job.id, job.bike, job.service, customerOf(job)?.name ?? '']
            .join(' ')
            .toLowerCase();

        return haystack.includes(needle);
    });
});

const totalCents = computed(() => filtered.value.reduce((sum, job) => sum + job.totalCents, 0));

/**
 * The whole list is on one page here, so the range is always the whole of it — but an
 * empty result has no range at all, and "1–0 of 0" is what a pager that forgets that
 * prints. The wording follows the label contract's own `pagerRange` and `pagerEmpty`.
 */
const pagerRange = computed(() =>
    filtered.value.length === 0
        ? '0 entries'
        : `1–${filtered.value.length} of ${filtered.value.length}`,
);

const columns = [
    { key: 'id', label: 'Tag', align: 'left' },
    { key: 'customer', label: 'Customer', align: 'left' },
    { key: 'bike', label: 'Bike', align: 'left' },
    { key: 'service', label: 'Service', align: 'left' },
    { key: 'mechanic', label: 'Mechanic', align: 'left' },
    { key: 'due', label: 'Due', align: 'left' },
    { key: 'hours', label: 'Hours', align: 'right' },
    { key: 'total', label: 'Total', align: 'right' },
    { key: 'stage', label: 'Stage', align: 'left' },
];

const WRENCH = [
    'M14.7 6.3a4 4 0 1 0 3 6.9l4.3 4.3-2.8 2.8-4.3-4.3a4 4 0 1 1-6.9-3',
    'M9.5 14.5 3 21',
];
const KEBAB = ['M12 5h.01', 'M12 12h.01', 'M12 19h.01'];
const SEARCH = ['M11 4a7 7 0 1 0 0 14 7 7 0 1 0 0-14', 'm16 16 5 5'];
</script>

<template>
    <div class="grid gap-4">
        <p class="text-muted-foreground max-w-3xl text-sm">
            Set <strong class="text-foreground">Tables</strong> in the appearance picker to
            <strong class="text-foreground">Compact</strong> and then
            <strong class="text-foreground">Dense</strong>: the rows lose the actions padding and
            then nearly all of their own, the cell text drops from 14px to 12px to 11.5px, and the
            header shrinks from 32 to 28 to 24 pixels high. Nothing else on the page moves — the
            page axis does not touch a table.
        </p>

        <Card>
            <div class="flex flex-wrap items-center gap-3 px-4">
                <span
                    class="bg-primary/10 text-primary-on-wash grid size-9 shrink-0 place-items-center rounded-xl"
                >
                    <svg
                        class="size-5"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path v-for="d in WRENCH" :key="d" :d="d" />
                    </svg>
                </span>
                <div class="min-w-0">
                    <h1 class="font-heading text-lg leading-tight font-bold">Repair jobs</h1>
                    <p class="text-muted-foreground text-xs">
                        {{ filtered.length }} of {{ repairJobs.length }} jobs ·
                        {{ formatMoney(totalCents) }} booked
                    </p>
                </div>
                <div class="ml-auto flex items-center gap-2">
                    <Button variant="outline" size="sm">Export</Button>
                    <Button size="sm">New job</Button>
                </div>
            </div>

            <div class="flex flex-wrap items-center gap-2 px-4">
                <div class="relative w-full sm:w-64">
                    <svg
                        class="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        aria-hidden="true"
                    >
                        <path v-for="d in SEARCH" :key="d" :d="d" />
                    </svg>
                    <Input
                        v-model="query"
                        class="pl-8"
                        placeholder="Tag, customer, bike or service"
                        aria-label="Search repair jobs"
                    />
                </div>
                <SwitchStrip
                    name="jobs-stage"
                    label="Stage"
                    :options="stageOptions"
                    :model-value="stageFilter"
                    @update:model-value="stageFilter = $event as JobStage | 'all'"
                />
            </div>

            <div class="border-border overflow-x-auto border-y">
                <table class="w-full border-collapse text-sm">
                    <!-- `text-muted-foreground` on `bg-accent-tint` measures 4.05-4.20:1
                         in kingfisher's light mode — below AA, and ungated. The theme
                         ships the cure (`--accent-head-ink`, 5.9:1) but nothing can read
                         it; see CLAUDE.md invariants 3 and 11. Left as it is deliberately:
                         the demo is where the five unmeasured pairings are visible, and
                         the palette decision is the human partner's. -->
                    <thead class="bg-accent-tint">
                        <tr>
                            <th
                                v-for="column in columns"
                                :key="column.key"
                                data-slot="table-head"
                                scope="col"
                                class="text-muted-foreground h-8 px-3 text-xs font-semibold whitespace-nowrap"
                                :class="column.align === 'right' ? 'text-right' : 'text-left'"
                            >
                                {{ column.label }}
                            </th>
                            <th data-slot="table-head" scope="col" class="h-8 w-10 px-3">
                                <span class="sr-only">Actions</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody class="divide-border divide-y">
                        <tr v-for="job in filtered" :key="job.id" class="hover:bg-muted/50">
                            <td data-slot="table-cell" class="px-3 py-1.5 font-medium">
                                <RouterLink
                                    v-if="job.id === 'W-1042'"
                                    to="/jobs/w-1042"
                                    class="text-primary underline-offset-4 hover:underline"
                                >
                                    {{ job.id }}
                                </RouterLink>
                                <span v-else>{{ job.id }}</span>
                            </td>
                            <td data-slot="table-cell" class="px-3 py-1.5">
                                {{ customerOf(job)?.name ?? '—' }}
                            </td>
                            <td data-slot="table-cell" class="px-3 py-1.5">{{ job.bike }}</td>
                            <td data-slot="table-cell" class="px-3 py-1.5">{{ job.service }}</td>
                            <td data-slot="table-cell" class="text-muted-foreground px-3 py-1.5">
                                {{ job.mechanic }}
                            </td>
                            <td data-slot="table-cell" class="px-3 py-1.5 whitespace-nowrap">
                                {{ formatDate(job.dueOn) }}
                            </td>
                            <td
                                data-slot="table-cell"
                                class="px-3 py-1.5 text-right tabular-nums whitespace-nowrap"
                            >
                                {{ formatHours(job.hours) }}
                            </td>
                            <td
                                data-slot="table-cell"
                                class="px-3 py-1.5 text-right font-medium tabular-nums whitespace-nowrap"
                            >
                                {{ formatMoney(job.totalCents) }}
                            </td>
                            <td data-slot="table-cell" class="px-3 py-1.5">
                                <Badge :tone="stageTones[job.stage]">
                                    {{ stageLabels[job.stage] }}
                                </Badge>
                            </td>
                            <td data-slot="table-cell" class="px-3 py-1.5">
                                <!-- The marker the density rules reach for: in a normal table this
                                     wrapper's own vertical padding is what sets the row height. -->
                                <div data-slot="row-actions" class="flex justify-end py-1.5">
                                    <Button
                                        variant="ghost"
                                        size="icon-sm"
                                        :aria-label="`Actions for job ${job.id}`"
                                    >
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
                                </div>
                            </td>
                        </tr>
                        <tr v-if="filtered.length === 0">
                            <td
                                data-slot="table-cell"
                                :colspan="columns.length + 1"
                                class="text-muted-foreground px-3 py-8 text-center"
                            >
                                Nothing found.
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <CardFooter class="justify-between gap-3">
                <span class="text-muted-foreground text-xs">{{ pagerRange }}</span>
                <div class="flex items-center gap-1">
                    <Button variant="outline" size="xs" disabled>‹ Previous</Button>
                    <Button variant="outline" size="xs" disabled>Next ›</Button>
                </div>
            </CardFooter>
        </Card>
    </div>
</template>
