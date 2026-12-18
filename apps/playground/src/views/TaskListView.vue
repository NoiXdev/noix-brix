<script setup lang="ts">
import { Button, TaskList, TaskTray } from '@noix-dev/brix-vue';
import { onBeforeUnmount, ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';
import {
    applyAction,
    cancelAll,
    clearFinished,
    everyState,
    liveStart,
    liveStep,
    longSet,
    oneBatch,
    type DemoTask,
} from '../fixtures/tasks';
import type { OpenState } from '../lib/measureContrast';

const states = ref<DemoTask[]>(everyState());
const tray = ref<DemoTask[]>(everyState().slice(0, 5));
const docked = ref<DemoTask[]>(everyState().slice(0, 3));
const grouped = ref<DemoTask[]>(longSet());
const live = ref<DemoTask[]>(liveStart());
const log = ref('nothing yet');

const lists = { states, tray, docked, grouped, live };

/**
 * The handlers a list gets on this page: each action changes the page's own array. Named by key,
 * because a template unwraps a ref it is handed.
 */
function handlers(key: keyof typeof lists) {
    const list = lists[key];
    const on = (action: string) => (id: string) => {
        list.value = applyAction(list.value, action, id);
        log.value = `${action} ${id}`;
    };
    return {
        onCancel: on('cancel'),
        onPause: on('pause'),
        onResume: on('resume'),
        onRetry: on('retry'),
        onOpen: (id: string) => (log.value = `open ${id}`),
        onRemove: on('remove'),
        onCancelAll: () => (list.value = cancelAll(list.value)),
        onClearFinished: () => (list.value = clearFinished(list.value)),
    };
}

let timer: ReturnType<typeof setInterval> | undefined;
function startRun(): void {
    if (timer !== undefined) clearInterval(timer);
    live.value = liveStart();
    let tick = 0;
    timer = setInterval(() => {
        tick += 1;
        live.value = liveStep(live.value, tick);
        if (tick >= 12 && timer !== undefined) {
            clearInterval(timer);
            timer = undefined;
        }
    }, 800);
}
onBeforeUnmount(() => {
    if (timer !== undefined) clearInterval(timer);
});

const byTestid = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function until(present: boolean): Promise<void> {
    const shown = () => document.querySelector('[data-slot="task-tray"]') !== null;
    for (let tries = 0; tries < 30 && shown() !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

/** The tray in the status bar, opened by a click, as a person does. */
const openStates: OpenState[] = [
    {
        name: 'the task tray open, above its status bar',
        open: async () => {
            byTestid('tray-frame')
                ?.querySelector<HTMLElement>('[data-slot="task-tray-trigger"]')
                ?.click();
            await until(true);
            if (document.querySelector('[data-slot="task-tray"]') === null) {
                throw new Error('no task tray panel on the page after a click on its trigger');
            }
        },
        close: async () => {
            if (document.querySelector('[data-slot="task-tray"]') === null) return;
            byTestid('tray-frame')
                ?.querySelector<HTMLElement>('[data-slot="task-tray-trigger"]')
                ?.click();
            await until(false);
        },
    },
];
</script>

<template>
    <FamilyPage
        family="task-list"
        crumb="Application · Task list"
        title="Task list"
        :open-states="openStates"
        lead="The background work an application runs while a person keeps working: each task with
              its name, a state word and the caller's readout, a progress bar and the current item
              or its error, and up to two actions chosen by its state. TaskTray is the status-bar
              summary that opens the list above itself. The family reports every action and changes
              nothing: what Cancel or Try again does is the page's. The touch size is the
              playground's control-size switch."
    >
        <template #variants>
            <DemoBlock
                title="Every state, on a popover"
                note="Running (with a pause and an indeterminate import), paused, queued, failed with
                      its error, done (one with a warning), cancelled. Every state carries a word; the
                      bar's tone is the second cue."
            >
                <div
                    class="bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <TaskList :items="states" v-bind="handlers('states')" />
                </div>
                <p class="text-muted-foreground mt-2 text-xs" data-testid="task-log">
                    Last action: {{ log }}
                </p>
            </DemoBlock>

            <DemoBlock
                title="Grouped, the long set"
                note="256 photos, one task each: failed first, then running, waiting and finished,
                      each group capped at five with a Show all button, under sticky headings."
            >
                <div
                    class="bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <TaskList :items="grouped" grouped v-bind="handlers('grouped')" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Or one task per batch"
                note="The same work as one task whose readout counts the photos: no grouping needed."
            >
                <div
                    class="bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <TaskList :items="oneBatch()" />
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="Empty"
                note="The status line shows the empty label; nothing else is drawn."
            >
                <div
                    class="bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <TaskList :items="[]" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="The trigger at rest, with a failure, and all done"
                note="The failure count is a solid badge, loud on any ground. With nothing left the
                      bar is full in the outcome's tone."
            >
                <div class="flex flex-wrap items-center gap-3">
                    <TaskTray :items="everyState().slice(0, 4)" />
                    <TaskTray :items="everyState().slice(0, 5)" />
                    <TaskTray
                        :items="everyState().filter((task) => task.state === 'done' && !task.tone)"
                    />
                    <TaskTray :items="[]" persistent />
                </div>
            </DemoBlock>

            <DemoBlock
                title="A live run"
                note="The upload moves on and finishes, the import ends, the backup fails. A done
                      task leaves five seconds after it finishes, held while the pointer or focus
                      is in the list. Outcomes are spoken, progress is not."
            >
                <Button class="mb-3" data-testid="task-start" @click="startRun"
                    >Start the run</Button
                >
                <div
                    class="bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <TaskList :items="live" :clear-done-after="5000" v-bind="handlers('live')" />
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="The tray in a status bar"
                note="A popover from the status-bar button, opening above it and aligned to its end.
                      Escape and a press outside close it and return focus to the trigger."
            >
                <div
                    data-testid="tray-frame"
                    class="ring-foreground/10 flex h-72 max-w-xl flex-col overflow-hidden rounded-xl ring-1"
                >
                    <div class="text-muted-foreground flex-1 p-4 text-sm">
                        Job 1042, Mara Linden
                    </div>
                    <div
                        class="border-border bg-background text-muted-foreground flex items-center justify-end gap-2 border-t px-2.5 py-1 text-xs"
                    >
                        <span class="flex-1">Saved 2 minutes ago</span>
                        <TaskTray :items="tray" :summary-value="0.38" v-bind="handlers('tray')" />
                    </div>
                </div>
            </DemoBlock>

            <DemoBlock
                title="Docked by the caller"
                note="The family has no docked panel: this page draws a region of its own on the
                      popover's ground around a TaskList, which keeps its head."
            >
                <section
                    aria-label="Background tasks, docked"
                    class="bg-popover text-popover-foreground ring-foreground/10 max-w-sm overflow-hidden rounded-xl ring-1"
                >
                    <TaskList :items="docked" v-bind="handlers('docked')" />
                </section>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;TaskTray
    :items="tasks"
    :summary-value="sent / total"
    @cancel="cancel"
    @pause="pause"
    @resume="resume"
    @retry="retry"
    @remove="remove"
    @clear-finished="clearFinished"
/&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
