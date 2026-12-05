<script setup lang="ts">
import { AutoFillDialog, Button, FormField, Input } from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import type { OpenState } from '../lib/measureContrast';

/**
 * The dialog knows nothing about where its entries come from or what becomes of them, so this
 * page stands in for the application: it owns the entries, the labels already taken, the save
 * that runs after a confirm, and the failure that a refusal reports. The workshop vocabulary
 * (services, spare parts) belongs to the page; the dialog is given plain `{ value, label }`.
 */
const SERVICES = [
    { value: 's-1', label: 'Brake bleed' },
    { value: 's-2', label: 'Wheel truing' },
    { value: 's-3', label: 'Chain replacement' },
    { value: 's-4', label: 'Gear indexing' },
    { value: 's-5', label: 'Full inspection' },
    { value: 's-6', label: 'Tyre and tube' },
];

const PARTS = [
    { value: 'p-1', label: 'Brake pads' },
    { value: 'p-2', label: 'Inner tube 28"' },
    { value: 'p-3', label: 'Chain, 11-speed' },
    { value: 'p-4', label: 'Bar tape' },
    { value: 'p-5', label: 'Cassette 11-34' },
];

const LABELS = {
    cancelLabel: 'Cancel',
    confirmLabel: (count: number) => `Add ${count} to the bill`,
    alreadyLabel: 'already on the bill',
    emptyLabel: 'Nothing on the shelf matches.',
};

const singleOpen = ref(false);
const multipleOpen = ref(false);
const picked = ref('Nothing picked yet.');
const service = ref('');
const bill = ref<string[]>(['Chain, 11-speed']);
const busy = ref(false);
const error = ref<string | null>(null);
const dialog = ref<InstanceType<typeof AutoFillDialog> | null>(null);

function pick(label: string): void {
    picked.value = `Picked: ${label}`;
    service.value = label;
}

/** Stands in for the save: the caller closes the dialog, or keeps it open with a refusal. */
function confirm(labels: string[]): void {
    busy.value = true;
    error.value = null;
    setTimeout(() => {
        busy.value = false;
        const refused = labels.filter((label) => label.startsWith('Cassette'));
        const taken = labels.filter((label) => !refused.includes(label));
        bill.value = [...bill.value, ...taken];
        if (refused.length > 0) {
            error.value = `Not added, the shelf is empty: ${refused.join(', ')}`;
            dialog.value?.setTicked(refused);
            return;
        }
        multipleOpen.value = false;
    }, 600);
}

function openMultiple(): void {
    error.value = null;
    multipleOpen.value = true;
}

const REFUSAL = 'Not added, the shelf is empty: Cassette 11-34';

function openRefused(): void {
    multipleOpen.value = true;
    error.value = REFUSAL;
}

const find = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

