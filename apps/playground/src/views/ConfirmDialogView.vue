<script setup lang="ts">
import { Button, ConfirmDialog, FormField, Input } from '@noix-dev/brix-vue';
import { nextTick, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { repairJobs } from '../fixtures/workshop';
import type { OpenState } from '../lib/measureContrast';

const headline = repairJobs[0];
const subject = `${headline?.service} · ${headline?.bike}`;

const destructive = ref(false);
const neutral = ref(false);
const running = ref(false);
const refused = ref(false);
const lastAction = ref('Nothing confirmed yet.');
const busy = ref(false);
const removing = ref(false);
const note = ref(headline?.note ?? '');

/** Stands in for a server round trip, so the busy state can be watched. */
function confirmDelete(): void {
    busy.value = true;
    setTimeout(() => {
        busy.value = false;
        running.value = false;
        lastAction.value = 'The job was deleted.';
    }, 1200);
}

/**
 * What the page hands the contrast instrument on top of the resting page. The dialog draws
 * nothing until it is open and reka teleports it to `document.body`, so without this state the
 * panel - `--popover`, a different ground from the page and in dark a lighter one - would be
 * measured as a page with no dialog on it.
 *
 * The state opens the dialog that has every coloured part at once: the destructive confirm
 * button, the warning band with its full-strength edge, the refusal text and the subject.
 *
 * It looks the surface up when the state is driven, and throws, naming the test id it looked
 * for, when it is not on the page: a state that quietly does nothing is measured as a clean
 * surface under its own name, which is worse than no answer.
 */
const MEASURED = 'confirm-dialog-measured';

const find = (): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${MEASURED}"]`);

/** Reka mounts its content through a Presence on the next tick or two; wait for it, briefly. */
async function until(present: boolean): Promise<void> {
    await nextTick();
    for (let tries = 0; tries < 20 && (find() !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const openStates: OpenState[] = [
    {
        name: 'the destructive confirmation open',
        open: async () => {
            refused.value = true;
            await until(true);
            if (find() === null) {
                throw new Error(
                    `no confirm dialog with data-testid "${MEASURED}" on the page after open`,
                );
            }
        },
        close: async () => {
            refused.value = false;
            await until(false);
        },
    },
];
</script>

<template>
    <FamilyPage
        family="confirm-dialog"
        crumb="Structure & overlays · Confirm dialog"
        title="Confirm dialog"
        :open-states="openStates"
        lead="The one question asked before something that is hard to take back. It names what is
              about to happen and to what, and has two answers. The focus starts on Cancel, so
              Enter never deletes. It does not close itself when you confirm: you do, once the
              server has agreed, and until then it can show why it refused."
    >
        <template #variants>
            <DemoBlock
                title="Destructive and neutral"
                note="A destructive confirmation paints its button with the destructive role and is
                      announced as an alert dialog. A neutral one is a plain dialog with the
                      primary button. Neither has a close cross: the two buttons are the answer,
                      and Escape is the same as Cancel."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" @click="destructive = true"> Delete the job </Button>
                    <Button variant="outline" @click="neutral = true">Change its state</Button>
                    <span class="text-muted-foreground text-sm">{{ lastAction }}</span>
                </div>

                <ConfirmDialog
                    v-model:open="destructive"
                    tone="danger"
                    title="Delete the repair job?"
                    :subject="subject"
                    description="This cannot be undone."
                    warning="The job's notes and photos are deleted with it."
                    confirm-label="Delete"
                    @confirm="
                        destructive = false;
                        lastAction = 'The job was deleted.';
                    "
                />
                <ConfirmDialog
                    v-model:open="neutral"
                    title="Mark the job as collected?"
                    :subject="subject"
                    description="The customer is told it is ready."
                    @confirm="
                        neutral = false;
                        lastAction = 'The job was marked as collected.';
                    "
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Running, and refused"
                note="While the action runs both buttons are locked and Escape does nothing, so a
                      second click cannot send a second request. The refusal is shown in place
                      with the decision still on screen; the reader can cancel or try again."
            >
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="running = true">While it runs</Button>
                    <Button variant="outline" @click="refused = true">After a refusal</Button>
                </div>

                <ConfirmDialog
                    v-model:open="running"
                    tone="danger"
                    title="Delete the repair job?"
                    :subject="subject"
                    :busy="busy"
                    confirm-label="Delete"
                    @confirm="confirmDelete"
                />
                <ConfirmDialog
                    v-model:open="refused"
                    :data-testid="MEASURED"
                    tone="danger"
                    title="Delete the repair job?"
                    :subject="subject"
                    description="This cannot be undone."
                    warning="The job's notes and photos are deleted with it."
                    error="A job with parts on order cannot be deleted."
                    confirm-label="Delete"
                    @confirm="refused = true"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Beside a form's own buttons"
                note="The usual place: a destructive action at the foot of an edit form, kept apart
                      from Save. The confirmation covers the form while it asks."
            >
                <FormField v-slot="{ id }" label="Job note">
                    <Input :id="id" v-model="note" />
                </FormField>
                <div class="mt-3 flex justify-between gap-2">
                    <Button variant="outline" @click="removing = true">Delete the job</Button>
                    <Button>Save</Button>
                </div>
                <ConfirmDialog
                    v-model:open="removing"
                    tone="danger"
                    title="Delete the repair job?"
                    :subject="subject"
                    confirm-label="Delete"
                    @confirm="removing = false"
                />
            </DemoBlock>
        </template>

        <template #usage>
            <pre
                class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
            ><code>&lt;ConfirmDialog
  v-model:open="open"
  tone="danger"
  title="Delete the repair job?"
  subject="Brake service · Road bike"
  :busy="deleting"
  :error="refusal"
  @confirm="remove"
/&gt;</code></pre>
        </template>
    </FamilyPage>
</template>
