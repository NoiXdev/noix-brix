<script setup lang="ts">
import { toast } from '@noix-dev/brix-core';
import {
    Button,
    Dialog,
    FormField,
    Input,
    SegmentedChoice,
    Switch,
    ToastHost,
} from '@noix-dev/brix-vue';
import { nextTick, onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { repairJobs } from '../fixtures/workshop';
import type { OpenState } from '../lib/measureContrast';

const headline = repairJobs[0];

const editing = ref(false);
const note = ref(headline?.note ?? '');

/**
 * Auto-dismiss held off while a state is open. This is a margin, not a fix: a success closes
 * after six seconds and the contrast walk reads some 200 ms after opening a state, so at the
 * default duration the walk would have to be thirty times slower for a toast to expire inside
 * it, and no reading depends on this flag. It stays because a slow or throttled pane is the
 * one place that margin could shrink, and `duration` is a public prop. Every state sets it in
 * `open()` and puts it back in `close()`; the host takes it as `duration: null`.
 */
const held = ref(false);

/** The host's two options, chosen on the page: where the bar sits, and whether a hidden window stops the clocks. */
type BarMode = 'edge' | 'inline' | 'none';
const barMode = ref<BarMode>('edge');
const barOptions = [
    { value: 'edge', label: 'edge' },
    { value: 'inline', label: 'inline' },
    { value: 'none', label: 'none' },
];
const pauseOnBlur = ref(true);

/** `SegmentedChoice` emits a bare string; narrowed rather than cast, so an unknown one is ignored. */
function chooseBar(value: string): void {
    if (value === 'edge' || value === 'inline' || value === 'none') {
        barMode.value = value;
    }
}

/**
 * Every timer a demo starts, so that leaving the page stops the simulated work. A task whose
 * timer is gone simply never settles, and the queue is cleared on the way out as well.
 */
const timers = new Set<ReturnType<typeof setTimeout>>();
function later(run: () => void, ms: number): void {
    const id = setTimeout(() => {
        timers.delete(id);
        run();
    }, ms);
    timers.add(id);
}
function every(run: () => void, ms: number): ReturnType<typeof setInterval> {
    const id = setInterval(run, ms);
    timers.add(id);
    return id;
}
function stop(id: ReturnType<typeof setInterval>): void {
    clearInterval(id);
    timers.delete(id);
}

/**
 * What the page hands the contrast instrument on top of the resting page. A toast exists only
 * while it is shown, and it is teleported to `document.body`, so without these states the
 * surface — `--popover`, a different ground from the page and in dark a lighter one — would
 * be measured as a page with no toast on it.
 *
 * Five states: a success (which also carries the link), an error with the fallback wording, the
 * stack with both of those kinds at its limit, a task with measured progress and a task of
 * unknown length. No state shows a timed toast with its countdown running: the note above the
 * two task states says why.
 *
 * The surface is looked up when the state is **driven**, not when it is declared, and `show`
 * throws, naming the test id it looked for, when that toast is not on the page after the open:
 * a state that quietly does nothing is measured as a clean surface, and the walk prints a
 * throw as "Not measured".
 */
const find = (testid: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);

/** The host renders through a watcher and a teleport; wait for it, briefly. */
async function until(testid: string, present: boolean): Promise<void> {
    await nextTick();
    for (let tries = 0; tries < 20 && (find(testid) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

async function show(testid: string, raise: () => void): Promise<void> {
    toast.clear();
    held.value = true;
    // The host reads `duration` before it arms anything, so the prop has to have landed first.
    await nextTick();
    raise();
    await until(testid, true);
    if (find(testid) === null) {
        throw new Error(`no toast with data-testid "${testid}" on the page after open`);
    }
}

async function hide(testid: string): Promise<void> {
    toast.clear();
    held.value = false;
    await until(testid, false);
}

const openStates: OpenState[] = [
    {
        name: 'a success with a link',
        open: () =>
            show('toast-success', () =>
                toast.success('Job W-1042 saved', { to: '/dialog', label: 'Open the job →' }),
            ),
        close: () => hide('toast-success'),
    },
    {
        name: 'a notice with an action',
        open: () =>
            show('toast-neutral', () =>
                toast.neutral('3 parts removed', 'Brake pads, chain, bottom bracket', {
                    action: { label: 'Undo', onPress: () => {} },
                    duration: null,
                }),
            ),
        close: () => hide('toast-neutral'),
    },
    {
        name: 'an error with the fallback wording',
        open: () => show('toast-error', () => toast.error('Saving the job failed')),
        close: () => hide('toast-error'),
    },
    {
        name: 'a full stack of both kinds',
        open: () =>
            show('toast-host', () => {
                toast.success('Brake pads logged');
                toast.error('The part is out of stock', 'The shelf shows none left.');
                toast.success('Job W-1043 saved', { to: '/dialog' });
            }),
        close: () => hide('toast-host'),
    },
    // A task keeps no clock, so these two hold nothing running but the bar. The measured bar is
    // a transition that ends; the indeterminate bar and the badge's turning circle loop, and the
    // walk does not wait for a loop (`stillSettling` skips an infinite animation), so neither
    // holds the reading. A timed toast with its countdown is deliberately not declared: its
    // bar drains for as long as the toast has a clock and the walk would wait for it.
    {
        name: 'a task with measured progress',
        open: () =>
            show('toast-task', () => {
                const task = toast.task('Importing the parts list', '48 of 120 parts');
                task.progress(0.4, '48 of 120 parts');
            }),
        close: () => hide('toast-task'),
    },
    {
        name: 'a task of unknown length',
        open: () => show('toast-task', () => void toast.task('Syncing the shelf stock')),
        close: () => hide('toast-task'),
    },
];

onBeforeUnmount(() => {
    for (const id of timers) {
        clearTimeout(id);
        clearInterval(id);
    }
    timers.clear();
    toast.clear();
});

function saved(): void {
    toast.success('Job note saved', { to: '/dialog', label: 'Open the job →' });
}
function failed(): void {
    toast.error('The job note could not be saved');
}
function reasoned(): void {
    toast.error('The job could not be closed', 'It still has a part on order.');
}
function warned(): void {
    toast.warning('The chain is nearly worn', 'Swap it at the next service.');
}
const onBench = ref(3);
let removal: number | null = null;
/** Takes a job off the bench and offers to put it back; taken again, the older offer goes. */
function offBench(): void {
    if (removal !== null) toast.dismiss(removal);
    onBench.value -= 1;
    removal = toast.success('Job W-1042 taken off the bench', null, {
        action: { label: 'Undo', onPress: () => void (onBench.value += 1) },
    });
}
/** An undo that has to ask the server, which answers after a while, or refuses. */
function archived(works: boolean): void {
    toast.neutral(
        works ? 'Job W-1043 archived' : 'Job W-1044 archived',
        'It is under Archive now.',
        {
            action: {
                label: 'Undo',
                onPress: async () => {
                    await new Promise((resolve) => later(() => resolve(undefined), 1_500));
                    if (works) return;
                    toast.error(
                        'The job could not be brought back',
                        'The archive does not answer.',
                    );
                    throw new Error('The archive does not answer.');
                },
            },
        },
    );
}
function noticed(): void {
    toast.neutral('The workshop closes at six today', 'Jobs can be picked up until then.');
}

const PARTS = 120;
/** A task that reports how far it has come: the bar fills and the message counts. */
function importParts(): void {
    const task = toast.task('Importing the parts list', `0 of ${PARTS} parts`);
    let done = 0;
    const id = every(() => {
        done = Math.min(PARTS, done + 8);
        task.progress(done / PARTS, `${done} of ${PARTS} parts`);
        if (done === PARTS) {
            stop(id);
            later(
                () =>
                    task.success('Parts list imported', null, {
                        message: `${PARTS} of ${PARTS} parts`,
                    }),
                300,
            );
        }
    }, 250);
}
/** A task with no length to report: the bar sweeps until the outcome arrives. */
function syncShelf(): void {
    const task = toast.task('Syncing the shelf stock');
    later(() => task.success('Shelf stock synced'), 4000);
}
/** A task that gets part of the way and then fails, in place. */
function importSupplier(): void {
    const task = toast.task('Importing the supplier list', '0 of 60 parts');
    later(() => task.progress(0.4, '24 of 60 parts'), 800);
    later(
        () => task.error('The supplier list could not be imported', 'Row 25 has no part number.'),
        2000,
    );
}
/** `toast.promise` with a reporter: the work receives `report` and the toast follows it. */
function printLabels(): void {
    const LABELS = 12;
    void toast.promise(
        (report) =>
            new Promise<number>((resolve) => {
                let printed = 0;
                const id = every(() => {
                    printed += 1;
                    report(printed / LABELS, `${printed} of ${LABELS} labels`);
                    if (printed === LABELS) {
                        stop(id);
                        resolve(LABELS);
                    }
                }, 250);
            }),
        {
            loading: 'Printing the shelf labels',
            success: (count) => `${count} labels printed`,
            error: 'The labels could not be printed',
        },
    );
}
function savedLong(): void {
    toast.success('Chain waxed, ready for collection', null, { duration: 15_000 });
}
function failedLong(): void {
    toast.error('The part is on back order', 'Check the shelf again tomorrow.', {
        duration: 10_000,
    });
}
function flood(): void {
    for (const title of ['Chain waxed', 'Tyres pumped', 'Brakes trued', 'Bell fitted']) {
        toast.success(title);
    }
}
</script>

<template>
    <FamilyPage
        family="toast"
        crumb="Structure & overlays · Toast"
        title="Toast"
        :open-states="openStates"
        lead="A short notice that something was saved or failed, in the top corner and over
              whatever is open. A success closes itself after six seconds and waits while the
              pointer, the keyboard or a hidden window has it; an error stays until it is closed,
              and so does a success that carries a link, whose link would otherwise expire before
              a keyboard user could reach it. Either can be given a duration of its own. A toast
              with a clock draws the time it has left as a bar. A task toast shows work that is
              still running, with a bar that fills or sweeps, and turns into a success or an error
              in place. Three are shown and the oldest goes first, but a running task is never
              dropped, so more can be up. You drive the queue from anywhere and mount one host."
    >
        <template #variants>
            <DemoBlock
                title="A success, with and without a link, and an error"
                note="The left edge and the round badge carry the kind: green for a record that was
                      saved, red for one that failed. The panel is `--popover`. A success can carry
                      a link, which takes the toast away when followed and which stops the clock
                      from being armed at all: the host sits at the end of the tab order, so a
                      six-second link is one nobody arrives at. An error with no wording of its own
                      shows the fallback from the label contract."
            >
                <div class="flex flex-wrap gap-3">
                    <Button @click="saved">Save the note</Button>
                    <Button variant="outline" @click="reasoned">Fail with a reason</Button>
                    <Button variant="outline" @click="failed">Fail with no reason</Button>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A warning and a plain notice"
                note="A warning takes the warning tone, for something the person should know
                      that did not fail, and stays ten seconds whatever the host's duration is,
                      because it is read rather than glanced at. A plain notice is neither good
                      nor bad news: a grey edge and a speech bubble, with a second line where one is
                      given, and it closes like a success."
            >
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="warned">Warn about the chain</Button>
                    <Button variant="outline" @click="noticed">Post a notice</Button>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Something to take back"
                note="A toast can offer one command, a small button at its end. It stays ten seconds, longer
                      while the pointer or the focus is on it, and F8 goes to the button from anywhere
                      on the page and back. Where the command takes time the button is busy and the
                      clock waits; where it fails the button is live again. Taking a second job off
                      the bench takes the first offer back with `toast.dismiss`."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <Button variant="outline" :disabled="onBench === 0" @click="offBench"
                        >Take a job off the bench</Button
                    >
                    <span class="text-sm">On the bench: {{ onBench }}</span>
                    <Button variant="outline" @click="archived(true)">Archive, slow undo</Button>
                    <Button variant="outline" @click="archived(false)">Archive, undo fails</Button>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Tasks: measured, open-ended, failing"
                note="A task toast stays until its work ends and then becomes the outcome, in the
                      same place. The bar fills for measured work and sweeps when the length is
                      unknown; the message under the title says where it is. The close control only
                      hides the notice: the work goes on, and its outcome arrives as a new toast
                      when it ends. A task has no clock, so nothing here expires. `toast.promise`
                      starts a task from a promise and passes the work a reporter."
            >
                <div class="flex flex-wrap gap-3">
                    <Button @click="importParts">Import the parts list</Button>
                    <Button variant="outline" @click="syncShelf">Sync the shelf stock</Button>
                    <Button variant="outline" @click="importSupplier">Import a bad list</Button>
                    <Button variant="outline" @click="printLabels">Print the shelf labels</Button>
                </div>
            </DemoBlock>

            <DemoBlock
                title="The bar, the clock and the window"
                note="The bar takes the toast's tone: green on a success, red on an error that was
                      given a duration. `edge` draws it along the lower edge and keeps the height;
                      `inline` draws a line of its own under the message, and the toast grows; `none`
                      draws no bar and the clock runs just the same. Switch the window away from
                      the page and the clocks stop, then run on with the time they had left;
                      switch the option off and they keep running."
            >
                <div class="mb-3 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
                    <SegmentedChoice
                        :model-value="barMode"
                        :options="barOptions"
                        group-label="Progress bar"
                        testid-prefix="toast-bar"
                        @update:model-value="chooseBar"
                    />
                    <label class="flex items-center gap-2">
                        <Switch id="pause-on-blur" v-model="pauseOnBlur" size="sm" />
                        Pause when the window loses focus
                    </label>
                </div>
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="savedLong">A success for 15 seconds</Button>
                    <Button variant="outline" @click="failedLong">An error for 10 seconds</Button>
                </div>
            </DemoBlock>

            <DemoBlock
                title="The limit, hover and staying put"
                note="Four successes at once leave three, the oldest gone. Rest the pointer on a
                      success and its clock stops; move off and it runs on with the time it had left.
                      Errors have no clock unless they name a duration."
            >
                <div class="flex flex-wrap gap-3">
                    <Button variant="outline" @click="flood">Raise four at once</Button>
                    <Button variant="outline" @click="toast.clear()">Clear them all</Button>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Over an open dialog"
                note="A toast is drawn above a dialog and outside it. Pressing its close control
                      does not count as a press outside the dialog, so what was typed into the
                      dialog survives: raise an error from inside, then close it."
            >
                <Button variant="outline" @click="editing = true">Edit the note</Button>
                <Dialog v-model:open="editing" title="Edit the job note">
                    <FormField v-slot="{ id }" label="Note">
                        <Input :id="id" v-model="note" />
                    </FormField>
                    <template #footer>
                        <Button variant="outline" @click="failed">Fail to save</Button>
                        <Button
                            @click="
                                saved();
                                editing = false;
                            "
                            >Save</Button
                        >
                    </template>
                </Dialog>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;ToastHost progress="edge" /&gt;  &lt;!-- once, near the root --&gt;

import { toast } from '@noix-dev/brix-core';
toast.success('Job saved', { to: '/jobs/1042' });
toast.error('Saving failed', 'The job is closed.', { duration: 10_000 });
toast.success('Job archived', null, { action: { label: 'Undo', onPress: restore } });

const task = toast.task('Importing the parts list');
task.progress(0.4, '48 of 120 parts');
task.success('Parts list imported', null, { message: '120 of 120 parts' });</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>

    <ToastHost
        :duration="held ? null : undefined"
        :progress="barMode"
        :pause-on-window-blur="pauseOnBlur"
    />
</template>
