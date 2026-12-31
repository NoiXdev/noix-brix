<script setup lang="ts">
import { rowErrorsFromPaths } from '@noix-dev/brix-core';
import {
    Button,
    FormField,
    Input,
    KeyValueRows,
    RepeatableRows,
    SwitchField,
    type KeyValueRow,
    type RepeatableRowsColumn,
    type RowErrors,
} from '@noix-dev/brix-vue';
import { ref, shallowRef } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

interface Part {
    name: string;
    qty: string;
}

const specs = ref<KeyValueRow[]>([
    { key: 'frame size', value: '56 cm' },
    { key: 'wheel', value: '28 in' },
    { key: 'gears', value: '2 x 11' },
]);

const PART_COLUMNS: RepeatableRowsColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'qty', label: 'Quantity', width: '7rem' },
];
const parts = ref<Part[]>([
    { name: 'Brake pads', qty: '2' },
    { name: 'Chain', qty: '1' },
]);
const createPart = (): Part => ({ name: '', qty: '' });
const partEmpty = (part: Part) => part.name.trim() === '' && part.qty.trim() === '';
const checkParts = (rows: Part[]): (RowErrors | undefined)[] =>
    rows.map((part) =>
        part.qty !== '' && !/^\d+$/.test(part.qty)
            ? { fields: { qty: 'Use a whole number.' } }
            : undefined,
    );

interface OrderedPart extends Part {
    order: boolean;
    note: string;
}
const ordered = ref<OrderedPart[]>([
    { name: 'Brake pads', qty: '2', order: false, note: '' },
    { name: 'Chain', qty: '3', order: false, note: '' },
    {
        name: 'Inner tube',
        qty: '1',
        order: true,
        note: 'The 700c ones with the long valve, for the rear wheel.',
    },
]);
const createOrdered = (): OrderedPart => ({ name: '', qty: '', order: false, note: '' });
const orderedEmpty = (part: OrderedPart) => partEmpty(part) && !part.order && part.note === '';
// Held in state: a new object shows the stockroom's answer again, the same one does not.
const stockAnswer = shallowRef<Record<number, RowErrors>>({});
function checkStock(): void {
    stockAnswer.value = rowErrorsFromPaths(
        {
            'parts.1.qty': ['Only 2 in stock.'],
            'parts.2.note': ['Keep the note under 40 characters.'],
        },
        'parts',
    );
}

const duplicates = ref<KeyValueRow[]>([
    { key: 'frame size', value: '56 cm' },
    { key: 'frame size', value: '58 cm' },
]);
const checkNames = (rows: KeyValueRow[]): (RowErrors | undefined)[] =>
    rows.map((row, index) =>
        row.key !== '' && rows.findIndex((other) => other.key === row.key) !== index
            ? { fields: { key: 'Each name is used once.' } }
            : undefined,
    );

const OLD_NOTE = 'saddle height=71 cm\nhandlebar tape, black';
const fitted = ref<KeyValueRow[]>([
    { key: 'frame', value: 'steel, 56 cm' },
    { key: 'bell', value: 'brass' },
]);
const canRemoveFitting = (row: KeyValueRow) =>
    row.key !== 'frame' || 'The frame comes with the bike.';

const oldNote = ref<KeyValueRow[]>([]);
const oldNoteView = ref<'rows' | 'text'>('text');

const stackedParts = ref<Part[]>([
    { name: 'Chain, 11-speed', qty: '1' },
    { name: 'Brake pads', qty: 'two' },
]);

const checklist = ref<KeyValueRow[]>([
    { key: 'brakes', value: 'checked' },
    { key: 'chain', value: 'oiled' },
]);

const lockCodes = ref<KeyValueRow[]>([
    { key: 'cargo bike', value: '4711' },
    { key: 'tandem', value: '0815' },
]);

const empty = ref<KeyValueRow[]>([]);
const required = ref<KeyValueRow[]>([]);
</script>

