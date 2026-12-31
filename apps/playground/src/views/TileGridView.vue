<script setup lang="ts">
import {
    Button,
    FormField,
    SearchField,
    SegmentedChoice,
    SelectionBar,
    TileGrid,
    type RowMenuAction,
} from '@noix-dev/brix-vue';
import { InboxIcon, DownloadIcon, Trash2Icon } from '@noix-dev/brix-vue/icons';
import { readDragItems } from '@noix-dev/brix-core';
import { computed, onMounted, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { BENCH_FOLDERS, benchPhotos, type BenchItem } from '../fixtures/benchPhotos';

type Key = string | number;
const key = (item: BenchItem): string => item.id;
const label = (item: BenchItem): string => item.name;

const items = ref<BenchItem[]>([...BENCH_FOLDERS, ...benchPhotos(1, 16)]);
const chosen = ref<Key[]>([]);
const open = ref<string | null>('photo-2');
const said = ref('');
const list = ref<HTMLElement | null>(null);
// The grids below bring their current tile into view as they mount, which scrolled the whole page.
onMounted(() => {
    document.documentElement.scrollTop = 0;
});
const width = ref('full');
const widths = [
    { value: 'full', label: 'Full' },
    { value: '640px', label: '640' },
    { value: '360px', label: '360' },
];

function remove(keys: Key[], word: string): void {
    items.value = items.value.filter((item) => !keys.includes(item.id));
    chosen.value = chosen.value.filter((id) => !keys.includes(id));
    said.value = `${word} ${keys.length}`;
}
const actions = computed<RowMenuAction[]>(() => [
    { label: 'Download', icon: DownloadIcon, handler: () => (said.value = 'Downloaded') },
    {
        label: 'Delete',
        icon: Trash2Icon,
        danger: true,
        testid: 'delete',
        handler: () => remove(chosen.value, 'Deleted'),
    },
]);
const menu = (item: BenchItem): RowMenuAction[] =>
    item.kind === 'folder'
        ? []
        : [
              { label: 'Download', handler: () => (said.value = `Downloaded ${item.name}`) },
              { label: 'Delete', danger: true, handler: () => remove([item.id], 'Deleted') },
          ];
const isFolder = (item: BenchItem): boolean => item.kind === 'folder';
const isPhoto = (item: BenchItem): boolean => item.kind === 'photo';
function drop({ key: folder, event }: { key: Key; event: DragEvent }): void {
    // A folder can be chosen, and so be among what is dragged: only photos move.
    const photos = new Set(items.value.filter(isPhoto).map(key));
    const moved = (readDragItems(event)?.items ?? [])
        .map((item) => item.id)
        .filter((id) => photos.has(id));
    remove(moved, `Moved to ${String(folder)}:`);
}

const long = ref<BenchItem[]>(benchPhotos(1, 600, 24));
const longChosen = ref<Key[]>([]);
const loadingMore = ref(false);
function more(): void {
    if (loadingMore.value || long.value.length >= 2000) return;
    loadingMore.value = true;
    setTimeout(() => {
        long.value = [...long.value, ...benchPhotos(long.value.length + 1, 200, 24)];
        loadingMore.value = false;
    }, 800);
}

const few = benchPhotos(1, 3);
const marked = ref<Key[]>(['photo-1', 'photo-3']);
const term = ref('');
const found = computed(() =>
    benchPhotos(1, 8).filter((item) => item.name.toLowerCase().includes(term.value.toLowerCase())),
);
</script>

<template>
    <FamilyPage
        family="tile-grid"
        crumb="Data · Tile grid"
        title="Tile grid"
        lead="A collection as tiles, a picture and two lines each: chosen, opened, grouped, dragged
              and windowed as the data table's rows are, with the same prop names."
    >
        <template #variants>
            <DemoBlock
                title="Photos of the bench"
                note="A press opens a tile; its box, Ctrl or Cmd, Shift and Space choose. The
                      arrows move by the drawn columns. A right press opens a photo's menu, and a
                      photo, or everything chosen, can be dropped on a folder."
            >
                <div class="mb-3">
                    <SegmentedChoice
                        v-model="width"
                        :options="widths"
                        group-label="Width of the box"
                    />
                </div>
                <div
                    data-testid="tile-demo"
                    :style="{ maxWidth: width === 'full' ? undefined : width }"
                >
                    <SelectionBar
                        :count="chosen.length"
                        :total="items.length"
                        :actions="actions"
                        :return-focus="list"
                        @clear="chosen = []"
                        @select-all="chosen = items.map(key)"
                    >
                        <div><Button>Add photos</Button></div>
                    </SelectionBar>
                    <div ref="list" class="mt-3">
                        <TileGrid
                            v-model:selected-keys="chosen"
                            aria-label="Photos of the bench"
                            :rows="items"
                            :row-key="key"
                            :row-label="label"
                            :row-actions="menu"
                            :current-key="open"
                            :group-key="(item) => item.day"
                            :row-draggable="isPhoto"
                            :can-drop="isFolder"
                            @row-activate="open = $event.id"
                            @row-drop="drop"
                        >
                            <template #preview="{ row }">
                                <img
                                    v-if="row.picture"
                                    :src="row.picture"
                                    alt=""
                                    class="size-full object-cover"
                                />
                                <InboxIcon v-else />
                            </template>
                            <template #secondary="{ row }">{{ row.note }}</template>
                        </TileGrid>
                    </div>
                    <p class="text-muted-foreground mt-3 text-xs">{{ said }}</p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A long list"
                note="Only the lines in view are drawn, headings included; 200 more arrive near the
                      end, up to 2000."
            >
                <TileGrid
                    v-model:selected-keys="longChosen"
                    aria-label="All photos"
                    virtual
                    virtual-height="28rem"
                    :rows="long"
                    :row-count="2000"
                    :row-key="key"
                    :row-label="label"
                    :group-key="(item) => item.day"
                    :loading-more="loadingMore"
                    @end-reached="more"
                >
                    <template #preview="{ row }">
                        <img :src="row.picture" alt="" class="size-full object-cover" />
                    </template>
                    <template #secondary="{ row }">{{ row.note }}</template>
                </TileGrid>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Chosen, current, and neither"
                note="The first tile is chosen, the second open, the third both."
            >
                <TileGrid
                    v-for="current in ['photo-2', 'photo-3']"
                    :key="current"
                    v-model:selected-keys="marked"
                    class="mb-3"
                    :aria-label="`Marked photos, ${current} open`"
                    :rows="few"
                    :row-key="key"
                    :row-label="label"
                    :row-actions="menu"
                    :current-key="current"
                >
                    <template #preview="{ row }">
                        <img :src="row.picture" alt="" class="size-full object-cover" />
                    </template>
                    <template #secondary="{ row }">{{ row.note }}</template>
                </TileGrid>
            </DemoBlock>
            <DemoBlock title="Loading" note="Shapes of the tiles' size hold the place.">
                <TileGrid aria-label="Loading photos" loading :rows="[]" :row-key="key" />
            </DemoBlock>
            <DemoBlock title="Empty">
                <TileGrid
                    aria-label="No photos"
                    empty-text="Photos of a repair appear here."
                    :rows="[]"
                    :row-key="key"
                />
            </DemoBlock>
            <DemoBlock title="Failed" note="In the tiles' place, and below them.">
                <TileGrid
                    aria-label="Failed photos"
                    error="The photos could not be loaded."
                    :rows="[]"
                    :row-key="key"
                    @retry="said = 'Asked again'"
                />
                <TileGrid
                    class="mt-3"
                    aria-label="Some photos"
                    error="The rest could not be loaded."
                    :rows="few"
                    :row-key="key"
                    :row-label="label"
                    @retry="said = 'Asked again'"
                />
            </DemoBlock>
        </template>

        <template #form>
            <FormField
                v-slot="{ attrs }"
                label="Search photos"
                hint="The grid stands below a field, never in one."
            >
                <SearchField v-model="term" v-bind="attrs" />
            </FormField>
            <TileGrid
                aria-label="Photos found"
                empty-text="No photo has that name."
                :rows="found"
                :row-key="key"
                :row-label="label"
            />
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;TileGrid v-model:selected-keys="chosen" :rows="photos" :row-key="(photo) => photo.id" @row-activate="open"&gt;
    &lt;template #preview="{ row }"&gt;&lt;img :src="row.src" alt="" /&gt;&lt;/template&gt;
&lt;/TileGrid&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
