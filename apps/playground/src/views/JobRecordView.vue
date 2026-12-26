<script setup lang="ts">
import { Badge, Button, Card, Input } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import { customerOf, jobById, partOf, stageLabels, stageTones } from '../fixtures/workshop';
import { formatDate, formatHours, formatMoney } from '../lib/format';

/**
 * A record page, in the shape a real one takes: a head, a status band, and one card with
 * tabs.
 *
 * This is the page the PAGE density axis is for, and it is the only page here that carries
 * `data-brix-page-shape` — the marker every page-density rule in the token package also
 * requires, so that a page of any other shape is left exactly as it is. Inside it the
 * rules reach for `page-head`, `record-avatar`, `page-identity`, `status-band`,
 * `tabs-list`/`tabs-trigger`, `record-fields`, `collab-block`, `form-section`,
 * `form-field`, `label` and `input`, all of them as `data-slot` values.
 *
 * The parts tab carries a table with the table markers as well, so both axes can be
 * watched on one screen.
 */

const job = jobById('W-1042');
const customer = computed(() => (job === undefined ? undefined : customerOf(job)));

const initials = computed(() =>
    (customer.value?.name ?? '?')
        .split(' ')
        .map((part) => part.charAt(0))
        .join('')
        .slice(0, 2)
        .toUpperCase(),
);

const partsTotalCents = computed(
    () =>
        job?.parts.reduce(
            (sum, line) => sum + (partOf(line)?.priceCents ?? 0) * line.quantity,
            0,
        ) ?? 0,
);

const fields = computed(() => [
    { label: 'Customer', value: customer.value?.name ?? '—' },
    { label: 'Town', value: customer.value?.city ?? '—' },
    { label: 'Telephone', value: customer.value?.phone ?? '—' },
    { label: 'E-mail', value: customer.value?.email ?? '—' },
    { label: 'Bike', value: job?.bike ?? '—' },
    { label: 'Service', value: job?.service ?? '—' },
    { label: 'Mechanic', value: job?.mechanic ?? '—' },
    { label: 'Received', value: formatDate(job?.receivedOn ?? '') },
    { label: 'Due', value: formatDate(job?.dueOn ?? '') },
    { label: 'Booked labour', value: formatHours(job?.hours ?? 0) },
    { label: 'Parts', value: formatMoney(partsTotalCents.value) },
    { label: 'Total', value: formatMoney(job?.totalCents ?? 0) },
]);

const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'edit', label: 'Edit' },
    { id: 'parts', label: 'Parts' },
] as const;

type TabId = (typeof tabs)[number]['id'];

const active = ref<TabId>('overview');

/** A tablist is one tab stop; the arrow keys move within it and each move selects. */
function moveTab(event: KeyboardEvent, index: number): void {
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (step === 0) return;
    event.preventDefault();
    const next = tabs[(index + step + tabs.length) % tabs.length];
    if (next === undefined) return;
    active.value = next.id;
    if (event.currentTarget instanceof HTMLElement) {
        const list = event.currentTarget.parentElement;
        list?.querySelectorAll<HTMLElement>('[role="tab"]')[
            (index + step + tabs.length) % tabs.length
        ]?.focus();
    }
}

// The form side is a demo, so the fields are local refs rather than a draft of anything.
const frame = ref(job?.bike ?? '');
const service = ref(job?.service ?? '');
const mechanic = ref(job?.mechanic ?? '');
const due = ref(job?.dueOn ?? '');
const pickUp = ref('Call before noon');
// Deliberately below the parts total (€95.30 for this job's three lines), because the
// field beside it is the page's one invalid control and its message says so. A demo whose
// error message contradicts its own numbers teaches the reader to ignore error messages.
const estimate = ref('84.00');

const BIKE = [
    'M5 17a3 3 0 1 0 0-6 3 3 0 1 0 0 6',
    'M19 17a3 3 0 1 0 0-6 3 3 0 1 0 0 6',
    'm5 14 4-7h5l3 7',
];
</script>