<template>
    <FamilyPage
        family="repeatable-rows"
        crumb="Controls · Repeatable rows"
        title="Repeatable rows"
        lead="Rows a person adds and removes. RepeatableRows draws the caller's controls on one grid;
              KeyValueRows is the built-in name and value pair, with a text view. Add focuses the new
              row, remove moves the focus to the row that took its place, and both are announced."
    >
        <template #variants>
            <DemoBlock
                title="Bike specs, with a text view"
                note="`textView` adds the switch: one `name=value` row per line. A line without `=` is
                      refused under the text, the text is kept and the Rows view stays locked until
                      it reads."
            >
                <div class="max-w-xl">
                    <FormField label="Bike specs">
                        <template #default="{ attrs }">
                            <KeyValueRows
                                v-model="specs"
                                label="Bike specs"
                                text-view
                                :aria-labelledby="attrs['aria-labelledby']"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Parts on a job"
                note="The caller's own controls, a handle before each row (`reorder`), at least one row
                      and at most five. A quantity that is not a whole number is refused under its
                      field. Drag a handle, or press Space on it and use the arrows: a dragged row
                      stays as a ghost at 40%, and a 2px `--primary` line in the gap marks where it
                      lands. A move-up and a move-down button before the remove button
                      (`moveButtons`) move a row one place per press. With `?touch` the handle, move
                      and remove tracks grow to their 48px buttons."
            >
                <div class="max-w-xl">
                    <FormField label="Parts">
                        <template #default="{ attrs }">
                            <RepeatableRows
                                v-model="parts"
                                :columns="PART_COLUMNS"
                                :create="createPart"
                                :is-empty="partEmpty"
                                :row-label="(part: Part) => part.name"
                                :validate="checkParts"
                                :min="1"
                                :max="5"
                                reorder
                                move-buttons
                                :aria-labelledby="attrs['aria-labelledby']"
                            >
                                <template #row="{ row, update, field }">
                                    <Input
                                        v-bind="field('name')"
                                        :model-value="row.name"
                                        @update:model-value="
                                            (name: string | number) =>
                                                update({ ...row, name: String(name) })
                                        "
                                    />
                                    <Input
                                        v-bind="field('qty')"
                                        :model-value="row.qty"
                                        inputmode="numeric"
                                        @update:model-value="
                                            (qty: string | number) =>
                                                update({ ...row, qty: String(qty) })
                                        "
                                    />
                                </template>
                            </RepeatableRows>
                        </template>
                    </FormField>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Parts with a note and the stockroom's answer"
                note="The `details` slot draws a line under each row's cells, as wide as its columns:
                      here a switch and, when it is on, the fitter's note, named by
                      `field('note', 'Fitter’s note')`. Check stock hands the stockroom's answer to
                      `errors`, read from its flat keys by core's `rowErrorsFromPaths`. Each message
                      stays until its row changes."
            >
                <div class="grid max-w-xl gap-3">
                    <FormField label="Parts to order">
                        <template #default="{ attrs }">
                            <RepeatableRows
                                v-model="ordered"
                                :columns="PART_COLUMNS"
                                :create="createOrdered"
                                :is-empty="orderedEmpty"
                                :row-label="(part: OrderedPart) => part.name"
                                :errors="stockAnswer"
                                :aria-labelledby="attrs['aria-labelledby']"
                            >
                                <template #row="{ row, update, field }">
                                    <Input
                                        v-bind="field('name')"
                                        :model-value="row.name"
                                        @update:model-value="
                                            (name: string | number) =>
                                                update({ ...row, name: String(name) })
                                        "
                                    />
                                    <Input
                                        v-bind="field('qty')"
                                        :model-value="row.qty"
                                        inputmode="numeric"
                                        @update:model-value="
                                            (qty: string | number) =>
                                                update({ ...row, qty: String(qty) })
                                        "
                                    />
                                </template>
                                <template #details="{ row, update, field }">
                                    <div class="grid gap-2">
                                        <SwitchField
                                            :model-value="row.order"
                                            size="sm"
                                            side="start"
                                            :label="
                                                field('order', 'Order from the supplier')[
                                                    'aria-label'
                                                ]
                                            "
                                            @update:model-value="
                                                (order: boolean) => update({ ...row, order })
                                            "
                                        />
                                        <Input
                                            v-if="row.order"
                                            v-bind="field('note', 'Fitter’s note')"
                                            :model-value="row.note"
                                            @update:model-value="
                                                (note: string | number) =>
                                                    update({ ...row, note: String(note) })
                                            "
                                        />
                                    </div>
                                </template>
                            </RepeatableRows>
                        </template>
                    </FormField>
                    <div>
                        <Button type="button" variant="outline" size="sm" @click="checkStock">
                            Check stock
                        </Button>
                    </div>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A name used twice"
                note="Duplicate names are the caller's to refuse: `validate` marks the second one."
            >
                <div class="max-w-xl">
                    <KeyValueRows
                        v-model="duplicates"
                        label="Shop settings"
                        :validate="checkNames"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="No rows yet"
                note="The empty state's dashed edge holds the add button, the only control."
            >
                <div class="max-w-xl">
                    <KeyValueRows
                        v-model="empty"
                        label="Extra fittings"
                        empty-text="No fittings yet."
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A row that must stay"
                note="`canRemove` locks single rows. A text disables the remove button with that
                      reason, shown on hover and on focus; `false` disables it without one. `addLabel` says what the add button adds, and
                      `itemLabel` names a row in what is announced (Fitting 3 added)."
            >
                <div class="max-w-xl">
                    <KeyValueRows
                        v-model="fitted"
                        label="Fitted parts"
                        add-label="Add a fitting"
                        item-label="Fitting"
                        :can-remove="canRemoveFitting"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A stored text that cannot be read"
                note="`defaultText` hands over a stored text that is not `name=value` lines, and `view` says
                      which view is shown. The text is kept with its message until it reads."
            >
                <div class="grid max-w-xl gap-2">
                    <KeyValueRows
                        v-model="oldNote"
                        v-model:view="oldNoteView"
                        label="Old workshop note"
                        text-view
                        :default-text="OLD_NOTE"
                    />
                    <p class="text-muted-foreground text-xs">
                        Shown as {{ oldNoteView === 'text' ? 'text' : 'rows' }}.
                    </p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Values that must not show"
                note="`maskValues` draws the values as password fields. A row is named by its name alone and
                      there is no text view."
            >
                <div class="max-w-xl">
                    <KeyValueRows
                        v-model="lockCodes"
                        label="Lock codes"
                        key-label="Bike"
                        value-label="Code"
                        mask-values
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="A visible label"
                note="`showLabel` draws `label` over the rows, in the look of a form field's label. It names
                      the group, and stays over the text and over an empty list."
            >
                <div class="max-w-xl">
                    <KeyValueRows
                        v-model="checklist"
                        label="Checks before pick-up"
                        show-label
                        text-view
                        key-label="Check"
                        value-label="Result"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Rows stacked in a narrow field"
                note="`stackBelow` measures the field, here 343px wide: each row is a block with its number,
                      its fields under their columns' labels, and its buttons at the foot. The caller
                      draws one element per column."
            >
                <div class="max-w-[343px]">
                    <RepeatableRows
                        v-model="stackedParts"
                        label="Parts for this repair"
                        show-label
                        stack-below="sm"
                        :columns="PART_COLUMNS"
                        :create="createPart"
                        :is-empty="partEmpty"
                        :row-label="(part: Part) => part.name"
                        :validate="checkParts"
                        reorder
                        move-buttons
                    >
                        <template #row="{ row, update, field }">
                            <Input
                                v-bind="field('name')"
                                :model-value="row.name"
                                @update:model-value="
                                    (name: string | number) =>
                                        update({ ...row, name: String(name) })
                                "
                            />
                            <Input
                                v-bind="field('qty')"
                                :model-value="row.qty"
                                inputmode="numeric"
                                @update:model-value="
                                    (qty: string | number) => update({ ...row, qty: String(qty) })
                                "
                            />
                        </template>
                    </RepeatableRows>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="In a form"
                note="The field's own error (at least one row) is the caller's `FormField` error."
            >
                <div class="max-w-xl">
                    <FormField
                        label="Measurements"
                        :error="required.length === 0 ? 'Add at least one measurement.' : undefined"
                    >
                        <template #default="{ attrs }">
                            <KeyValueRows
                                v-model="required"
                                label="Measurements"
                                key-label="Measure"
                                value-label="Reading"
                                :aria-labelledby="attrs['aria-labelledby']"
                            />
                        </template>
                    </FormField>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;KeyValueRows v-model="specs" label="Bike specs" text-view /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
