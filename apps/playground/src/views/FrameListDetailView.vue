<script setup lang="ts">
import type { FrameListSize } from '@noix-dev/brix-core';
import {
    Badge,
    Button,
    FrameListDetail,
    FrameSidebar,
    NavSidebar,
    SegmentedChoice,
    Switch,
} from '@noix-dev/brix-vue';
import type { NavNode } from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import { customerOf, repairJobs, stageLabels, stageTones } from '../fixtures/workshop';
import { formatDate, formatMoney } from '../lib/format';

/**
 * `FrameListDetail` in `FrameSidebar` with `fill`, on a full-bleed route (`meta.bleed`): the
 * approved page of stage 10 (`docs/design/stage-10-list-detail.html`), the repair jobs beside the
 * job a reader chose.
 *
 * THE HOST is the sidebar frame page's: `min-h-0 flex-1`, so the frame takes the height the shell
 * leaves. With `fill` the content region neither pads nor scrolls, and each pane scrolls its own
 * body.
 *
 * THE ROWS are this page's, not the frame's: full-width buttons with the data table's inset ring,
 * because the list body clips, `aria-current` on the open one and the chosen row's opaque
 * `--muted`, the look the contract's list rows measure.
 *
 * THE SWITCHES draw the frame's options: `resizable` with the width as a model (shown beside it, so
 * a reader sees what a caller would store), the three named sizes, a list still loading, and a
 * list with nothing in it, where the frame draws no empty detail. Narrow the window, or the
 * column, past 768px of the frame's own width to see the panes swap.
 */
const resizable = ref(true);
const listSize = ref<FrameListSize>('md');
const listWidth = ref<number | undefined>(undefined);
const listBusy = ref(false);
const emptyList = ref(false);
const sizes = [
    { value: 'sm', label: 'sm' },
    { value: 'md', label: 'md' },
    { value: 'lg', label: 'lg' },
];

const items: NavNode[] = [
    {
        section: 'Frames',
        children: [
            { label: 'Frames', to: '/frames' },
            { label: 'Frame sidebar', to: '/frame-sidebar' },
            { label: 'Frame list and detail', to: '/frame-list-detail' },
            { label: 'Frame centred', to: '/frame-centred' },
        ],
    },
];

const chosenId = ref<string | null>(null);
const chosen = computed(() => repairJobs.find((job) => job.id === chosenId.value) ?? null);
const jobs = computed(() => (emptyList.value || listBusy.value ? [] : repairJobs));

const ROW =
    'flex w-full flex-col items-start gap-1 border-b border-border px-4 py-2.5 text-start text-sm outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-[current=true]:bg-muted';
</script>

<template>
    <div class="min-h-0 flex-1" data-testid="frame-host">
        <FrameSidebar fill>
            <template #bar>
                <div
                    class="bg-card border-border text-foreground flex h-[46px] items-center gap-3 border-b px-3.5 text-sm font-semibold"
                >
                    Spoke &amp; Chain workshop
                </div>
            </template>
            <template #nav>
                <NavSidebar
                    aria-label="Frame demonstration"
                    :items="items"
                    current="/frame-list-detail"
                />
            </template>
            <FrameListDetail
                v-model:list-width="listWidth"
                :open="chosen !== null"
                list-label="Repair jobs"
                :detail-label="chosen ? `${chosen.id}, ${chosen.service}` : undefined"
                :list-size="listSize"
                :resizable="resizable"
                :detail-scroll-key="chosenId"
                :list-busy="listBusy"
                :empty-hidden="emptyList"
                empty-title="No job chosen"
                empty-text="Choose a repair job from the list to see it here."
                back-label="Repair jobs"
                @back="chosenId = null"
            >
                <template #list-head>
                    <div class="flex min-w-0 flex-1 flex-col gap-2 py-1 text-sm">
                        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
                            <label class="flex items-center gap-2">
                                <Switch id="resizable" v-model="resizable" size="sm" />
                                Resizable
                            </label>
                            <label class="flex items-center gap-2">
                                <Switch id="list-busy" v-model="listBusy" size="sm" />
                                Loading
                            </label>
                            <label class="flex items-center gap-2">
                                <Switch id="empty-list" v-model="emptyList" size="sm" />
                                Empty
                            </label>
                        </div>
                        <div class="flex items-center gap-3">
                            <SegmentedChoice
                                :model-value="listSize"
                                :options="sizes"
                                group-label="List size"
                                @update:model-value="
                                    (value: string) => (listSize = value as FrameListSize)
                                "
                            />
                            <span class="text-muted-foreground text-xs" data-testid="list-width">
                                {{ listWidth === undefined ? 'no width stored' : `${listWidth}px` }}
                            </span>
                        </div>
                    </div>
                </template>
                <template #list>
                    <p v-if="listBusy" class="text-muted-foreground p-4 text-sm">Loading jobs…</p>
                    <p v-else-if="jobs.length === 0" class="text-muted-foreground p-4 text-sm">
                        No repair jobs yet.
                    </p>
                    <button
                        v-for="job in jobs"
                        :key="job.id"
                        type="button"
                        :class="ROW"
                        :aria-current="job.id === chosenId ? 'true' : undefined"
                        data-testid="job-row"
                        @click="chosenId = job.id"
                    >
                        <span class="flex w-full items-center gap-2">
                            <span class="font-mono text-xs">{{ job.id }}</span>
                            <span class="truncate font-semibold">{{ job.bike }}</span>
                            <Badge class="ms-auto" :hue="stageTones[job.stage]">
                                {{ stageLabels[job.stage] }}
                            </Badge>
                        </span>
                        <span class="text-muted-foreground text-xs">
                            {{ customerOf(job)?.name ?? 'Unknown customer' }} · due
                            {{ formatDate(job.dueOn) }}
                        </span>
                    </button>
                </template>
                <template #list-foot>
                    <span class="text-muted-foreground text-xs">{{ jobs.length }} jobs</span>
                </template>
                <template #detail-head>
                    <h2 class="font-heading min-w-0 truncate text-sm font-bold">
                        {{ chosen?.id }} · {{ chosen?.service }}
                    </h2>
                    <Badge v-if="chosen" :hue="stageTones[chosen.stage]">
                        {{ stageLabels[chosen.stage] }}
                    </Badge>
                    <Button class="ms-auto" variant="outline" size="sm">Mark ready</Button>
                </template>
                <template #detail>
                    <dl
                        v-if="chosen"
                        class="grid max-w-[70ch] grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm"
                    >
                        <dt class="text-muted-foreground">Bike</dt>
                        <dd>{{ chosen.bike }}</dd>
                        <dt class="text-muted-foreground">Customer</dt>
                        <dd>{{ customerOf(chosen)?.name ?? 'Unknown customer' }}</dd>
                        <dt class="text-muted-foreground">Due</dt>
                        <dd>{{ formatDate(chosen.dueOn) }}</dd>
                        <dt class="text-muted-foreground">Total</dt>
                        <dd>{{ formatMoney(chosen.totalCents) }}</dd>
                        <dt class="text-muted-foreground">Note</dt>
                        <dd>{{ chosen.note }}</dd>
                    </dl>
                </template>
                <template #detail-foot>
                    <span class="text-muted-foreground text-xs">Add a note for the bench…</span>
                </template>
            </FrameListDetail>
        </FrameSidebar>
    </div>
</template>
