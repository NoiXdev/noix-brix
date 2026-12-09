<script setup lang="ts">
import { Button, Card, FormField, IdleTimer, Input, TimerChip } from '@noix-dev/brix-vue';
import type { TimerChipState } from '@noix-dev/brix-vue';
import { formatTimerElapsed, timerElapsedMs } from '@noix-dev/brix-core';
import { ref } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import FamilyPage from '../components/FamilyPage.vue';

// The chip's infinite dot pulse does not hold the instrument's walk: `stillSettling` skips an
// infinite animation and waits only for a finite one (CLAUDE.md, "Measuring this system in a
// browser"). The seconds still move, but a reading never lands on a tick, because it reads ink
// and ground, not the text.

const noop = () => undefined;
const HOUR_AND_A_HALF = 5_047_000;
// One reading of the clock for the fixed chips, so the page does not drift between renders.
const BASE = Date.now();
const spanAgo = (ms: number) => BASE - ms;

// A chip the reader drives. The caller owns the state, so pausing folds the span into `elapsed`.
const state = ref<TimerChipState>('running');
const startedAt = ref(spanAgo(HOUR_AND_A_HALF));
const elapsed = ref(0);

function begin(): void {
    startedAt.value = Date.now();
    state.value = 'running';
}
function pause(): void {
    elapsed.value += Date.now() - startedAt.value;
    state.value = 'paused';
}
function stop(): void {
    elapsed.value = 0;
    state.value = 'idle';
}

// The focus state: the chip's own pause button, focused by hand for the picture.
const focusHost = ref<HTMLElement | null>(null);
function focusPause(): void {
    focusHost.value
        ?.querySelector<HTMLElement>('[data-slot="timer-chip-pause"]')
        ?.focus({ preventScroll: true });
}

// The form: a work log whose submit stops the chip and fills the duration.
const job = ref('Job #1042');
const duration = ref('');
const note = ref('');
const logged = ref('');
const formState = ref<TimerChipState>('running');
const formStarted = ref(spanAgo(2_712_000));
const formElapsed = ref(0);

function formSpent(): number {
    return timerElapsedMs({
        state: formState.value,
        startedAt: formStarted.value,
        elapsed: formElapsed.value,
        now: Date.now(),
    });
}
function formPause(): void {
    formElapsed.value = formSpent();
    formState.value = 'paused';
}
function formResume(): void {
    formStarted.value = Date.now();
    formState.value = 'running';
}
function formStop(): void {
    duration.value = formatTimerElapsed(formSpent(), 'minutes');
    formElapsed.value = 0;
    formState.value = 'idle';
}
function submit(): void {
    if (formState.value !== 'idle') formStop();
    logged.value = `Logged ${duration.value || '0:00'} on ${job.value}`;
}
</script>

