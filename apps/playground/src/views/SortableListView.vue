<script setup lang="ts">
import {
    Button,
    Card,
    CardContent,
    Checkbox,
    FormField,
    PopoverPanel,
    SortableList,
    type SortableItem,
} from '@noix-dev/brix-vue';
import { computed, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

const steps = ref<SortableItem[]>([
    { id: 'frame', label: 'Inspect frame' },
    { id: 'wheels', label: 'True wheels' },
    { id: 'lube', label: 'Lube chain' },
    { id: 'brakes', label: 'Adjust brakes' },
    { id: 'ride', label: 'Test ride' },
]);
const keyboardOnly = ref<SortableItem[]>(steps.value.slice());

const COLUMNS = [
    { id: 'job', label: 'Job', fixed: true },
    { id: 'customer', label: 'Customer' },
    { id: 'status', label: 'Status' },
    { id: 'bike', label: 'Bike' },
    { id: 'due', label: 'Due' },
    { id: 'mechanic', label: 'Mechanic' },
];
const columnOrder = ref(COLUMNS.map((column) => column.id));
const visible = ref<Record<string, boolean>>({
    job: true,
    customer: true,
    status: false,
    bike: true,
    due: true,
    mechanic: true,
});
// A hidden column keeps its place: the list only says so in the handle's name.
const columns = computed<SortableItem[]>(() =>
    columnOrder.value.map((id) => {
        const column = COLUMNS.find((entry) => entry.id === id)!;
        return visible.value[id] ? column : { ...column, note: 'hidden' };
    }),
);
const menuOpen = ref(false);

const cardSteps = ref<SortableItem[]>([
    { id: 'quote', label: 'Send the quote' },
    { id: 'parts', label: 'Order the parts' },
    { id: 'repair', label: 'Repair' },
    { id: 'call', label: 'Call the customer' },
]);
</script>

<template>
    <FamilyPage
        family="sortable-list"
        crumb="Data · Sortable list"
        title="Sortable list"
        lead="A list a person puts in order. Each row has a handle: Space or Enter picks the item up,
              the arrow keys move it, Space or Enter drops it and Escape puts it back. Optional move
              buttons do the same one place at a time. The order is the caller's: items in, the new
              order out. A pointer drags a row by its handle the same way: a drop line shows where it
              lands, and Escape puts it back."
    >
        <template #variants>
            <DemoBlock
                title="Repair checklist"
                note="On a card, rows are divided by a `--border` rule. A picked-up row takes a 2px
                      `--primary` edge and a shadow and no wash, and the hint bar shows under the
                      list while it is carried. The move buttons are disabled at the ends."
            >
                <Card class="max-w-md">
                    <CardContent>
                        <SortableList
                            :items="steps"
                            label="Repair checklist"
                            move-buttons
                            @reorder="(next) => (steps = next)"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>

            <DemoBlock
                title="By the handle only"
                note="Without `moveButtons` the handle is the one control of a row. Tab to a handle,
                      press Space, move with the arrows, Home or End, and press Space again. Or drag
                      the handle: the row stays as a ghost at 40%, a copy follows the pointer, and a
                      2px `--primary` line marks where it lands."
            >
                <Card class="max-w-md">
                    <CardContent>
                        <SortableList
                            :items="keyboardOnly"
                            label="Repair checklist, by the handle"
                            @reorder="(next) => (keyboardOnly = next)"
                        />
                    </CardContent>
                </Card>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="In a popover panel: the column menu"
                note="`surface='popover'` draws no rules. Job is fixed: a lock instead of a handle, no
                      move buttons, and nothing passes it. Status is hidden and keeps its place; its
                      name is drawn in `--muted-foreground`. The checkboxes keep working, and a drop
                      or an Escape while carrying leaves the panel open."
            >
                <PopoverPanel v-model:open="menuOpen">
                    <template #trigger>
                        <Button variant="outline">Columns</Button>
                    </template>
                    <template #panel>
                        <SortableList
                            class="w-72"
                            :items="columns"
                            label="Column order"
                            surface="popover"
                            move-buttons
                            @reorder="(next) => (columnOrder = next.map((column) => column.id))"
                        >
                            <template #item="{ item }">
                                <Checkbox
                                    :model-value="visible[item.id] ?? false"
                                    :disabled="item.fixed"
                                    :aria-label="`Show ${item.label}`"
                                    @update:model-value="
                                        (value) => (visible = { ...visible, [item.id]: value })
                                    "
                                />
                                <span
                                    :class="visible[item.id] ? undefined : 'text-muted-foreground'"
                                    >{{ item.label }}</span
                                >
                            </template>
                        </SortableList>
                    </template>
                </PopoverPanel>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form"
                note="A field's label names the list through `label`, the way a radio group takes its
                      `groupLabel`: a list is not a labelable element."
            >
                <div class="max-w-md">
                    <FormField label="Order of the job card">
                        <template #default>
                            <SortableList
                                :items="cardSteps"
                                label="Order of the job card"
                                @reorder="(next) => (cardSteps = next)"
                            />
                        </template>
                        <template #note>The job card prints the steps in this order.</template>
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;SortableList
    :items="steps"
    label="Repair checklist"
    move-buttons
    @reorder="(next) => (steps = next)"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