<template>
    <div class="grid gap-4">
        <p class="text-muted-foreground max-w-3xl text-sm">
            Set <strong class="text-foreground">Pages</strong> in the appearance picker to
            <strong class="text-foreground">Compact</strong> and then
            <strong class="text-foreground">Dense</strong>: the head and the avatar shrink, the
            eyebrow and the title step down, the tab bar tightens, the overview labels move from
            above their values to the left of them, the notes block's top rule thins, and on a wide
            window the form's labels move left of their fields. Set
            <strong class="text-foreground">Tables</strong> as well and the parts table on the third
            tab moves with it.
        </p>

        <!-- The one card, and the one marker every page-density rule also requires. -->
        <Card v-if="job" data-brix-page-shape class="gap-0 py-0">
            <div data-slot="page-head" class="flex items-start gap-3 px-4 py-3">
                <span
                    data-slot="record-avatar"
                    class="bg-primary/10 text-primary-on-wash grid size-11 shrink-0 place-items-center rounded-xl text-sm font-bold"
                >
                    {{ initials }}
                </span>
                <div data-slot="page-identity" class="min-w-0">
                    <div class="text-muted-foreground text-xs font-medium">Job {{ job.id }}</div>
                    <h1 class="font-heading mt-0.5 text-lg leading-tight font-bold">
                        {{ customer?.name ?? 'Unknown customer' }}
                    </h1>
                </div>
                <div class="ml-auto flex shrink-0 items-center gap-2">
                    <Button variant="outline">Cancel</Button>
                    <Button>Save</Button>
                </div>
            </div>

            <div data-slot="status-band" class="flex flex-wrap items-center gap-2 px-4 pb-4">
                <Badge :hue="stageTones[job.stage]">{{ stageLabels[job.stage] }}</Badge>
                <Badge hue="neutral">{{ job.mechanic }}</Badge>
                <Badge hue="blue">due {{ formatDate(job.dueOn) }}</Badge>
                <Badge hue="purple">{{ formatHours(job.hours) }} booked</Badge>
                <span
                    class="text-muted-foreground ml-auto inline-flex items-center gap-1.5 text-xs"
                >
                    <svg
                        class="size-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                    >
                        <path v-for="d in BIKE" :key="d" :d="d" />
                    </svg>
                    {{ job.bike }}
                </span>
            </div>

            <div
                data-slot="tabs-list"
                data-variant="underline"
                role="tablist"
                aria-label="Job sections"
                class="border-border flex gap-1 border-b px-4"
            >
                <button
                    v-for="(tab, index) in tabs"
                    :key="tab.id"
                    data-slot="tabs-trigger"
                    type="button"
                    role="tab"
                    :aria-selected="active === tab.id"
                    :aria-controls="`panel-${tab.id}`"
                    :tabindex="active === tab.id ? 0 : -1"
                    class="text-muted-foreground hover:text-foreground aria-selected:border-primary aria-selected:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background -mb-px border-b-2 border-transparent px-2.5 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    @click="active = tab.id"
                    @keydown="moveTab($event, index)"
                >
                    {{ tab.label }}
                </button>
            </div>

            <div v-if="active === 'overview'" id="panel-overview" role="tabpanel">
                <dl
                    data-slot="record-fields"
                    class="grid gap-x-6 gap-y-2 px-4 py-4 text-sm sm:grid-cols-2 lg:grid-cols-3"
                >
                    <div v-for="field in fields" :key="field.label">
                        <dt class="text-muted-foreground text-xs">{{ field.label }}</dt>
                        <dd class="font-medium">{{ field.value }}</dd>
                    </div>
                    <div class="sm:col-span-2 lg:col-span-3">
                        <dt class="text-muted-foreground text-xs">What the customer said</dt>
                        <dd>{{ job.note }}</dd>
                    </div>
                </dl>
                <div data-slot="collab-block" class="border-accent-base bg-muted/40 border-t-8 p-4">
                    <!-- The density rules thin this block's top rule and its padding, and
                         tighten the gap under this first child. -->
                    <div
                        class="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase"
                    >
                        Workshop notes
                    </div>
                    <ul class="grid gap-2 text-sm">
                        <li class="flex gap-2">
                            <Badge hue="teal">{{ job.mechanic }}</Badge>
                            <span>
                                Chain measured past the wear gauge, cassette the same. Replaced both
                                and fitted a new shift cable set.
                            </span>
                        </li>
                        <li class="flex gap-2">
                            <Badge hue="gray">Counter</Badge>
                            <span>
                                Customer asked for a same-week slot. Promised
                                {{ formatDate(job.dueOn) }}.
                            </span>
                        </li>
                    </ul>
                </div>
            </div>

            <div v-else-if="active === 'edit'" id="panel-edit" role="tabpanel">
                <div data-slot="form-section" class="flex flex-col gap-4 px-4 py-4">
                    <h2 class="font-heading text-sm font-semibold tracking-wide uppercase">Bike</h2>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div data-slot="form-field" class="grid content-start gap-1.5">
                            <label
                                data-slot="label"
                                for="field-frame"
                                class="flex items-center text-sm font-medium"
                            >
                                Frame model
                            </label>
                            <Input id="field-frame" v-model="frame" />
                        </div>
                        <div data-slot="form-field" class="grid content-start gap-1.5">
                            <label
                                data-slot="label"
                                for="field-service"
                                class="flex items-center text-sm font-medium"
                            >
                                Service
                            </label>
                            <Input id="field-service" v-model="service" />
                        </div>
                    </div>
                </div>
                <div
                    data-slot="form-section"
                    class="border-border flex flex-col gap-4 border-t px-4 py-4"
                >
                    <h2 class="font-heading text-sm font-semibold tracking-wide uppercase">
                        Schedule
                    </h2>
                    <div class="grid gap-3 sm:grid-cols-2">
                        <div data-slot="form-field" class="grid content-start gap-1.5">
                            <label
                                data-slot="label"
                                for="field-mechanic"
                                class="flex items-center text-sm font-medium"
                            >
                                Mechanic
                            </label>
                            <Input id="field-mechanic" v-model="mechanic" />
                        </div>
                        <div data-slot="form-field" class="grid content-start gap-1.5">
                            <label
                                data-slot="label"
                                for="field-due"
                                class="flex items-center text-sm font-medium"
                            >
                                Due on
                            </label>
                            <Input id="field-due" v-model="due" type="date" />
                        </div>
                        <div data-slot="form-field" class="grid content-start gap-1.5">
                            <label
                                data-slot="label"
                                for="field-estimate"
                                class="flex items-center text-sm font-medium"
                            >
                                Estimate
                            </label>
                            <Input id="field-estimate" v-model="estimate" aria-invalid="true" />
                            <p role="alert" class="text-destructive text-xs">
                                The estimate is below the parts total of
                                {{ formatMoney(partsTotalCents) }}.
                            </p>
                        </div>
                        <div data-slot="form-field" class="grid gap-1.5 sm:col-span-2">
                            <label
                                data-slot="label"
                                for="field-pickup"
                                class="flex items-center text-sm font-medium"
                            >
                                Pick-up note
                            </label>
                            <Input id="field-pickup" v-model="pickUp" />
                        </div>
                    </div>
                </div>
            </div>

            <div v-else id="panel-parts" role="tabpanel">
                <div class="overflow-x-auto">
                    <table class="w-full border-collapse text-sm">
                        <!-- Same pairing as the jobs list, the same 4.72-4.89:1 in
                             kingfisher light since the palette decision of 2026-12-25. -->
                        <thead class="bg-accent-tint">
                            <tr>
                                <th
                                    data-slot="table-head"
                                    scope="col"
                                    class="text-muted-foreground h-8 px-4 text-left text-xs font-semibold"
                                >
                                    Shelf number
                                </th>
                                <th
                                    data-slot="table-head"
                                    scope="col"
                                    class="text-muted-foreground h-8 px-4 text-left text-xs font-semibold"
                                >
                                    Part
                                </th>
                                <th
                                    data-slot="table-head"
                                    scope="col"
                                    class="text-muted-foreground h-8 px-4 text-left text-xs font-semibold"
                                >
                                    Group
                                </th>
                                <th
                                    data-slot="table-head"
                                    scope="col"
                                    class="text-muted-foreground h-8 px-4 text-right text-xs font-semibold"
                                >
                                    Qty
                                </th>
                                <th
                                    data-slot="table-head"
                                    scope="col"
                                    class="text-muted-foreground h-8 px-4 text-right text-xs font-semibold"
                                >
                                    Line
                                </th>
                            </tr>
                        </thead>
                        <tbody class="divide-border divide-y">
                            <tr v-for="line in job.parts" :key="line.sku">
                                <td data-slot="table-cell" class="px-4 py-1.5 font-mono text-xs">
                                    {{ line.sku }}
                                </td>
                                <td data-slot="table-cell" class="px-4 py-1.5">
                                    {{ partOf(line)?.name ?? '—' }}
                                </td>
                                <td
                                    data-slot="table-cell"
                                    class="text-muted-foreground px-4 py-1.5"
                                >
                                    {{ partOf(line)?.group ?? '—' }}
                                </td>
                                <td
                                    data-slot="table-cell"
                                    class="px-4 py-1.5 text-right tabular-nums"
                                >
                                    {{ line.quantity }}
                                </td>
                                <td
                                    data-slot="table-cell"
                                    class="px-4 py-1.5 text-right font-medium tabular-nums"
                                >
                                    {{
                                        formatMoney((partOf(line)?.priceCents ?? 0) * line.quantity)
                                    }}
                                </td>
                            </tr>
                            <tr v-if="job.parts.length === 0">
                                <td
                                    data-slot="table-cell"
                                    colspan="5"
                                    class="text-muted-foreground px-4 py-8 text-center"
                                >
                                    No parts booked to this job.
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div class="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span class="text-muted-foreground">Parts total</span>
                    <span class="font-semibold">{{ formatMoney(partsTotalCents) }}</span>
                </div>
            </div>
        </Card>

        <p v-else class="text-muted-foreground text-sm">That job is not in the fixtures.</p>
    </div>
</template>
