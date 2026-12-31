<script setup lang="ts">
import { Button, ConfirmDialog, FormField, Input } from '@noix-dev/brix-vue';
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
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
const ending = ref(false);
const secondFactor = ref(false);
const signingOut = ref(false);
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

/** What goes with a job, looked up as the dialog opens: the page's answer, or none. */
const checking = ref(false);
const checkPending = ref(false);
const consequence = ref<string>();
let lookup: ReturnType<typeof setTimeout> | undefined;

function askWithLookup(answer?: string): void {
    checking.value = true;
    checkPending.value = true;
    consequence.value = undefined;
    lookup = setTimeout(() => {
        checkPending.value = false;
        consequence.value = answer;
    }, 2000);
}
// Closing the dialog drops the lookup, and so does leaving the page.
watch(checking, (now) => {
    if (!now) clearTimeout(lookup);
});
onBeforeUnmount(() => clearTimeout(lookup));

const JOBS = 38;
const archiving = ref(false);
const archiveBusy = ref(false);
const archiveProgress = ref<number | null>(0);
const archiveLabel = ref(`0 of ${JOBS}`);
const waiting = ref(false);
const waitingBusy = ref(false);

/** Every timer a demo starts, so that leaving the page stops the simulated work. */
const timers = new Set<ReturnType<typeof setTimeout>>();
onBeforeUnmount(() => {
    for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
    }
    timers.clear();
});

function setArchive(done: number): void {
    archiveProgress.value = done / JOBS;
    archiveLabel.value = `${done} of ${JOBS}`;
}

/**
 * Stands in for a batch on the server: it is the page, not the dialog, that sets `busy`, feeds
 * `progress` and `progressLabel`, and closes the dialog when the work is done.
 */
function archiveJobs(): void {
    if (archiveBusy.value) return;
    archiveBusy.value = true;
    setArchive(0);
    let done = 0;
    const id = setInterval(() => {
        done += 1;
        setArchive(done);
        if (done < JOBS) return;
        clearInterval(id);
        timers.delete(id);
        // One beat on a full line before the dialog goes.
        const end = setTimeout(() => {
            timers.delete(end);
            archiveBusy.value = false;
            archiving.value = false;
            lastAction.value = `${JOBS} collected jobs were archived.`;
        }, 400);
        timers.add(end);
    }, 80);
    timers.add(id);
}

/** The count in flight, so that closing the dialog can abandon it. */
let shelfCount: ReturnType<typeof setTimeout> | null = null;

/**
 * The same, with no length to report: the line sweeps until the answer comes. The dialog keeps
 * Cancel live while it runs (`cancel-while-busy`), and closing it abandons the count.
 */
function checkShelf(): void {
    if (waitingBusy.value) return;
    waitingBusy.value = true;
    const end = setTimeout(() => {
        timers.delete(end);
        shelfCount = null;
        waitingBusy.value = false;
        waiting.value = false;
        lastAction.value = 'The shelf count matches the books.';
    }, 2500);
    shelfCount = end;
    timers.add(end);
}

watch(waiting, (now) => {
    if (now || shelfCount === null) return;
    clearTimeout(shelfCount);
    timers.delete(shelfCount);
    shelfCount = null;
    waitingBusy.value = false;
    lastAction.value = 'The shelf count was abandoned.';
});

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
const CHECKING = 'confirm-dialog-checking';
const BATCH = 'confirm-dialog-batch';

const find = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