<template>
    <FamilyPage
        family="timer-chip"
        crumb="Application · Timer chip"
        title="Timer chip"
        lead="A chip with a running clock for a piece of work, with pause and stop. It shares the idle
              chip's size, radius, figures and resting look, and counts up from a start time the
              caller owns, so the time survives a reload."
    >
        <template #variants>
            <DemoBlock
                title="In a top bar, beside the idle chip"
                note="The running chip and, to its right, the shipped idle-timer chip at rest: the two
                      sit in one bar and read as one family. Running takes the info tone, the idle
                      chip's warning tone is the other."
            >
                <div
                    class="bg-card flex flex-wrap items-center gap-3 rounded-xl px-4 py-2.5 ring-1 ring-foreground/10"
                >
                    <span class="me-auto text-sm font-semibold">Workshop</span>
                    <TimerChip
                        state="running"
                        :started-at="spanAgo(HOUR_AND_A_HALF)"
                        label="Job #1042"
                        @pause="noop"
                        @stop="noop"
                    />
                    <IdleTimer :remaining-ms="6_720_000" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Running, paused, idle"
                note="Running: a dot, the time, what it is for, pause and stop. Paused: the resting
                      ground, a pause glyph and the word. Idle: one button that starts. A control is
                      drawn only when its listener is given."
            >
                <div class="flex flex-wrap items-center gap-6">
                    <TimerChip
                        state="running"
                        :started-at="spanAgo(HOUR_AND_A_HALF)"
                        label="Job #1042"
                        to="/timer-chip"
                        @pause="noop"
                        @stop="noop"
                    />
                    <TimerChip
                        state="paused"
                        :elapsed="HOUR_AND_A_HALF"
                        label="Job #1042"
                        @resume="noop"
                        @stop="noop"
                    />
                    <TimerChip state="idle" @start="noop" />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Drive it"
                note="The page owns the state, as an application would: pausing folds the running
                      span into the earlier time, resuming starts a new span, stopping clears it."
            >
                <TimerChip
                    data-testid="timer-chip-driven"
                    :state="state"
                    :started-at="startedAt"
                    :elapsed="elapsed"
                    label="Job #1042"
                    @start="begin"
                    @pause="pause"
                    @resume="begin"
                    @stop="stop"
                />
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="In a list row, and with a long label"
                note="Without a label or controls the chip is only the time, here in hours and
                      minutes. A label is cut at 16 characters. With stop alone the chip has one
                      control."
            >
                <div class="flex flex-wrap items-center gap-6">
                    <TimerChip state="running" :started-at="spanAgo(7_000)" precision="minutes" />
                    <TimerChip
                        state="running"
                        :started-at="spanAgo(45_602_000)"
                        label="Front suspension service and seal replacement"
                        @stop="noop"
                    />
                </div>
            </DemoBlock>

            <DemoBlock
                title="Focus"
                note="Tab into the chip: the ring has its gap, as every control's does. The button
                      focuses the pause control by hand, which draws no keyboard ring in a browser;
                      use Tab to see it."
            >
                <div ref="focusHost" class="flex flex-wrap items-center gap-4">
                    <TimerChip
                        state="running"
                        :started-at="spanAgo(HOUR_AND_A_HALF)"
                        label="Job #1042"
                        to="/timer-chip"
                        @pause="noop"
                        @stop="noop"
                    />
                    <Button variant="outline" size="sm" @click="focusPause">Focus pause</Button>
                </div>
            </DemoBlock>

            <DemoBlock
                title="A start time in the future"
                note="The span never counts backwards: a start time that has not come shows zero."
            >
                <TimerChip
                    state="running"
                    :started-at="BASE + 600_000"
                    label="Job #1043"
                    @stop="noop"
                />
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="Log work"
                note="The chip counts while the form is filled in. Submitting stops it and fills the
                      duration."
            >
                <Card class="max-w-xl gap-4 p-4">
                    <TimerChip
                        data-testid="timer-chip-form"
                        :state="formState"
                        :started-at="formStarted"
                        :elapsed="formElapsed"
                        :label="job"
                        @start="formResume"
                        @pause="formPause"
                        @resume="formResume"
                        @stop="formStop"
                    />
                    <form class="grid gap-3" @submit.prevent="submit">
                        <FormField label="Job">
                            <template #default="{ id }">
                                <Input :id="id" v-model="job" />
                            </template>
                        </FormField>
                        <FormField label="Duration (h:mm)">
                            <template #default="{ id }">
                                <Input
                                    :id="id"
                                    v-model="duration"
                                    data-testid="timer-chip-duration"
                                />
                            </template>
                        </FormField>
                        <FormField label="Note">
                            <template #default="{ id }">
                                <Input :id="id" v-model="note" />
                            </template>
                        </FormField>
                        <div class="flex items-center gap-3">
                            <Button type="submit">Log work</Button>
                            <span
                                class="text-muted-foreground text-xs"
                                data-testid="timer-chip-logged"
                                >{{ logged }}</span
                            >
                        </div>
                    </form>
                </Card>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>import { TimerChip } from '@noix-dev/brix-vue';

&lt;TimerChip
  :state="state"
  :started-at="startedAt"
  :elapsed="elapsed"
  label="Job #1042"
  @pause="pause"
  @stop="stop"
/&gt;

You own `state` (`idle`, `running`, `paused`), `startedAt` (when the running span began, a Date or
epoch milliseconds) and `elapsed` (milliseconds from earlier spans): the chip changes none of them,
so the time survives a reload. The chip shows `elapsed` plus the time since `startedAt` from the
clock, never from counted ticks, and stops its interval in a hidden tab. A control is drawn only
when its listener is given. It says "Timer running", "Timer paused" or "Timer stopped" once per
change of state, and never on a tick.

It is on the root barrel: no subpath is needed.</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>
