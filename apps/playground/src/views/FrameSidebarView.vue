<script setup lang="ts">
import { applyContentWidth, readContentWidth, type ContentWidth } from '@noix-dev/brix-core';
import { Badge, FrameSidebar, NavSidebar, SegmentedChoice, Switch } from '@noix-dev/brix-vue';
import type { NavNode } from '@noix-dev/brix-vue';
import { ref } from 'vue';
import { customerOf, repairJobs, spareParts, stageLabels, stageTones } from '../fixtures/workshop';
import { formatDate, formatMoney } from '../lib/format';

/**
 * `FrameSidebar` on a full-bleed route (`meta.bleed`), because a frame cannot be shown inside a
 * family page: the page's bordered column is the one thing a frame must not sit in.
 *
 * THE HOST. The frame takes the height it is given and decides nothing about how tall the page
 * is. On a bleed route the shell makes `main` a flex column of `100dvh` less the 48px header (the
 * figure the catalogue aside beside it uses), so this host is `min-h-0 flex-1`: whatever the shell
 * keeps above the page, such as the catalogue disclosure below 900px, is subtracted by flex and
 * not by a constant written here. The content region is the only thing that scrolls; the bar and
 * the column hold still.
 *
 * THE LINKS. The package imports no router, so the navigation arrives through the slot. The
 * rows go to real pages of this playground, which is what lets a reader leave the demonstration.
 *
 * THE THREE SWITCHES draw the frame with a region left out, because "renders nothing" is the
 * behaviour a reader most needs to see: with the bar off, the body takes the whole height; with
 * the column off, the content takes the whole width; with the footer off, the body runs to the
 * bottom edge. The switches live in the content region so they are still there when the region
 * they control is gone.
 *
 * THE FOOTER stays where it is while the content region scrolls: it is a row of the frame, not of
 * the content, so the one thing that moves under it is the list.
 *
 * DOCUMENT SCROLL hands the scroll to the page around the frame: the bar sticks to the top and
 * the column under it, at the height the frame measures off the bar. CONTENT WIDTH boxes the job
 * list at 1024px (`page`) or 1152px (`boxed`) inside the region, whose scrollbar stays at its edge.
 * `preference` follows the reader's preference, which the second control writes to the document
 * root as core's content-width axis (`?width=boxed` in the address sets it as well).
 *
 * BAR OVER CONTENT is the second arrangement (`barOver="content"`): the column runs from the top of
 * the frame to its bottom and draws the brand at its head (`columnBrand`), at the bar's measured
 * height, so the two rules meet; the bar and the footer sit over and under the content column only.
 *
 * THE TEST IDS `frame-bar-content`, `job-row`, `part-row` and `last-line` are not referenced by
 * any test. They are the selectors the browser readings in `docs/design/README.md` were taken
 * on; keep them, and take a later re-measurement on the same ones.
 */
const showBar = ref(true);
const showNav = ref(true);
const showFooter = ref(true);
const documentScroll = ref(false);
const barOverContent = ref(false);
const contentWidth = ref<'full' | 'page' | 'boxed' | 'preference'>('full');
const widths = [
    { value: 'full', label: 'full' },
    { value: 'page', label: 'page' },
    { value: 'boxed', label: 'boxed' },
    { value: 'preference', label: 'preference' },
];
const readerWidth = ref<ContentWidth>(readContentWidth());
const readerWidths = [
    { value: 'full', label: 'full' },
    { value: 'boxed', label: 'boxed' },
];
function chooseReaderWidth(value: string): void {
    readerWidth.value = value === 'boxed' ? 'boxed' : 'full';
    applyContentWidth(readerWidth.value, 'brix.contentWidth');
}

const items: NavNode[] = [
    {
        section: 'Workshop',
        children: [
            { label: 'Jobs table', to: '/jobs' },
            { label: 'Job record', to: '/jobs/w-1042' },
        ],
    },
    {
        section: 'Frames',
        children: [
            { label: 'Frames', to: '/frames' },
            { label: 'Frame sidebar', to: '/frame-sidebar' },
            { label: 'Frame centred', to: '/frame-centred' },
            { label: 'Navigation', to: '/nav' },
        ],
    },
];

/** More rows than any window shows, so the content region has something to scroll. */
const rows = repairJobs.map((job) => ({
    job,
    customer: customerOf(job)?.name ?? 'Unknown customer',
}));
</script>