/** Reka mounts its content through a Presence on the next tick or two; wait for it, briefly. */
async function until(testid: string, present: boolean): Promise<void> {
    await nextTick();
    for (let tries = 0; tries < 20 && (find(testid) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

const openStates: OpenState[] = [
    {
        name: 'the destructive confirmation open',
        open: async () => {
            refused.value = true;
            await until(MEASURED, true);
            if (find(MEASURED) === null) {
                throw new Error(
                    `no confirm dialog with data-testid "${MEASURED}" on the page after open`,
                );
            }
        },
        close: async () => {
            refused.value = false;
            await until(MEASURED, false);
        },
    },
    // The lookup held with no timer behind it: the placeholder and the held button.
    {
        name: 'the dialog while its consequences load',
        open: async () => {
            checking.value = true;
            checkPending.value = true;
            await until(CHECKING, true);
            if (find(CHECKING) === null) {
                throw new Error(
                    `no confirm dialog with data-testid "${CHECKING}" on the page after open`,
                );
            }
        },
        close: async () => {
            checking.value = false;
            checkPending.value = false;
            await until(CHECKING, false);
        },
    },
    // The batch dialog held part-way, with no timer behind it: the line is `--primary` on its
    // track, drawn only while `busy`, and a running batch would still be moving while the walk
    // reads. Nobody can reach this state from a button, so nobody is left behind a locked dialog.
    {
        name: 'the busy dialog at 12 of 38',
        open: async () => {
            archiving.value = true;
            archiveBusy.value = true;
            setArchive(12);
            await until(BATCH, true);
            if (find(BATCH) === null) {
                throw new Error(
                    `no confirm dialog with data-testid "${BATCH}" on the page after open`,
                );
            }
        },
        close: async () => {
            archiveBusy.value = false;
            archiving.value = false;
            await until(BATCH, false);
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
              server has agreed, and until then it can show why it refused. While it is busy it
              can also show how far the work has come, or that it is still going, and you close
              it when the work ends."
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
                title="A note beside the warning"
                note="Advice that is neither the description nor a consequence of confirming goes
                      in a note: neutral in every tone, after the warning and before a refusal,
                      one paragraph per string. A screen reader hears it with the description
                      when the dialog opens. A description that names what it acts on in bold
                      goes in the default slot, in the description's ink."
            >
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="ending = true">End the session</Button>
                    <Button variant="outline" @click="secondFactor = true">
                        Require a second factor
                    </Button>
                    <Button variant="outline" @click="signingOut = true"
                        >Sign out the tablet</Button
                    >
                </div>

                <ConfirmDialog
                    v-model:open="ending"
                    title="End this session?"
                    subject="Front desk tablet · Workshop"
                    description="The tablet is signed out right away and has to sign in again."
                    note="If you do not recognise this device, end the session and change your password."
                    confirm-label="End session"
                    @confirm="ending = false"
                />
                <ConfirmDialog
                    v-model:open="secondFactor"
                    title="Require a second factor?"
                    description="You are signed out now and sign in again with your password and a code."
                    :note="[
                        'The setting itself is saved.',
                        'If you have no second factor yet, set one up before you sign out.',
                    ]"
                    confirm-label="Turn on"
                    @confirm="secondFactor = false"
                />
                <ConfirmDialog
                    v-model:open="signingOut"
                    title="Sign out this device?"
                    note="If you do not recognise this device, sign it out and change your password."
                    confirm-label="Sign out"
                    @confirm="signingOut = false"
                >
                    <strong>Front desk tablet</strong> is signed out right away and has to sign in
                    again.
                </ConfirmDialog>
            </DemoBlock>

            <DemoBlock
                title="While the consequences load"
                note="The page opens the dialog at once and looks up what goes with the job. With `pending`
                      the confirm button is held and says why, on hover, on keyboard focus and to a
                      screen reader, and two grey lines stand where the warning goes. Cancel, Escape
                      and a press outside stay live. The warning then takes the place and is read
                      out once; when nothing depends on the job the lines just go."
            >
                <div class="flex flex-wrap gap-3">
                    <Button
                        variant="outline"
                        @click="askWithLookup('Two parts orders and one booking go with it.')"
                    >
                        Delete a job with orders
                    </Button>
                    <Button variant="outline" @click="askWithLookup()">
                        Delete a job with none
                    </Button>
                </div>

                <ConfirmDialog
                    v-model:open="checking"
                    :data-testid="CHECKING"
                    tone="danger"
                    title="Delete the repair job?"
                    :subject="subject"
                    description="This cannot be undone."
                    :pending="checkPending"
                    :warning="consequence"
                    confirm-label="Delete"
                    @confirm="checking = false"
                />
            </DemoBlock>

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
                    note="The customer is not told: send the message from the job first."
                    error="A job with parts on order cannot be deleted."
                    confirm-label="Delete"
                    @confirm="refused = true"
                />
            </DemoBlock>

            <DemoBlock
                title="Busy with progress"
                note="A batch of 38 jobs: the page sets `busy`, feeds `progress` as a fraction and
                      `progressLabel` as the words under the line, and closes the dialog when the
                      last job is done. The line is drawn only while busy; the buttons stay locked
                      and Escape does nothing. With a `progress` of `null` the line sweeps instead,
                      for work whose length nobody knows, and holds still under reduced motion.
                      The shelf count can be abandoned: with `cancel-while-busy` Cancel, Escape and
                      a press outside close it while it runs, and the page drops the count."
            >
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="archiving = true">Archive 38 jobs</Button>
                    <Button variant="outline" @click="waiting = true">Count the shelf</Button>
                </div>

                <ConfirmDialog
                    v-model:open="archiving"
                    :data-testid="BATCH"
                    title="Archive the collected jobs?"
                    :subject="`${JOBS} collected jobs`"
                    description="They leave the bench list and stay searchable."
                    confirm-label="Archive"
                    :busy="archiveBusy"
                    :progress="archiveProgress"
                    :progress-label="archiveLabel"
                    @confirm="archiveJobs"
                />
                <ConfirmDialog
                    v-model:open="waiting"
                    title="Count the shelf against the books?"
                    description="The shop's server compares every part."
                    confirm-label="Count"
                    :busy="waitingBusy"
                    cancel-while-busy
                    :progress="null"
                    progress-label="Waiting for the server"
                    @confirm="checkShelf"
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
