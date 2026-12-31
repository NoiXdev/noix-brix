<script setup lang="ts">
import {
    Button,
    CheckboxField,
    FormField,
    SearchField,
    SelectionBar,
    SegmentedChoice,
    type RowMenuAction,
} from '@noix-dev/brix-vue';
import { CopyIcon, DownloadIcon, FileTextIcon, Trash2Icon } from '@noix-dev/brix-vue/icons';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const parts = ['Brake lever', 'Chain, 11-speed', 'Inner tube, 28 inch', 'Rim tape', 'Bell'];
const chosen = ref<string[]>([]);
const list = ref<HTMLElement | null>(null);
const term = ref('');
const width = ref('full');
const widths = [
    { value: 'full', label: 'Full' },
    { value: '640px', label: '640' },
    { value: '420px', label: '420' },
];
const busy = ref(false);
const said = ref('');

const actions = computed<RowMenuAction[]>(() => [
    {
        label: 'Print labels',
        icon: FileTextIcon,
        busy: busy.value,
        testid: 'print',
        handler: () => {
            busy.value = true;
            setTimeout(() => (busy.value = false), 3000);
        },
    },
    {
        label: 'Move to shelf',
        icon: CopyIcon,
        testid: 'move',
        children: [
            { label: 'Shelf A', handler: () => (said.value = 'Moved to shelf A') },
            { label: 'Shelf B', handler: () => (said.value = 'Moved to shelf B') },
        ],
    },
    {
        label: 'Order again',
        testid: 'order',
        disabled: chosen.value.length > 2,
        hint: chosen.value.length > 2 ? 'Order two parts at a time' : undefined,
        handler: () => (said.value = 'Ordered'),
    },
    { label: 'Stock list', icon: DownloadIcon, href: '/table', testid: 'stock' },
    {
        label: 'Delete',
        icon: Trash2Icon,
        danger: true,
        testid: 'delete',
        handler: () => {
            said.value = `Deleted ${chosen.value.length}`;
            chosen.value = [];
        },
    },
]);

function toggle(part: string, on: boolean): void {
    chosen.value = on ? [...chosen.value, part] : chosen.value.filter((name) => name !== part);
}

const idle = (): void => {};
const states: RowMenuAction[] = [
    { label: 'Print labels', icon: FileTextIcon, busy: true, handler: idle },
    { label: 'Order again', disabled: true, hint: 'A closed order cannot change', handler: idle },
    { label: 'Copy', icon: CopyIcon, hint: 'Copies the part numbers', handler: idle },
    { label: 'Delete', icon: Trash2Icon, danger: true, handler: idle },
];
</script>

<template>
    <FamilyPage
        family="selection-bar"
        crumb="Controls · Selection bar"
        title="Selection bar"
        lead="A bar for what is selected, in any view: the count, clear and the actions that fit. It
              stands in the toolbar's place at the same height, and on a phone at the foot of the
              window."
    >
        <template #variants>
            <DemoBlock
                title="In the toolbar's place"
                note="Tick a part: the bar takes the toolbar's place and nothing below it moves.
                      Narrow the box and the last actions fold into the menu. Below 640px the bar
                      stands at the foot of the window and the toolbar stays."
            >
                <div class="mb-3">
                    <SegmentedChoice
                        v-model="width"
                        :options="widths"
                        group-label="Width of the box"
                    />
                </div>
                <div
                    data-testid="selection-demo"
                    :style="{ maxWidth: width === 'full' ? undefined : width }"
                >
                    <SelectionBar
                        :count="chosen.length"
                        :total="parts.length"
                        :actions="actions"
                        :return-focus="list"
                        @clear="chosen = []"
                        @select-all="chosen = [...parts]"
                    >
                        <div class="flex items-center gap-2">
                            <SearchField v-model="term" aria-label="Search parts" class="w-56" />
                            <Button class="ms-auto">New part</Button>
                        </div>
                    </SelectionBar>
                    <div ref="list" class="mt-3 grid gap-2">
                        <CheckboxField
                            v-for="part in parts"
                            :key="part"
                            :label="part"
                            :model-value="chosen.includes(part)"
                            @update:model-value="toggle(part, $event === true)"
                        />
                    </div>
                    <p class="text-muted-foreground mt-3 text-xs">{{ said }}</p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Busy, disabled with a reason, a note, danger"
                note="A busy action keeps its strength and refuses presses. A reason and a note are
                      tooltips."
            >
                <SelectionBar :count="3" :total="214" :actions="states" :dock-below="false" />
            </DemoBlock>
            <DemoBlock
                title="Folded"
                note="In the menu a running row shows its spinner and a reason is the second line."
            >
                <div class="max-w-96">
                    <SelectionBar
                        :count="12"
                        :total="214"
                        :actions="states"
                        :dock-below="false"
                        @select-all="idle"
                    />
                </div>
            </DemoBlock>
            <DemoBlock title="No total" note="The count alone.">
                <SelectionBar :count="3" :actions="states.slice(2)" :dock-below="false" />
            </DemoBlock>
        </template>

        <template #form>
            <FormField
                v-slot="{ attrs }"
                label="Search parts"
                hint="The bar stands beside a field, never in one."
            >
                <SearchField v-model="term" v-bind="attrs" />
            </FormField>
            <SelectionBar :count="2" :actions="states.slice(2)" :dock-below="false" />
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;SelectionBar :count="chosen.length" :actions="actions" :return-focus="list" @clear="chosen = []"&gt;
    &lt;Toolbar /&gt;
&lt;/SelectionBar&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