<template>
    <div class="min-h-0 flex-1" data-testid="frame-host">
        <FrameSidebar
            :scroll="documentScroll ? 'document' : 'region'"
            :content-width="contentWidth"
            :bar-over="barOverContent ? 'content' : 'frame'"
        >
            <template v-if="showBar" #bar>
                <div
                    class="bg-card border-border text-foreground flex h-[46px] items-center gap-3 border-b px-3.5 text-sm font-semibold"
                    data-testid="frame-bar-content"
                >
                    <template v-if="!barOverContent">Spoke &amp; Chain workshop</template>
                    <span class="text-muted-foreground text-xs font-normal">
                        {{ repairJobs.length }} jobs on the bench
                    </span>
                </div>
            </template>
            <template v-if="showNav" #nav>
                <NavSidebar
                    aria-label="Frame demonstration"
                    :items="items"
                    current="/frame-sidebar"
                    :column-brand="barOverContent"
                >
                    <template #brand>
                        <span class="font-heading text-sm font-extrabold tracking-tight">
                            Spoke &amp; Chain
                        </span>
                    </template>
                </NavSidebar>
            </template>

            <div class="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                <label class="flex items-center gap-2">
                    <Switch id="show-bar" v-model="showBar" size="sm" />
                    Top bar
                </label>
                <label class="flex items-center gap-2">
                    <Switch id="show-nav" v-model="showNav" size="sm" />
                    Navigation column
                </label>
                <label class="flex items-center gap-2">
                    <Switch id="show-footer" v-model="showFooter" size="sm" />
                    Footer
                </label>
                <label class="flex items-center gap-2">
                    <Switch id="bar-over-content" v-model="barOverContent" size="sm" />
                    Bar over content
                </label>
                <label class="flex items-center gap-2">
                    <Switch id="document-scroll" v-model="documentScroll" size="sm" />
                    Document scroll
                </label>
                <SegmentedChoice
                    :model-value="contentWidth"
                    :options="widths"
                    group-label="Content width"
                    @update:model-value="
                        (value: string) => (contentWidth = value as typeof contentWidth)
                    "
                />
                <SegmentedChoice
                    :model-value="readerWidth"
                    :options="readerWidths"
                    group-label="Reader's width"
                    @update:model-value="chooseReaderWidth"
                />
                <span class="text-muted-foreground text-xs">
                    {{
                        documentScroll
                            ? 'The page scrolls. The bar and the column stick; the footer follows the content.'
                            : 'Only this region scrolls. The bar, column and footer stay put.'
                    }}
                </span>
            </div>

            <h1 class="font-heading mb-3 text-[22px] font-extrabold tracking-tight">Jobs</h1>
            <ul class="divide-border border-border bg-card divide-y rounded-lg border">
                <li
                    v-for="{ job, customer } in rows"
                    :key="job.id"
                    class="flex flex-wrap items-center gap-x-4 gap-y-1 px-3.5 py-3 text-sm"
                    data-testid="job-row"
                >
                    <span class="font-mono text-xs">{{ job.id }}</span>
                    <span class="font-semibold">{{ job.bike }}</span>
                    <span class="text-muted-foreground">{{ customer }}</span>
                    <Badge :hue="stageTones[job.stage]">{{ stageLabels[job.stage] }}</Badge>
                    <span class="text-muted-foreground ml-auto text-xs">
                        due {{ formatDate(job.dueOn) }}
                    </span>
                    <span class="w-full text-xs">{{ job.service }}. {{ job.note }}</span>
                    <span class="text-muted-foreground w-full text-xs">
                        {{ formatMoney(job.totalCents) }}
                    </span>
                </li>
            </ul>

            <h2 class="font-heading mt-6 mb-3 text-base font-bold">On the shelf</h2>
            <ul class="divide-border border-border bg-card divide-y rounded-lg border">
                <li
                    v-for="part in spareParts"
                    :key="part.sku"
                    class="flex items-center gap-4 px-3.5 py-3 text-sm"
                    data-testid="part-row"
                >
                    <span class="font-mono text-xs">{{ part.sku }}</span>
                    <span class="font-semibold">{{ part.name }}</span>
                    <span class="text-muted-foreground">{{ part.group }}</span>
                    <span class="ml-auto text-xs">{{ part.inStock }} in stock</span>
                </li>
            </ul>
            <p data-testid="last-line" class="text-muted-foreground mt-4 text-xs">
                End of the content region.
            </p>

            <template v-if="showFooter" #footer>
                <span>Spoke &amp; Chain</span>
                <span>Open Tuesday to Saturday</span>
            </template>
        </FrameSidebar>
    </div>
</template>