async function until(present: boolean, testid: string): Promise<void> {
    await nextTick();
    for (let tries = 0; tries < 20 && (find(testid) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

function opening(name: string, set: () => void, undo: () => void): OpenState {
    return {
        name,
        open: async () => {
            set();
            await until(true, 'autofill-search');
            if (find('autofill-search') === null) {
                throw new Error('no element with data-testid "autofill-search" after open');
            }
        },
        close: async () => {
            undo();
            await until(false, 'autofill-search');
        },
    };
}

/**
 * Both dialogs are absent until opened and reka teleports them to the body, so without a
 * declared state the walk measures a page with no dialog on it. The multiple shape is
 * declared with its refusal showing, which is the one text the single shape does not have.
 */
const openStates: OpenState[] = [
    opening(
        'the single dialog',
        () => {
            singleOpen.value = true;
        },
        () => {
            singleOpen.value = false;
        },
    ),
    opening(
        'the multiple dialog with a refusal',
        () => {
            error.value = REFUSAL;
            multipleOpen.value = true;
        },
        () => {
            multipleOpen.value = false;
            error.value = null;
        },
    ),
];
</script>

<template>
    <FamilyPage
        family="autofill"
        crumb="Application · Autofill"
        title="Autofill"
        :open-states="openStates"
        lead="A searchable list of entries in a dialog. One pick hands back the clicked label and
              asks to close; several hands back the ticked labels on confirm and leaves the
              closing to the caller, so a refusal can keep it open with the rest still ticked.
              Every string enters by prop, so two pickers on one screen can word themselves
              differently."
    >
        <template #variants>
            <DemoBlock
                title="One pick"
                note="A click takes the label and closes. A label that is already taken is shown
                      but cannot be picked; the comparison trims and ignores case."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" @click="singleOpen = true">Pick a service</Button>
                    <span class="text-muted-foreground text-sm">{{ picked }}</span>
                </div>
                <AutoFillDialog
                    v-model:open="singleOpen"
                    title="Pick a service"
                    hint="One service per job. Click to take it."
                    :entries="SERVICES"
                    :disabled-labels="['  full INSPECTION ']"
                    search-placeholder="Search services …"
                    cancel-label="Cancel"
                    :confirm-label="(count: number) => `Take ${count}`"
                    already-label="booked"
                    empty-label="No service matches."
                    @pick="pick"
                />
            </DemoBlock>

            <DemoBlock
                title="Several, with a limit"
                note="Ticks stay until confirm. At the limit the unticked entries lock and the
                      ticked ones stay reachable, so one can be swapped. Confirm waits for the
                      caller: this page saves for a moment, then closes, or keeps the dialog open
                      with a refusal and only the failed entry ticked again (the cassette)."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" @click="openMultiple"
                        >Add parts from the shelf</Button
                    >
                    <span class="text-muted-foreground text-sm">
                        On the bill: {{ bill.join(', ') }}
                    </span>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Empty and refused"
                note="The first button opens the populated shelf; type a search that matches nothing to
                      draw the empty line. The second opens it with a refusal showing."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" @click="openMultiple">Open the shelf</Button>
                    <Button variant="outline" @click="openRefused">Open with a refusal</Button>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Inside a job form"
                note="The dialog's buttons never submit a surrounding form. The service field is
                      filled from the single picker, the bill from the multiple one. Open the shelf
                      from here and confirm to see the saving state: the stand-in save runs for 600 ms, during
                      which both buttons lock and the dialog will not close, so a failure report
                      cannot be swallowed."
            >
                <form class="grid max-w-xl gap-3" @submit.prevent>
                    <FormField v-slot="{ id }" label="Service">
                        <div class="flex gap-2">
                            <Input :id="id" v-model="service" class="flex-1" />
                            <Button type="button" variant="outline" @click="singleOpen = true">
                                From the list
                            </Button>
                        </div>
                    </FormField>
                    <FormField v-slot="{ id }" label="Parts on the bill">
                        <div class="flex gap-2">
                            <Input
                                :id="id"
                                :model-value="bill.join(', ')"
                                readonly
                                class="flex-1"
                            />
                            <Button type="button" variant="outline" @click="openMultiple">
                                From the shelf
                            </Button>
                        </div>
                    </FormField>
                </form>
                <AutoFillDialog
                    ref="dialog"
                    v-model:open="multipleOpen"
                    multiple
                    title="Add parts from the shelf"
                    hint="Several can be ticked, three at most."
                    :entries="PARTS"
                    :disabled-labels="bill"
                    :limit-left="3"
                    :busy="busy"
                    :error="error"
                    search-placeholder="Search the shelf …"
                    v-bind="LABELS"
                    @confirm="confirm"
                />
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;AutoFillDialog v-model:open="open" multiple title="…" :entries="[{ value, label }]"
  :disabled-labels="alreadyTaken" :limit-left="3" :busy="saving" :error="refusal"
  search-placeholder="…" cancel-label="…" :confirm-label="(n) =&gt; …"
  already-label="…" empty-label="…" @confirm="(labels) =&gt; save(labels)" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
